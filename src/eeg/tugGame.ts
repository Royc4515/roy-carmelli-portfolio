/**
 * The browser stand-in for EEG Tug of War (github.com/yehogits/EEGgames): a button takes the
 * place of the headset. Pure functions over an immutable state, so the rules are testable
 * without a DOM, a clock or a random source (the caller passes `rand`).
 *
 * The real game reads a focus index from EEG four times a second; here holding the button
 * raises "focus" and releasing it lets focus fall. Mashing the button plays the part of the
 * muscle noise (squinting, talking) the real game learned to detect: the rope freezes.
 */

export const TUG = {
  /** Fixed simulation step. Matches the scale of the real game's 0.25 s windows without
   *  looking choppy, and keeps every run of the same inputs identical. */
  stepMs: 50,
  roundMs: 30_000,
  /** The force scale, 0..3, as in the real game, where the player's force is the focus
   *  index clipped to 3 (in rest-baseline SDs). */
  maxForce: 3,
  /** Where holding pulls focus. Just under the 3 clamp, so holding feels strong but the bar
   *  never pins at full, and the noise still shows. */
  holdTarget: 2.7,
  /** Per second. ~1.25 s time constant: focus builds up, it does not switch on. */
  holdRate: 0.8,
  holdNoise: 0.06,
  /** Faster than the rise: attention slips quicker than it builds. */
  releaseRate: 1.1,
  releaseNoise: 0.04,
  /** The robot's pull: a steady force plus a slow wobble (period 2π x 0.8 s, about 5 s) so the
   *  rope never moves at one speed. Like the real game, it gets stronger with every round won,
   *  over 10 levels. Levels 1 to 9 climb in even steps: level 1 loses to a steady hold in a few
   *  seconds, level 9 only to a hold that lasts the whole round (it is won at the bell). Level 10
   *  pulls with the full force scale, more than a held button reaches (`holdTarget`), so it is
   *  unwinnable, as the real game's top level is. */
  levels: 10,
  cpuStart: 1.0,
  cpuPerLevel: 0.17,
  cpuSwing: 0.3,
  cpuPeriodMs: 800,
  /** Rope speed per unit of force difference per second. Twice the real game's 0.07, because a
   *  30 s browser round has to resolve sooner than a 60 s EEG round. */
  ropeGain: 0.14,
  /** Mashing is the browser stand-in for squinting or talking: 5 presses in 1.5 s is faster
   *  than anyone holds and releases on purpose, so only mashing reaches it. */
  mashPresses: 5,
  mashWindowMs: 1500,
  /** How long the rope stays frozen: long enough to notice, short enough not to lose a round. */
  freezeMs: 2500,
  /** Each recent press fills a fifth of the face-tension meter, so the 5th press fills it. */
  tensionPerPress: 0.2,
  /** Pulling animation: the real game's 260 ms, rounded to read calmer in a small arena. */
  frameMs: 300,
} as const;

export type Phase = 'ready' | 'playing' | 'won' | 'lost';

/** The robot's steady pull at a level (1..TUG.levels). */
export const cpuBase = (level: number): number =>
  level >= TUG.levels ? TUG.maxForce : TUG.cpuStart + (level - 1) * TUG.cpuPerLevel;

export interface TugState {
  phase: Phase;
  /** Game clock in ms since the round started; runs while frozen (the robot keeps pulling). */
  clock: number;
  /** Round timer; stops while frozen, like the real game's timer during an artifact window. */
  timeLeftMs: number;
  focus: number;
  cpu: number;
  /** -1..1: +1 is a win for the player (Pixel Roy, on the right). */
  rope: number;
  holding: boolean;
  /** Clock times of recent presses, oldest first, at most `mashWindowMs` old. */
  presses: readonly number[];
  /** Clock time the freeze ends, or null when not frozen. */
  frozenUntil: number | null;
  /** True once any round has frozen: the page then points at the real game's fix. */
  everFroze: boolean;
  /** 1..TUG.levels: the robot's strength. */
  level: number;
}

export function createState(everFroze = false, level = 1): TugState {
  return {
    phase: 'ready',
    clock: 0,
    timeLeftMs: TUG.roundMs,
    focus: 0,
    cpu: cpuBase(level),
    rope: 0,
    holding: false,
    presses: [],
    frozenUntil: null,
    everFroze,
    level,
  };
}

/** True after losing at the top level, which no held button can win: the next round starts over. */
export const isTopLoss = (state: TugState): boolean => state.phase === 'lost' && state.level >= TUG.levels;

/** A win sends the robot up a level; a loss replays the same level, except at the top, which starts over. */
export function nextLevel(state: TugState): number {
  if (isTopLoss(state)) return 1;
  return state.phase === 'won' ? Math.min(TUG.levels, state.level + 1) : state.level;
}

