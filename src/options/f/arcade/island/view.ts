import { buildCloud, buildTree, mulberry, samplePalette, spriteVoxels, Voxels, type Bitmap, type Rgb } from '../../voxels';
import { CubeRenderer, lookAt, multiply, perspective, projector, transform, type Model, type V3 } from '../stack/renderer';
import { skyAt } from '../stack/sky';
import { groupTint, type StackSkill } from '../stack/skills';
import { CHIP_SPOTS, doorstep, inIsland, PLACES, START, TREES, type IslandGame, type Place, type PlaceId } from './islandGame';

/**
 * Draws an `IslandGame`: the voxel island on the WebGL canvas and, on a 2D canvas over it, the
 * words cubes cannot show (each chip's skill, each place's name, the "+ React" notes). It reuses
 * Stack's cube renderer and sky. Everything here is for the eye; the rules stay in
 * `islandGame.ts`.
 */

const FOV = (30 * Math.PI) / 180;
/** From the point the camera looks at to the camera, tuned on a wide stage. */
const VIEW: V3 = [0, 366, 564];
const TARGET_Y = 6;
/** The stage shape the camera was tuned on; a narrower stage backs off and follows Roy closely. */
const TUNED_ASPECT = 16 / 9;
/** A narrow stage backs off by this power of the ratio: all the way would leave Roy a speck. */
const NARROW_BACK_OFF = 0.3;
/**
 * On an upright phone the camera also looks down more steeply (same distance): from the wide
 * stage's low angle the island was a thin strip across the top with empty sky under it.
 */
const VIEW_UPRIGHT: V3 = [0, 540, 400];
/** The stage is "upright" from this ratio of the tuned shape on; in between the angle is blended. */
const UPRIGHT_AT = 3;
const LAND_CELL = 8;
const ROY_SCALE = 0.6;
const SPRITES = '/assets/sprites/';
const RUN_FRAMES = 7;
/** Run frames per second of walking. */
const RUN_RATE = 11;
const FONT = "'Bricolage Grotesque Variable', 'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif";
const NAVY = '#0f1b33';
const GREEN = '#17663c';
const CHIP_Y = 22;
const NOTE_SECONDS = 1.1;
/** The hour the island starts at and the latest it gets: golden, never dark (the map must read). */
const HOUR_FROM = 15.4;
const HOUR_TO = 18.4;

/** How high each place's name floats (its roof, more or less). */
const LABEL_Y: Record<PlaceId, number> = { projects: 104, arcade: 84, resume: 60, about: 46, skills: 64, contact: 150 };

const TRAIL: Rgb[] = [[0.72, 0.62, 0.42], [0.66, 0.56, 0.38], [0.76, 0.66, 0.46]];
const DIRT_DEEP: Rgb[] = [[0.26, 0.17, 0.1], [0.22, 0.14, 0.09]];
const CREAM: Rgb = [0.93, 0.86, 0.72];
const ROOF: Rgb = [0.72, 0.3, 0.22];
const WOOD: Rgb = [0.36, 0.23, 0.13];
const STONE: Rgb = [0.5, 0.5, 0.52];
const SLATE: Rgb = [0.2, 0.22, 0.3];

function loadBitmap(url: string): Promise<Bitmap | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return resolve(null);
      ctx.drawImage(img, 0, 0);
      resolve({ w: c.width, h: c.height, px: ctx.getImageData(0, 0, c.width, c.height).data });
    };
    // A missing sprite costs Roy's figure, never the game.
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Distance from a point to a segment, for the worn paths. */
export function segmentDistance(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const length2 = dx * dx + dz * dz;
  const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / length2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** Is this spot on a path from the middle of the island to a place's doorstep? */
export function onPath(x: number, z: number): boolean {
  return PLACES.some(p => {
    const door = doorstep(p);
    return segmentDistance(x, z, START[0], START[1] - 10, door.x, door.z) < 9;
  });
}

/**
 * A box of cubes with its near corner at (x, y, z): only the shell, since nobody sees inside.
 * `colour` picks a cube's colour from its cell, so a door or a stripe is one condition.
 */
export function boxVoxels(
  out: Voxels, x: number, y: number, z: number, nx: number, ny: number, nz: number, size: number,
  colour: Rgb | ((i: number, j: number, k: number) => Rgb),
): void {
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      for (let k = 0; k < nz; k++) {
        const shell = i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1;
        if (!shell) continue;
        out.add(x + (i + 0.5) * size, y + (j + 0.5) * size, z + (k + 0.5) * size, size, typeof colour === 'function' ? colour(i, j, k) : colour);
      }
    }
  }
}

