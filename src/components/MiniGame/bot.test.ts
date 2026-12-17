import { describe, expect, it } from 'vitest';
import { RUN_CONFIG, SCROLL_CONFIG } from './config';
import { GameEngine } from './GameEngine';
import type { Course, Item } from './course';
import type { Player } from './Player';
import type { RunState } from './run';
import { seededRng } from './testRng';

/** The engine's insides a bot needs: what is coming, where Roy is, how the run stands. */
type Internals = {
  state: string;
  scrollSpeed: number;
  player: Player;
  course: Course;
  run: RunState;
  update(dt: number): void;
};

const ctx = {} as CanvasRenderingContext2D;
const FRAME = 1 / 60;

/**
 * A plain player: jumps a ground obstacle a little before it, slides under an air one, and
 * jumps for anything floating high. No double jumps, no dives: if this bot gets through, the
 * course never asks for more than the two basic moves.
 */
function basicBot(engine: GameEngine, e: Internals, tried: Set<Item>): void {
  const { player, course } = e;
  const box = player.getHitbox();
  const speed = e.scrollSpeed;
  const next = course.obstacles.find(o => {
    const h = o.getHitbox();
    return !o.broken && h.x + h.w > box.x;
  });
  if (next) {
    const gap = next.getHitbox().x - (box.x + box.w);
    if (next.kind === 'ground' && player.isOnGround && gap < speed * 0.15 && gap > -20) engine.handleInput();
    if (next.kind === 'air' && player.isOnGround && !player.isSliding && gap < speed * 0.14) engine.handleSlide();
  }
  const high = course.items.find(
    it => !it.taken && it.kind !== 'coin' && it.y < 300 && !tried.has(it) && it.x + it.w / 2 - player.centerX < speed * 0.34,
  );
  if (high && player.isOnGround && !player.isSliding) {
    // Only when no obstacle is close enough for this jump to land on it.
    const landing = box.x + box.w + speed * 0.75;
    const blocked = course.obstacles.some(o => {
      const h = o.getHitbox();
      return !o.broken && o !== next && h.x < landing && h.x + h.w > box.x;
    });
    tried.add(high);
    if (!blocked && (!next || next.getHitbox().x > landing || next.kind === 'ground')) engine.handleInput();
  }
}

/** Plays `seconds` of a run with `seed`; returns how it stood at the end. */
function play(seed: number, seconds: number) {
  const engine = new GameEngine(ctx, {}, seededRng(seed));
  const e = engine as unknown as Internals;
  engine.handleInput(); // start
  const tried = new Set<Item>();
  let maxSpeed = 0;
  for (let t = 0; t < seconds + 1 && e.state !== 'GAMEOVER'; t += FRAME) {
    if (e.state === 'PLAYING') basicBot(engine, e, tried);
    e.update(FRAME);
    maxSpeed = Math.max(maxSpeed, e.scrollSpeed);
  }
  return { state: e.state, run: e.run, maxSpeed };
}

describe('Roy Runner course, played by a bot', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    'can be run for three minutes with jumps and slides alone (seed %i)',
    seed => {
      const { state, run, maxSpeed } = play(seed, 180);
      expect(state).toBe('PLAYING');
      expect(run.hearts).toBe(RUN_CONFIG.hearts);
      // The run reached, and held, the top speed: every pattern was met at its hardest.
      expect(maxSpeed).toBe(SCROLL_CONFIG.maxSpeed);
      expect(run.time).toBeGreaterThan(175);
    },
  );

  it('hands a plain player most of the stack within three minutes', () => {
    const { run } = play(11, 180);
    expect(run.chips).toBeGreaterThanOrEqual(10);
    expect(run.coins).toBeGreaterThan(100);
    expect(run.missionsDone).toBeGreaterThan(3);
  });
});
