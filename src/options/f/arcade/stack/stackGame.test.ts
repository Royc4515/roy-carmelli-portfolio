import { describe, expect, it } from 'vitest';
import {
  BASE_SIZE, BLOCK_H, CELL, DemoPilot, FULL_STACK_BONUS, LIVES, PERFECT_WITHIN, StackGame, SWING, slideSpeed,
} from './stackGame';

/** Runs the game until the sliding block is `offset` from the tower's centre, then drops. */
function dropAt(game: StackGame, offset: number) {
  let guard = 0;
  while (!game.moving && guard++ < 1000) game.step(1 / 240);
  const m = game.moving!;
  m[m.axis] = game.top[m.axis] + offset;
  return game.drop();
}

describe('StackGame', () => {
  it('starts with the foundation, three lives and nothing collected', () => {
    const g = new StackGame(4);
    expect(g.blocks).toHaveLength(1);
    expect(g.top).toMatchObject({ w: BASE_SIZE, d: BASE_SIZE, y: 0, skill: -1 });
    expect(g.lives).toBe(LIVES);
    expect(g.collectedCount).toBe(0);
    expect(g.drop()).toBeNull(); // no block has arrived yet
  });

  it('rejects a skill list it cannot build with', () => {
    expect(() => new StackGame(0)).toThrow(RangeError);
    expect(() => new StackGame(2.5)).toThrow(RangeError);
  });

  it('brings the next block in from one end, never over the tower', () => {
    const g = new StackGame(4);
    while (!g.moving) g.step(1 / 60);
    expect(g.moving!.axis).toBe('x');
    expect(Math.abs(g.offset)).toBeGreaterThan(SWING * 0.9);
    expect(g.moving!.y).toBe(BLOCK_H);
  });

  it('keeps the whole block on a perfect drop and counts the streak', () => {
    const g = new StackGame(4);
    const r = dropAt(g, PERFECT_WITHIN - 0.1);
    expect(r).toMatchObject({ kind: 'placed', perfect: true, streak: 1 });
    expect(g.top).toMatchObject({ x: 0, w: BASE_SIZE, d: BASE_SIZE, y: BLOCK_H, skill: 0 });
    expect(g.falling).toHaveLength(0);
    expect(g.level).toBe(1);
    expect(g.collected).toEqual([true, false, false, false]);
  });

  it('cuts the overhang to whole cubes and lets it fall on the sliding side', () => {
    const g = new StackGame(4);
    const r = dropAt(g, CELL * 4 + 1);
    expect(r).toMatchObject({ kind: 'placed', perfect: false, streak: 0 });
    const kept = BASE_SIZE - CELL * 4;
    expect(g.top.w).toBe(kept);
    expect(g.top.d).toBe(BASE_SIZE);
    // The kept part still lies inside the block below, flush with its far edge.
    expect(g.top.x + kept / 2).toBeCloseTo(BASE_SIZE / 2);
    expect(g.top.x - kept / 2).toBeCloseTo(-BASE_SIZE / 2 + CELL * 4);
    expect(g.falling).toHaveLength(1);
    expect(g.falling[0].w).toBe(CELL * 4);
    expect(g.falling[0].x - g.falling[0].w / 2).toBeCloseTo(BASE_SIZE / 2);
    expect(g.falling[0].id).not.toBe(g.top.id);
  });

  it('mirrors the cut when the block is dropped short of the tower', () => {
    const g = new StackGame(4);
    dropAt(g, -(CELL * 3));
    expect(g.top.x - g.top.w / 2).toBeCloseTo(-BASE_SIZE / 2);
    expect(g.falling[0].x).toBeLessThan(g.top.x);
    expect(g.falling[0].vx).toBeLessThan(0);
  });

  it('alternates the slide between the two axes', () => {
    const g = new StackGame(4);
    dropAt(g, 0);
    while (!g.moving) g.step(1 / 60);
    expect(g.moving!.axis).toBe('z');
    dropAt(g, CELL * 2);
    expect(g.top.d).toBe(BASE_SIZE - CELL * 2);
    expect(g.top.w).toBe(BASE_SIZE);
  });

  it('takes a life for a block that misses, and ends the game on the last one', () => {
    const g = new StackGame(4);
    for (let life = LIVES; life > 1; life--) {
      expect(dropAt(g, BASE_SIZE)).toEqual({ kind: 'miss', over: false });
      expect(g.blocks).toHaveLength(1);
    }
    expect(dropAt(g, -BASE_SIZE - 5)).toEqual({ kind: 'miss', over: true });
    expect(g.over).toBe(true);
    expect(g.lives).toBe(0);
    g.step(1);
    expect(g.moving).toBeNull();
    expect(g.drop()).toBeNull();
  });

  it('treats a sliver thinner than half a cube as a miss, not a zero-width block', () => {
    const g = new StackGame(4);
    const r = dropAt(g, BASE_SIZE - CELL * 0.4);
    expect(r).toEqual({ kind: 'miss', over: false });
    expect(g.top.w).toBe(BASE_SIZE);
  });

  it('grows a trimmed block back on a perfect streak, but never past the foundation', () => {
    const g = new StackGame(4);
    dropAt(g, CELL * 6); // trims x to BASE - 6 cells
    const trimmed = g.top.w;
    dropAt(g, 0); // z axis, streak 1
    dropAt(g, 0); // x axis, streak 2: no growth yet
    expect(g.top.w).toBe(trimmed);
    dropAt(g, 0); // z axis, streak 3: z is already full, stays
    expect(g.top.d).toBe(BASE_SIZE);
    dropAt(g, 0); // x axis, streak 4: grows one cube
    expect(g.top.w).toBe(trimmed + CELL);
  });

  it('scores more for streaks and pays the full-stack bonus once', () => {
    const g = new StackGame(2);
    dropAt(g, 0);
    expect(g.score).toBe(10 * 2 + 15);
    const r = dropAt(g, 0);
    expect(r).toMatchObject({ kind: 'placed', fullStack: true });
    expect(g.score).toBe(35 + 10 * 3 + 15 + FULL_STACK_BONUS);
    const again = dropAt(g, 0); // the list cycles; the bonus does not repeat
    expect(again).toMatchObject({ kind: 'placed', fullStack: false });
    expect(g.top.skill).toBe(0);
  });

  it('slides faster as the tower grows, up to a ceiling', () => {
    expect(slideSpeed(10)).toBeGreaterThan(slideSpeed(0));
    expect(slideSpeed(1000)).toBe(slideSpeed(500));
  });

  it('drops the pieces that were cut off once they have fallen away', () => {
    const g = new StackGame(4);
    dropAt(g, CELL * 5);
    expect(g.falling).toHaveLength(1);
    for (let i = 0; i < 120; i++) g.step(1 / 60);
    expect(g.falling).toHaveLength(0);
  });

  it('ignores a non-positive or invalid time step', () => {
    const g = new StackGame(4);
    while (!g.moving) g.step(1 / 60);
    const before = g.moving!.phase;
    g.step(0);
    g.step(-1);
    g.step(Number.NaN);
    expect(g.moving!.phase).toBe(before);
  });

  it('resets to a fresh game', () => {
    const g = new StackGame(3);
    dropAt(g, CELL * 3);
    dropAt(g, BASE_SIZE * 2);
    g.reset();
    expect(g).toMatchObject({ level: 0, lives: LIVES, score: 0, streak: 0, over: false });
    expect(g.blocks).toHaveLength(1);
    expect(g.falling).toHaveLength(0);
    expect(g.collectedCount).toBe(0);
  });
});

describe('DemoPilot', () => {
  it('builds a tower on its own', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const g = new StackGame(6);
    const pilot = new DemoPilot(rand);
    for (let i = 0; i < 60 * 60 && !g.over; i++) {
      g.step(1 / 60);
      pilot.fly(g);
    }
    expect(g.level).toBeGreaterThan(5);
  });
});
