import { describe, expect, it, vi } from 'vitest';
import { RUN_CONFIG as R } from './config';
import { MISSIONS, RunState, type RunEvent } from './run';

function run(skills = 15) {
  const events: RunEvent[] = [];
  return { r: new RunState(skills, e => events.push(e)), events };
}

/** Enough coins, quickly, to stand on multiplier `mult`. */
function chainTo(r: RunState, mult: number): void {
  while (r.mult < mult) r.coin();
}

describe('RunState score and combo', () => {
  it('scores running time, times the multiplier', () => {
    const { r } = run();
    r.tick(1);
    expect(r.score).toBeCloseTo(R.passivePerSecond);
    chainTo(r, 3);
    const before = r.score;
    r.tick(0.5);
    expect(r.score - before).toBeCloseTo(R.passivePerSecond * 3 * 0.5);
  });

  it('raises the multiplier one step per chain of five, up to the cap', () => {
    const { r, events } = run();
    for (let i = 0; i < 4; i++) r.coin();
    expect(r.mult).toBe(1);
    r.coin();
    expect(r.mult).toBe(2);
    expect(events).toContainEqual({ type: 'combo', mult: 2 });
    for (let i = 0; i < 200; i++) r.coin();
    expect(r.mult).toBe(R.maxMult);
    expect(r.bestMult).toBe(R.maxMult);
  });

  it('pays a coin at the multiplier it was picked up on', () => {
    const { r } = run();
    expect(r.coin()).toBe(R.coin);
    chainTo(r, 2);
    expect(r.coin()).toBe(R.coin * 2);
  });

  it('drops the chain when its timer runs out, and keeps it while pickups come', () => {
    const { r } = run();
    chainTo(r, 2);
    r.tick(R.chainHold - 0.1);
    expect(r.mult).toBe(2);
    r.coin(); // refills the timer
    r.tick(R.chainHold - 0.1);
    expect(r.mult).toBe(2);
    r.tick(0.2);
    expect(r.mult).toBe(1);
    expect(r.chainHold).toBe(0);
    expect(r.bestMult).toBe(2);
  });

  it('counts a close call as points and three links of chain', () => {
    const { r } = run();
    expect(r.closeCall()).toBe(R.closeCall);
    expect(r.chain).toBe(R.chainClose);
    expect(r.closeCalls).toBe(1);
  });

  it('never passes the six digits the HUD shows', () => {
    const { r } = run();
    r.score = R.maxScore - 1;
    r.coin();
    r.tick(5);
    expect(r.score).toBe(R.maxScore);
    expect(r.finalScore).toBe(R.maxScore);
  });

  it('ignores a tick that is not a positive time', () => {
    const { r } = run();
    for (const bad of [0, -1, NaN]) r.tick(bad);
    expect(r.time).toBe(0);
    expect(r.score).toBe(0);
  });
});

describe('RunState hearts and power-ups', () => {
  it('loses a heart and the chain on a hit, and ends on the last heart', () => {
    const { r } = run();
    chainTo(r, 3);
    expect(r.hit()).toBe('hurt');
    expect(r.hearts).toBe(R.hearts - 1);
    expect(r.mult).toBe(1);
    expect(r.hit()).toBe('hurt');
    expect(r.hit()).toBe('dead');
    expect(r.hearts).toBe(0);
    expect(r.hit()).toBe('dead'); // never below zero
    expect(r.hearts).toBe(0);
  });

  it('lets the shield take one hit: no heart lost, the chain kept', () => {
    const { r } = run();
    chainTo(r, 2);
    r.gainShield();
    expect(r.hit()).toBe('shield');
    expect(r.shield).toBe(false);
    expect(r.hearts).toBe(R.hearts);
    expect(r.mult).toBe(2);
    expect(r.hit()).toBe('hurt');
  });

  it('heals one heart, and not past the full set', () => {
    const { r } = run();
    expect(r.heal()).toBe(false);
    r.hit();
    expect(r.heal()).toBe(true);
    expect(r.hearts).toBe(R.hearts);
  });

  it('runs the magnet for its seconds', () => {
    const { r } = run();
    r.gainMagnet();
    r.tick(R.magnetSeconds - 0.5);
    expect(r.magnet).toBeGreaterThan(0);
    r.tick(1);
    expect(r.magnet).toBe(0);
  });
});