function discVoxels(radius: number, size: number, colour: (x: number, y: number, q: number) => Rgb): Voxels {
  const out = new Voxels();
  for (let x = -radius; x <= radius; x++) {
    for (let y = -radius; y <= radius; y++) {
      const q = Math.hypot(x, y) / radius;
      if (q <= 1) out.add(x * size, y * size, 0, size, colour(x, y, q));
    }
  }
  return out;
}

interface Scenery {
  land: Model;
  clouds: Model[];
  sun: Model;
  shadow: Model;
  screen: Model;
  lamp: Model;
  fire: Model;
  /** One plate per skill group, in group order. */
  chips: Map<number, Model>;
}

interface Roy {
  run: Model[];
  stand: Model | null;
  wave: Model[];
}

export class IslandView {
  private scenery: Scenery | null = null;
  private roy: Roy = { run: [], stand: null, wave: [] };
  private bitmaps: { run: (Bitmap | null)[]; stand: Bitmap | null; wave: (Bitmap | null)[] } | null = null;
  private readonly cloudSpots: { x: number; y: number; z: number; kind: number }[];
  private time = 0;
  private cameraX = 0;
  private cameraZ = 0;
  private notes: { text: string; age: number }[] = [];
  private skyCss = '';
  private disposed = false;
  /** The last frame's camera, for turning a tap into a spot on the ground. */
  private lens: { eye: V3; forward: V3; right: V3; up: V3; aspect: number } | null = null;

  constructor(
    private readonly renderer: CubeRenderer,
    private readonly ink: CanvasRenderingContext2D | null,
    private readonly skills: readonly StackSkill[],
    private readonly onSky: (css: string) => void,
  ) {
    const r = mulberry(20261217);
    this.cloudSpots = Array.from({ length: 7 }, (_, i) => ({
      x: -700 + i * 240 + (r() - 0.5) * 100, y: -160 + r() * 280, z: -640 + r() * 260, kind: i % 4,
    }));
    this.buildScenery();
    void this.loadRoy();
  }