export function startRound(state: TugState): TugState {
  return { ...createState(state.everFroze, nextLevel(state)), phase: 'playing' };
}

export const isFrozen = (state: TugState): boolean =>
  state.frozenUntil !== null && state.clock < state.frozenUntil;

const recent = (presses: readonly number[], clock: number) =>
  presses.filter(at => clock - at < TUG.mashWindowMs);

/** The button goes down. Outside a round it does nothing: the caller starts the round instead. */
export function press(state: TugState): TugState {
  if (state.phase !== 'playing' || state.holding) return state;
  const presses = [...recent(state.presses, state.clock), state.clock];
  if (!isFrozen(state) && presses.length >= TUG.mashPresses) {
    // don't touch / the window is cleared on a freeze, or the presses that caused it would
    // freeze the rope again the moment it thaws.
    return { ...state, holding: true, presses: [], frozenUntil: state.clock + TUG.freezeMs, everFroze: true };
  }
  return { ...state, holding: true, presses };
}

export function release(state: TugState): TugState {
  return state.holding ? { ...state, holding: false } : state;
}

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

/** Symmetric noise in [-amp, amp] from a 0..1 random source. */
const noise = (amp: number, rand: () => number) => (rand() * 2 - 1) * amp;

/** One fixed step of `dtMs` (normally TUG.stepMs). */
export function step(state: TugState, dtMs: number, rand: () => number = Math.random): TugState {
  if (state.phase !== 'playing') return state;
  const dt = dtMs / 1000;
  const clock = state.clock + dtMs;
  const frozen = isFrozen(state);

  // A tense face is not focus: while frozen, holding counts for nothing and focus drains.
  const pulling = state.holding && !frozen;
  const focus = clamp(
    pulling
      ? state.focus + (TUG.holdTarget - state.focus) * TUG.holdRate * dt + noise(TUG.holdNoise, rand)
      : state.focus + (0 - state.focus) * TUG.releaseRate * dt + noise(TUG.releaseNoise, rand),
    0,
    TUG.maxForce,
  );
  const cpu = cpuBase(state.level) + TUG.cpuSwing * Math.sin(clock / TUG.cpuPeriodMs);

  // Rope and timer stop while frozen, exactly as in the real game's artifact windows.
  const rope = frozen ? state.rope : clamp(state.rope + TUG.ropeGain * (focus - cpu) * dt, -1, 1);
  const timeLeftMs = frozen ? state.timeLeftMs : Math.max(0, state.timeLeftMs - dtMs);
  const frozenUntil = state.frozenUntil !== null && clock < state.frozenUntil ? state.frozenUntil : null;

  return {
    ...state,
    clock,
    focus,
    cpu,
    rope,
    timeLeftMs,
    frozenUntil,
    presses: recent(state.presses, clock),
    phase: resolve(rope, timeLeftMs),
  };
}

/**
 * Who has won, if anyone: the rope at either end ends the round at once; at the bell, whoever
 * has the rope on their side wins. An exact tie goes to the robot: you have to out-pull it.
 */
export function resolve(rope: number, timeLeftMs: number): Phase {
  if (rope >= 1) return 'won';
  if (rope <= -1) return 'lost';
  if (timeLeftMs <= 0) return rope > 0 ? 'won' : 'lost';
  return 'playing';
}

/** 0..1 for the face-tension meter: full while frozen, else a fifth per recent press. */
export function tension(state: TugState): number {
  if (isFrozen(state)) return 1;
  return Math.min(1, recent(state.presses, state.clock).length * TUG.tensionPerPress);
}

export type Banner = 'Ready?' | 'Relax your face' | 'You win!' | 'The robot wins';

export function banner(state: TugState): Banner | null {
  if (state.phase === 'ready') return 'Ready?';
  if (state.phase === 'won') return 'You win!';
  if (state.phase === 'lost') return 'The robot wins';
  return isFrozen(state) ? 'Relax your face' : null;
}

export type RoyPose = 'roy-pull-1' | 'roy-pull-2' | 'roy-win-1' | 'roy-down';
export type RobotPose = 'robot-pull-1' | 'robot-pull-2' | 'robot-win' | 'robot-lose';

/** The two sprites for a state: alternating pull frames in play, held still while frozen. */
export function poses(state: TugState): { roy: RoyPose; robot: RobotPose } {
  if (state.phase === 'won') return { roy: 'roy-win-1', robot: 'robot-lose' };
  if (state.phase === 'lost') return { roy: 'roy-down', robot: 'robot-win' };
  const moving = state.phase === 'playing' && !isFrozen(state);
  const second = moving && Math.floor(state.clock / TUG.frameMs) % 2 === 1;
  return second ? { roy: 'roy-pull-2', robot: 'robot-pull-2' } : { roy: 'roy-pull-1', robot: 'robot-pull-1' };
}
