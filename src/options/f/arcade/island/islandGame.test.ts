import { describe, expect, it } from 'vitest';
import {
  CHIP_COUNT, CHIP_REACH, CHIP_SPOTS, doorstep, formatTime, inIsland, IslandGame, MAX_SECONDS, PLACES, START, TourPilot, TREES, walkable,
  type IslandEvent,
} from './islandGame';

const DT = 1 / 60;

/** Walks to a point until the walk ends; returns everything that happened. */
function walkTo(game: IslandGame, x: number, z: number, limit = 30): IslandEvent[] {
  const events: IslandEvent[] = [];
  game.goTo(x, z);
  for (let t = 0; t < limit && game.goal; t += DT) events.push(...game.step(DT));
  return events;
}

describe('the map', () => {
  it('starts Roy on the island, clear of every building and tree', () => {
    expect(walkable(START[0], START[1])).toBe(true);
    for (const p of PLACES) expect(Math.hypot(START[0] - p.x, START[1] - p.z)).toBeGreaterThan(p.r);
  });

  it('keeps every place, tree and chip on the island', () => {
    for (const p of PLACES) expect(inIsland(p.x, p.z)).toBe(true);
    for (const [x, z] of TREES) expect(inIsland(x, z)).toBe(true);
    for (const [x, z] of CHIP_SPOTS) expect(inIsland(x, z)).toBe(true);
  });

  it('has one chip per spot and no two chips in reach of one step', () => {
    expect(CHIP_COUNT).toBe(15);
    CHIP_SPOTS.forEach(([ax, az], i) => {
      CHIP_SPOTS.slice(i + 1).forEach(([bx, bz]) => expect(Math.hypot(ax - bx, az - bz)).toBeGreaterThan(CHIP_REACH));
    });
  });

  it("gives every place a doorstep Roy can stand on", () => {
    for (const p of PLACES) {
      const door = doorstep(p);
      expect(walkable(door.x, door.z)).toBe(true);
    }
  });
});

describe('walking', () => {
  it('moves with a held key and stops when it is let go', () => {
    const g = new IslandGame();
    g.hold('right', true);
    for (let i = 0; i < 30; i++) g.step(DT);
    expect(g.x).toBeGreaterThan(START[0] + 50);
    expect(g.moving).toBe(true);
    expect(g.face).toBe(1);
    g.hold('right', false);
    const x = g.x;
    g.step(DT);
    expect(g.x).toBe(x);
    expect(g.moving).toBe(false);
  });

  it('walks a diagonal no faster than a straight line', () => {
    const straight = new IslandGame();
    straight.hold('right', true);
    const diagonal = new IslandGame();
    diagonal.hold('right', true);
    diagonal.hold('down', true);
    for (let i = 0; i < 20; i++) {
      straight.step(DT);
      diagonal.step(DT);
    }
    const far = (g: IslandGame) => Math.hypot(g.x - START[0], g.z - START[1]);
    expect(far(diagonal)).toBeCloseTo(far(straight), 3);
  });

  it('faces west when walking west', () => {
    const g = new IslandGame();
    g.hold('left', true);
    g.step(DT);
    expect(g.face).toBe(-1);
  });

  it('a key takes over from a tapped walk', () => {
    const g = new IslandGame();
    g.goTo(100, 20);
    g.hold('left', true);
    expect(g.goal).toBeNull();
  });

  it('never leaves the island, however long a key is held', () => {
    for (const direction of ['left', 'right', 'up', 'down'] as const) {
      const g = new IslandGame();
      g.hold(direction, true);
      for (let i = 0; i < 600; i++) {
        g.step(DT);
        expect(walkable(g.x, g.z)).toBe(true);
      }
    }
  });

  it('cannot walk into a building or a tree', () => {
    const g = new IslandGame();
    const projects = PLACES[0];
    walkTo(g, projects.x, projects.z);
    expect(Math.hypot(g.x - projects.x, g.z - projects.z)).toBeGreaterThan(projects.r * 0.7);
    const [tx, tz] = TREES[5];
    walkTo(g, tx, tz);
    expect(Math.hypot(g.x - tx, g.z - tz)).toBeGreaterThan(11);
  });

  it('gives up a tapped walk that is stuck against a wall, in place of running on the spot', () => {
    const g = new IslandGame();
    walkTo(g, 0, 400);
    expect(g.goal).toBeNull();
    expect(g.moving).toBe(false);
    expect(walkable(g.x, g.z)).toBe(true);
  });

  it('ignores a tap that is not a point, and a step of no time', () => {
    const g = new IslandGame();
    g.goTo(Number.NaN, 5);
    expect(g.goal).toBeNull();
    expect(g.step(0)).toEqual([]);
    expect(g.step(Number.NaN)).toEqual([]);
    expect(g.time).toBe(0);
  });

  it('release() lets go of every key', () => {
    const g = new IslandGame();
    g.hold('right', true);
    g.release();
    const x = g.x;
    g.step(DT);
    expect(g.x).toBe(x);
  });
});