  private buildScenery(): void {
    const rand = mulberry(20261217);
    const pal = samplePalette(null, 0);
    const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
    const land = new Voxels(rand);

    // The ground: a blob five cubes deep that narrows as it goes down, with worn paths on top.
    for (let layer = 0; layer < 5; layer++) {
      const inside = (x: number, z: number) => inIsland(x * (1 + layer * 0.07), z * (1 + layer * 0.09));
      for (let x = -304; x < 304; x += LAND_CELL) {
        for (let z = -184; z < 184; z += LAND_CELL) {
          const cx = x + LAND_CELL / 2, cz = z + LAND_CELL / 2;
          if (!inside(cx, cz)) continue;
          const edge = !inside(cx - LAND_CELL, cz) || !inside(cx + LAND_CELL, cz) || !inside(cx, cz - LAND_CELL) || !inside(cx, cz + LAND_CELL);
          // Under the top layer only the rim shows.
          if (layer > 0 && !edge) continue;
          const path = layer === 0 && !edge && onPath(cx, cz);
          const c = layer === 0 ? pick(path ? TRAIL : pal.grass) : pick(layer === 1 ? pal.dirt : DIRT_DEEP);
          land.add(cx, -LAND_CELL / 2 - layer * LAND_CELL, cz, LAND_CELL, c, 0.92 + rand() * 0.16);
          if (layer === 0 && !edge && !path && rand() < 0.07) {
            const flower: Rgb = rand() < 0.4 ? pick<Rgb>([[1, 0.95, 0.8], [1, 0.85, 0.3], [0.95, 0.55, 0.6]]) : [0.22, 0.4, 0.15];
            land.add(cx + (rand() - 0.5) * 4, 1.5, cz + (rand() - 0.5) * 4, 3, flower);
          }
        }
      }
    }
    for (const [x, z] of TREES) buildTree(land, x, z, 9 + Math.floor(rand() * 4), pal, rand);

    const at = (id: PlaceId): Place => PLACES.find(p => p.id === id) ?? PLACES[0];
    // Projects: a workshop with a door, a window and a stepped roof.
    let p = at('projects');
    boxVoxels(land, p.x - 44, 0, p.z - 32, 11, 7, 8, 8, (i, j, k) =>
      k === 7 && i >= 2 && i <= 3 && j < 5 ? WOOD : k === 7 && i >= 6 && i <= 8 && j >= 3 && j <= 4 ? [0.45, 0.8, 0.9] : CREAM);
    for (let l = 0; l < 4; l++) boxVoxels(land, p.x - 52 + l * 8, 56 + l * 8, p.z - 40 + l * 8, 13 - l * 2, 1, 10 - l * 2, 8, ROOF);
    boxVoxels(land, p.x + 20, 64, p.z - 16, 1, 4, 1, 8, STONE);
    // Arcade: a cabinet (its screen glows, drawn apart).
    p = at('arcade');
    boxVoxels(land, p.x - 15, 0, p.z - 12, 5, 11, 4, 6, (_i, j, k) => (j === 10 ? [0.95, 0.75, 0.2] : j === 5 && k === 3 ? [0.8, 0.25, 0.2] : [0.1, 0.14, 0.3]));
    // Resume: a mailbox with its flag up.
    p = at('resume');
    boxVoxels(land, p.x - 3, 0, p.z - 3, 1, 5, 1, 6, WOOD);
    boxVoxels(land, p.x - 9, 30, p.z - 6, 3, 2, 2, 6, [0.2, 0.42, 0.78]);
    boxVoxels(land, p.x + 9, 36, p.z - 2, 1, 2, 1, 4, [0.88, 0.2, 0.18]);
    // About: a campfire ring and two log seats.
    p = at('about');
    for (let a = 0; a < 8; a++) boxVoxels(land, p.x + Math.cos(a * 0.785) * 14 - 3, 0, p.z + Math.sin(a * 0.785) * 14 - 3, 1, 1, 1, 6, STONE);
    boxVoxels(land, p.x - 34, 0, p.z - 4, 2, 1, 4, 6, WOOD);
    boxVoxels(land, p.x + 24, 0, p.z - 4, 2, 1, 4, 6, WOOD);
    boxVoxels(land, p.x - 6, 0, p.z - 2, 3, 1, 1, 4, [0.25, 0.15, 0.08]);
    // Skills: three slabs in the first three groups' colours, stacked like the other game.
    p = at('skills');
    for (let i = 0; i < 3; i++) boxVoxels(land, p.x - 24 + i * 4, i * 14, p.z - 22 + i * 3, 6, 2, 6, 7, groupTint(i));
    // Contact: a striped lighthouse (its lamp glows, drawn apart).
    p = at('contact');
    boxVoxels(land, p.x - 16, 0, p.z - 16, 4, 13, 4, 8, (_i, j) => (j % 4 < 2 ? [0.95, 0.95, 0.93] : [0.85, 0.24, 0.2]));
    boxVoxels(land, p.x - 20, 104, p.z - 20, 5, 1, 5, 8, SLATE);
    boxVoxels(land, p.x - 12, 128, p.z - 12, 3, 1, 3, 8, SLATE);

    const model = (v: Voxels) => this.renderer.model(v.toArray());
    const cloud = (seed: number) => {
      const v = new Voxels(mulberry(seed));
      buildCloud(v, 0, 0, 0, mulberry(seed));
      return model(v);
    };
    const screen = new Voxels();
    boxVoxels(screen, -9, 0, 0, 3, 3, 1, 6, (i, j) => ((i + j) % 2 ? [0.35, 0.95, 0.6] : [0.2, 0.75, 0.9]));
    const lamp = new Voxels();
    boxVoxels(lamp, -8, 0, -8, 2, 2, 2, 8, [1, 0.9, 0.45]);
    const fire = new Voxels();
    fire.add(0, 3, 0, 6, [1, 0.55, 0.12]);
    fire.add(-3, 8, 2, 5, [1, 0.75, 0.2]);
    fire.add(2, 12, -1, 4, [1, 0.9, 0.4]);
    const shadow = new Voxels();
    shadow.add(0, 0, 0, 1, [0.13, 0.22, 0.08]);

    const chips = new Map<number, Model>();
    for (const group of new Set(this.skills.map(s => s.group))) {
      const tint = groupTint(group);
      const plate = new Voxels();
      for (let x = -7; x <= 7; x++) {
        for (let y = -3; y <= 3; y++) {
          const rim = Math.abs(x) === 7 || Math.abs(y) === 3;
          // A dark face inside a bright rim: the skill's name is written on the face.
          plate.add(x * 2.4, y * 2.4, 0, 2.4, tint, rim ? 1 : 0.22);
        }
      }
      chips.set(group, model(plate));
    }

    this.scenery = {
      land: model(land),
      clouds: [11, 23, 37, 41].map(cloud),
      sun: model(discVoxels(6, 14, (x, y, q) => [1, 0.72 - q * 0.1 + ((x + y) & 1) * 0.03, 0.42 - q * 0.08])),
      shadow: model(shadow),
      screen: model(screen),
      lamp: model(lamp),
      fire: model(fire),
      chips,
    };
  }

