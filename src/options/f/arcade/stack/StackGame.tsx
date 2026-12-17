import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { bio } from '../../../shared/content';
import { usePrefersReducedMotion } from '../../../shared/hooks';
import { ArrowRight, Download, Play, Trophy } from '../../../shared/icons';
import { useRunnerMuted } from '../../../../hooks/useRunnerMuted';
import { toggleRunnerMuted } from '../../../../lib/runnerSound';
import { readStackBest } from './best';
import { heightMarks, isolate, wouldRank, type HeightMark } from './board';
import { CubeRenderer } from './renderer';
import { groupCss, STACK_GROUPS, STACK_SKILLS } from './skills';
import { StackSound } from './sound';
import StackBoard from './StackBoard';
import { DemoPilot, LIVES, StackGame as Rules, type DropResult } from './stackGame';
import { useStackScores } from './useStackScores';
import { StackView } from './view';

/** `demo`: the game plays itself behind the start card. `over`: the result card is up. */
type Phase = 'demo' | 'play' | 'over';

interface Hud {
  level: number;
  lives: number;
  score: number;
  collected: boolean[];
}

interface Result extends Hud {
  perfects: number;
  bestStreak: number;
  newBest: boolean;
}

interface StackGameProps {
  /** "See the work": leaves the arcade for the projects. */
  onSeeWork: () => void;
}

/** A restart is ignored for this long after the last block falls: someone still tapping in rhythm must not skip the result. */
const RESULT_LOCK_MS = 1000;
/** Sharper than this costs a phone's battery and shows nothing more on cubes. */
const MAX_PIXEL_RATIO = 2;
const CONTROLS = 'button, a, input, textarea, select';

const hudOf = (g: Rules): Hud => ({ level: g.level, lives: g.lives, score: g.score, collected: [...g.collected] });
const tint = (group: number) => ({ '--tint': groupCss(group) }) as CSSProperties;

function SpeakerIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4Z" />
      {off ? <path d="m16 9.5 5 5M21 9.5l-5 5" /> : <path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.5a8 8 0 0 1 0 11" />}
    </svg>
  );
}

/**
 * Stack: a one-button game in the page's own voxel world. A block named after one of Roy's
 * skills slides over the tower; a tap drops it and the overhang is cut away. The rules are
 * `stackGame.ts`, the picture is `view.ts`; this component is the stage, the input, the HUD
 * and the two cards (start and result), which are plain DOM so they can be read and tabbed.
 */
