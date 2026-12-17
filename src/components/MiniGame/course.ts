import {
  CANVAS_CONFIG, MOVES_CONFIG, PHYSICS_CONFIG, PLAYER_CONFIG, SPRITE_PATHS,
} from './config';
import { Obstacle } from './Obstacle';
import { RUNNER_SKILLS, chipWidth } from './skills';
import type { ObstacleDef, ObstacleKind } from './types';

/** A source of numbers in [0, 1): `Math.random` in the game, a seeded one in tests. */
export type Rng = () => number;

export type ItemKind = 'coin' | 'chip' | 'shield' | 'magnet' | 'heart';

/** Something to pick up. `x` is the centre for everything but a chip, whose `x` is its left edge. */
export interface Item {
  kind: ItemKind;
  x: number;
  y: number;
  /** A chip's width; 0 for the rest. */
  w: number;
  /** A chip's index into RUNNER_SKILLS; -1 for the rest. */
  skill: number;
  taken: boolean;
}

/** What the course reads from the run to decide what comes next. */
export interface CourseContext {
  /** Seconds of play. */
  time: number;
  /** Scroll speed, px/s. */
  speed: number;
  /** Skill chips already held: the course only sends the missing ones. */
  collected: readonly boolean[];
  hearts: number;
  maxHearts: number;
}

type Pattern = 'single' | 'bird' | 'line' | 'double' | 'combo' | 'sky';

const FEET_Y = CANVAS_CONFIG.groundY - PLAYER_CONFIG.groundOffset;
/** New things appear this far past the right edge, so nothing pops into view. */
const SPAWN_X = CANVAS_CONFIG.width + 60;
const COIN_STEP = 30;
/** Heights (px above the feet line): a running Roy's chest, a sliding Roy, the top of a jump. */
const CHEST = 46;
const LOW = 16;
const HIGH = 150;

const GRAVITY = PHYSICS_CONFIG.gravity;
const JUMP = -PHYSICS_CONFIG.jumpForce;
const DOUBLE = -MOVES_CONFIG.doubleJumpForce;
/** Seconds to the top of a jump, and how high that is. */
const APEX_T = JUMP / GRAVITY;
const APEX_H = (JUMP * JUMP) / (2 * GRAVITY);

/** The first seconds only send what a first-time player can read. */
const EASY_SECONDS = 7;
const EASY: readonly Pattern[] = ['single', 'line', 'single', 'bird'];
const FULL: readonly Pattern[] = ['single', 'bird', 'double', 'combo', 'sky', 'line', 'single', 'bird', 'combo'];

/** Seconds of clear ground after a pattern (a range the rng picks from). */
const REST_MIN = 0.8;
const REST_SPAN = 0.35;
/** Px of clear ground before the first pattern of a run. */
const FIRST_GAP = 500;
const FIRST_CHIP_AT = 4;
const CHIP_EVERY = 5;
const FIRST_POWER_AT = 11;
const POWER_EVERY = 14;

/**
 * The course: obstacles and pickups, laid out in patterns that teach the moves (a coin arc
 * over a stump is the jump, low coins under a bird are the slide, a climbing line is the
 * double jump). Distances are in seconds of travel at the current speed, so a pattern asks for
 * the same timing however fast the run has become. Pure: no canvas, and its randomness is
 * handed in.
 */
export class Course {
  obstacles: Obstacle[] = [];
  items: Item[] = [];

  /** Px of scroll left before the next pattern. */
  private gap = FIRST_GAP;
  private nextChipAt = FIRST_CHIP_AT;
  private nextPowerAt = FIRST_POWER_AT;
  private powerTurn = 0;
  private chipCursor = 0;
  private readonly rng: Rng;

  constructor(rng: Rng = Math.random) {
    this.rng = rng;
  }

  reset(): void {
    this.obstacles = [];
    this.items = [];
    this.gap = FIRST_GAP;
    this.nextChipAt = FIRST_CHIP_AT;
    this.nextPowerAt = FIRST_POWER_AT;
    this.powerTurn = 0;
    this.chipCursor = 0;
  }

  /** Scrolls everything by `dt` seconds, sends the next pattern when its turn comes. */
  update(dt: number, ctx: CourseContext): void {
    const step = ctx.speed * dt;
    for (const o of this.obstacles) o.x -= step;
    for (const it of this.items) it.x -= step;
    this.obstacles = this.obstacles.filter(o => !o.broken && o.x + o.def.w > -20);
    this.items = this.items.filter(it => !it.taken && it.x + it.w > -120);

    this.gap -= step;
    if (this.gap <= 0) {
      this.gap = this.spawn(ctx) + ctx.speed * (REST_MIN + this.rng() * REST_SPAN);
    }
  }

  // ── Patterns ────────────────────────────────────────────────────────────────

