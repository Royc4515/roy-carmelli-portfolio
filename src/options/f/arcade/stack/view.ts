import { buildCloud, buildIsland, buildTree, mulberry, samplePalette, spriteVoxels, Voxels, type Bitmap, type Rgb } from '../../voxels';
import { CubeRenderer, lookAt, multiply, perspective, projector, transform, type Model, type V3 } from './renderer';
import { hourAt, NIGHTFALL, skyAt, START_HOUR } from './sky';
import { groupTint, type StackSkill } from './skills';
import { isolate, type HeightMark } from './board';
import { BASE_SIZE, BLOCK_H, CELL, type Block, type StackGame } from './stackGame';

/**
 * Draws a `StackGame`: the voxel scene on the WebGL canvas and, on a 2D canvas over it, what
 * cubes cannot show: each block's name on its face and the short notes ("Perfect x3").
 * Everything that is only for the eye (camera easing, Roy's hop, the flash) lives here, so the
 * rules in `stackGame.ts` stay plain numbers.
 */

const FOV = (27 * Math.PI) / 180;
/** From the point the camera looks at to the camera, at the distance tuned for a wide stage. */
const VIEW: V3 = [306, 232, 470];
const VIEW_LENGTH = Math.hypot(VIEW[0], VIEW[1], VIEW[2]);
/** The stage shape the camera was tuned on. A narrower stage backs the camera off (see `camera`). */
const TUNED_ASPECT = 800 / 446;
/** 1 would fit the whole slide across a narrow stage and leave the tower a speck; see `camera`. */
const NARROW_BACK_OFF = 0.7;
const ROY_SCALE = 0.62;
const SPRITES = '/assets/sprites/';
const FOUNDATION: Rgb = [0.62, 0.64, 0.7];
const INK = 'rgba(15, 27, 51, 0.88)';
const FONT = "'Bricolage Grotesque Variable', 'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif";
/** Blocks this far below the camera's target are off screen: their GPU models are released. */
const KEEP_BELOW = 900;
/** Height marks drawn at once: the nearest ones above the tower. More would crowd a phone. */
const MARKS_SHOWN = 3;
/** Between a mark's ring and its label. */
const MARK_GAP = 8;

export interface Note {
  text: string;
  tone: 'good' | 'bad' | 'plain';
}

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

/** A block as cubes: a lit top layer with a brighter rim, darker toward the underside. */
export function slabVoxels(w: number, d: number, tint: Rgb, rand: () => number): Voxels {
  const out = new Voxels(rand);
  const nx = Math.max(1, Math.round(w / CELL)), nz = Math.max(1, Math.round(d / CELL)), ny = BLOCK_H / CELL;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      for (let k = 0; k < nz; k++) {
        // Only the shell is ever seen.
        if (i > 0 && i < nx - 1 && j > 0 && j < ny - 1 && k > 0 && k < nz - 1) continue;
        const rim = i === 0 || i === nx - 1 || k === 0 || k === nz - 1;
        const layer = j === ny - 1 ? (rim ? 1.12 : 1) : j === ny - 2 ? 0.82 : 0.66;
        out.add(-w / 2 + (i + 0.5) * CELL, (j + 0.5) * CELL, -d / 2 + (k + 0.5) * CELL, CELL, tint, layer * (0.94 + rand() * 0.12));
      }
    }
  }
  return out;
}

function discVoxels(radius: number, size: number, colour: (x: number, y: number, r: number) => Rgb): Voxels {
  const out = new Voxels();
  for (let x = -radius; x <= radius; x++) {
    for (let y = -radius; y <= radius; y++) {
      if (x * x + y * y <= radius * radius + 1) out.add(x * size, y * size, 0, size, colour(x, y, Math.hypot(x, y) / radius));
    }
  }
  return out;
}

interface Scenery {
  island: Model;
  clouds: Model[];
  sun: Model;
  moon: Model;
  star: Model;
}

export class StackView {
  private scenery: Scenery | null = null;
  private roy: { stand: Model | null; wave: Model[] } = { stand: null, wave: [] };
  private royBitmaps: { stand: Bitmap | null; wave: (Bitmap | null)[] } | null = null;
  private blockModels = new Map<number, Model>();
  private readonly rand = mulberry(20261216);
  private readonly cloudSpots: { x: number; y: number; z: number; kind: number; drift: number }[];
  private readonly starSpots: { x: number; y: number; z: number }[];
  private time = 0;
  private cameraY = 0;
  private royAt: [number, number, number] = [0, BLOCK_H, 0];
  private hop = 0;
  private flash = 0;
  private shake = 0;
  private cheer = false;
  private pops = new Map<number, number>();
  private note: (Note & { age: number }) | null = null;
  private marks: readonly HeightMark[] = [];
  private skyCss = '';
  private disposed = false;

