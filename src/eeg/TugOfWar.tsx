import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { ARENA, SPRITES, type SpriteInfo } from './content';
import {
  TUG,
  banner,
  createState,
  isFrozen,
  isTopLoss,
  poses,
  press,
  release,
  startRound,
  step,
  tension,
  type TugState,
} from './tugGame';

const pct = (value: number, of: number) => `${(value / of) * 100}%`;

/** Rope hand of a sprite whose feet are at `footX`; `mirror` for Pixel Roy, who faces left. */
export function handOf(info: SpriteInfo, footX: number, mirror: boolean): { x: number; y: number } {
  const dx = (info.hand[0] - info.anchor) * info.size;
  return { x: mirror ? footX - dx : footX + dx, y: ARENA.ground - (info.h - info.hand[1]) * info.size };
}

/** All of a character's poses stay in the DOM (only one shown), so a pose change never waits on a download. */
export function Actor({ names, active, footX, mirror }: { names: readonly (keyof typeof SPRITES)[]; active: string; footX: number; mirror: boolean }) {
  return (
    <>
      {names.map(name => {
        const s = SPRITES[name];
        const left = footX - (mirror ? s.w - s.anchor : s.anchor) * s.size;
        return (
          <img
            key={name}
            className="eeg-sprite"
            data-mirror={mirror ? '' : undefined}
            data-active={name === active ? '' : undefined}
            src={s.file}
            width={s.w}
            height={s.h}
            alt=""
            draggable={false}
            style={{
              left: pct(left, ARENA.w),
              bottom: pct(ARENA.h - ARENA.ground, ARENA.h),
              width: pct(s.w * s.size, ARENA.w),
            }}
          />
        );
      })}
    </>
  );
}

/** How long after a round ends a press is ignored (see `endedAt`). */
const RESTART_LOCK_MS = 700;
/** A start cancelled by a scroll within this long was a swipe (see `startedFrom`). */
const SWIPE_MS = 600;

function ForceMeter({ label, value, side }: { label: string; value: number; side: 'robot' | 'you' }) {
  const shown = Math.round(value * 10) / 10;
  return (
    <div className="eeg-force" data-side={side}>
      <span className="eeg-force__label" id={`eeg-force-${side}`}>{label}</span>
      <div
        className="eeg-bar"
        role="meter"
        aria-labelledby={`eeg-force-${side}`}
        aria-valuemin={0}
        aria-valuemax={TUG.maxForce}
        aria-valuenow={shown}
        aria-valuetext={`${shown.toFixed(1)} of ${TUG.maxForce}`}
      >
        <span className="eeg-bar__fill" style={{ width: pct(value, TUG.maxForce) }} />
      </div>
    </div>
  );
}

const ROY_POSES = ['roy-pull-1', 'roy-pull-2', 'roy-win-1', 'roy-down'] as const;
const ROBOT_POSES = ['robot-pull-1', 'robot-pull-2', 'robot-win', 'robot-lose'] as const;

/**
 * The browser version of the game: a held button stands in for the headset. The rules live in
 * tugGame.ts; this component runs the fixed-step loop and draws the state.
 * `onFreeze` fires once, the first time mashing freezes the rope, so the page can point at
 * the real game's fix for the same problem.
 */
