import { describe, it, expect } from 'vitest';
import {
  TUG,
  banner,
  cpuBase,
  isTopLoss,
  createState,
  isFrozen,
  poses,
  press,
  release,
  resolve,
  startRound,
  step,
  tension,
  type TugState,
} from './tugGame';

/** No noise: rand() = 0.5 maps to exactly 0 in noise(). */
const still = () => 0.5;

const playing = (over: Partial<TugState> = {}): TugState => ({ ...startRound(createState()), ...over });

/** Runs `ms` of fixed steps. */
function run(state: TugState, ms: number): TugState {
  let s = state;
  for (let t = 0; t < ms; t += TUG.stepMs) s = step(s, TUG.stepMs, still);
  return s;
}

/** Presses and releases `n` times, one step apart. */
function mash(state: TugState, n: number): TugState {
  let s = state;
  for (let i = 0; i < n; i++) s = step(release(press(s)), TUG.stepMs, still);
  return s;
}

describe('rope', () => {
  it('moves toward the player when focus beats the robot', () => {
    const next = step(playing({ focus: 2.8, holding: true }), TUG.stepMs, still);
    expect(next.focus).toBeGreaterThan(next.cpu);
    expect(next.rope).toBeGreaterThan(0);
  });

  it('moves toward the robot when focus is below its pull', () => {
    const next = step(playing({ focus: 0 }), TUG.stepMs, still);
    expect(next.rope).toBeLessThan(0);
  });

  it('builds focus while holding and lets it fall after release, within 0..3', () => {
    const held = run(press(playing()), 3000);
    expect(held.focus).toBeGreaterThan(2);
    expect(held.focus).toBeLessThanOrEqual(TUG.maxForce);
    const dropped = run(release(held), 3000);
    expect(dropped.focus).toBeLessThan(held.focus / 2);
    expect(dropped.focus).toBeGreaterThanOrEqual(0);
  });

  it('never leaves -1..1 and focus never leaves 0..3, even with extreme noise', () => {
    let s = press(playing({ rope: 0.99, focus: 2.99 }));
    for (let i = 0; i < 20; i++) s = step(s, TUG.stepMs, () => 1);
    expect(s.rope).toBeLessThanOrEqual(1);
    expect(s.focus).toBeLessThanOrEqual(TUG.maxForce);
    let low = playing({ rope: -0.99, focus: 0.01 });
    for (let i = 0; i < 20; i++) low = step(low, TUG.stepMs, () => 0);
    expect(low.rope).toBeGreaterThanOrEqual(-1);
    expect(low.focus).toBeGreaterThanOrEqual(0);
  });

  it('does nothing outside a round', () => {
    const ready = createState();
    expect(step(ready, TUG.stepMs, still)).toBe(ready);
    expect(press(ready)).toBe(ready);
  });
});

describe('muscle-noise freeze (mashing the button)', () => {
  it('freezes at the 5th press within 1.5 s, not before', () => {
    const four = mash(playing(), TUG.mashPresses - 1);
    expect(isFrozen(four)).toBe(false);
    expect(tension(four)).toBeCloseTo(0.8);
    const five = press(four);
    expect(isFrozen(five)).toBe(true);
    expect(five.everFroze).toBe(true);
    expect(tension(five)).toBe(1);
    expect(banner(five)).toBe('Relax your face');
  });

  it('does not freeze when the presses are spread out', () => {
    let s = playing();
    for (let i = 0; i < 8; i++) s = run(release(press(s)), 400);
    expect(s.everFroze).toBe(false);
  });

  it('stops the rope and the timer, drains focus, and thaws after 2.5 s', () => {
    const frozen = press(mash(playing({ focus: 2, rope: 0.3 }), TUG.mashPresses - 1));
    const during = run(frozen, TUG.freezeMs - TUG.stepMs);
    expect(during.rope).toBe(frozen.rope);
    expect(during.timeLeftMs).toBe(frozen.timeLeftMs);
    expect(during.focus).toBeLessThan(frozen.focus);
    expect(isFrozen(during)).toBe(true);
    const after = run(during, 2 * TUG.stepMs);
    expect(isFrozen(after)).toBe(false);
    expect(banner(after)).toBeNull();
    expect(after.timeLeftMs).toBeLessThan(frozen.timeLeftMs);
  });

  it('keeps the robot wobbling while frozen (its clock runs)', () => {
    const frozen = press(mash(playing(), TUG.mashPresses - 1));
    expect(run(frozen, 1000).clock).toBe(frozen.clock + 1000);
  });
});

