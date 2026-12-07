import { useEffect, useRef, useState, type RefObject } from 'react';
import { ARENA, SPRITES } from './content';
import { prefersReducedMotion, onVisible } from './motion';
import { Actor, handOf } from './TugOfWar';

interface HeroSceneProps {
  /** True while the visitor holds to focus. */
  holding: boolean;
  /** Gets `--focus` (0 to 1) every frame, for the hold control's ring. */
  host: RefObject<HTMLElement>;
  /** Gets the live focus score as text. */
  readout: RefObject<HTMLElement>;
  /** Gets a word for the score ("Drifting" or "Focused"), so a bare number never has to explain itself. */
  mood: RefObject<HTMLElement>;
}

/** Rope positions at rest and while held. Narrow screens crop the scene, so the pull is shorter there. */
const ROPE = { wide: { rest: -0.35, held: 0.8 }, narrow: { rest: -0.2, held: 0.45 } } as const;
// Same breakpoint as the in-flow phone hero in eeg.css.
const NARROW_QUERY = '(max-width: 59.99rem)';
/** Above this score the readout says "Focused". */
const FOCUSED_AT = 0.6;

const ROY = ['roy-pull-1', 'roy-pull-2'] as const;
const ROBOT = ['robot-pull-1', 'robot-pull-2'] as const;
const POINTS = 56;
const TAU = Math.PI * 2;

/**
 * The hero's product shot: the game's own forest, robot and Pixel Roy, with the rope drawn as a
 * live brainwave. Relaxed, it wanders in slow, wide waves and the robot gains ground; while the
 * visitor holds, it tightens into a fast ripple and the line-up slides toward Roy. The same
 * shift (slow waves down, fast waves up) is what the real game scores.
 */