export function TugOfWar({ onFreeze }: { onFreeze?: () => void }) {
  const [state, setState] = useState<TugState>(createState);
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
  const playing = state.phase === 'playing';

  useEffect(() => {
    const onVisibility = () => {
      const shown = document.visibilityState !== 'hidden';
      setVisible(shown);
      // A pointerup that happens in another tab never arrives: let go on the way out.
      if (!shown) setState(release);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // A fixed 50 ms step, not the frame time: the same inputs always play out the same way.
  // Paused while the tab is hidden, so a round never runs out unseen.
  useEffect(() => {
    if (!playing || !visible) return;
    const timer = window.setInterval(() => setState(s => step(s, TUG.stepMs)), TUG.stepMs);
    return () => window.clearInterval(timer);
  }, [playing, visible]);

  useEffect(() => {
    if (state.everFroze) onFreeze?.();
  }, [state.everFroze, onFreeze]);

  // When the last round ended (wall clock): a press in the next moment is the same finger still
  // pulling, and restarting on it would wipe "You win!" before it can be read.
  const endedAt = useRef(0);
  useEffect(() => {
    if (state.phase === 'won' || state.phase === 'lost') endedAt.current = performance.now();
  }, [state.phase]);

  // The state before a round this pointer just started: a touch that turns into a page scroll
  // (pointercancel soon after) was a swipe past the game, not a start, and puts it back.
  const startedFrom = useRef<{ at: number; state: TugState } | null>(null);

  const down = () =>
    setState(s => {
      if (s.phase === 'playing') return press(s);
      if (s.phase !== 'ready' && performance.now() - endedAt.current < RESTART_LOCK_MS) return s;
      startedFrom.current = { at: performance.now(), state: s };
      // The finger that starts the round is already holding: it counts from the first step. It is
      // not a press, though: counted as one it flashed the face-tension meter at every start.
      return { ...startRound(s), holding: true };
    });
  const up = () => {
    startedFrom.current = null;
    setState(release);
  };
  const onPointerCancel = () => {
    const from = startedFrom.current;
    startedFrom.current = null;
    if (from && performance.now() - from.at < SWIPE_MS) setState(from.state);
    else setState(release);
  };
  // A click with no pointer or keys behind it (screen readers' browse mode, voice and switch
  // control) cannot hold: it starts a round already holding, then toggles the hold.
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail !== 0) return;
    if (state.phase === 'playing' && state.holding) up();
    else down();
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    down();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    // don't touch / stops the button's own click (Enter on keydown, Space on keyup) and the
    // page scroll on Space; holding a key repeats keydown, which must not count as presses.
    e.preventDefault();
    if (!e.repeat) down();
  };
  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    up();
  };

  const frozen = isFrozen(state);
  const shownBanner = banner(state);
  const { roy, robot } = poses(state);
  const robotHand = handOf(SPRITES[robot], ARENA.robotX, false);
  const royHand = handOf(SPRITES[roy], ARENA.royX, true);
  const flagX = (robotHand.x + royHand.x) / 2;
  const flagY = (robotHand.y + royHand.y) / 2;
  const seconds = Math.ceil(state.timeLeftMs / 1000);
  const faceTension = tension(state);
  const label = playing
    ? 'Hold to focus'
    : state.phase === 'ready'
      ? 'Start'
      : state.phase === 'won' && state.level < TUG.levels
        ? 'Next level'
        : isTopLoss(state)
          ? 'Start over'
          : 'Play again';
  // The level being (or just) played; "Next level" on the button says what comes after a win.
  const shownLevel = state.level;

  return (
    <div className="eeg-game" data-phase={state.phase} data-frozen={frozen ? '' : undefined}>
      <div className="eeg-hud">
        {/* The robot only pulls once the round is on; a full bar before Start read as a head start. */}
        <ForceMeter label="Robot" value={state.phase === 'ready' ? 0 : state.cpu} side="robot" />
        <div className="eeg-timer">
          <p>
            <span className="opt-sr">Time left: </span>
            {`0:${String(seconds).padStart(2, '0')}`}
          </p>
          <p className="eeg-level">
            Level {shownLevel}
            <span className="opt-sr"> of {TUG.levels}</span>
          </p>
        </div>
        <ForceMeter label="Your focus" value={state.focus} side="you" />
      </div>

      <div className="eeg-arena" style={{ aspectRatio: `${ARENA.w} / ${ARENA.h}` }}>
        <div className="eeg-forest" style={{ height: pct(ARENA.forestH, ARENA.h) }} aria-hidden="true" />
        <span className="eeg-mark" style={{ left: pct(ARENA.center, ARENA.w), bottom: pct(ARENA.h - ARENA.ground - 4, ARENA.h) }} aria-hidden="true" />
        {/* The whole line-up slides with the rope, as in the real game. */}
        <div
          className="eeg-lineup"
          style={{ transform: `translateX(${(state.rope * ARENA.shift / ARENA.w) * 100}%)` }}
          aria-hidden="true"
        >
          <svg className="eeg-rope" viewBox={`0 0 ${ARENA.w} ${ARENA.h}`} preserveAspectRatio="none">
            <line x1={robotHand.x} y1={robotHand.y} x2={royHand.x} y2={royHand.y} />
            <rect className="eeg-flag__pole" x={flagX - 1} y={flagY - 1} width={2} height={12} />
            <rect className="eeg-flag" x={flagX - 1} y={flagY - 1} width={2} height={4} />
            <rect className="eeg-flag" x={flagX - 2} y={flagY + 9} width={4} height={2} />
          </svg>
          <Actor names={ROBOT_POSES} active={robot} footX={ARENA.robotX} mirror={false} />
          <Actor names={ROY_POSES} active={roy} footX={ARENA.royX} mirror />
        </div>
        {shownBanner && <p className="eeg-banner" aria-hidden="true">{shownBanner}</p>}
      </div>
      <p className="opt-sr" role="status" aria-live="polite">{shownBanner ?? ''}</p>

      <div className="eeg-controls">
        <button
          type="button"
          className="of-btn of-btn--primary eeg-hold"
          data-holding={state.holding ? '' : undefined}
          onPointerDown={onPointerDown}
          onPointerUp={up}
          onPointerLeave={up}
          onPointerCancel={onPointerCancel}
          onClick={onClick}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onBlur={up}
          onContextMenu={e => e.preventDefault()}
        >
          {label}
        </button>
        <div className="eeg-tension">
          <span className="eeg-force__label" id="eeg-tension">Face tension</span>
          <div
            className="eeg-bar eeg-bar--small"
            role="meter"
            aria-labelledby="eeg-tension"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(faceTension * 100)}
            aria-valuetext={`${Math.round(faceTension * 100)}%`}
          >
            <span className="eeg-bar__fill" style={{ width: pct(faceTension, 1) }} />
          </div>
        </div>
      </div>
      {isTopLoss(state) && (
        <p className="eeg-hint eeg-top-note">
          Level {TUG.levels} out-pulls any held button, as the real game's top level does. Start over from level 1.
        </p>
      )}
      {/* Both hints are in the page; CSS shows the one for the device in hand (no Space key on a phone). */}
      <p className="eeg-hint">
        <span className="eeg-hint--keys">Hold the button, or Space, to focus.</span>
        <span className="eeg-hint--touch">Hold the button to focus.</span> Let go and your focus drops. Tap fast and the game
        reads it as a tense face: the rope freezes, just like in the real game.
      </p>
    </div>
  );
}
