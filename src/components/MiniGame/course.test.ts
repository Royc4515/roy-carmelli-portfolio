import { describe, expect, it } from 'vitest';
import { CANVAS_CONFIG, MOVES_CONFIG, PHYSICS_CONFIG, PLAYER_CONFIG, RUN_CONFIG, SCROLL_CONFIG } from './config';
import { Course, doubleJumpHeight, type CourseContext, type Item } from './course';
import { RUNNER_SKILLS, chipWidth } from './skills';
import { seededRng } from './testRng';

const FEET_Y = CANVAS_CONFIG.groundY - PLAYER_CONFIG.groundOffset;
const FRAME = 1 / 60;

/** Runs a course for `seconds`, collecting everything it ever sent. */
function lay(seed: number, seconds: number, over: Partial<CourseContext> = {}) {
  const course = new Course(seededRng(seed));
  const collected = RUNNER_SKILLS.map(() => false);
  const items = new Set<Item>();
  const obstacles = new Set<Course['obstacles'][number]>();
  for (let time = 0; time < seconds; time += FRAME) {
    const speed = Math.min(SCROLL_CONFIG.initialSpeed + SCROLL_CONFIG.acceleration * time, SCROLL_CONFIG.maxSpeed);
    course.update(FRAME, { time, speed, collected, hearts: RUN_CONFIG.hearts, maxHearts: RUN_CONFIG.hearts, ...over });
    for (const it of course.items) items.add(it);
    for (const o of course.obstacles) obstacles.add(o);
  }
  return { course, collected, items: [...items], obstacles: [...obstacles] };
}

describe('Course', () => {
  it('is the same course for the same seed', () => {
    const a = lay(5, 30);
    const b = lay(5, 30);
    expect(a.items.map(i => i.kind)).toEqual(b.items.map(i => i.kind));
    expect(a.obstacles.map(o => o.def.src)).toEqual(b.obstacles.map(o => o.def.src));
  });

  it('starts with clear ground, then sends obstacles, coins, chips and power-ups', () => {
    const { items, obstacles } = lay(1, 60);
    const kinds = new Set(items.map(i => i.kind));
    expect(kinds).toContain('coin');
    expect(kinds).toContain('chip');
    expect(kinds).toContain('shield');
    expect(kinds).toContain('magnet');
    expect(obstacles.some(o => o.kind === 'ground')).toBe(true);
    expect(obstacles.some(o => o.kind === 'air')).toBe(true);

    const early = new Course(seededRng(1));
    early.update(1, { time: 1, speed: 250, collected: [], hearts: 3, maxHearts: 3 });
    expect(early.obstacles).toHaveLength(0); // 250 px in, the first pattern is still 250 px away
  });

  it('keeps everything it sends inside the play area', () => {
    for (const seed of [1, 2, 3]) {
      for (const it of lay(seed, 90).items) {
        // Under the HUD panels, over the dirt.
        expect(it.y).toBeGreaterThan(110);
        expect(it.y).toBeLessThan(FEET_Y);
      }
    }
  });

  it('sends only chips that are still missing, each sized to its label', () => {
    const collected = RUNNER_SKILLS.map((_, i) => i !== 4 && i !== 9);
    const { items } = lay(2, 60, { collected });
    const chips = items.filter(i => i.kind === 'chip');
    expect(chips.length).toBeGreaterThan(2);
    for (const chip of chips) {
      expect([4, 9]).toContain(chip.skill);
      expect(chip.w).toBe(chipWidth(RUNNER_SKILLS[chip.skill].label));
    }
    // Both missing chips get their turn.
    expect(new Set(chips.map(c => c.skill)).size).toBe(2);
  });

  it('sends no chip once the stack is full', () => {
    const { items } = lay(2, 40, { collected: RUNNER_SKILLS.map(() => true) });
    expect(items.some(i => i.kind === 'chip')).toBe(false);
  });

  it('sends a heart only to a Roy who is missing one', () => {
    expect(lay(3, 120).items.some(i => i.kind === 'heart')).toBe(false);
    const last = lay(3, 30, { hearts: 1 }).items.filter(i => i.kind !== 'coin' && i.kind !== 'chip');
    expect(last.length).toBeGreaterThan(0);
    // On the last heart every gift is a heart.
    expect(last.every(i => i.kind === 'heart')).toBe(true);
  });

  it('never puts two obstacles closer than a jump and a breath apart', () => {
    // Back-to-back obstacles are 0.86 s apart: a jump (0.69 s) and time to press again.
    const airtime = (2 * -PHYSICS_CONFIG.jumpForce) / PHYSICS_CONFIG.gravity;
    for (const seed of [1, 2, 3, 4]) {
      const course = new Course(seededRng(seed));
      const collected = RUNNER_SKILLS.map(() => false);
      for (let time = 0; time < 120; time += FRAME) {
        const speed = Math.min(SCROLL_CONFIG.initialSpeed + SCROLL_CONFIG.acceleration * time, SCROLL_CONFIG.maxSpeed);
        course.update(FRAME, { time, speed, collected, hearts: 3, maxHearts: 3 });
        const xs = course.obstacles.map(o => o.x).sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++) {
          expect((xs[i] - xs[i - 1]) / speed).toBeGreaterThan(airtime + 0.1);
        }
      }
    }
  });

  it('drops what has scrolled off and what was taken', () => {
    const course = new Course(seededRng(4));
    const ctx: CourseContext = { time: 20, speed: 400, collected: [], hearts: 3, maxHearts: 3 };
    for (let i = 0; i < 600; i++) course.update(FRAME, ctx);
    expect(course.obstacles.every(o => o.x + o.def.w > -20)).toBe(true);
    const some = course.items[0];
    some.taken = true;
    course.update(FRAME, ctx);
    expect(course.items).not.toContain(some);
  });

  it('clears everything on reset', () => {
    const { course } = lay(1, 20);
    course.reset();
    expect(course.obstacles).toHaveLength(0);
    expect(course.items).toHaveLength(0);
  });
});

describe('doubleJumpHeight', () => {
  it('follows the jump to its top, then the second jump', () => {
    const { gravity, jumpForce } = PHYSICS_CONFIG;
    const apexT = -jumpForce / gravity;
    const apex = (jumpForce * jumpForce) / (2 * gravity);
    expect(doubleJumpHeight(0)).toBe(0);
    expect(doubleJumpHeight(apexT)).toBeCloseTo(apex);
    const second = (MOVES_CONFIG.doubleJumpForce * MOVES_CONFIG.doubleJumpForce) / (2 * gravity);
    expect(doubleJumpHeight(apexT - MOVES_CONFIG.doubleJumpForce / gravity)).toBeCloseTo(apex + second);
  });
});