  private async loadRoy(): Promise<void> {
    const names = [...Array.from({ length: RUN_FRAMES }, (_, i) => `run-${i + 1}`), 'stand-1', 'wave-1', 'wave-2', 'wave-3'];
    const loaded = await Promise.all(names.map(n => loadBitmap(`${SPRITES}${n}.png`)));
    this.bitmaps = { run: loaded.slice(0, RUN_FRAMES), stand: loaded[RUN_FRAMES], wave: loaded.slice(RUN_FRAMES + 1) };
    if (!this.disposed) this.buildRoy();
  }

  private buildRoy(): void {
    const b = this.bitmaps;
    if (!b) return;
    const figure = (bitmap: Bitmap | null) => {
      if (!bitmap) return null;
      const v = new Voxels();
      spriteVoxels(v, bitmap);
      return this.renderer.model(v.toArray());
    };
    const all = (list: (Bitmap | null)[]) => list.map(figure).filter((m): m is Model => m !== null);
    this.roy = { run: all(b.run), stand: figure(b.stand), wave: all(b.wave) };
  }

  /** After a restored WebGL context every GPU object is gone: build them all again. */
  rebuild(): void {
    this.renderer.build();
    this.buildScenery();
    this.buildRoy();
  }

  /** A short line that rises over Roy ("+ React"). */
  say(text: string): void {
    this.notes.push({ text, age: 0 });
    // Two chips a step apart must not stack six lines over the scene.
    if (this.notes.length > 3) this.notes.shift();
  }

  restart(game: IslandGame): void {
    this.notes = [];
    this.cameraX = game.x * 0.45;
    this.cameraZ = 0;
  }

  tick(dt: number): void {
    this.time += dt;
    for (const n of this.notes) n.age += dt;
    this.notes = this.notes.filter(n => n.age < NOTE_SECONDS);
  }

