import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { bio } from '../../../shared/content';
import { usePrefersReducedMotion } from '../../../shared/hooks';
import { ArrowRight, Download, Play } from '../../../shared/icons';
import { useRunnerMuted } from '../../../../hooks/useRunnerMuted';
import { toggleRunnerMuted } from '../../../../lib/runnerSound';
import { CubeRenderer } from '../stack/renderer';
import { groupCss, STACK_SKILLS } from '../stack/skills';
import { StackSound } from '../stack/sound';
import { readIslandBest, saveIslandBest } from './best';
import { CHIP_COUNT, formatTime, IslandGame as Rules, PLACES, TourPilot, type Direction, type IslandEvent, type Place, type PlaceId } from './islandGame';
import { IslandView } from './view';

type Phase = 'demo' | 'play' | 'over';

interface Hud {
  collected: boolean[];
  found: PlaceId[];
  seconds: number;
  near: PlaceId | null;
}

interface Result {
  seconds: number;
  newBest: boolean;
}

export interface IslandGameProps {
  /** Leaves the arcade for the projects. */
  onSeeWork: () => void;
  /** Leaves the arcade for a section of the page (`about`, `skills`, `contact`). */
  onGoTo: (sectionId: string) => void;
  /** Back to the arcade's list of games. */
  onGames: () => void;
}

/** The chips are the first skills of the site, in the Skills section's order. */
export const ISLAND_SKILLS = STACK_SKILLS.slice(0, CHIP_COUNT);

const MAX_PIXEL_RATIO = 2;
const CONTROLS = 'button, a, input, textarea, select';
/** After the last pickup a held key or a second tap must not dismiss the result unread. */
const RESULT_LOCK_MS = 1000;
const KEYS: Record<string, Direction> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
};

const hudOf = (g: Rules): Hud => ({ collected: [...g.collected], found: [...g.found], seconds: Math.floor(g.time), near: g.near?.id ?? null });
const sameHud = (a: Hud, b: Hud) =>
  a.seconds === b.seconds && a.near === b.near && a.found.length === b.found.length && a.collected.every((v, i) => v === b.collected[i]);
const tint = (group: number) => ({ '--of-tint': groupCss(group) }) as CSSProperties;

function SpeakerIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4Z" />
      {off ? <path d="m16 9.5 5 5M21 9.5l-5 5" /> : <path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.5a8 8 0 0 1 0 11" />}
    </svg>
  );
}

/**
 * Roy's Island: the site as a place to walk around. Six places stand for the page's sections
 * and each one's card opens the real thing; fifteen chips are Roy's skills. The rules are
 * `islandGame.ts`, the picture is `view.ts`; this component is the stage, the input, the HUD and
 * the cards. It shares Stack's stage styles (`of-stack`), renderer and sound.
 */
