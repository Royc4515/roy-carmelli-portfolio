import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { GameEngine } from './GameEngine';
import { GameAudio } from './audio/GameAudio';
import { CANVAS_CONFIG } from './config';
import type { GameCue } from './types';
import Scoreboard from './Scoreboard';
import SoundToggle from '../SoundToggle';
import { useRunnerScores } from '../../hooks/useRunnerScores';
import { isRunnerMuted, subscribeRunnerMuted, toggleRunnerMuted } from '../../lib/runnerSound';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import PixelIcon from '../PixelIcon';
import './MiniGame.css';
import { opsTrack } from '../../lib/opsTrack';

interface MiniGameProps {
  onQuit?: () => void;
  /**
   * When true, render on-screen touch controls: SLIDE and JUMP keys plus Quit and a
   * fullscreen toggle, in rails beside the canvas (landscape) or bars above and below it
   * (portrait), never over it. Tapping the canvas starts/restarts the game but never jumps
   * mid-play (jumping is via the key), so there are no accidental jumps. Set on touch devices.
   */
  showTouchControls?: boolean;
}

// Best-effort native Fullscreen API (standard + WebKit). iPhone Safari has neither for
// arbitrary elements, so the wrapper also gets a CSS fixed-overlay fallback.
function requestFs(el: HTMLElement): void {
  const fn =
    el.requestFullscreen ??
    (el as unknown as { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen;
  try {
    const result = fn?.call(el) as Promise<void> | undefined;
    result?.catch?.(() => {});
  } catch {
    /* ignore */
  }
}
function exitFs(): void {
  const fn =
    document.exitFullscreen ??
    (document as unknown as { webkitExitFullscreen?: () => Promise<void> }).webkitExitFullscreen;
  try {
    const result = fn?.call(document) as Promise<void> | undefined;
    result?.catch?.(() => {});
  } catch {
    /* ignore */
  }
}
function fsElement(): Element | null {
  return (
    document.fullscreenElement ??
    (document as unknown as { webkitFullscreenElement?: Element | null }).webkitFullscreenElement ??
    null
  );
}

/** Opens the leaderboard from outside the game (Hero's desktop controls row). */
export const SCOREBOARD_EVENT = 'runner:scores';

/** Keys the game reads from anywhere on the page. */
const JUMP_KEYS = new Set(['Space', 'KeyW', 'ArrowUp']);
const SLIDE_KEYS = new Set(['KeyS', 'ArrowDown']);
const MUTE_KEY = 'KeyM';
/**
 * Events browsers accept as the user gesture that may start audio. Touchstart and pointerdown
 * (what starts a run and presses JUMP on touch screens) are not among them on iOS.
 */
const UNLOCK_EVENTS = ['keydown', 'click', 'touchend', 'pointerup'] as const;

/** Space pressed on a focused control belongs to that control (it activates it), not the game. */
function isControl(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('button, a[href], input, select, textarea, [role="button"]') !== null
  );
}

/** Typing an M into a text field is not a request to mute. */
function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, textarea, select') !== null)
  );
}

/** Each engine cue is a sound effect; a run's start and end also start and stop the music. */
function playCue(audio: GameAudio, cue: GameCue, pitch?: number): void {
  if (pitch === undefined) audio.play(cue);
  else audio.play(cue, pitch);
  if (cue === 'start') {
    audio.startMusic();
    opsTrack('game_start');
  }
  else if (cue === 'crash') audio.stopMusic();
}

/** A click that trails a handled pointer press by less than this is the same tap. */
const TAP_CLICK_WINDOW_MS = 600;

/**
 * Handlers for a game key (JUMP / SLIDE). Acting on `pointerdown` makes the key instant
 * (a runner can't wait for the finger to lift); acting on `click` as well makes Enter,
 * Space and assistive tech work. The click that ends a pointer press already handled is
 * ignored, so one tap acts once.
 *
 * While a finger or button is down the key carries `data-pressed`, which MiniGame.css draws
 * as the full press: touch browsers apply `:active` late or not at all once pointerdown is
 * handled, and a key that doesn't visibly go down feels dead.
 */
