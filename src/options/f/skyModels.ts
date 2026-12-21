import { FLOATS, Voxels, type Rgb } from './voxels';
import type { Festive } from './sky';

/**
 * Small voxel models for the sky and the calendar: the cloud pool, rain and snow, and one
 * decoration per special day. Plain instance data, like everything in voxels.ts.
 */

const U = 3; // decorations are built from 3-unit cubes, the same grain as the totems

const COL = {
  gold: [0.93, 0.74, 0.25] as Rgb,
  goldDark: [0.72, 0.52, 0.16] as Rgb,
  white: [0.97, 0.96, 0.92] as Rgb,
  cream: [0.93, 0.88, 0.74] as Rgb,
  wood: [0.47, 0.31, 0.18] as Rgb,
  woodDark: [0.34, 0.22, 0.13] as Rgb,
  silver: [0.76, 0.79, 0.84] as Rgb,
  blue: [0.13, 0.33, 0.78] as Rgb,
  leaf: [0.25, 0.5, 0.2] as Rgb,
  leafDark: [0.17, 0.38, 0.16] as Rgb,
  red: [0.86, 0.22, 0.2] as Rgb,
  orange: [0.96, 0.55, 0.16] as Rgb,
  yellow: [0.99, 0.86, 0.3] as Rgb,
  purple: [0.52, 0.27, 0.7] as Rgb,
  pink: [0.95, 0.45, 0.65] as Rgb,
  teal: [0.16, 0.66, 0.62] as Rgb,
  flame: [1.0, 0.6, 0.15] as Rgb,
  apple: [0.8, 0.12, 0.12] as Rgb,
  honey: [0.95, 0.6, 0.1] as Rgb,
  pomegranate: [0.58, 0.07, 0.15] as Rgb,
  wine: [0.45, 0.05, 0.12] as Rgb,
  matzah: [0.9, 0.78, 0.52] as Rgb,
  stone: [0.55, 0.55, 0.57] as Rgb,
  limestone: [0.9, 0.81, 0.6] as Rgb,
  soil: [0.36, 0.24, 0.15] as Rgb,
  green: [0.4, 0.68, 0.26] as Rgb,
  blossom: [0.98, 0.8, 0.86] as Rgb,
  navy: [0.12, 0.2, 0.45] as Rgb,
  flagBlue: [0.0, 0.22, 0.72] as Rgb,
  flameTip: [1.0, 0.92, 0.5] as Rgb,
  // The bonfire's layers, deeper than the candle flame so each keeps its hue when it glows.
  fireRed: [0.88, 0.18, 0.05] as Rgb,
  fireOrange: [0.96, 0.42, 0.08] as Rgb,
  fireYellow: [1.0, 0.74, 0.18] as Rgb,
  fireCore: [1.0, 0.92, 0.55] as Rgb,
};

export interface Range {
  start: number;
  count: number;
}

class Builder {
  /** Cell -> where its cube's colour sits in `out.data`, so a later box repaints a cell. */
  private cells = new Map<string, number>();
  constructor(readonly out: Voxels, private ox: number, private oz: number) {}
  /**
   * A filled box in grid cells (inclusive), y up from the ground. A cell that is already
   * filled takes the new colour instead of getting a second cube: two cubes in one place
   * z-fight, and the detail painted over a surface (a stripe, the wine in a cup) vanished.
   */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: Rgb, shade = 1): void {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const key = `${x},${y},${z}`;
      const at = this.cells.get(key);
      if (at !== undefined) {
        this.out.data[at] = c[0] * shade;
        this.out.data[at + 1] = c[1] * shade;
        this.out.data[at + 2] = c[2] * shade;
        continue;
      }
      this.cells.set(key, this.out.data.length + 4); // the colour follows x, y, z and size
      this.out.add(this.ox + x * U, y * U + U / 2, this.oz + z * U, U, c, shade);
    }
  }
  /** A rough ball of cells: fruit, a treetop, a finial. */
  ball(cx: number, cy: number, cz: number, r: number, c: Rgb | (() => Rgb), shade = 1): void {
    const reach = Math.ceil(r);
    for (let x = -reach; x <= reach; x++) for (let y = -reach; y <= reach; y++) for (let z = -reach; z <= reach; z++) {
      if (x * x + y * y + z * z > r * r + 0.3) continue;
      this.box(cx + x, cy + y, cz + z, cx + x, cy + y, cz + z, typeof c === 'function' ? c() : c, shade);
    }
  }
  /**
   * A cube of any size at a point in units from the decoration's foot (y is its centre). Only
   * the flag uses it: a star of David cannot be drawn on the 3-unit grid.
   */
  dot(x: number, y: number, z: number, size: number, c: Rgb, shade = 1): void {
    this.out.add(this.ox + x, y, this.oz + z, size, c, shade);
  }
  flame(x: number, y: number, z: number, scale = 1): void {
    this.out.add(this.ox + x * U, y * U + U / 2 * scale, this.oz + z * U, U * 0.95 * scale, COL.flame);
    this.out.add(this.ox + x * U, y * U + U * 1.35 * scale, this.oz + z * U, U * 0.55 * scale, COL.flameTip);
  }
}