export function HeroScene({ holding, host, readout, mood }: HeroSceneProps) {
  const holdingRef = useRef(holding);
  holdingRef.current = holding;
  const [frame, setFrame] = useState(0);
  const sceneRef = useRef<HTMLDivElement>(null);
  const lineupRef = useRef<HTMLDivElement>(null);
  const ropeRef = useRef<SVGPolylineElement>(null);
  const flagRef = useRef<SVGGElement>(null);
  const stillPaint = useRef<() => void>(() => {});

  const robot = ROBOT[frame];
  const roy = ROY[1 - frame];
  // The hands move with the pose, so the loop reads them from a ref rather than closing over them.
  const hands = useRef({ a: handOf(SPRITES[robot], ARENA.robotX, false), b: handOf(SPRITES[roy], ARENA.royX, true) });
  hands.current = { a: handOf(SPRITES[robot], ARENA.robotX, false), b: handOf(SPRITES[roy], ARENA.royX, true) };

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const still = prefersReducedMotion();
    const narrow = window.matchMedia?.(NARROW_QUERY);
    const rope = () => (narrow?.matches ? ROPE.narrow : ROPE.wide);
    const s = { level: 0, rope: rope().rest as number, t: 0, shown: '', mood: '', focus: '' };
    let raf = 0;
    let last = 0;
    let visible = false;
    let poseTimer = 0;

    const paint = (dt: number) => {
      const target = holdingRef.current ? 1 : 0;
      // Focus builds slower than it fades, as it does with the real headset.
      s.level = still ? target : s.level + (target - s.level) * (1 - Math.exp(-dt * (target > s.level ? 1.4 : 1.1)));
      const ropeTarget = holdingRef.current ? rope().held : rope().rest;
      s.rope = still ? ropeTarget : s.rope + (ropeTarget - s.rope) * (1 - Math.exp(-dt * 0.8));
      s.t += dt;
      const { level: L, t } = s;

      // Only on change: --focus restyles the whole hero, and an idle page must not do that every frame.
      const focus = L.toFixed(2);
      if (focus !== s.focus) {
        host.current?.style.setProperty('--focus', focus);
        s.focus = focus;
      }
      // The live wobble only while there is focus to wobble; at rest the number holds still (and costs no layout).
      const score = -0.35 + L * 2.55 + (still || L < 0.02 ? 0 : Math.sin(t * 2.7) * 0.05 * (0.4 + L));
      const text = `${score >= 0 ? '+' : ''}${score.toFixed(2)}`;
      if (text !== s.shown && readout.current) {
        readout.current.textContent = text;
        s.shown = text;
      }
      const word = score > FOCUSED_AT ? 'Focused' : 'Drifting';
      if (word !== s.mood && mood.current) {
        mood.current.textContent = word;
        s.mood = word;
      }
      if (lineupRef.current) lineupRef.current.style.transform = `translateX(${((s.rope * ARENA.shift) / ARENA.w) * 100}%)`;

      const { a, b } = hands.current;
      const pts: string[] = [];
      let mid = { x: 0, y: 0 };
      for (let i = 0; i <= POINTS; i++) {
        const u = i / POINTS;
        const env = Math.sin(Math.PI * u);
        const slow = Math.sin(u * TAU * 2.1 + t * 2.2) * 0.7 + Math.sin(u * TAU * 5.3 - t * 3.4) * 0.3;
        const fast = Math.sin(u * TAU * 11 - t * 15);
        const y = a.y + (b.y - a.y) * u + env * ((1 - L) * 5.5 * slow + L * 1.6 * fast);
        const x = a.x + (b.x - a.x) * u;
        if (i === POINTS / 2) mid = { x, y };
        pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
      }
      ropeRef.current?.setAttribute('points', pts.join(' '));
      ropeRef.current?.parentElement?.setAttribute('data-live', '');
      flagRef.current?.setAttribute('transform', `translate(${mid.x.toFixed(2)} ${mid.y.toFixed(2)})`);
    };
    const tick = (now: number) => {
      // A long gap (tab switch, scrolled away) must not jump the animation forward.
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      paint(dt);
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (still || raf || !visible || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
      // Two pull poses, alternated like the real game's sprite loop.
      poseTimer = window.setInterval(() => setFrame(f => 1 - f), 420);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      window.clearInterval(poseTimer);
    };
    paint(0);
    stillPaint.current = () => paint(0);
    const offVisible = onVisible(scene, v => {
      visible = v;
      if (v) start();
      else stop();
    });
    const onDocument = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onDocument);
    // A rotated phone crosses the breakpoint: a still page has to repaint at the new rope range.
    const onNarrow = () => paint(0);
    narrow?.addEventListener?.('change', onNarrow);
    return () => {
      narrow?.removeEventListener?.('change', onNarrow);
      stop();
      offVisible();
      document.removeEventListener('visibilitychange', onDocument);
      stillPaint.current = () => {};
    };
  }, [host, readout, mood]);

  // With reduced motion there is no loop, so a change of hold has to repaint by hand.
  useEffect(() => stillPaint.current(), [holding]);

  return (
    <div className="eeg-scene" ref={sceneRef} aria-hidden="true">
      <div className="eeg-scene__forest" />
      <div className="eeg-scene__veil" />
      <span className="eeg-scene__mark" />
      <div className="eeg-scene__lineup" ref={lineupRef}>
        <svg className="eeg-scene__rope" viewBox={`0 0 ${ARENA.w} ${ARENA.h}`} preserveAspectRatio="none">
          <polyline ref={ropeRef} vectorEffect="non-scaling-stroke" points="" />
          <g ref={flagRef} className="eeg-scene__flag">
            <rect x={-0.6} y={-1} width={1.2} height={9} />
            <rect className="eeg-scene__flag-cloth" x={0.6} y={-1} width={6} height={4} />
          </g>
        </svg>
        <Actor names={ROBOT} active={robot} footX={ARENA.robotX} mirror={false} />
        <Actor names={ROY} active={roy} footX={ARENA.royX} mirror />
      </div>
    </div>
  );
}