  constructor(
    private readonly renderer: CubeRenderer,
    private readonly ink: CanvasRenderingContext2D | null,
    private readonly skills: readonly StackSkill[],
    private readonly onSky: (css: string) => void,
  ) {
    const r = this.rand;
    this.cloudSpots = Array.from({ length: 16 }, (_, i) => ({
      x: -520 + r() * 600, y: 60 + i * 95 + (r() - 0.5) * 60, z: -520 + r() * 400, kind: i % 4, drift: 4 + r() * 10,
    }));
    this.starSpots = Array.from({ length: 40 }, () => ({ x: -900 + r() * 1200, y: r() * 900, z: -900 + r() * 400 }));
    this.buildScenery();
    void this.loadRoy();
  }

  private buildScenery(): void {
    const r = this.rand, pal = samplePalette(null, 0);
    const land = new Voxels(r);
    buildIsland(land, 0, 170, pal, r);
    for (const [x, z, h] of [[-118, -62, 9], [108, -88, 11], [-124, 70, 8], [126, 58, 10]]) buildTree(land, x, z, h, pal, r);
    const cloud = (seed: number) => {
      const v = new Voxels(mulberry(seed));
      buildCloud(v, 0, 0, 0, mulberry(seed));
      return this.renderer.model(v.toArray());
    };
    this.scenery = {
      island: this.renderer.model(land.toArray()),
      clouds: [11, 23, 37, 41].map(cloud),
      sun: this.renderer.model(discVoxels(6, 14, (x, y, q) => [1, 0.72 - q * 0.1 + ((x + y) & 1) * 0.03, 0.42 - q * 0.08]).toArray()),
      moon: this.renderer.model(discVoxels(5, 14, (x, y) => {
        const s = 0.9 + ((x * 3 + y) & 1) * 0.06;
        return [0.86 * s, 0.9 * s, s];
      }).toArray()),
      star: this.renderer.model(new Float32Array([0, 0, 0, 5, 1, 1, 0.9, 0])),
    };
  }

  private async loadRoy(): Promise<void> {
    const [stand, ...wave] = await Promise.all(['stand-1', 'wave-1', 'wave-2', 'wave-3'].map(n => loadBitmap(`${SPRITES}${n}.png`)));
    this.royBitmaps = { stand, wave };
    if (!this.disposed) this.buildRoy();
  }

  private buildRoy(): void {
    const b = this.royBitmaps;
    if (!b) return;
    const figure = (bitmap: Bitmap | null) => {
      if (!bitmap) return null;
      const v = new Voxels();
      spriteVoxels(v, bitmap);
      return this.renderer.model(v.toArray());
    };
    this.roy = { stand: figure(b.stand), wave: b.wave.map(figure).filter((m): m is Model => m !== null) };
  }

  /** After a restored WebGL context every GPU object is gone: build them all again. */
  rebuild(): void {
    this.renderer.build();
    this.blockModels.clear();
    this.buildScenery();
    this.buildRoy();
  }

  /** A short line over the tower. */
  say(note: Note): void {
    this.note = { ...note, age: 0 };
  }

  /** Heights to chase, lowest first (see `heightMarks`); an empty list draws none. */
  setMarks(marks: readonly HeightMark[]): void {
    this.marks = marks;
  }

  /** A block has just landed: Roy hops, the block settles, a perfect drop flashes. */
  landed(block: Block, perfect: boolean): void {
    this.hop = 1;
    this.pops.set(block.id, 1);
    if (perfect) this.flash = 0.35;
  }

  missed(): void {
    this.shake = 8;
  }

  /** Roy waves instead of standing: while the result card is up. */
  setCheer(on: boolean): void {
    this.cheer = on;
  }

  /** Snap the eased values to a fresh game, so a restart does not pan down from the old tower. */
  restart(game: StackGame): void {
    this.cameraY = game.top.y;
    this.royAt = [game.top.x, game.top.y + BLOCK_H, game.top.z];
    this.note = null;
    this.flash = 0;
    this.shake = 0;
    this.pops.clear();
  }

  tick(dt: number, game: StackGame): void {
    this.time += dt;
    this.shake = Math.max(0, this.shake - 40 * dt);
    this.flash = Math.max(0, this.flash - 2.5 * dt);
    this.hop = Math.max(0, this.hop - 3.2 * dt);
    for (const [id, v] of this.pops) {
      if (v - dt * 5 <= 0) this.pops.delete(id);
      else this.pops.set(id, v - dt * 5);
    }
    if (this.note && (this.note.age += dt) > 1) this.note = null;
    // Roy rides the sliding block, and stands on the tower between blocks.
    const on = game.moving ?? game.top;
    const quick = Math.min(1, dt * (game.moving ? 30 : 10));
    this.royAt[0] += (on.x - this.royAt[0]) * quick;
    this.royAt[2] += (on.z - this.royAt[2]) * quick;
    this.royAt[1] += (on.y + BLOCK_H - this.royAt[1]) * Math.min(1, dt * 14);
    this.cameraY += (game.top.y - this.cameraY) * Math.min(1, dt * 4);
  }