export default function StackGame({ onSeeWork }: StackGameProps) {
  const stage = useRef<HTMLDivElement>(null);
  const glCanvas = useRef<HTMLCanvasElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const againButton = useRef<HTMLButtonElement>(null);
  const rules = useMemo(() => new Rules(STACK_SKILLS.length), []);
  const view = useRef<StackView | null>(null);
  const sound = useRef<StackSound | null>(null);
  const phaseNow = useRef<Phase>('demo');
  const overAt = useRef(0);
  const [phase, setPhaseState] = useState<Phase>('demo');
  const [supported, setSupported] = useState(true);
  const [hud, setHud] = useState<Hud>(() => hudOf(rules));
  const [result, setResult] = useState<Result | null>(null);
  const [localBest, setLocalBest] = useState(() => readStackBest());
  const [boardOpen, setBoardOpen] = useState(false);
  const boardNow = useRef(false);
  const boardButton = useRef<HTMLButtonElement>(null);
  const scores = useStackScores();
  const scoresNow = useRef(scores);
  scoresNow.current = scores;
  /** With no scoreboard in this build there is no board, no sign-in and no request: the best stays on this device. */
  const online = scores.status !== 'offline';
  // A signed-in player's best is the server's; a tower built signed out on this device still counts here.
  const best = Math.max(localBest, scores.best);
  const marks = useMemo(() => heightMarks(scores.leaderboard, best), [scores.leaderboard, best]);
  const marksNow = useRef<readonly HeightMark[]>(marks);
  const muted = useRunnerMuted();
  const reduced = usePrefersReducedMotion();
  const reducedNow = useRef(reduced);
  reducedNow.current = reduced;

  const setPhase = useCallback((next: Phase) => {
    phaseNow.current = next;
    setPhaseState(next);
  }, []);

  const finish = useCallback(() => {
    const s = scoresNow.current;
    const before = Math.max(readStackBest(), s.best);
    s.onGameOver(rules.level); // keeps the local best, and saves online when a run was opened signed in
    setLocalBest(readStackBest());
    setResult({ ...hudOf(rules), perfects: rules.perfects, bestStreak: rules.bestStreak, newBest: rules.level > before });
    overAt.current = performance.now();
    view.current?.setCheer(true);
    setPhase('over');
  }, [rules, setPhase]);

  /** Shows what a drop did. `real` is false for the demo's own drops: they make no sound and end nothing. */
  const show = useCallback((drop: DropResult, real: boolean) => {
    const v = view.current;
    if (drop.kind === 'miss') {
      v?.missed();
      v?.say({ text: 'Missed', tone: 'bad' });
      if (real) sound.current?.missed();
    } else {
      v?.landed(drop.block, drop.perfect);
      // The mark just passed: the tower is now one block taller than it.
      const passed = real ? marksNow.current.find(m => m.height === rules.level - 1) : undefined;
      if (drop.fullStack) v?.say({ text: 'Full stack! +500', tone: 'plain' });
      else if (passed) v?.say({ text: passed.own ? 'New best' : `Passed ${isolate(passed.label)}`, tone: 'good' });
      else if (drop.perfect) v?.say({ text: drop.streak > 1 ? `Perfect x${drop.streak}` : 'Perfect', tone: 'good' });
      if (real) {
        sound.current?.placed(rules.level, drop.perfect);
        if (drop.fullStack) sound.current?.fullStack();
      }
    }
    setHud(hudOf(rules));
    if (real && drop.kind === 'miss' && drop.over) finish();
  }, [rules, finish]);

  const start = useCallback(() => {
    rules.reset();
    view.current?.restart(rules);
    view.current?.setCheer(false);
    setResult(null);
    setHud(hudOf(rules));
    setBoardOpen(false);
    boardNow.current = false;
    // Frozen for the run: a line that moved or vanished mid-game (the board refreshing) would be a cheat of a target.
    marksNow.current = marks;
    view.current?.setMarks(marks);
    scoresNow.current.onRunStart();
    setPhase('play');
    sound.current?.start();
    // don't touch / focus the stage, not a button: the start button unmounts here, and with
    // focus left on any other button the next press of Space would press that instead of dropping.
    stage.current?.focus({ preventScroll: true });
  }, [rules, setPhase, marks]);

  /** The one button: start, drop, or play again. */
  const act = useCallback(() => {
    // With the leaderboard up, Space on the scene must not start a game behind it.
    if (boardNow.current) return;
    const now = phaseNow.current;
    if (now === 'demo') start();
    else if (now === 'play') {
      const drop = rules.drop();
      if (drop) show(drop, true);
    } else if (performance.now() - overAt.current > RESULT_LOCK_MS) start();
  }, [rules, show, start]);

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
    const stackView = new StackView(renderer, pen, STACK_SKILLS, css => {
      host.style.background = css;
    });
    view.current = stackView;
    sound.current = new StackSound();
    stackView.restart(rules);
    const pilot = new DemoPilot();

    let width = 0, height = 0;
    const fit = () => {
      const box = host.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      width = box.width;
      height = box.height;
      for (const c of [gl, ink]) {
        c.width = Math.max(1, Math.round(width * ratio));
        c.height = Math.max(1, Math.round(height * ratio));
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
        stackView.rebuild();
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
      // Clamped: after a hidden tab or a slow frame the block must not jump across the tower.
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (document.hidden || dt <= 0) return;
      const demo = phaseNow.current === 'demo';
      // A visitor who asked for less motion gets a still scene behind the start card, not a demo.
      if (!(demo && reducedNow.current)) {
        rules.step(dt);
        if (demo) {
          const drop = pilot.fly(rules);
          if (drop) show(drop, false);
          if (rules.over) {
            rules.reset();
            stackView.restart(rules);
            setHud(hudOf(rules));
          }
        }
        stackView.tick(dt, rules);
      }
      stackView.draw(rules, width, height);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      watcher?.disconnect();
      gl.removeEventListener('webglcontextlost', onLost);
      gl.removeEventListener('webglcontextrestored', onRestored);
      stackView.dispose();
      sound.current?.dispose();
      view.current = null;
      sound.current = null;
    };
  }, [rules, show]);

  // Keys. On a focused button Space and Enter keep their normal meaning.
  useEffect(() => {
    if (!supported) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const onControl = e.target instanceof Element && !!e.target.closest(CONTROLS);
      if (e.code === 'KeyM' && !onControl) {
        toggleRunnerMuted();
        return;
      }
      if (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'ArrowDown') return;
      if (onControl) return;
      e.preventDefault();
      // A held key would drop every block the moment it appears.
      if (!e.repeat) act();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, supported]);

  // Where the keyboard starts: on Play, and on Play again once the result may be dismissed.
  useEffect(() => {
    if (boardOpen) return; // the board took the focus
    if (phase === 'demo') playButton.current?.focus({ preventScroll: true });
    if (phase !== 'over') return;
    const timer = window.setTimeout(() => againButton.current?.focus({ preventScroll: true }), RESULT_LOCK_MS);
    return () => window.clearTimeout(timer);
  }, [phase, boardOpen]);

  const openBoard = () => {
    boardNow.current = true;
    setBoardOpen(true);
  };
  const closeBoard = useCallback(() => {
    boardNow.current = false;
    setBoardOpen(false);
    // After the card is back: to the button that opened the board, where the visitor was.
    window.setTimeout(() => boardButton.current?.focus({ preventScroll: true }), 0);
  }, []);

  // Esc leaves the board, not the whole arcade. Cancelling the key is what keeps the <dialog> open.
  useEffect(() => {
    if (!boardOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      closeBoard();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [boardOpen, closeBoard]);


  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // The result card is dismissed with its own buttons: a tap on the scene behind it is too easy to make by accident.
    if (phaseNow.current === 'over' || (e.target instanceof Element && e.target.closest(`${CONTROLS}, [data-stack-card]`))) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    act();
  };

  const toggleSound = () => {
    toggleRunnerMuted();
    // Back to the stage, or the next Space would flip the sound again.
    if (phaseNow.current === 'play') stage.current?.focus({ preventScroll: true });
  };

  const total = STACK_SKILLS.length;
  const count = hud.collected.filter(Boolean).length;

  if (!supported) {
    return (
      <div className="of-stack of-stack--still">
        <div className="of-stack__card of-stack__card--center">
          <h3 className="of-stack__title">Stack needs WebGL2</h3>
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

  // What the result card says about the board. A signed-out tower is never saved (the server
  // only takes a run that was opened signed in), so it says what the tower would have been.
  const me = scores.leaderboard?.find(r => r.isMe);
  const place = result ? wouldRank(result.level, scores.leaderboard) : null;
  const rankLine = scores.saveError
    ? 'This tower was not saved online.'
    : scores.player
      ? me
        ? `Your best is #${me.rank} on the leaderboard.`
        : 'Your towers go on the leaderboard.'
      : place
        ? `This tower would be #${place}. Sign in before your next game to save it.`
        : 'Sign in before your next game to join the leaderboard.';

  const status =
    phase === 'over' && result
      ? `Game over. ${result.level} ${result.level === 1 ? 'block' : 'blocks'} high, ${result.collected.filter(Boolean).length} of ${total} skills stacked.`
      : phase === 'play'
        ? 'Stack started. Press Space or tap to drop each block.'
        : '';

  return (
    <div
      ref={stage}
      className="of-stack"
      data-phase={phase}
      tabIndex={-1}
      role="group"
      aria-label="Stack, a block stacking game"
      onPointerDown={onPointerDown}
    >
      <canvas ref={glCanvas} className="of-stack__canvas" aria-hidden="true" />
      <canvas ref={inkCanvas} className="of-stack__canvas" aria-hidden="true" />

      <div className="of-stack__hud">
        <div className="of-stack__pill">
          <span className="of-stack__pill-label">Roy&apos;s stack</span>
          <b>{count}/{total}</b>
          <span className="of-stack__pips" aria-hidden="true">
            {STACK_SKILLS.map((s, i) => (
              <i key={s.label} style={tint(s.group)} data-on={hud.collected[i] || undefined} data-first={i > 0 && STACK_SKILLS[i - 1].group !== s.group ? '' : undefined} />
            ))}
          </span>
        </div>
        <div className="of-stack__pill">
          <span className="of-stack__lives" role="img" aria-label={`${hud.lives} of ${LIVES} lives left`}>
            {Array.from({ length: LIVES }, (_, i) => <i key={i} data-on={i < hud.lives || undefined} />)}
          </span>
          <span className="of-stack__score" aria-label={`Score ${hud.score}`}>{String(hud.score).padStart(5, '0')}</span>
          <span className="of-stack__height">{hud.level} high</span>
          <button type="button" className="of-stack__sound" onClick={toggleSound} aria-pressed={!muted} aria-label="Sound">
            <SpeakerIcon off={muted} />
          </button>
        </div>
      </div>

      {phase === 'play' && hud.level === 0 && <p className="of-stack__hint">Press Space or tap when the block is over the tower</p>}

      {phase === 'demo' && !boardOpen && (
        <div className="of-stack__card of-stack__card--intro" data-stack-card="">
          <h3 className="of-stack__title">Stack</h3>
          <p className="of-stack__lead">Build Roy&apos;s tech stack. Literally.</p>
          <p className="of-stack__text">Every block is a skill from this site. Drop it on the tower; whatever hangs over the edge is cut off.</p>
          <div className="of-stack__actions">
            <button ref={playButton} type="button" className="of-btn of-btn--primary" onClick={start}>
              <Play />
              Play
            </button>
            {online && (
              <button ref={boardButton} type="button" className="of-btn" onClick={openBoard}>
                <Trophy />
                Leaderboard
              </button>
            )}
            <span className="of-stack__keys">Space or tap drops a block{best > 0 ? ` · best ${best} high` : ''}</span>
          </div>
        </div>
      )}

      {boardOpen && <StackBoard scores={scores} onClose={closeBoard} />}

      {phase === 'over' && result && !boardOpen && (
        <div className="of-stack__card of-stack__card--over" data-stack-card="" role="group" aria-labelledby="of-stack-result">
          <h3 className="of-stack__title" id="of-stack-result">
            {result.level} {result.level === 1 ? 'block' : 'blocks'} high.
            {result.newBest && <span className="of-stack__badge">New best</span>}
          </h3>
          <p className="of-stack__text">
            Score {result.score} · {result.perfects} perfect {result.perfects === 1 ? 'drop' : 'drops'} · best streak {result.bestStreak}
            {!result.newBest && best > 0 ? ` · your best ${best} high` : ''}
          </p>
          {online && (
            <p className="of-stack__rank">
              <span>{rankLine}</span>
              <button ref={boardButton} type="button" className="of-board__link" onClick={openBoard}>
                <Trophy />
                Leaderboard
              </button>
            </p>
          )}
          <p className="of-stack__count">
            {result.collected.filter(Boolean).length} of {total} skills stacked
          </p>
          {/* Every skill, stacked or not: whoever loses early still sees the whole toolbox. */}
          <ul className="of-stack__skills">
            {STACK_SKILLS.map((s, i) => (
              <li key={s.label} style={tint(s.group)} data-on={result.collected[i] || undefined}>
                {s.label}
                {!result.collected[i] && <span className="opt-sr"> (not stacked)</span>}
              </li>
            ))}
          </ul>
          <p className="of-stack__legend">
            {STACK_GROUPS.map((name, group) => (
              <span key={name} style={tint(group)}>{name}</span>
            ))}
          </p>
          <div className="of-stack__actions">
            <a className="of-btn of-btn--primary" href={bio.resume.href} download={bio.resume.fileName}>
              <Download />
              Download resume
            </a>
            <button type="button" className="of-btn" onClick={onSeeWork}>
              See the work
              <ArrowRight />
            </button>
            <button ref={againButton} type="button" className="of-btn" onClick={start}>
              <Play />
              Play again
            </button>
          </div>
        </div>
      )}

      <p className="opt-sr" role="status">{status}</p>
    </div>
  );
}