function useKeyPress(action: () => void) {
  const press = useRef({ handled: false, releasedAt: Number.NEGATIVE_INFINITY });
  const release = (e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.removeAttribute('data-pressed');
  };
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setAttribute('data-pressed', '');
      press.current.handled = true;
      action();
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      release(e);
      press.current.releasedAt = performance.now();
    },
    onPointerLeave: release,
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => {
      release(e);
      press.current.handled = false;
    },
    onClick: (e: ReactMouseEvent<HTMLElement>) => {
      e.stopPropagation();
      const { handled, releasedAt } = press.current;
      press.current.handled = false;
      if (handled && performance.now() - releasedAt < TAP_CLICK_WINDOW_MS) return;
      action();
    },
  };
}

/**
 * Roy Runner: the canvas game plus, on touch screens, its controls. The engine
 * (GameEngine and friends) owns the canvas; this component only mounts it, forwards
 * input and draws the chrome with the design system (Button, PixelIcon, `px-frame`).
 */
export default function MiniGame({ onQuit, showTouchControls = false }: MiniGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const scores = useRunnerScores();
  const [boardOpen, setBoardOpen] = useState(false);
  const boardOpener = useRef<HTMLElement | null>(null);
  const scoresRef = useRef(scores);
  scoresRef.current = scores;

  // Keep latest props in refs so the engine effect closure stays stable.
  const onQuitRef = useRef(onQuit);
  useEffect(() => { onQuitRef.current = onQuit; }, [onQuit]);
  const touchRef = useRef(showTouchControls);
  useEffect(() => { touchRef.current = showTouchControls; }, [showTouchControls]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;

    const audio = new GameAudio(isRunnerMuted());
    audio.setHidden(document.visibilityState === 'hidden');
    const unsubscribeMuted = subscribeRunnerMuted(() => audio.setMuted(isRunnerMuted()));
    const onVisibility = () => audio.setHidden(document.visibilityState === 'hidden');
    const unlockAudio = () => audio.unlock();

    const engine = new GameEngine(ctx, {
      onRunStart: () => scoresRef.current.onRunStart(),
      onGameOver: score => scoresRef.current.onGameOver(score),
      onCue: (cue, pitch) => playCue(audio, cue, pitch),
    });
    engine.setBest(scoresRef.current.best);
    engineRef.current = engine;

    // Loading can outlast the game (a quick Quit or Esc): only start a game still on screen,
    // or its rAF loop would run on with nothing to stop it.
    let alive = true;
    engine.init().then(() => {
      if (alive) engine.start();
    });

    const onKey = (e: KeyboardEvent) => {
      // Ctrl/Cmd/Alt combinations are the browser's (Ctrl+S saves, Alt+ArrowUp...), not moves.
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (JUMP_KEYS.has(e.code)) {
        if (e.code === 'Space' && isControl(e.target)) return;
        e.preventDefault();
        // A held key repeats: the engine lets a repeat hop again on the ground, never double jump.
        engine.handleInput(e.repeat);
      } else if (SLIDE_KEYS.has(e.code)) {
        e.preventDefault();
        engine.handleSlide(e.repeat);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onQuitRef.current?.();
      } else if (e.code === MUTE_KEY && !e.repeat && !isTextField(e.target)) {
        toggleRunnerMuted();
      }
    };
    // Desktop mouse: full input (start / jump / restart).
    const onClick = () => { if (!touchRef.current) engine.handleInput(); };
    // Touch: a tap starts/restarts the game but does NOT jump mid-play (key only).
    // preventDefault still suppresses double-tap zoom and page scroll.
    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      if (!touchRef.current) { engine.handleInput(); return; }
      if (engine.isAwaitingStart()) engine.handleInput();
    };

    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisibility);
    for (const type of UNLOCK_EVENTS) document.addEventListener(type, unlockAudio, true);
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });

    return () => {
      alive = false;
      engine.stop();
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      for (const type of UNLOCK_EVENTS) document.removeEventListener(type, unlockAudio, true);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('touchstart', onTouchStart);
      unsubscribeMuted();
      audio.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setBest(scores.best);
  }, [scores.best]);

  const boardAvailable = scores.status !== 'offline';
  const openBoard = () => {
    if (!boardAvailable) return;
    boardOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setBoardOpen(true);
  };
  const closeBoard = () => {
    setBoardOpen(false);
    boardOpener.current?.focus();
    boardOpener.current = null;
  };
  const openBoardRef = useRef(openBoard);
  openBoardRef.current = openBoard;
  useEffect(() => {
    const onOpen = () => openBoardRef.current();
    window.addEventListener(SCOREBOARD_EVENT, onOpen);
    return () => window.removeEventListener(SCOREBOARD_EVENT, onOpen);
  }, []);

  const board = boardOpen && <Scoreboard scores={scores} onClose={closeBoard} />;

  // Sync local state when the user leaves native fullscreen via a system gesture (or Esc).
  useEffect(() => {
    const onChange = () => { if (!fsElement()) setIsFullscreen(false); };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  // Leaving the game (Esc, Quit, unmount) also leaves native fullscreen.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    return () => {
      if (wrapper && fsElement() === wrapper) exitFs();
    };
  }, [showTouchControls]);

  const slideKey = useKeyPress(() => engineRef.current?.handleSlide());
  const jumpKey = useKeyPress(() => engineRef.current?.handleInput());

  const toggleFullscreen = () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      if (fsElement()) exitFs();
    } else {
      setIsFullscreen(true);
      if (wrapperRef.current) requestFs(wrapperRef.current);
    }
  };

  const quit = () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      if (fsElement()) exitFs();
    }
    onQuitRef.current?.();
  };

  const canvasEl = (
    <canvas
      ref={canvasRef}
      width={CANVAS_CONFIG.width}
      height={CANVAS_CONFIG.height}
      role="img"
      aria-label="Roy Runner mini-game"
      className={cx('minigame__canvas pixelated px-frame', !showTouchControls && 'px-drop-sm')}
    />
  );

  // Desktop: a screen box that fits the canvas into the room Hero leaves it (MiniGame.css).
  if (!showTouchControls) {
    return (
      <div className="minigame-desk">
        {canvasEl}
        {board}
      </div>
    );
  }

  // Quit and fullscreen act on click (a real activation: browsers only grant fullscreen
  // after the finger lifts); the game keys act on pointerdown, see useKeyPress.
  return (
    <div ref={wrapperRef} className={cx('minigame px-dots', isFullscreen && 'minigame--fullscreen')}>
      <div className="minigame__layout">
        {onQuit && (
          <Button variant="icon" aria-label="Quit game" className="minigame__quit" onClick={quit}>
            <PixelIcon name="close" size={24} />
          </Button>
        )}
        <Button
          variant="icon"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="minigame__fs"
          onClick={toggleFullscreen}
        >
          <PixelIcon name={isFullscreen ? 'fullscreen-exit' : 'fullscreen'} size={24} />
        </Button>

        {boardAvailable && (
          <Button variant="icon" aria-label="Leaderboard" className="minigame__scores" onClick={openBoard}>
            <PixelIcon name="trophy" size={24} />
          </Button>
        )}
        <SoundToggle iconOnly className="minigame__sound" />

        <div className="minigame__screen">{canvasEl}</div>

        <Button
          variant="secondary"
          className="minigame__key minigame__slide"
          leadingIcon={<PixelIcon name="arrow-down" size={24} />}
          {...slideKey}
        >
          Slide
        </Button>
        <Button
          className="minigame__key minigame__jump"
          leadingIcon={<PixelIcon name="arrow-up" size={24} />}
          {...jumpKey}
        >
          Jump
        </Button>
      </div>
      {board}
    </div>
  );
}