  /**
   * Where the camera stands for a stage of this shape. It was tuned on a wide stage; on a
   * narrower one (a phone held upright) it backs away, but by less than the full ratio: there the
   * block slides in from beyond the edge, which keeps the tower large enough to aim at. It also
   * looks a little higher, so the tower's top does not sit in the middle of all that sky.
   */
  private camera(aspect: number): { eye: V3; target: V3; distance: number } {
    const back = Math.max(1, (TUNED_ASPECT / aspect) ** NARROW_BACK_OFF);
    const distance = VIEW_LENGTH * back;
    const halfHeight = distance * Math.tan(FOV / 2);
    const jitter = this.shake > 0.5 ? (Math.random() * 2 - 1) * this.shake * 0.4 : 0;
    const target: V3 = [-6, this.cameraY + 44 + (back - 1) * halfHeight * 0.12, 0];
    const eye: V3 = [target[0] + VIEW[0] * back + jitter, target[1] + VIEW[1] * back, target[2] + VIEW[2] * back];
    return { eye, target, distance };
  }

  private modelFor(block: Block): Model {
    let model = this.blockModels.get(block.id);
    if (!model) {
      const tint = block.skill < 0 ? FOUNDATION : groupTint(this.skills[block.skill].group);
      model = this.renderer.model(slabVoxels(block.w, block.d, tint, mulberry(block.id * 7919)).toArray());
      this.blockModels.set(block.id, model);
    }
    return model;
  }

  /** `width` and `height` are the stage in CSS pixels; the 2D canvas is already scaled to them. */
  draw(game: StackGame, width: number, height: number): void {
    const s = this.scenery;
    if (!s || this.renderer.lost || width < 2 || height < 2) return;
    const hour = hourAt(game.level);
    const sky = skyAt(hour);
    if (sky.css !== this.skyCss) {
      this.skyCss = sky.css;
      this.onSky(sky.css);
    }
    const { eye, target, distance } = this.camera(width / height);
    const viewProjection = multiply(perspective(FOV, width / height, 40, distance * 12), lookAt(eye, target));
    const r = this.renderer, camY = this.cameraY;
    r.begin(viewProjection, eye, sky, distance * 2.5, distance * 7);

    const day = hour < NIGHTFALL;
    r.draw(day ? s.sun : s.moon, transform(-640, camY + 250 - (hour - START_HOUR) * 70 + (day ? 0 : 420), -900, 0.6), 1, 0);
    if (sky.night) {
      for (const star of this.starSpots) {
        const twinkle = 1 + Math.sin(this.time * 3 + star.x);
        r.draw(s.star, transform(star.x, camY - 300 + star.y, star.z, 0, twinkle, 1, 1), 1, 0);
      }
    }
    for (const c of this.cloudSpots) {
      // Clouds wrap around the camera's height, so there are always some however tall the tower is.
      const y = camY - 300 + ((((c.y - camY + 300) % 1500) + 1500) % 1500);
      r.draw(s.clouds[c.kind], transform(c.x + ((this.time * c.drift) % 600), y, c.z), sky.night ? 0.12 : 0.55, 0.3);
    }
    if (camY < KEEP_BELOW) r.draw(s.island, transform(0, -0.5, 0));

    const seen = new Set<number>();
    for (const b of game.blocks) {
      if (b.y < camY - KEEP_BELOW) continue;
      seen.add(b.id);
      const pop = this.pops.get(b.id) ?? 0;
      r.draw(this.modelFor(b), transform(b.x, b.y - pop * 3, b.z, 0, 1 + pop * 0.04, 1, 1 + pop * 0.04));
    }
    for (const f of game.falling) {
      seen.add(f.id);
      r.draw(this.modelFor(f), transform(f.x, f.y, f.z, f.spin * 0.3));
    }
    if (game.moving) {
      seen.add(game.moving.id);
      r.draw(this.modelFor(game.moving), transform(game.moving.x, game.moving.y, game.moving.z), 0.12);
    }
    for (const [id, model] of this.blockModels) {
      if (seen.has(id)) continue;
      r.free(model);
      this.blockModels.delete(id);
    }

    const waving = this.cheer || this.flash > 0;
    const figure = waving && this.roy.wave.length ? this.roy.wave[Math.floor(this.time * 6) % this.roy.wave.length] : this.roy.stand;
    r.draw(figure ?? undefined, transform(this.royAt[0], this.royAt[1] + Math.sin(this.hop * Math.PI) * 16, this.royAt[2], 0, ROY_SCALE, ROY_SCALE, ROY_SCALE));

    this.drawInk(game, projector(viewProjection, width, height), width, height);
  }