  /** How far the camera backs off and how closely it follows Roy, for a stage of this shape. */
  private framing(aspect: number): { backOff: number; follow: number; view: V3 } {
    const narrow = Math.max(1, TUNED_ASPECT / aspect);
    const upright = Math.min(1, (narrow - 1) / (UPRIGHT_AT - 1));
    const view: V3 = [0, VIEW[1] + (VIEW_UPRIGHT[1] - VIEW[1]) * upright, VIEW[2] + (VIEW_UPRIGHT[2] - VIEW[2]) * upright];
    return { backOff: narrow ** NARROW_BACK_OFF, follow: narrow > 1.25 ? 0.9 : 0.45, view };
  }

  /**
   * The spot on the ground under a point of the stage (CSS px), or `null` when the point is on
   * the sky or there has been no frame yet.
   */
  groundAt(sx: number, sy: number, width: number, height: number): { x: number; z: number } | null {
    const lens = this.lens;
    if (!lens || width < 2 || height < 2) return null;
    const nx = (sx / width) * 2 - 1, ny = 1 - (sy / height) * 2;
    const reach = Math.tan(FOV / 2);
    const ray = [0, 1, 2].map(i => lens.forward[i] + lens.right[i] * nx * reach * lens.aspect + lens.up[i] * ny * reach);
    // Level or upward: the ray never meets the ground.
    if (ray[1] >= -0.01) return null;
    const k = -lens.eye[1] / ray[1];
    return { x: lens.eye[0] + ray[0] * k, z: lens.eye[2] + ray[2] * k };
  }