  /** Lays out the next pattern from SPAWN_X on; returns its length in px. */
  private spawn(ctx: CourseContext): number {
    const s = ctx.speed;
    const x = SPAWN_X;

    if (ctx.time > this.nextChipAt && ctx.collected.some(got => !got)) {
      this.nextChipAt = ctx.time + CHIP_EVERY;
      return this.spawnChip(x, ctx.collected);
    }
    if (ctx.time > this.nextPowerAt) {
      this.nextPowerAt = ctx.time + POWER_EVERY;
      this.items.push(item(this.nextPower(ctx), x, FEET_Y - HIGH));
      for (let i = 0; i < 4; i++) this.items.push(item('coin', x + 60 + i * COIN_STEP, FEET_Y - CHEST));
      return 220;
    }

    const pattern = this.pick(ctx.time < EASY_SECONDS ? EASY : FULL);
    switch (pattern) {
      case 'single': {
        const o = this.addObstacle('ground', x);
        this.coinArc(o.centerX, s);
        return o.def.w;
      }
      case 'bird': {
        this.addObstacle('air', x + 50);
        for (let i = 0; i < 5; i++) this.items.push(item('coin', x + 14 + i * COIN_STEP, FEET_Y - LOW));
        return 170;
      }
      case 'line': {
        for (let i = 0; i < 6; i++) this.items.push(item('coin', x + i * COIN_STEP, FEET_Y - CHEST));
        return 180;
      }
      case 'double': {
        // Two jumps back to back, or one double jump over both.
        const a = this.addObstacle('ground', x);
        const b = this.addObstacle('ground', x + s * 0.86);
        this.coinArc(a.centerX, s);
        this.coinArc(b.centerX, s);
        return s * 0.86 + 60;
      }
      case 'combo': {
        // Over, then under: a jump and a slide, or a jump and a dive.
        const a = this.addObstacle('ground', x);
        this.coinArc(a.centerX, s);
        this.addObstacle('air', x + s * 0.9 + 40);
        for (let i = 0; i < 4; i++) this.items.push(item('coin', x + s * 0.9 + 10 + i * COIN_STEP, FEET_Y - LOW));
        return s * 0.9 + 150;
      }
      case 'sky': {
        // A line that follows a jump and a second jump at its top: only a double jump takes it all.
        for (const t of [0.2, 0.34, 0.5, 0.64, 0.78, 0.94]) {
          this.items.push(item('coin', x + s * t, FEET_Y - CHEST - doubleJumpHeight(t)));
        }
        return s * 1.25;
      }
    }
  }

  /** The next missing chip: over an obstacle, under a bird or high in the open, in turn. */
  private spawnChip(x: number, collected: readonly boolean[]): number {
    const total = collected.length;
    let i = this.chipCursor % total;
    for (let n = 0; n < total && collected[i]; n++) i = (i + 1) % total;
    this.chipCursor = i + 1;

    const w = chipWidth(RUNNER_SKILLS[i]?.label ?? '');
    const place = i % 3;
    let left = x;
    let y = FEET_Y - HIGH;
    if (place === 0) {
      const o = this.addObstacle('ground', x + Math.max(0, (w - 60) / 2));
      left = o.centerX - w / 2;
    } else if (place === 1) {
      const o = this.addObstacle('air', x + Math.max(0, (w - 50) / 2));
      left = o.centerX - w / 2;
      y = FEET_Y - LOW - 2;
    }
    this.items.push({ kind: 'chip', x: left, y, w, skill: i, taken: false });
    return Math.max(120, w + 20);
  }

  private nextPower(ctx: CourseContext): ItemKind {
    const turn = this.powerTurn++;
    // On the last heart the next gift is always a heart; otherwise every third one, if one is missing.
    if (ctx.hearts <= 1 || (ctx.hearts < ctx.maxHearts && turn % 3 === 2)) return 'heart';
    return turn % 2 === 0 ? 'shield' : 'magnet';
  }

  /** Five coins along the arc of a jump whose top is over `centerX`. */
  private coinArc(centerX: number, speed: number): void {
    for (const k of [-0.26, -0.13, 0, 0.13, 0.26]) {
      const h = APEX_H - (GRAVITY / 2) * k * k;
      this.items.push(item('coin', centerX + k * speed, FEET_Y - CHEST - h));
    }
  }

  private addObstacle(kind: ObstacleKind, x: number): Obstacle {
    const defs = (kind === 'air' ? SPRITE_PATHS.obstacles.air : SPRITE_PATHS.obstacles.ground) as readonly ObstacleDef[];
    const o = new Obstacle(kind, this.pick(defs), x);
    this.obstacles.push(o);
    return o;
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.min(list.length - 1, Math.floor(this.rng() * list.length))];
  }
}

function item(kind: ItemKind, x: number, y: number): Item {
  return { kind, x, y, w: 0, skill: -1, taken: false };
}

/** Feet height `t` seconds into a jump followed by a second jump at its top. */
export function doubleJumpHeight(t: number): number {
  if (t <= APEX_T) return JUMP * t - (GRAVITY / 2) * t * t;
  const u = t - APEX_T;
  return APEX_H + DOUBLE * u - (GRAVITY / 2) * u * u;
}
