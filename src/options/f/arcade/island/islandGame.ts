/**
 * Roy's Island, the rules: a small island with six places (each stands for a section of the
 * site) and fifteen skill chips. Walk Roy to every place and pick up every chip; the clock stops
 * when the island is explored. Pure numbers (no canvas, no clock of its own), so the map and the
 * walking are tested without a browser. `view.ts` draws it.
 *
 * Units are the voxel world's: x runs east, z runs toward the camera, the ground is y = 0.
 */

export type PlaceId = 'projects' | 'arcade' | 'resume' | 'about' | 'skills' | 'contact';

export interface Place {
  id: PlaceId;
  name: string;
  x: number;
  z: number;
  /** Footprint radius: Roy cannot walk into the building, and "near" is measured from it. */
  r: number;
  /** One line on the place's card. */
  text: string;
}

export const PLACES: readonly Place[] = [
  { id: 'projects', name: 'Projects', x: -176, z: -62, r: 50, text: 'The workshop: what Roy built, with the repos behind it.' },
  { id: 'arcade', name: 'Arcade', x: -214, z: 70, r: 30, text: 'The cabinet: Stack and Roy Runner DX live here.' },
  { id: 'resume', name: 'Resume', x: -52, z: 96, r: 20, text: 'The mailbox: one page, yours to take.' },
  { id: 'about', name: 'About', x: 54, z: -92, r: 30, text: 'The campfire: who Roy is, in a few lines.' },
  { id: 'skills', name: 'Skills', x: 150, z: 66, r: 34, text: 'The slabs: the toolbox, grouped by area.' },
  { id: 'contact', name: 'Contact', x: 222, z: -54, r: 28, text: 'The lighthouse: email, LinkedIn, GitHub.' },
];

export const TREES: readonly (readonly [number, number])[] = [
  [-96, -112], [-250, -20], [128, -116], [250, 40], [-128, 118], [70, 120], [4, -128],
];

/** Where the chips lie, in pickup order of nothing in particular: one per skill. */
export const CHIP_SPOTS: readonly (readonly [number, number])[] = [
  [-110, -30], [-150, 20], [-190, 110], [-100, 70], [-10, 60], [0, -40], [60, -40], [100, 20],
  [120, 110], [200, 100], [190, 0], [160, -80], [262, -8], [-262, 34], [-30, -122],
];
export const CHIP_COUNT = CHIP_SPOTS.length;

export const START: readonly [number, number] = [0, 24];
/** World units per second. */
export const WALK_SPEED = 132;
/** Roy picks a chip up from this far. */
export const CHIP_REACH = 20;
/** A place is "near" (its card shows, it counts as found) within this of its footprint. */
export const NEAR_REACH = 26;
/** Share of a place's radius that is solid. */
const SOLID = 0.72;
const TREE_RADIUS = 12;
/** A walk to a tapped point ends this close to it. */
const ARRIVE = 5;
/** A tapped walk that makes no headway for this long is dropped (the point is behind a wall). */
const STUCK_SECONDS = 0.5;
/** The clock stops counting here: nobody needs a four-digit time, and the HUD has room for 99:59. */
export const MAX_SECONDS = 99 * 60 + 59;

const HALF_X = 286;
const HALF_Z = 168;

/** The island's outline: an ellipse with a wobble, so the coast is not a stamped oval. */
export function inIsland(x: number, z: number): boolean {
  const a = Math.atan2(z / HALF_Z, x / HALF_X);
  return (x / HALF_X) ** 2 + (z / HALF_Z) ** 2 < 1 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7);
}

/** Where Roy may stand: a margin inside the coast, so his feet never hang over the edge. */
export function walkable(x: number, z: number): boolean {
  return inIsland(x * 1.08, z * 1.1);
}

export type IslandEvent =
  | { type: 'chip'; index: number }
  | { type: 'place'; id: PlaceId }
  | { type: 'done'; seconds: number };

export type Direction = 'left' | 'right' | 'up' | 'down';

export class IslandGame {
  x = START[0];
  z = START[1];
  /** 1 faces east, -1 west. */
  face: 1 | -1 = 1;
  moving = false;
  /** Seconds walked on; drives the run cycle. */
  stride = 0;
  /** A tapped point Roy is walking to. */
  goal: { x: number; z: number } | null = null;
  /** The place whose card shows. */
  near: Place | null = null;
  collected: boolean[] = CHIP_SPOTS.map(() => false);
  found = new Set<PlaceId>();
  /** Seconds since the run began; stops when the island is explored. */
  time = 0;
  done = false;

  private held: Record<Direction, boolean> = { left: false, right: false, up: false, down: false };
  private stuck = 0;

  get chips(): number {
    return this.collected.filter(Boolean).length;
  }

  get places(): number {
    return this.found.size;
  }

  reset(): void {
    this.x = START[0];
    this.z = START[1];
    this.face = 1;
    this.moving = false;
    this.stride = 0;
    this.goal = null;
    this.near = null;
    this.collected = CHIP_SPOTS.map(() => false);
    this.found = new Set();
    this.time = 0;
    this.done = false;
    this.held = { left: false, right: false, up: false, down: false };
    this.stuck = 0;
  }

  /** A direction key went down or up. Keys take over from a tapped walk. */
  hold(direction: Direction, on: boolean): void {
    this.held[direction] = on;
    if (on) this.goal = null;
  }