  draw(game: IslandGame, width: number, height: number, dt = 0): void {
    const s = this.scenery;
    if (!s || this.renderer.lost || width < 2 || height < 2) return;
    const hour = Math.min(HOUR_TO, HOUR_FROM + game.time * 0.02);
    const sky = skyAt(hour);
    if (sky.css !== this.skyCss) {
      this.skyCss = sky.css;
      this.onSky(sky.css);
    }

    const aspect = width / height;
    const { backOff, follow, view } = this.framing(aspect);
    const ease = dt > 0 ? Math.min(1, dt * 3) : 1;
    this.cameraX += (game.x * follow - this.cameraX) * ease;
    // Only a narrow stage follows Roy in depth: a wide one already shows the whole island.
    this.cameraZ += ((follow > 0.5 ? game.z * 0.6 : 0) - this.cameraZ) * ease;
    const target: V3 = [this.cameraX, TARGET_Y, -4 + this.cameraZ];
    const eye: V3 = [target[0] + view[0] * backOff, view[1] * backOff, target[2] + view[2] * backOff];
    const viewProjection = multiply(perspective(FOV, aspect, 40, 6000), lookAt(eye, target));
    const unit = (v: number[]): V3 => {
      const l = Math.hypot(v[0], v[1], v[2]);
      return [v[0] / l, v[1] / l, v[2] / l];
    };
    const forward = unit([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
    const right = unit([-forward[2], 0, forward[0]]);
    const up: V3 = [right[1] * forward[2] - right[2] * forward[1], right[2] * forward[0] - right[0] * forward[2], right[0] * forward[1] - right[1] * forward[0]];
    this.lens = { eye, forward, right, up, aspect };

    const r = this.renderer, t = this.time;
    r.begin(viewProjection, eye, sky, 1400 * backOff, 3600 * backOff);
    r.draw(s.sun, transform(this.cameraX + 380, -40, -1000), 1, 0);
    for (const c of this.cloudSpots) r.draw(s.clouds[c.kind], transform(((c.x + t * 7 + 900) % 1800) - 900, c.y, c.z), 0.55, 0.3);
    r.draw(s.land, transform(0, 0, 0));

    const at = (id: PlaceId): Place => PLACES.find(p => p.id === id) ?? PLACES[0];
    let p = at('arcade');
    r.draw(s.screen, transform(p.x, 36, p.z + 12.5), 0.85);
    p = at('contact');
    r.draw(s.lamp, transform(p.x, 112, p.z, t * 1.5), 0.6 + 0.4 * Math.sin(t * 4));
    p = at('about');
    r.draw(s.fire, transform(p.x, 4, p.z, t * 2, 1, 1 + Math.sin(t * 13) * 0.25, 1), 1);

    CHIP_SPOTS.forEach(([x, z], i) => {
      if (game.collected[i]) return;
      r.draw(s.chips.get(this.skills[i]?.group ?? 0), transform(x, CHIP_Y + Math.sin(t * 3 + i) * 3, z, Math.sin(t * 1.6 + i) * 0.5), 0.55);
    });
    if (game.goal) r.draw(s.shadow, transform(game.goal.x, 0.6, game.goal.z, t * 3, 10, 1, 10), 0.3);
    r.draw(s.shadow, transform(game.x, 0.5, game.z, 0, 26, 0.8, 10));

    const roy = this.roy;
    const figure = game.moving && roy.run.length
      ? roy.run[Math.floor(game.stride * RUN_RATE) % roy.run.length]
      : game.near && roy.wave.length
        ? roy.wave[Math.floor(t * 2.6) % roy.wave.length]
        : roy.stand;
    // Facing west is the same figure turned half round: its back is the mirror image.
    r.draw(figure ?? undefined, transform(game.x, 0, game.z, game.face === 1 ? 0 : Math.PI, ROY_SCALE, ROY_SCALE, ROY_SCALE));

    this.drawInk(game, projector(viewProjection, width, height), width, height);
  }

  private drawInk(game: IslandGame, project: (x: number, y: number, z: number) => [number, number], width: number, height: number): void {
    const ctx = this.ink;
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const t = this.time;
    const pill = (x: number, y: number, w: number, h: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      // Older Safari has no roundRect: a square pill is fine, a thrown frame is not.
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
      else ctx.rect(x - w / 2, y - h / 2, w, h);
      ctx.fill();
    };

    ctx.font = `800 9px ${FONT}`;
    CHIP_SPOTS.forEach(([x, z], i) => {
      const skill = this.skills[i];
      if (game.collected[i] || !skill) return;
      const [sx, sy] = project(x, CHIP_Y + Math.sin(t * 3 + i) * 3, z + 3);
      ctx.fillStyle = '#fff';
      ctx.fillText(skill.label.toUpperCase(), sx, sy + 0.5, 34);
    });

    ctx.font = `700 12px ${FONT}`;
    for (const place of PLACES) {
      const [px, py] = project(place.x, LABEL_Y[place.id], place.z);
      const w = ctx.measureText(place.name).width + 22;
      const sx = Math.max(w / 2 + 10, Math.min(width - w / 2 - 10, px));
      // Below the HUD: a name must never slide under the pills.
      const sy = Math.max(py, 64);
      const here = place === game.near;
      pill(sx, sy, w, 24, here ? GREEN : `rgba(255, 255, 255, ${game.found.has(place.id) ? 0.92 : 0.74})`);
      ctx.fillStyle = here ? '#fff' : NAVY;
      ctx.fillText(place.name, sx, sy + 0.5);
    }

    ctx.font = `800 13px ${FONT}`;
    this.notes.forEach((note, i) => {
      const [sx, sy] = project(game.x, 74, game.z);
      const rise = note.age * 24 + i * 4;
      ctx.globalAlpha = Math.min(1, (NOTE_SECONDS - note.age) * 3);
      pill(sx, sy - rise, ctx.measureText(note.text).width + 22, 26, 'rgba(255, 255, 255, 0.92)');
      ctx.fillStyle = NAVY;
      ctx.fillText(note.text, sx, sy - rise + 0.5);
      ctx.globalAlpha = 1;
    });
  }

  dispose(): void {
    this.disposed = true;
    this.renderer.dispose();
  }
}