  private drawInk(game: StackGame, project: (x: number, y: number, z: number) => [number, number], width: number, height: number): void {
    const ctx = this.ink;
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    // Names are painted on each block's front face, in that face's own perspective.
    const labelled: Block[] = game.blocks.slice(-14);
    if (game.moving) labelled.push(game.moving);
    for (const b of labelled) {
      if (b.skill < 0 || b.w < CELL * 7) continue;
      const label = this.skills[b.skill].label.toUpperCase();
      const front = b.z + b.d / 2;
      const topLeft = project(b.x - b.w / 2, b.y + BLOCK_H, front);
      const topRight = project(b.x + b.w / 2, b.y + BLOCK_H, front);
      const bottomLeft = project(b.x - b.w / 2, b.y, front);
      ctx.save();
      ctx.transform(
        (topRight[0] - topLeft[0]) / b.w, (topRight[1] - topLeft[1]) / b.w,
        (bottomLeft[0] - topLeft[0]) / BLOCK_H, (bottomLeft[1] - topLeft[1]) / BLOCK_H,
        topLeft[0], topLeft[1],
      );
      ctx.font = `800 11.5px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = INK;
      // A long name on a trimmed block is squeezed to the face rather than cut off.
      ctx.fillText(label, b.w / 2, BLOCK_H / 2 + 0.5, b.w - 8);
      ctx.restore();
    }
    this.drawMarks(ctx, game, project, height);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.flash * 0.35})`;
      ctx.fillRect(0, 0, width, height);
    }
    const note = this.note;
    if (note) {
      const top = game.top;
      const [x, y0] = project(top.x, top.y + 104, top.z);
      const y = Math.max(86, y0) - note.age * 22;
      ctx.globalAlpha = Math.min(1, (1 - note.age) * 3);
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(note.text).width + 28;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      // Safari before 16 has no roundRect: a square pill there, not a missing one.
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x - w / 2, y - 16, w, 32, 16);
      else ctx.rect(x - w / 2, y - 16, w, 32);
      ctx.fill();
      ctx.fillStyle = note.tone === 'good' ? '#0b6b3a' : note.tone === 'bad' ? '#c2362a' : '#0f1b33';
      ctx.fillText(note.text, x, y + 0.5);
      ctx.globalAlpha = 1;
    }
  }

  /**
   * Other players' bests (and the visitor's own) as dashed outlines of the tower's footprint, each
   * at the height where the tower ties it: a ring to build up through. Only the nearest few above
   * the tower are shown, and a label that does not fit a narrow stage falls back to the bare
   * height, then to nothing.
   */
  private drawMarks(ctx: CanvasRenderingContext2D, game: StackGame, project: (x: number, y: number, z: number) => [number, number], height: number): void {
    const half = BASE_SIZE / 2;
    let shown = 0;
    for (const mark of this.marks) {
      if (mark.height < game.level) continue; // already passed
      if (shown >= MARKS_SHOWN) break;
      const y = (mark.height + 1) * BLOCK_H; // the top face of block number `height`
      // Left, front, right, back: the footprint's corners as this camera sees them.
      const ring = [project(-half, y, half), project(half, y, half), project(half, y, -half), project(-half, y, -half)];
      const [left, top] = ring[0];
      if (top < 64) break; // under the HUD: this one and every higher one are still off screen
      if (top > height - 12) continue;
      shown++;
      const colour = mark.own ? '#ffd166' : '#ffffff';
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.lineJoin = 'round';
      // A dark line under a light one: the sky behind runs from noon to night.
      for (const [stroke, width] of [['rgba(10, 16, 32, 0.4)', 3.5], [colour, 1.75]] as const) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.beginPath();
        ring.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.font = `700 11.5px ${FONT}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const room = left - MARK_GAP - 6;
      const text = [`${isolate(mark.label)} · ${mark.height}`, String(mark.height)].find(t => ctx.measureText(t).width + 16 <= room);
      if (text) {
        const w = ctx.measureText(text).width + 16, x = left - MARK_GAP - w;
        ctx.fillStyle = 'rgba(10, 16, 32, 0.7)';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') ctx.roundRect(x, top - 10, w, 20, 10);
        else ctx.rect(x, top - 10, w, 20);
        ctx.fill();
        ctx.fillStyle = colour;
        ctx.fillText(text, x + 8, top + 0.5);
      }
      ctx.restore();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.renderer.dispose();
  }
}
