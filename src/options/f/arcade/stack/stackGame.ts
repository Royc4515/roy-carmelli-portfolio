/**
 * Stack's rules, with no DOM and no drawing, so they can be tested as plain numbers.
 *
 * A block slides back and forth over the tower. Dropping it keeps the part that lies on the
 * block below and cuts the rest away; a drop that misses the tower entirely costs a life.
 * Sizes are whole cubes (`CELL`), because every block is drawn out of cubes.
 */

/** Edge of one cube, in world units. */
export const CELL = 6;
/** Height of a block: three cubes. */
export const BLOCK_H = CELL * 3;
/** Side of the first block and the widest a block can grow back to. */
export const BASE_SIZE = CELL * 22;
/** How far a sliding block travels to each side of the tower. */
export const SWING = 176;
export const LIVES = 3;
/** A drop this close to dead centre keeps the whole block. */
export const PERFECT_WITHIN = CELL * 1.2;
/** From this many perfect drops in a row, each one grows the block back by a cube. */
export const GROW_STREAK = 3;
export const FULL_STACK_BONUS = 500;
/** Pause between a drop and the next block, so two quick taps cannot drop a block unseen. */
const SPAWN_DELAY = 0.28;
const FALL_SECONDS = 1.6;
const GRAVITY = 900;

export type Axis = 'x' | 'z';

export interface Block {
  /** Unique per block and per cut-off piece: the view keys its GPU model on it. */
  id: number;
  /** Centre of the block on the ground plane. */
  x: number;
  z: number;
  /** Size along x and along z. */
  w: number;
  d: number;
  /** Height of the block's underside. */
  y: number;
  /** Index into the skills list; -1 for the foundation. */
  skill: number;
}

export interface MovingBlock extends Block {
  axis: Axis;
  /** Angle of the slide; the offset from the tower is `sin(phase) * SWING`. */
  phase: number;
}

export interface FallingPiece extends Block {
  axis: Axis;
  vx: number;
  vy: number;
  spin: number;
  age: number;
}

export type DropResult =
  | { kind: 'miss'; over: boolean }
  | { kind: 'placed'; perfect: boolean; streak: number; fullStack: boolean; block: Block };

const sizeKey = (axis: Axis): 'w' | 'd' => (axis === 'x' ? 'w' : 'd');

/** Radians per second of the slide at a given height: faster as the tower grows, then flat. */
export function slideSpeed(level: number): number {
  return Math.min(1.45 + level * 0.045, 3.1);
}

export class StackGame {
  blocks: Block[] = [];
  moving: MovingBlock | null = null;
  falling: FallingPiece[] = [];
  /** Blocks placed in this game: the tower's height. */
  level = 0;
  lives = LIVES;
  score = 0;
  streak = 0;
  bestStreak = 0;
  perfects = 0;
  /** One flag per skill: has its block been placed at least once. */
  collected: boolean[] = [];
  over = false;
  private nextId = 1;
  private spawnIn = 0;

  constructor(readonly skillCount: number) {
    if (!Number.isInteger(skillCount) || skillCount < 1) throw new RangeError('Stack needs at least one skill');
    this.reset();
  }

  reset(): void {
    this.nextId = 1;
    this.blocks = [{ id: this.nextId++, x: 0, z: 0, w: BASE_SIZE, d: BASE_SIZE, y: 0, skill: -1 }];
    this.moving = null;
    this.falling = [];
    this.level = 0;
    this.lives = LIVES;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.perfects = 0;
    this.collected = Array.from({ length: this.skillCount }, () => false);
    this.over = false;
    this.spawnIn = 0.2;
  }

  get top(): Block {
    return this.blocks[this.blocks.length - 1];
  }

  get collectedCount(): number {
    return this.collected.reduce((n, on) => n + (on ? 1 : 0), 0);
  }

  /** Where the sliding block is relative to the block it will land on (0 = dead centre). */
  get offset(): number {
    const m = this.moving;
    return m ? m[m.axis] - this.top[m.axis] : 0;
  }