describe('round end', () => {
  it('is a win when the rope reaches +1 and a loss at -1', () => {
    expect(step(playing({ rope: 0.9999, focus: 3, holding: true }), TUG.stepMs, still).phase).toBe('won');
    expect(step(playing({ rope: -0.9999, focus: 0 }), TUG.stepMs, still).phase).toBe('lost');
  });

  it('goes to whoever has the rope on their side at the bell', () => {
    expect(resolve(0.2, 0)).toBe('won');
    expect(resolve(-0.2, 0)).toBe('lost');
    expect(resolve(0, 0)).toBe('lost');
    expect(resolve(0.2, 1)).toBe('playing');
  });

  it('ends at the bell with the rope short of either end', () => {
    const last = { timeLeftMs: TUG.stepMs, focus: cpuBase(1), holding: true };
    const ahead = step(playing({ ...last, rope: 0.4 }), TUG.stepMs, still);
    expect(ahead).toMatchObject({ timeLeftMs: 0, phase: 'won' });
    expect(Math.abs(ahead.rope)).toBeLessThan(1);
    expect(step(playing({ ...last, rope: -0.4 }), TUG.stepMs, still)).toMatchObject({ timeLeftMs: 0, phase: 'lost' });
  });

  it('is won by holding and lost by doing nothing', () => {
    expect(run(press(playing()), TUG.roundMs).phase).toBe('won');
    expect(run(playing(), TUG.roundMs).phase).toBe('lost');
  });

  it('shows the end poses and banners, and a new round keeps the freeze memory', () => {
    const won = run(press(playing()), TUG.roundMs);
    expect(poses(won)).toEqual({ roy: 'roy-win-1', robot: 'robot-lose' });
    expect(banner(won)).toBe('You win!');
    const lost = run(playing(), TUG.roundMs);
    expect(poses(lost)).toEqual({ roy: 'roy-down', robot: 'robot-win' });
    expect(banner(lost)).toBe('The robot wins');
    const again = startRound({ ...lost, everFroze: true });
    expect(again).toMatchObject({ phase: 'playing', rope: 0, timeLeftMs: TUG.roundMs, everFroze: true });
  });
});

describe('levels', () => {
  const holdAt = (level: number) => run(press(playing({ level, cpu: cpuBase(level) })), TUG.roundMs);

  it('sends the robot up a level after a win, and replays the level after a loss', () => {
    const won = run(press(playing()), TUG.roundMs);
    expect(startRound(won).level).toBe(2);
    const lost = run(playing({ level: 4 }), TUG.roundMs);
    expect(startRound(lost).level).toBe(4);
    expect(startRound({ ...won, level: TUG.levels }).level).toBe(TUG.levels);
    // The top level cannot be won, so losing it starts over rather than replaying it forever.
    const topLoss = { ...lost, level: TUG.levels };
    expect(isTopLoss(topLoss)).toBe(true);
    expect(startRound(topLoss).level).toBe(1);
    expect(isTopLoss(lost)).toBe(false);
  });

  it('gets harder: a steady hold wins fast at level 1, takes most of the round at 8, never wins at 10', () => {
    const early = holdAt(1);
    const late = holdAt(8);
    // Level 9 is the hardest winnable level: a hold for the whole round still wins it.
    expect(holdAt(9).phase).toBe('won');
    expect(early.phase).toBe('won');
    expect(late.phase).toBe('won');
    // Time spent: the higher level takes far longer to pull across.
    expect(TUG.roundMs - late.timeLeftMs).toBeGreaterThan(2 * (TUG.roundMs - early.timeLeftMs));
    expect(TUG.roundMs - late.timeLeftMs).toBeGreaterThan(TUG.roundMs / 2);
    expect(holdAt(TUG.levels).phase).toBe('lost');
  });
});

describe('animation', () => {
  it('alternates pull frames every 300 ms in play and holds still before a round', () => {
    expect(poses(createState()).roy).toBe('roy-pull-1');
    expect(poses(playing({ clock: 0 })).roy).toBe('roy-pull-1');
    expect(poses(playing({ clock: TUG.frameMs })).roy).toBe('roy-pull-2');
    expect(poses(playing({ clock: 2 * TUG.frameMs })).robot).toBe('robot-pull-1');
  });
});