describe('RunState skill chips', () => {
  it('collects each chip once', () => {
    const { r } = run(3);
    expect(r.chip(1)).toBe(R.chip);
    expect(r.chip(1)).toBe(0);
    expect(r.collected).toEqual([false, true, false]);
    expect(r.chips).toBe(1);
  });

  it('ignores an index that is not one of its chips', () => {
    const { r } = run(3);
    for (const bad of [-1, 3, 1.5, NaN]) expect(r.chip(bad)).toBe(0);
    expect(r.chips).toBe(0);
  });

  it('pays the full-stack bonus once, on the last chip', () => {
    const { r, events } = run(2);
    r.chip(0);
    expect(events.some(e => e.type === 'fullStack')).toBe(false);
    const points = r.chip(1);
    expect(points).toBe(R.chip + R.fullStack); // paid at the multiplier it was picked up on
    expect(events.filter(e => e.type === 'fullStack')).toEqual([{ type: 'fullStack', bonus: R.fullStack }]);
    expect(r.stackFull).toBe(true);
  });
});

describe('RunState missions and zones', () => {
  it('starts on the first mission and counts towards it', () => {
    const { r } = run();
    expect(r.mission).toEqual({ text: MISSIONS[0].text, goal: MISSIONS[0].goal, value: 0 });
    for (let i = 0; i < 4; i++) r.coin();
    expect(r.mission?.value).toBe(4);
  });

  it('pays a finished mission once, rests, then starts the next from zero', () => {
    const { r, events } = run();
    for (let i = 0; i < MISSIONS[0].goal; i++) r.coin();
    const before = r.score;
    r.tick(0.01);
    expect(r.missionsDone).toBe(1);
    expect(r.score - before).toBeGreaterThanOrEqual(R.mission);
    expect(events.filter(e => e.type === 'mission')).toHaveLength(1);
    expect(r.mission).toBeNull(); // the rest: the HUD says it is done

    r.tick(R.missionRest / 2);
    expect(r.mission).toBeNull();
    expect(r.missionsDone).toBe(1);
    r.tick(R.missionRest);
    expect(r.mission?.text).toBe(MISSIONS[1].text);
  });

  it('moves on from a mission that stays undone, without paying it', () => {
    const { r, events } = run();
    r.tick(R.missionPatience + 0.1);
    expect(r.mission?.text).toBe(MISSIONS[1].text);
    expect(r.missionsDone).toBe(0);
    expect(events.some(e => e.type === 'mission')).toBe(false);
  });

  it('skips a chip mission the remaining chips cannot finish', () => {
    const chipMission = MISSIONS.findIndex(m => m.kind === 'chips');
    expect(chipMission).toBeGreaterThan(0);
    const { r } = run(2);
    r.chip(0);
    r.chip(1); // none left
    // Walk the missions by letting each time out.
    const seen: string[] = [];
    for (let i = 0; i < MISSIONS.length * 2; i++) {
      seen.push(r.mission?.text ?? '');
      r.tick(R.missionPatience + 0.1);
      r.tick(R.missionRest + 0.1);
    }
    expect(seen).not.toContain(MISSIONS[chipMission].text);
    expect(new Set(seen).size).toBeGreaterThan(2); // it kept moving
  });

  it('announces each new zone once', () => {
    const emit = vi.fn();
    const r = new RunState(15, emit);
    for (let t = 0; t < R.zoneSeconds * 2 + 1; t += 0.5) r.tick(0.5);
    const zones = emit.mock.calls.map(([e]) => e as RunEvent).filter(e => e.type === 'zone');
    expect(zones).toEqual([
      { type: 'zone', index: 1, name: 'GOLDEN HILLS' },
      { type: 'zone', index: 2, name: 'CITY LIGHTS' },
    ]);
  });
});