  /** Advance time: the slide, the next block's arrival and the pieces that were cut off. */
  step(dt: number): void {
    if (!(dt > 0)) return;
    for (const f of this.falling) {
      f.age += dt;
      f.vy -= GRAVITY * dt;
      f.y += f.vy * dt;
      f[f.axis] += f.vx * dt;
      f.spin += dt * 1.6 * (Math.sign(f.vx) || 1);
    }
    this.falling = this.falling.filter(f => f.age < FALL_SECONDS);
    if (this.over) return;
    if (!this.moving) {
      this.spawnIn -= dt;
      if (this.spawnIn <= 0) this.spawn();
      return;
    }
    const m = this.moving;
    m.phase += dt * slideSpeed(this.level);
    m[m.axis] = this.top[m.axis] + Math.sin(m.phase) * SWING;
  }

  private spawn(): void {
    const t = this.top;
    // Alternate the direction, so the tower is trimmed on both sides and keeps a square-ish top.
    const axis: Axis = this.level % 2 ? 'z' : 'x';
    const m: MovingBlock = {
      id: this.nextId++, x: t.x, z: t.z, w: t.w, d: t.d, y: t.y + BLOCK_H,
      skill: this.level % this.skillCount, axis,
      phase: -Math.PI / 2, // starts at one end, never over the tower
    };
    m[axis] = t[axis] - SWING;
    this.moving = m;
  }

  /** Drop the sliding block. `null` when there is nothing to drop (between blocks, game over). */
  drop(): DropResult | null {
    const m = this.moving;
    if (!m || this.over) return null;
    const t = this.top;
    const axis = m.axis;
    const size = sizeKey(axis);
    const off = m[axis] - t[axis];
    const full = t[size];
    this.moving = null;
    this.spawnIn = SPAWN_DELAY;

    const perfect = Math.abs(off) < PERFECT_WITHIN;
    let keep = perfect ? full : Math.round((full - Math.abs(off)) / CELL) * CELL;
    if (keep < CELL) {
      // Nothing landed on the tower: the whole block falls and a life goes with it.
      this.falling.push({ ...m, vx: 0, vy: 0, spin: 0, age: 0 });
      this.lives -= 1;
      this.streak = 0;
      if (this.lives <= 0) this.over = true;
      return { kind: 'miss', over: this.over };
    }

    const dir = Math.sign(off) || 1;
    if (perfect) {
      this.streak += 1;
      this.perfects += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      if (this.streak >= GROW_STREAK && keep < BASE_SIZE) keep += CELL;
    } else {
      this.streak = 0;
    }

    const placed: Block = { id: m.id, x: m.x, z: m.z, w: m.w, d: m.d, y: m.y, skill: m.skill };
    placed[size] = keep;
    // The kept part is the overlap, so its centre moves half the cut toward the sliding side.
    placed[axis] = perfect ? t[axis] : t[axis] + (dir * (full - keep)) / 2;
    if (!perfect) {
      const cut = full - keep;
      const piece: FallingPiece = { ...placed, id: this.nextId++, axis, vx: dir * 40, vy: 0, spin: 0, age: 0 };
      piece[size] = cut;
      piece[axis] = placed[axis] + dir * (keep / 2 + cut / 2);
      this.falling.push(piece);
    }
    this.blocks.push(placed);

    const firstTime = !this.collected[m.skill];
    this.collected[m.skill] = true;
    this.level += 1;
    this.score += 10 * (1 + this.streak) + (perfect ? 15 : 0);
    const fullStack = firstTime && this.collectedCount === this.skillCount;
    if (fullStack) this.score += FULL_STACK_BONUS;
    return { kind: 'placed', perfect, streak: this.streak, fullStack, block: placed };
  }
}

/**
 * Plays the game by itself for the demo behind the start card: drops as the block crosses a
 * target point that is usually dead centre and sometimes off, so the demo shows cuts as well.
 */
export class DemoPilot {
  private before: number | null = null;
  private aim = 0;
  private forBlock = -1;

  constructor(private readonly rand: () => number = Math.random) {}

  /** Call once per frame after `game.step`; returns the drop it made, if any. */
  fly(game: StackGame): DropResult | null {
    const m = game.moving;
    if (!m) {
      this.before = null;
      return null;
    }
    if (m.id !== this.forBlock) {
      this.forBlock = m.id;
      this.before = null;
      const r = this.rand();
      this.aim = r < 0.6 ? 0 : (this.rand() - 0.5) * (r < 0.85 ? 28 : 52);
    }
    const now = game.offset - this.aim;
    const crossed = this.before !== null && Math.sign(now) !== Math.sign(this.before);
    this.before = now;
    return crossed ? game.drop() : null;
  }
}