/**
 * Where the day's decoration stands on the hero island, and how large it is drawn, for each
 * framing. Wide screens show the whole island beside the text, so the decoration stands big in
 * front of the trees; a phone crops the island's right side close to Roy, so there it stays at
 * its built size and closer in.
 */
export const FESTIVE_PLACE = {
  // don't touch / tuned so the widest model (the bunting) stays on the island and clear of
  // Roy's waving arm, in front of the trees: further back at 1x every decoration hid among the
  // trunks and read as a speck on a laptop screen.
  wide: { x: 54, z: 2, scale: 1.6 },
  // don't touch / at the wide placement the sukkah, hanukkiah and bunting ran off a phone's edge.
  narrow: { x: 36, z: -14, scale: 1.2 },
} as const;

export interface FestiveModels {
  statics: Voxels;
  staticRanges: Record<Festive, Range>;
  flames: Voxels;
  flameRanges: Record<Festive, Range>;
  /** The point the models are built around (their foot); `FESTIVE_PLACE` moves it. */
  at: [number, number, number];
}

/** Distance from point p to the segment a-b, all in flag pixels. */
function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Israel's flag on a pole at grid column `pole`, flying to the right (`fly` 1) or the left (-1;
 * the flag is symmetric, so its back reads the same). `top` is the cell row the flag's top edge
 * hangs from: the pole's top for a raised flag, lower for half-mast. The cloth
 * is 30 x 22 one-unit pixels (the real 11:8), with the proportions of the law's drawing:
 * 2-unit margins, 3-unit stripes and a star of two triangles in the white band.
 */
function israeliFlag(s: Builder, pole: number, top: number, fly: 1 | -1 = 1, z = 0): void {
  s.box(pole, 0, z, pole, 15, z, COL.silver);
  s.box(pole, 16, z, pole, 16, z, COL.gold);
  const W = 30, H = 22, roof = top * U + U;
  const left = fly > 0 ? pole * U + U / 2 + 0.5 : pole * U - U / 2 - 0.5 - W;
  const cx = W / 2, cy = H / 2, r = 5.2;
  const up = [[cx, cy - r], [cx - r * 0.866, cy + r / 2], [cx + r * 0.866, cy + r / 2]];
  const down = [[cx, cy + r], [cx - r * 0.866, cy - r / 2], [cx + r * 0.866, cy - r / 2]];
  const edges = [up, down].flatMap(t => t.map((p, i) => [p, t[(i + 1) % 3]]));
  for (let row = 0; row < H; row++) {
    for (let col = 0; col < W; col++) {
      const stripe = (row >= 2 && row < 5) || (row >= H - 5 && row < H - 2);
      const star = edges.some(([a, b]) => segmentDistance(col + 0.5, row + 0.5, a[0], a[1], b[0], b[1]) < 0.62);
      s.dot(left + col, roof - row - 0.5, z * U, 1, stripe || star ? COL.flagBlue : COL.white);
    }
  }
}

/** A memorial candle (ner neshama): wax in a glass, a tin rim, one flame. */
function memorialCandle(s: Builder, f: Builder, x: number, z: number): void {
  s.box(x - 2, 0, z - 2, x + 2, 0, z + 2, COL.stone, 0.62); // a dark stone step
  s.box(x - 1, 1, z - 1, x + 1, 3, z + 1, COL.white, 0.96);
  for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    s.box(x + dx, 4, z + dz, x + dx, 4, z + dz, COL.silver);
  }
  s.box(x, 4, z, x, 4, z, COL.woodDark, 0.5); // the wick's well
  f.flame(x, 5, z, 1.2);
}