export default function IslandGame({ onSeeWork, onGoTo, onGames }: IslandGameProps) {
  const rules = useMemo(() => new Rules(), []);
  const stage = useRef<HTMLDivElement>(null);
  const glCanvas = useRef<HTMLCanvasElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<IslandView | null>(null);
  const sound = useRef<StackSound | null>(null);
  const size = useRef({ width: 0, height: 0 });
  const overAt = useRef(0);
  const [supported, setSupported] = useState(true);
  const [phase, setPhaseState] = useState<Phase>('demo');
  const phaseNow = useRef<Phase>('demo');
  const [hud, setHud] = useState<Hud>(() => hudOf(rules));
  const [result, setResult] = useState<Result | null>(null);
  const [best, setBest] = useState(0);
  const muted = useRunnerMuted();
  const reduced = usePrefersReducedMotion();
  const reducedNow = useRef(reduced);
  reducedNow.current = reduced;

  const setPhase = useCallback((next: Phase) => {
    phaseNow.current = next;
    setPhaseState(next);
  }, []);

  useEffect(() => setBest(readIslandBest()), []);

  /** What the walk reported this frame: notes, sounds, the end of the run. */
  const report = useCallback((events: IslandEvent[]) => {
    for (const e of events) {
      if (e.type === 'chip') {
        view.current?.say(`+ ${ISLAND_SKILLS[e.index]?.label ?? 'Skill'}`);
        sound.current?.placed(rules.chips, true);
      } else if (e.type === 'place') {
        sound.current?.placed(rules.places, false);
      } else {
        const before = readIslandBest();
        const after = saveIslandBest(e.seconds);
        overAt.current = performance.now();
        rules.release();
        setBest(after);
        setResult({ seconds: Math.ceil(e.seconds), newBest: before === 0 || after < before });
        setPhase('over');
        sound.current?.fullStack();
      }
    }
  }, [rules, setPhase]);

  const start = useCallback(() => {
    rules.reset();
    view.current?.restart(rules);
    setResult(null);
    setHud(hudOf(rules));
    setPhase('play');
    sound.current?.start();
    // don't touch / focus the stage, not a button: the start button unmounts here, and with
    // focus left on another button the next press of Space would press that instead.
    stage.current?.focus({ preventScroll: true });
  }, [rules, setPhase]);

  /** What a place's card does. The arcade cabinet leads back to the other games. */
  const open = useCallback((id: PlaceId) => {
    if (id === 'projects') onSeeWork();
    else if (id === 'arcade') onGames();
    else if (id === 'resume') {
      // A real link is on the card; from the keyboard shortcut the same file is fetched by a click on it.
      stage.current?.querySelector<HTMLAnchorElement>('[data-island-resume]')?.click();
    } else onGoTo(id);
  }, [onSeeWork, onGames, onGoTo]);

  // The scene: renderer, view, the frame loop and the canvas size.
  useEffect(() => {
    const gl = glCanvas.current, ink = inkCanvas.current, host = stage.current;
    if (!gl || !ink || !host) return;
    const renderer = CubeRenderer.create(gl);
    if (!renderer) {
      setSupported(false);
      return;
    }
    const pen = ink.getContext('2d');
    const islandView = new IslandView(renderer, pen, ISLAND_SKILLS, css => {
      host.style.background = css;
    });
    view.current = islandView;
    sound.current = new StackSound();
    islandView.restart(rules);
    const pilot = new TourPilot();

    const fit = () => {
      const box = host.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      size.current = { width: box.width, height: box.height };
      for (const c of [gl, ink]) {
        c.width = Math.max(1, Math.round(box.width * ratio));
        c.height = Math.max(1, Math.round(box.height * ratio));
      }
      pen?.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    fit();
    const watcher = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    watcher?.observe(host);

    // A lost context (GPU reset, a backgrounded phone tab) comes back empty: rebuild, do not crash.
    const onLost = (e: Event) => e.preventDefault();
    const onRestored = () => {
      try {
        islandView.rebuild();
      } catch {
        setSupported(false);
      }
    };
    gl.addEventListener('webglcontextlost', onLost);
    gl.addEventListener('webglcontextrestored', onRestored);

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // Clamped: after a hidden tab or a slow frame Roy must not jump through a wall.
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (document.hidden || dt <= 0) return;
      const current = phaseNow.current;
      // A visitor who asked for less motion gets a still island behind the start card, not a tour.
      if (current === 'play' || (current === 'demo' && !reducedNow.current)) {
        if (current === 'demo') pilot.fly(rules, dt);
        const events = rules.step(dt);
        if (current === 'play') {
          report(events);
          const next = hudOf(rules);
          // Sixty state updates a second would re-render the HUD for nothing: only when it changed.
          setHud(prev => (sameHud(prev, next) ? prev : next));
        } else if (rules.done) {
          rules.reset();
          pilot.reset();
        }
        islandView.tick(dt);
      }
      islandView.draw(rules, size.current.width, size.current.height, dt);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      watcher?.disconnect();
      gl.removeEventListener('webglcontextlost', onLost);
      gl.removeEventListener('webglcontextrestored', onRestored);
      islandView.dispose();
      sound.current?.dispose();
      view.current = null;
      sound.current = null;
    };
  }, [rules, report]);

  // Keys. On a focused button Space and Enter keep their normal meaning.
  useEffect(() => {
    if (!supported) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const onControl = e.target instanceof Element && !!e.target.closest(CONTROLS);
      const down = e.type === 'keydown';
      if (e.code === 'KeyM' && down && !onControl) {
        toggleRunnerMuted();
        return;
      }
      const direction = KEYS[e.code];
      if (direction) {
        // A key that comes up must always be let go, wherever the focus went meanwhile.
        if (!down) rules.hold(direction, false);
        else if (phaseNow.current === 'play' && !onControl) {
          e.preventDefault();
          rules.hold(direction, true);
        }
        return;
      }
      if (!down || onControl || (e.code !== 'Space' && e.code !== 'Enter')) return;
      e.preventDefault();
      if (e.repeat) return;
      const now = phaseNow.current;
      if (now === 'demo') start();
      else if (now === 'play') {
        if (rules.near) open(rules.near.id);
      } else if (performance.now() - overAt.current > RESULT_LOCK_MS) start();
    };
    // A key held while the window loses focus never sends its keyup: Roy would walk on alone.
    const onBlur = () => rules.release();
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [supported, rules, start, open]);

  /** A tap on the ground: walk there. */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (phaseNow.current !== 'play' || (e.target instanceof Element && e.target.closest(`${CONTROLS}, [data-island-card]`))) return;
    const host = stage.current;
    if (!host) return;
    const box = host.getBoundingClientRect();
    const spot = view.current?.groundAt(e.clientX - box.left, e.clientY - box.top, box.width, box.height);
    if (spot) rules.goTo(spot.x, spot.z);
    host.focus({ preventScroll: true });
  };

  if (!supported) {
    return (
      <div className="of-stack of-stack--still">
        <div className="of-stack__card of-stack__card--center">
          <h3 className="of-stack__title">Roy&apos;s Island needs WebGL2</h3>
          <p className="of-stack__text">This browser did not give the game a 3D canvas. The rest of the site works without it.</p>
          <div className="of-stack__actions">
            <a className="of-btn of-btn--primary" href={bio.resume.href} download={bio.resume.fileName}>
              <Download />
              Download resume
            </a>
            <button type="button" className="of-btn" onClick={onSeeWork}>
              See the work
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const chips = hud.collected.filter(Boolean).length;
  const near: Place | undefined = phase === 'play' ? PLACES.find(p => p.id === hud.near) : undefined;
  const actions: Record<PlaceId, string> = {
    projects: 'See the work', arcade: 'Back to the games', resume: 'Download resume',
    about: 'Read about Roy', skills: 'See the toolbox', contact: 'Get in touch',
  };
  const status =
    phase === 'over' && result
      ? `Island explored in ${formatTime(result.seconds)}. All ${CHIP_COUNT} skills and all ${PLACES.length} places found.`
      : phase === 'play'
        ? near
          ? `${near.name}. ${near.text}`
          : 'Walk with the arrow keys, or tap where Roy should go.'
        : '';

  return (
    <div
      ref={stage}
      className="of-stack of-island"
      data-phase={phase}
      tabIndex={-1}
      role="group"
      aria-label="Roy's Island, an exploring game"
      onPointerDown={onPointerDown}
    >
      <canvas ref={glCanvas} className="of-stack__canvas" aria-hidden="true" />
      <canvas ref={inkCanvas} className="of-stack__canvas" aria-hidden="true" />

      <div className="of-stack__hud">
        <div className="of-stack__pill">
          <span className="of-stack__pill-label">Roy&apos;s stack</span>
          <b>{chips}/{CHIP_COUNT}</b>
          <span className="of-stack__pips" aria-hidden="true">
            {ISLAND_SKILLS.map((s, i) => (
              <i key={s.label} style={tint(s.group)} data-on={hud.collected[i] || undefined} data-first={i > 0 && ISLAND_SKILLS[i - 1].group !== s.group ? '' : undefined} />
            ))}
          </span>
        </div>
        <div className="of-stack__pill">
          <span className="of-stack__pill-label">Places</span>
          <b>{hud.found.length}/{PLACES.length}</b>
          <span className="of-stack__score" aria-label={`Time ${formatTime(hud.seconds)}`}>{formatTime(hud.seconds)}</span>
          <button type="button" className="of-stack__sound" onClick={toggleRunnerMuted} aria-pressed={!muted} aria-label="Sound">
            <SpeakerIcon off={muted} />
          </button>
        </div>
      </div>

      {phase === 'play' && !near && chips === 0 && hud.found.length === 0 && (
        <p className="of-stack__hint">Arrow keys, or tap where Roy should walk</p>
      )}

      {near && (
        <div className="of-island__place" data-island-card="" role="group" aria-label={near.name}>
          <div className="of-island__place-text">
            <h3 className="of-island__place-name">{near.name}</h3>
            <p>{near.text}</p>
          </div>
          {near.id === 'resume' ? (
            <a className="of-btn of-btn--primary" data-island-resume="" href={bio.resume.href} download={bio.resume.fileName}>
              <Download />
              {actions.resume}
            </a>
          ) : (
            <button type="button" className="of-btn of-btn--primary" onClick={() => open(near.id)}>
              {actions[near.id]}
              <ArrowRight />
            </button>
          )}
        </div>
      )}

      {phase === 'demo' && (
        <div className="of-stack__card of-stack__card--intro" data-island-card="">
          <h3 className="of-stack__title">Roy&apos;s Island</h3>
          <p className="of-stack__lead">The whole site, as a place to walk around.</p>
          <p className="of-stack__text">Six places, one for each part of the page, and fifteen of Roy&apos;s skills lying about. Find them all; the clock is running.</p>
          <div className="of-stack__actions">
            <button type="button" className="of-btn of-btn--primary" onClick={start}>
              <Play />
              Play
            </button>
            <span className="of-stack__keys">Arrow keys or tap to walk{best > 0 ? ` · best ${formatTime(best)}` : ''}</span>
          </div>
        </div>
      )}

      {phase === 'over' && result && (
        <div className="of-stack__card of-stack__card--over" data-island-card="" role="group" aria-labelledby="of-island-result">
          <h3 className="of-stack__title" id="of-island-result">
            Island explored in {formatTime(result.seconds)}.
            {result.newBest && <span className="of-stack__badge">New best</span>}
          </h3>
          <p className="of-stack__text">
            All {PLACES.length} places and all {CHIP_COUNT} skills found
            {!result.newBest && best > 0 ? ` · your best ${formatTime(best)}` : ''}. Each place is a real part of this site:
          </p>
          <ul className="of-island__links">
            <li><button type="button" className="of-btn" onClick={() => onGoTo('about')}>About Roy<ArrowRight /></button></li>
            <li><button type="button" className="of-btn" onClick={() => onGoTo('skills')}>Toolbox<ArrowRight /></button></li>
            <li><button type="button" className="of-btn" onClick={() => onGoTo('contact')}>Contact<ArrowRight /></button></li>
          </ul>
          <div className="of-stack__actions">
            <a className="of-btn of-btn--primary" href={bio.resume.href} download={bio.resume.fileName}>
              <Download />
              Download resume
            </a>
            <button type="button" className="of-btn" onClick={onSeeWork}>
              See the work
              <ArrowRight />
            </button>
            <button type="button" className="of-btn" onClick={start}>
              <Play />
              Walk again
            </button>
          </div>
        </div>
      )}

      <p className="opt-sr" role="status">{status}</p>
    </div>
  );
}