describe('finding things', () => {
  it('picks up a chip once and reports its index', () => {
    const g = new IslandGame();
    const [x, z] = CHIP_SPOTS[4];
    const events = walkTo(g, x, z);
    expect(events.filter(e => e.type === 'chip')).toEqual([{ type: 'chip', index: 4 }]);
    expect(g.collected[4]).toBe(true);
    expect(g.chips).toBe(1);
  });

  it('finds a place at its doorstep, reports it once, and shows its card while Roy is there', () => {
    const g = new IslandGame();
    const resume = PLACES.find(p => p.id === 'resume')!;
    const door = doorstep(resume);
    const events = walkTo(g, door.x, door.z);
    expect(events.filter(e => e.type === 'place')).toEqual([{ type: 'place', id: 'resume' }]);
    expect(g.near?.id).toBe('resume');
    expect(walkTo(g, START[0], START[1]).filter(e => e.type === 'place')).toEqual([]);
    expect(g.near).toBeNull();
    expect(walkTo(g, door.x, door.z).filter(e => e.type === 'place')).toEqual([]);
  });

  it('can be finished: every chip and every place is reachable, and the clock stops', () => {
    const g = new IslandGame();
    const events: IslandEvent[] = [];
    for (const [x, z] of CHIP_SPOTS) events.push(...walkTo(g, x, z));
    for (const p of PLACES) {
      const door = doorstep(p);
      events.push(...walkTo(g, door.x, door.z));
    }
    expect(g.chips).toBe(CHIP_COUNT);
    expect(g.places).toBe(PLACES.length);
    const done = events.filter(e => e.type === 'done');
    expect(done).toHaveLength(1);
    expect(g.done).toBe(true);
    // A straight route by a machine: the card's "about a minute" for a person must stay honest.
    expect(g.time).toBeGreaterThan(10);
    expect(g.time).toBeLessThan(40);
    const stopped = g.time;
    g.step(1);
    expect(g.time).toBe(stopped);
    expect(g.step(DT).filter(e => e.type === 'done')).toEqual([]);
  });

  it('reset() starts a clean run', () => {
    const g = new IslandGame();
    walkTo(g, CHIP_SPOTS[4][0], CHIP_SPOTS[4][1]);
    g.reset();
    expect([g.x, g.z, g.chips, g.places, g.time, g.done, g.goal, g.near]).toEqual([START[0], START[1], 0, 0, 0, false, null, null]);
  });

  it('caps the clock, so the HUD never needs a third digit of minutes', () => {
    const g = new IslandGame();
    g.step(MAX_SECONDS + 500);
    expect(g.time).toBe(MAX_SECONDS);
  });
});

describe('the tour behind the start card', () => {
  it('visits every place without finishing the game or leaving the island', () => {
    const g = new IslandGame();
    const pilot = new TourPilot();
    for (let t = 0; t < 90; t += DT) {
      pilot.fly(g, DT);
      g.step(DT);
      expect(walkable(g.x, g.z)).toBe(true);
    }
    expect(g.places).toBe(PLACES.length);
  });
});

describe('formatTime', () => {
  it('reads as minutes and seconds', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(67.9)).toBe('1:07');
    expect(formatTime(600)).toBe('10:00');
  });

  it('survives values that are not a time', () => {
    expect(formatTime(-5)).toBe('0:00');
    expect(formatTime(Number.NaN)).toBe('0:00');
    expect(formatTime(1e9)).toBe('99:59');
  });
});