/**
 * One decoration per special day, all on the hero island behind Roy's path (he runs along
 * z = 24; these stand at z < 0), to the right of where he waves.
 */
export function buildFestive(rand: () => number): FestiveModels {
  const at: [number, number, number] = [0, 0, 0];
  const statics = new Voxels(rand);
  const flames = new Voxels(rand);
  const staticRanges = {} as Record<Festive, Range>;
  const flameRanges = {} as Record<Festive, Range>;
  const model = (key: Festive, build: (s: Builder, f: Builder) => void) => {
    const s0 = statics.count, f0 = flames.count;
    build(new Builder(statics, at[0], at[2]), new Builder(flames, at[0], at[2]));
    staticRanges[key] = { start: s0, count: statics.count - s0 };
    flameRanges[key] = { start: f0, count: flames.count - f0 };
  };

  // Hanukkiah: eight branches and a taller shamash in the middle. Flames are emitted shamash
  // first, then from the right, so drawing the first 2 * (1 + n) cubes lights n candles.
  model('hanukkah', (s, f) => {
    s.box(-5, 0, -1, 5, 0, 1, COL.goldDark);
    s.box(-3, 1, 0, 3, 1, 0, COL.gold);
    s.box(0, 2, 0, 0, 7, 0, COL.gold);
    s.box(-8, 6, 0, 8, 6, 0, COL.gold);
    for (const x of [-8, -6, -4, -2, 2, 4, 6, 8]) {
      s.box(x, 7, 0, x, 7, 0, COL.goldDark);
      s.box(x, 8, 0, x, 9, 0, COL.white);
    }
    s.box(0, 8, 0, 0, 8, 0, COL.goldDark);
    s.box(0, 9, 0, 0, 11, 0, COL.white);
    f.flame(0, 12, 0);
    for (const x of [8, 6, 4, 2, -2, -4, -6, -8]) f.flame(x, 10, 0);
  });

  // Shabbat: two candles on a small covered table.
  model('shabbat', (s, f) => {
    for (const [x, z] of [[-4, -2], [4, -2], [-4, 2], [4, 2]]) s.box(x, 0, z, x, 3, z, COL.woodDark);
    s.box(-5, 4, -3, 5, 4, 3, COL.wood);
    s.box(-5, 5, -3, 5, 5, 3, COL.white);
    s.box(-5, 3, 3, 5, 4, 3, COL.white); // the cloth hangs over the front edge
    for (const x of [-2, 2]) {
      s.box(x, 6, 0, x, 6, 0, COL.silver);
      s.box(x, 7, 0, x, 7, 0, COL.silver, 0.85);
      s.box(x, 8, 0, x, 10, 0, COL.white);
      f.flame(x, 11, 0);
    }
  });

  // Birthday: a two-tier cake with five candles, and two balloons on strings.
  model('birthday', (s, f) => {
    s.box(-5, 0, -5, 5, 0, 5, COL.silver, 0.9); // the plate
    s.box(-4, 1, -4, 4, 3, 4, COL.cream);
    s.box(-4, 4, -4, 4, 4, 4, COL.pink);
    // Icing running down the lower tier.
    for (const [x, z] of [[-4, -2], [-4, 3], [4, -3], [4, 1], [-1, 4], [3, 4], [-3, -4], [2, -4]]) s.box(x, 3, z, x, 3, z, COL.pink);
    s.box(-2, 5, -2, 2, 6, 2, COL.white);
    s.box(-2, 7, -2, 2, 7, 2, COL.pink);
    const candles: Array<[number, number, Rgb]> = [[-2, -2, COL.red], [2, -2, COL.teal], [0, 0, COL.yellow], [-2, 2, COL.blue], [2, 2, COL.purple]];
    for (const [x, z, c] of candles) {
      s.box(x, 8, z, x, 9, z, c);
      f.flame(x, 10, z);
    }
    // Balloons rise behind the cake: out at its sides the left one covered Roy's waving arm.
    const balloons: Array<[number, Rgb, number]> = [[-3, COL.red, 17], [4, COL.blue, 20]];
    for (const [x, c, top] of balloons) {
      s.box(x, 0, -7, x, top - 4, -7, COL.woodDark, 0.8);
      s.box(x - 1, top - 3, -8, x + 1, top, -6, c);
      s.box(x, top + 1, -7, x, top + 1, -7, c, 1.1);
    }
  });

  // Sukkah: three low walls, an open front, a roof of branches with gaps (you see the sky
  // through it), and decorations hanging inside.
  model('sukkot', s => {
    for (const [x, z] of [[-7, -5], [7, -5], [-7, 5], [7, 5]]) s.box(x, 0, z, x, 11, z, COL.woodDark);
    s.box(-6, 0, -5, 6, 7, -5, COL.cream);
    s.box(-6, 4, -5, 6, 4, -5, COL.blue, 0.9);
    s.box(-7, 0, -4, -7, 7, 4, COL.cream, 0.92);
    s.box(7, 0, -4, 7, 7, 4, COL.cream, 0.92);
    for (let z = -6; z <= 6; z += 2) s.box(-8, 12, z, 8, 12, z, z % 4 === 0 ? COL.leaf : COL.leafDark);
    for (let n = 0; n < 16; n++) {
      const x = -8 + Math.floor(rand() * 17), z = -6 + Math.floor(rand() * 13);
      s.box(x, 13, z, x, 13, z, rand() < 0.5 ? COL.leaf : COL.leafDark);
    }
    const hang: Rgb[] = [COL.red, COL.yellow, COL.orange, COL.purple, COL.red, COL.yellow];
    hang.forEach((c, n) => {
      const x = -5 + n * 2, z = n % 2 === 0 ? 1 : -2;
      s.box(x, 10, z, x, 11, z, COL.woodDark, 0.8);
      s.box(x, 9, z, x, 9, z, c);
    });
  });

  // Independence Day: blue and white bunting between two poles (narrow enough to fit the
  // island at the decorations' scale).
  model('independence', s => {
    for (const x of [-9, 9]) s.box(x, 0, 0, x, 14, 0, COL.silver);
    for (let x = -8; x <= 8; x++) {
      const sag = Math.round(2.2 * (1 - (x / 8) ** 2));
      const y = 14 - sag;
      s.box(x, y, 0, x, y, 0, COL.white, 0.8);
      if ((x + 8) % 2 === 0) {
        const c = ((x + 8) / 2) % 2 === 0 ? COL.blue : COL.white;
        s.box(x, y - 2, 0, x, y - 1, 0, c);
        s.box(x, y - 3, 0, x, y - 3, 0, c, 0.92);
      }
    }
  });

  // Purim: a gragger and a mask on a stick.
  model('purim', s => {
    s.box(-5, 0, 0, -5, 6, 0, COL.wood);
    s.box(-8, 7, -1, -2, 9, 1, COL.red);
    s.box(-8, 8, -1, -2, 8, 1, COL.yellow);
    s.box(-9, 7, 0, -9, 9, 0, COL.teal);
    s.box(6, 0, 0, 6, 6, 0, COL.woodDark);
    s.box(2, 7, 0, 10, 10, 0, COL.purple);
    s.box(2, 11, 0, 3, 11, 0, COL.gold);
    s.box(9, 11, 0, 10, 11, 0, COL.gold);
    s.box(2, 7, 1, 10, 7, 1, COL.gold);
    s.box(3, 9, 1, 4, 9, 1, COL.woodDark, 0.4); // eye holes, drawn as dark insets
    s.box(8, 9, 1, 9, 9, 1, COL.woodDark, 0.4);
    s.box(6, 8, 1, 6, 8, 1, COL.pink);
  });

  // Rosh Hashanah: an apple, a jar of honey with its dipper and a pomegranate on a plate.
  model('roshhashanah', s => {
    for (let x = -8; x <= 8; x++) for (let z = -3; z <= 3; z++) {
      if ((x / 8.4) ** 2 + (z / 3.6) ** 2 <= 1) s.box(x, 0, z, x, 0, z, COL.silver, 0.92);
    }
    s.ball(-5, 2.6, 0, 2.2, COL.apple);
    s.box(-5, 5, 0, -5, 5, 0, COL.woodDark);
    s.box(-4, 5, 0, -4, 5, 0, COL.leaf);
    s.box(-1, 1, -1, 1, 4, 1, COL.honey);
    s.box(-1, 4, -1, 1, 4, 1, COL.honey, 1.15); // the honey's surface catches the light
    s.box(-1, 5, -1, 1, 5, 1, COL.cream);
    s.box(1, 5, 0, 2, 7, 0, COL.wood); // the dipper, leaning out of the lid
    s.box(2, 8, 0, 2, 8, 0, COL.honey);
    s.ball(5, 2.2, 0, 1.8, COL.pomegranate);
    s.box(4, 4, 0, 6, 4, 0, COL.pomegranate, 0.8);
    s.box(5, 5, 0, 5, 5, 0, COL.pomegranate, 0.7);
  });

  // Yom Kippur: a lectern with a white cloth and an open prayer book. White, and nothing lit.
  model('yomkippur', s => {
    s.box(-3, 0, -2, 3, 0, 1, COL.woodDark);
    s.box(-1, 1, -1, 1, 6, 0, COL.wood);
    s.box(-4, 7, -2, 4, 7, 1, COL.wood);
    s.box(-4, 8, -2, 4, 8, 0, COL.wood, 0.9); // the slant, stepped up toward the back
    s.box(-4, 4, 2, 4, 7, 2, COL.white); // the cloth over the front
    for (const y of [5, 6]) s.box(-4, y, 2, 4, y, 2, y === 5 ? COL.navy : COL.white);
    s.box(-3, 8, 1, -1, 8, 1, COL.white);
    s.box(1, 8, 1, 3, 8, 1, COL.white);
    s.box(-3, 9, -1, -1, 9, -1, COL.white, 0.94);
    s.box(1, 9, -1, 3, 9, -1, COL.white, 0.94);
    s.box(0, 8, 0, 0, 9, 1, COL.navy); // the spine
  });

  // Simchat Torah: a dressed Torah scroll between two holiday flags, each with an apple on top.
  model('simchattorah', s => {
    for (const x of [-2, 2]) {
      s.box(x, 0, 0, x, 0, 0, COL.wood);
      s.box(x, 9, 0, x, 10, 0, COL.wood);
      s.box(x, 11, 0, x, 12, 0, COL.silver);
      s.box(x, 13, 0, x, 13, 0, COL.gold);
    }
    s.box(-3, 1, -1, 3, 8, 1, COL.navy);
    s.box(-3, 1, -1, 3, 1, 1, COL.gold);
    s.box(-3, 8, 1, 3, 8, 1, COL.gold);
    s.box(-1, 4, 2, 1, 5, 2, COL.gold); // the crown embroidered on the mantle
    s.box(-1, 6, 2, -1, 6, 2, COL.gold);
    s.box(1, 6, 2, 1, 6, 2, COL.gold);
    s.box(0, 6, 2, 0, 6, 2, COL.gold, 1.1);
    for (const [x, dir] of [[-9, 1], [9, -1]]) {
      s.box(x, 0, 0, x, 11, 0, COL.woodDark);
      s.box(x, 12, 0, x, 12, 0, COL.apple);
      s.box(x, 13, 0, x, 13, 0, COL.leaf);
      const x0 = Math.min(x + dir, x + dir * 5), x1 = Math.max(x + dir, x + dir * 5);
      // Blue and white with a red heart: blue with gold read as another country's flag.
      s.box(x0, 7, 0, x1, 10, 0, COL.white);
      s.box(x0, 10, 0, x1, 10, 0, COL.blue);
      s.box(x0, 7, 0, x1, 7, 0, COL.blue);
      s.box(x0 + 2, 8, 0, x1 - 2, 9, 0, COL.apple);
    }
  });

  // Tu BiShvat: an almond tree in blossom, a sapling just planted and a watering can.
  model('tubishvat', s => {
    s.box(0, 0, 0, 0, 6, 0, COL.woodDark);
    s.box(-2, 6, 0, -1, 7, 0, COL.woodDark);
    s.box(1, 7, 0, 2, 8, 0, COL.woodDark);
    s.ball(0, 10, 0, 3.6, () => (rand() < 0.62 ? COL.blossom : rand() < 0.7 ? COL.white : COL.green));
    s.box(6, 0, -1, 8, 0, 1, COL.soil);
    s.box(7, 1, 0, 7, 3, 0, COL.green, 0.85);
    s.box(6, 3, 0, 6, 3, 0, COL.green);
    s.box(8, 4, 0, 8, 4, 0, COL.green);
    s.box(-9, 0, -1, -6, 2, 1, COL.teal);
    s.box(-8, 3, 0, -7, 3, 0, COL.teal, 0.8); // the handle
    s.box(-5, 2, 0, -5, 2, 0, COL.teal, 0.9);
    s.box(-4, 3, 0, -4, 3, 0, COL.teal, 0.9); // the spout
  });

  // Passover: a seder table under a white cloth, set with the seder plate, a goblet of wine and
  // a stack of matzot. On the bare ground the plate and matzot were too low to read.
  model('pesach', s => {
    for (const [x, z] of [[-8, -2], [8, -2], [-8, 2], [8, 2]]) s.box(x, 0, z, x, 3, z, COL.woodDark);
    s.box(-9, 4, -3, 9, 4, 3, COL.wood);
    s.box(-9, 5, -3, 9, 5, 3, COL.white);
    s.box(-9, 3, 3, 9, 4, 3, COL.white); // the cloth hangs over the front edge
    s.box(-9, 3, 3, 9, 3, 3, COL.navy); // an embroidered hem, so the white cloth has an edge
    const top = 6; // the first row above the cloth
    for (let x = -8; x <= -2; x++) for (let z = -3; z <= 3; z++) {
      // Gold, not silver: a silver plate vanished into the white cloth.
      if (((x + 5) / 3.4) ** 2 + (z / 2.7) ** 2 <= 1) s.box(x, top, z, x, top, z, COL.goldDark, 0.95);
    }
    // The six foods round the rim: egg, shank bone, bitter herb, charoset, greens, second herb.
    const foods: Array<[number, number, number, Rgb]> = [
      [-5, -2, 2, COL.white], [-7, -1, 1, COL.cream], [-7, 1, 1, COL.white],
      [-5, 2, 1, COL.wood], [-3, 1, 1, COL.green], [-3, -1, 1, COL.leaf],
    ];
    for (const [x, z, h, c] of foods) s.box(x, top + 1, z, x, top + h, z, c);
    s.box(-5, top + 1, 0, -5, top + 1, 0, COL.gold, 0.8);
    // Elijah's cup: a gold foot, stem and bowl, with the wine showing over its rim.
    s.box(0, top, -1, 2, top, 1, COL.gold);
    s.box(1, top + 1, 0, 1, top + 2, 0, COL.goldDark);
    s.box(0, top + 3, -1, 2, top + 4, 1, COL.gold);
    s.box(0, top + 5, -1, 2, top + 5, 1, COL.wine);
    for (const [x, z] of [[0, -1], [2, -1], [0, 1], [2, 1]]) s.box(x, top + 5, z, x, top + 5, z, COL.gold);
    // Three thin matzot, each a little turned on the one below, with rows of baking holes.
    for (let n = 0; n < 3; n++) {
      const turn = (n - 1) * 0.12, cx = 18, cz = 0, y = top * U + 0.8 + n * 2.4;
      for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) {
        const x = i * 1.5, z = k * 1.5;
        const rx = cx + x * Math.cos(turn) - z * Math.sin(turn), rz = cz + x * Math.sin(turn) + z * Math.cos(turn);
        const hole = n === 2 && i % 3 === 0 && Math.abs(k) < 6 && Math.abs(i) < 6;
        const edge = Math.abs(i) === 6 || Math.abs(k) === 6;
        s.dot(rx, y, rz, 1.6, COL.matzah, hole ? 0.6 : edge ? 0.82 : 0.94 + ((i * 3 + k * 5 + n) % 3) * 0.03);
      }
    }
  });

  // Yom HaShoah: one memorial candle on a stone step. Nothing else.
  model('yomhashoah', (s, f) => memorialCandle(s, f, 0, 0));

  // Yom HaZikaron: the flag at half-mast and a memorial candle at its foot.
  model('yomhazikaron', (s, f) => {
    israeliFlag(s, -4, 9);
    memorialCandle(s, f, -8, 2);
  });

  // Lag BaOmer: a bonfire of leaning logs in a ring of stones.
  model('lagbaomer', (s, f) => {
    for (let a = 0; a < 18; a++) {
      const x = Math.round(Math.cos((a / 18) * Math.PI * 2) * 6), z = Math.round(Math.sin((a / 18) * Math.PI * 2) * 4);
      s.box(x, 0, z, x, a % 2, z, COL.stone, 0.62 + (a % 3) * 0.1);
    }
    s.box(-2, 0, -1, 2, 0, 1, COL.soil, 0.5); // the ash bed
    // Logs lying in a star with their burnt ends in the fire, and two leaning at the back. A
    // full teepee of logs hid the fire behind brown blocks, so the front stays open.
    for (const [x0, z0, x1, z1] of [[-5, 0, -3, 0], [3, 0, 5, 0], [-3, -3, -2, -2], [2, -3, 3, -2], [-3, 2, -2, 2], [2, 2, 3, 2]]) {
      s.box(x0, 0, z0, x1, 0, z1, COL.wood, 0.9);
    }
    for (const dx of [-1, 1]) {
      s.box(dx * 3, 1, -2, dx * 3, 1, -2, COL.woodDark);
      s.box(dx * 2, 2, -2, dx * 2, 3, -2, COL.woodDark, 0.9);
      s.box(dx, 4, -1, dx, 4, -1, COL.woodDark, 0.8);
    }
    // The fire: a flickering cone of small cubes, red at its edge, orange inside, yellow and
    // pale at the core, with tongues that break its outline. One big flame per cell glowed into
    // a single yellow blob at night.
    const D = 2, base = 8, rows = 11;
    for (let r = 0; r < rows; r++) {
      const t = r / rows;
      const radius = base * (1 - t) * (0.85 + 0.15 * Math.cos(r * 1.7)) + 0.5;
      const y = U + r * D * 0.95;
      const reach = Math.ceil(radius / D);
      for (let i = -reach; i <= reach; i++) for (let k = -reach; k <= reach; k++) {
        const d = Math.hypot(i * D, k * D);
        if (d > radius) continue;
        const edge = d / Math.max(radius, 1);
        const c = edge > 0.72 ? COL.fireRed : edge > 0.4 ? COL.fireOrange : t > 0.55 ? COL.fireCore : COL.fireYellow;
        f.dot(i * D, y, k * D * 0.8, D * 0.95, c);
      }
    }
    // Tongues licking up past the cone, and a few sparks above them.
    const tongues: Array<[number, number, number, Rgb]> = [
      [-4, 18, 1, COL.fireOrange], [-4, 20, 1, COL.fireRed], [4, 17, -1, COL.fireOrange], [4, 19, -1, COL.fireRed],
      [1, 23, 0, COL.fireYellow], [1, 25, 0, COL.fireOrange], [-2, 22, -1, COL.fireOrange], [0, 27, 1, COL.fireRed],
    ];
    for (const [x, y, z, c] of tongues) f.dot(x, y, z, D * 0.9, c);
    for (const [x, y, z] of [[-3, 31, 0], [3, 34, 1], [0, 37, -1]]) f.dot(x, y, z, 1, COL.fireCore);
  });

  // Jerusalem Day: a stretch of the city's stone wall, a little hyssop in its joints, and the
  // flag on a pole at its right end, flying over the wall (flown outward it left the screen).
  // The face is drawn at half the grain: on 3-unit cells every stone was one cell and the wall
  // read as a chessboard.
  model('yomyerushalayim', s => {
    s.box(-10, 0, -1, 4, 7, -1, COL.limestone, 0.7); // the core behind the face
    const D = 1.5, cols = 30, left = -10 * U - U / 2, faceZ = -U / 2 + D / 2;
    let row = 0, course = 0;
    while (row < 16) {
      const tall = Math.min(course < 2 ? 4 : 3, 16 - row);
      let col = course % 2 === 0 ? 0 : -3;
      let n = course * 5;
      while (col < cols) {
        const len = 5 + ((n * 7 + course * 3) % 4);
        const shade = 0.8 + ((n * 5 + course * 11) % 5) * 0.05;
        for (let c = Math.max(0, col); c < Math.min(cols, col + len); c++) {
          for (let r = row; r < row + tall; r++) {
            const joint = c === col + len - 1 || r === row + tall - 1;
            s.dot(left + c * D + D / 2, r * D + D / 2, faceZ, D, COL.limestone, joint ? 0.6 : shade);
          }
        }
        col += len;
        n++;
      }
      row += tall;
      course++;
    }
    for (const [x, y] of [[-7, 2], [1, 5], [-3, 6], [-9, 7]]) s.box(x, y, 0, x, y, 0, COL.green);
    israeliFlag(s, 6, 15, -1);
  });

  // Shavuot: a basket of first fruits under its handle, and a sheaf of wheat on each side.
  model('shavuot', s => {
    for (let x = -4; x <= 4; x++) for (let y = 0; y <= 3; y++) {
      s.box(x, y, -2, x, y, 2, COL.wood, (x + y) % 2 === 0 ? 1 : 0.78);
    }
    s.box(-4, 4, 0, -4, 6, 0, COL.woodDark);
    s.box(4, 4, 0, 4, 6, 0, COL.woodDark);
    s.box(-3, 7, 0, 3, 7, 0, COL.woodDark);
    s.ball(-2, 4.4, 0, 1.4, COL.purple); // grapes
    s.ball(1, 4.4, 0, 1.2, COL.pomegranate);
    s.box(3, 4, -1, 3, 4, 1, COL.wood, 0.7); // dates
    s.box(0, 4, -1, 0, 4, -1, COL.green); // a fig
    for (const x of [-8, 8]) {
      // A sheaf: seven stalks gathered at a band and fanning out above it, each ending in an ear.
      for (let k = -3; k <= 3; k++) {
        for (let h = 0; h < 24; h++) {
          const spread = h < 10 ? k * 0.35 : k * (0.35 + (h - 10) * 0.16);
          s.dot(x * U + spread, h + 0.5, (k % 2) * 0.8, 1, COL.goldDark, 0.95);
        }
        const tip = k * (0.35 + 14 * 0.16);
        for (let e = 0; e < 6; e++) {
          s.dot(x * U + tip + (e % 2 ? 0.55 : -0.55), 24.5 + e * 1.1, (k % 2) * 0.8, 1.5, COL.gold, e === 5 ? 1.1 : 1);
        }
      }
      s.box(x, 3, 0, x, 3, 0, COL.woodDark); // the band that ties it
    }
  });

  return { statics, staticRanges, flames, flameRanges, at };
}

