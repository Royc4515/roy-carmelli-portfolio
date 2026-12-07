import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';

/**
 * Motion helpers for the /eeg landing page: a canvas loop that only runs while it can be seen,
 * scroll reveals and the hold control. Every one of them degrades to a still page with
 * reduced motion, and to "everything visible" where an observer API is missing (jsdom, old
 * browsers), so no content can stay hidden.
 */

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** Calls back whenever `el` enters or leaves the viewport (with a margin, so loops warm up early). */
export function onVisible(el: Element, callback: (visible: boolean) => void, rootMargin = '120px'): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    callback(true);
    return () => {};
  }
  const io = new IntersectionObserver(([entry]) => callback(entry.isIntersecting), { rootMargin });
  io.observe(el);
  return () => io.disconnect();
}

/** The page's colour tokens, read once for a canvas (which cannot use CSS variables itself). */
export function readTokens<K extends string>(el: Element, names: readonly K[]): Record<K, string> {
  const style = getComputedStyle(el);
  const out = {} as Record<K, string>;
  for (const name of names) out[name] = style.getPropertyValue(`--x-${name}`).trim() || 'gray';
  return out;
}

export interface Frame {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Seconds the loop has run (only while visible). */
  t: number;
  /** Seconds since the last frame, capped; 0 on a still frame. */
  dt: number;
  /** Reduced motion: draw the end state, do not ease toward it. */
  still: boolean;
}

/**
 * A DPR-aware canvas redrawn every frame while on screen and the tab is visible. With reduced
 * motion it draws single frames instead: on mount, on resize and whenever `redraw` is called.
 */
export function useCanvasLoop(draw: (frame: Frame) => void): { canvasRef: RefObject<HTMLCanvasElement>; redraw: () => void } {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const redrawRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = prefersReducedMotion();
    let w = 0;
    let h = 0;
    let t = 0;
    let raf = 0;
    let last = 0;
    let visible = false;

    const paint = (dt: number) => {
      if (w > 0 && h > 0) drawRef.current({ ctx, w, h, t, dt, still });
    };
    const tick = (now: number) => {
      // A long gap (tab switch, scrolled away) must not jump the animation forward.
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t += dt;
      paint(dt);
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (still || raf || !visible || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(0);
    };
    redrawRef.current = () => paint(0);

    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }
    const offVisible = onVisible(canvas, v => {
      visible = v;
      if (v) start();
      else stop();
    });
    const onDocument = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onDocument);
    resize();
    return () => {
      stop();
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      offVisible();
      document.removeEventListener('visibilitychange', onDocument);
      redrawRef.current = () => {};
    };
  }, []);

  // Stable, so a caller can list it in an effect's dependencies without rerunning every render.
  const redraw = useCallback(() => redrawRef.current(), []);
  return { canvasRef, redraw };
}

/**
 * Scroll reveals for every `[data-reveal]` under `root`. The hidden start state only exists under
 * `[data-motion]`, which is set here, so the prerendered page and no-JS readers see everything.
 */
// The hidden start state must be set before the first paint, or the page flashes, then hides.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function useReveal(root: RefObject<HTMLElement>): void {
  useBeforePaint(() => {
    const el = root.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      for (const item of items) item.dataset.in = '';
      return;
    }
    el.dataset.motion = '';
    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.in = '';
          io.unobserve(entry.target);
        }
      },
      // don't touch / any pixel on screen: with a margin and a threshold, short items in the last
      // ~90px (pushed lower still by the 24px start offset) never counted as seen and stayed blank.
      { threshold: 0 },
    );
    for (const item of items) io.observe(item);
    return () => io.disconnect();
  }, [root]);
}

/**
 * Holds a press: pointer down/up, plus Space and Enter without key repeat, released on blur.
 * A bare click (no pointer or key events: screen readers' browse mode, voice and switch control)
 * cannot hold, so it toggles instead; `held` is the current state it flips.
 */
export function holdHandlers(set: (holding: boolean) => void, held: boolean) {
  const on = () => set(true);
  const off = () => set(false);
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      on();
    },
    onPointerUp: off,
    onPointerLeave: off,
    onPointerCancel: off,
    onBlur: off,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    // detail 0: a click no pointer made. Real keys never get here (their default is prevented below).
    onClick: (e: MouseEvent) => {
      if (e.detail === 0) set(!held);
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      // don't touch / stops the page scroll on Space; a held key repeats keydown.
      e.preventDefault();
      if (!e.repeat) on();
    },
    onKeyUp: (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      off();
    },
  };
}