  /** Lets go of every key (the window lost focus, a card took over). */
  release(): void {
    this.held = { left: false, right: false, up: false, down: false };
  }

  /** Walk to a point (a tap on the ground). A point off the island is pulled to the coast by the walk itself. */
  goTo(x: number, z: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    this.goal = { x: Math.max(-HALF_X, Math.min(HALF_X, x)), z: Math.max(-HALF_Z, Math.min(HALF_Z, z)) };
    this.stuck = 0;
  }

  /** Advances the walk by `dt` seconds and reports what happened on the way. */
  step(dt: number): IslandEvent[] {
    const events: IslandEvent[] = [];
    if (!(dt > 0)) return events;
    if (!this.done) this.time = Math.min(MAX_SECONDS, this.time + dt);

    const h = this.held;
    const kx = (h.right ? 1 : 0) - (h.left ? 1 : 0);
    const kz = (h.down ? 1 : 0) - (h.up ? 1 : 0);
    if (kx !== 0 || kz !== 0) {
      this.walk(kx, kz, dt);
    } else if (this.goal) {
      const dx = this.goal.x - this.x, dz = this.goal.z - this.z;
      if (Math.hypot(dx, dz) < ARRIVE) {
        this.goal = null;
        this.moving = false;
      } else {
        const fromX = this.x, fromZ = this.z;
        this.walk(dx, dz, dt);
        // Sliding along a wall still counts as headway; standing against it does not.
        if (Math.hypot(this.x - fromX, this.z - fromZ) < WALK_SPEED * dt * 0.2) {
          this.stuck += dt;
          if (this.stuck > STUCK_SECONDS) {
            this.goal = null;
            this.moving = false;
          }
        } else {
          this.stuck = 0;
        }
      }
    } else {
      this.moving = false;
    }

    let near: Place | null = null;
    let best = Infinity;
    for (const p of PLACES) {
      const d = Math.hypot(this.x - p.x, this.z - p.z) - p.r;
      if (d < NEAR_REACH && d < best) {
        best = d;
        near = p;
      }
    }
    this.near = near;
    if (near && !this.found.has(near.id)) {
      this.found.add(near.id);
      events.push({ type: 'place', id: near.id });
    }
    CHIP_SPOTS.forEach(([cx, cz], i) => {
      if (this.collected[i] || Math.hypot(cx - this.x, cz - this.z) >= CHIP_REACH) return;
      this.collected[i] = true;
      events.push({ type: 'chip', index: i });
    });
    if (!this.done && this.chips === CHIP_COUNT && this.places === PLACES.length) {
      this.done = true;
      events.push({ type: 'done', seconds: this.time });
    }
    return events;
  }

  private walk(dx: number, dz: number, dt: number): void {
    const length = Math.hypot(dx, dz);
    if (length < 0.01) {
      this.moving = false;
      return;
    }
    const reach = WALK_SPEED * dt;
    let nx = this.x + (dx / length) * reach;
    let nz = this.z + (dz / length) * reach;
    // Buildings and trees push Roy back out along the line from their centre, so he slides around them.
    const pushOut = (cx: number, cz: number, r: number) => {
      const d = Math.hypot(nx - cx, nz - cz);
      if (d >= r) return;
      // Dead centre has no direction to push in; any one will do.
      const ux = d > 0.001 ? (nx - cx) / d : 1, uz = d > 0.001 ? (nz - cz) / d : 0;
      nx = cx + ux * r;
      nz = cz + uz * r;
    };
    for (const p of PLACES) pushOut(p.x, p.z, p.r * SOLID);
    for (const [tx, tz] of TREES) pushOut(tx, tz, TREE_RADIUS);
    // The coast is a wall, not a drop: nobody should fall off a portfolio. Sliding along it is allowed.
    if (walkable(nx, nz)) {
      this.x = nx;
      this.z = nz;
    } else if (walkable(nx, this.z)) {
      this.x = nx;
    } else if (walkable(this.x, nz)) {
      this.z = nz;
    }
    if (Math.abs(dx) > 0.2 * length) this.face = dx > 0 ? 1 : -1;
    this.moving = true;
    this.stride += dt;
  }
}

/** Places whose doorstep is not straight in front: the workshop's door is left of centre, and the cabinet stands too near the coast to be faced from the front. */
const DOORSTEPS: Partial<Record<PlaceId, readonly [number, number]>> = { projects: [-18, 46], arcade: [32, 6] };

/** Where a visitor stands to "be at" a place: just in front of it (toward the camera) unless listed above. */
export function doorstep(p: Place): { x: number; z: number } {
  const offset = DOORSTEPS[p.id] ?? [0, p.r * SOLID + 10];
  return { x: p.x + offset[0], z: p.z + offset[1] };
}

/**
 * Walks the island by itself behind the start card: place to place, a pause at each. It only
 * shows the island off; it does not try to finish the game.
 */
export class TourPilot {
  private stop = 0;
  private wait = 0.6;

  reset(): void {
    this.stop = 0;
    this.wait = 0.6;
  }

  fly(game: IslandGame, dt: number): void {
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) {
        const spot = doorstep(PLACES[this.stop % PLACES.length]);
        game.goTo(spot.x, spot.z);
      }
    } else if (!game.goal) {
      this.stop += 1;
      this.wait = 1.7;
    }
  }
}

/** "1:07" for a time on the clock. */
export function formatTime(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.min(MAX_SECONDS, Math.floor(seconds))) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