/**
 * Rain, snow and confetti share one buffer of random points in a box around the camera; the
 * vertex shader makes them fall and wraps them, so the count drawn is the only per-frame cost.
 * Colours: the first block is neutral (rain and snow tint it), the second is confetti.
 */
export const PRECIP_BOX: [number, number, number] = [560, 330, 300];
export function buildPrecip(count: number, rand: () => number): { data: Float32Array; confetti: Range; count: number } {
  const v = new Voxels(rand);
  const point = (c: Rgb) => v.add(rand() * PRECIP_BOX[0], rand() * PRECIP_BOX[1], (rand() - 0.5) * PRECIP_BOX[2], 1, c);
  for (let n = 0; n < count; n++) point([1, 1, 1]);
  const start = v.count;
  const party: Rgb[] = [COL.red, COL.yellow, COL.teal, COL.purple, COL.pink, COL.blue, COL.orange];
  for (let n = 0; n < 260; n++) point(party[n % party.length]);
  return { data: v.toArray(), confetti: { start, count: v.count - start }, count };
}

/** A firework: `n` cubes at one point, then their velocities (the layout the burst mode reads). */
export function buildFirework(n: number, colours: Rgb[], rand: () => number): Float32Array {
  const data = new Float32Array(n * FLOATS * 2);
  for (let i = 0; i < n; i++) {
    // Even directions on a sphere, so the burst is a ball and not a fountain.
    const z = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - z * z), a = i * 2.39996;
    const speed = 95 + rand() * 30;
    const c = colours[i % colours.length];
    data.set([0, 0, 0, 2.2 + rand() * 1.4, c[0], c[1], c[2], rand()], i * FLOATS);
    data.set([Math.cos(a) * r * speed, z * speed + 55, Math.sin(a) * r * speed, 0, 0, 0, 0, rand()], (n + i) * FLOATS);
  }
  return data;
}

export const FIREWORK_COLOURS: Rgb[][] = [
  [COL.blue, COL.white, [0.45, 0.65, 1]],
  [COL.white, COL.gold, COL.yellow],
];
