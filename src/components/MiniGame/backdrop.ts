import { BACKGROUND_CONFIG } from './config';
import { SPRITE_SIZES } from './spriteSizes.generated';

/**
 * The zones' own scenery: the forest sprite is zone 1, and the two scenes here (hills at sunset,
 * a city at night) are painted in code, once, into small offscreen canvases and then drawn as
 * parallax layers. They are code and not sprite sheets because the sheets are generated from
 * Roy's Flow art; a scene drawn here needs no new asset and no download.
 *
 * Everything is painted in "art pixels" and drawn at ART_SCALE, like the forest. The painting is
 * seeded, so the scene is the same picture on every load: it is a design, not noise.
 */

/** One art pixel is this many canvas pixels. */
export const ART_SCALE = 2;
/** Canvas y of the forest's grass outline: scenes fill everything above it. */
export const SCENE_BOTTOM =
  Math.round(BACKGROUND_CONFIG.top + SPRITE_SIZES.background.groundRow * BACKGROUND_CONFIG.scale) - 2;
/** Scene height in art pixels. */
export const ART_H = Math.ceil(SCENE_BOTTOM / ART_SCALE);

export type SceneId = 'hills' | 'city';

/** A strip that repeats every `period` art pixels and scrolls at `parallax` of the ground. */
interface Layer {
  canvas: HTMLCanvasElement;
  period: number;
  parallax: number;
  /** Art pixels per second of its own drift (clouds). */
  drift: number;
}

interface Scene {
  sky: HTMLCanvasElement;
  layers: Layer[];
}

/** A point of light drawn live so it can blink (a star, a tower's beacon), in art pixels. */
interface Twinkle {
  x: number;
  y: number;
  phase: number;
}

// ─── Pure helpers (tested) ────────────────────────────────────────────────────

/** mulberry32: the scenes must be the same picture every time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One wave of a ridge: whole `cycles` per period, so the strip's two ends meet. */
export interface Wave {
  cycles: number;
  amp: number;
  phase: number;
}

/**
 * A ridge line's height (art pixels above the strip's bottom) at column `x`.
 * Whole cycles only: `ridge(x) === ridge(x + period)`, or the loop would show a step.
 */
export function ridge(x: number, period: number, base: number, waves: readonly Wave[]): number {
  let h = base;
  for (const w of waves) h += w.amp * Math.sin((x / period) * Math.PI * 2 * Math.round(w.cycles) + w.phase);
  return Math.max(0, Math.round(h));
}

/** Where a layer's copies start on the canvas (px), for a ground offset and the layer's own drift. */
export function layerStart(groundOffset: number, parallax: number, drift: number, clock: number, period: number): number {
  const span = period * ART_SCALE;
  const moved = groundOffset * parallax + drift * ART_SCALE * clock;
  return -Math.round(((moved % span) + span) % span);
}

// ─── Painting ─────────────────────────────────────────────────────────────────

/** A fillRect that wraps around the strip's period, so a tree on the seam is whole on both sides. */
class Strip {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;

  constructor(readonly period: number, g: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.g = g;
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    if (w <= 0 || h <= 0) return;
    const { g, period } = this;
    const x0 = ((Math.round(x) % period) + period) % period;
    g.fillStyle = color;
    g.fillRect(x0, Math.round(y), w, h);
    if (x0 + w > period) g.fillRect(x0 - period, Math.round(y), w, h);
  }

  /** A column from `top` down to the strip's bottom. */
  column(x: number, top: number, color: string): void {
    this.rect(x, top, 1, ART_H - top, color);
  }

  /** A filled disc, row by row (no anti-aliasing: these are pixels). */
  disc(cx: number, cy: number, r: number, color: string): void {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      this.rect(cx - half, cy + dy, half * 2 + 1, 1, color);
    }
  }
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    return { canvas, g };
  } catch {
    return null;
  }
}

function makeStrip(period: number): Strip | null {
  const made = makeCanvas(period, ART_H);
  return made ? new Strip(period, made.g, made.canvas) : null;
}

/** Sky bands from the top down, with a dithered row pair where two bands meet. */
function paintSky(s: Strip, bands: readonly (readonly [string, number])[]): void {
  let y = 0;
  bands.forEach(([color, rows], i) => {
    s.rect(0, y, s.period, rows, color);
    const next = bands[i + 1];
    if (next) {
      // Two checker rows of the next colour soften the step without leaving the palette.
      for (let x = 0; x < s.period; x += 2) {
        s.rect(x, y + rows - 2, 1, 1, next[0]);
        s.rect(x + 1, y + rows - 1, 1, 1, next[0]);
        s.rect(x, y + rows - 4, 1, 1, x % 4 === 0 ? next[0] : color);
      }
    }
    y += rows;
  });
  s.rect(0, y, s.period, Math.max(0, ART_H - y), bands[bands.length - 1][0]);
}

/** Fills a ridge and returns its top line (art y per column), so things can stand on it. */
function paintRidge(s: Strip, base: number, waves: readonly Wave[], color: string, rim?: string): number[] {
  const tops: number[] = [];
  for (let x = 0; x < s.period; x++) {
    const top = ART_H - ridge(x, s.period, base, waves);
    tops.push(top);
    s.column(x, top, color);
    if (rim) s.rect(x, top, 1, 1, rim);
  }
  return tops;
}

// ─── Scene 1: hills at sunset ─────────────────────────────────────────────────

const HILLS = {
  sky: [
    ['#2a1d4e', 22], ['#472260', 20], ['#752c68', 20], ['#aa3b62', 20],
    ['#da5a50', 20], ['#f28446', 20], ['#fab04e', 22], ['#fdd27a', 60],
  ] as const,
  sun: '#fff3c4',
  sunRing: '#fde29a',
  cloudTop: '#f6a06c',
  cloudMid: '#e2676c',
  cloudLow: '#96386a',
  far: '#9a4670',
  farRim: '#c2607a',
  mid: '#632a5c',
  midRim: '#7d3566',
  near: '#35183f',
  nearRim: '#4a2150',
  window: '#fdd27a',
};

function cypress(s: Strip, x: number, ground: number, h: number, color: string): void {
  // A flame shape: one pixel at the tip, three wide through the body.
  s.rect(x, ground - h, 1, 2, color);
  s.rect(x - 1, ground - h + 2, 3, h - 3, color);
  s.rect(x, ground - 1, 1, 2, color);
}

function roundTree(s: Strip, x: number, ground: number, r: number, color: string): void {
  s.disc(x, ground - r - 2, r, color);
  s.disc(x + r - 1, ground - r, Math.max(1, r - 2), color);
  s.rect(x, ground - 3, 1, 4, color);
}

function house(s: Strip, x: number, ground: number, color: string, lit: string): void {
  s.rect(x, ground - 7, 11, 8, color);
  // A low hipped roof, one row narrower each step.
  s.rect(x - 1, ground - 8, 13, 1, color);
  s.rect(x + 1, ground - 9, 9, 1, color);
  s.rect(x + 3, ground - 10, 5, 1, color);
  s.rect(x + 2, ground - 5, 2, 2, lit);
  s.rect(x + 7, ground - 5, 2, 2, lit);
}

function buildHills(): Scene | null {
  const sky = makeStrip(400);
  const clouds = makeStrip(520);
  const far = makeStrip(400);
  const mid = makeStrip(480);
  const near = makeStrip(600);
  if (!sky || !clouds || !far || !mid || !near) return null;
  const rnd = seeded(7);

  paintSky(sky, HILLS.sky);
  // The sun sits low and the far ridge cuts it: the scene's one bright spot, right of centre,
  // clear of the HUD panels and of Roy.
  sky.disc(262, ART_H - 62, 30, HILLS.sunRing);
  sky.disc(262, ART_H - 62, 24, HILLS.sun);

  // Long flat clouds lit from below: a dark belly, a warm top.
  for (let i = 0; i < 7; i++) {
    const x = Math.round(rnd() * clouds.period);
    const y = 26 + Math.round(rnd() * 70);
    const w = 34 + Math.round(rnd() * 46);
    clouds.rect(x + 6, y - 2, w - 18, 2, HILLS.cloudTop);
    clouds.rect(x, y, w, 2, HILLS.cloudMid);
    clouds.rect(x + 8, y + 2, w - 12, 1, HILLS.cloudLow);
    clouds.rect(x + w - 6, y - 1, 10, 1, HILLS.cloudMid);
  }

  paintRidge(far, 58, [{ cycles: 1, amp: 12, phase: 0.6 }, { cycles: 3, amp: 7, phase: 2.1 }, { cycles: 7, amp: 3, phase: 4 }], HILLS.far, HILLS.farRim);

  const midTops = paintRidge(mid, 38, [{ cycles: 2, amp: 9, phase: 1.2 }, { cycles: 5, amp: 4, phase: 0.3 }], HILLS.mid, HILLS.midRim);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rnd() * mid.period);
    cypress(mid, x, midTops[x] + 1, 5 + Math.floor(rnd() * 4), HILLS.mid);
  }

  const nearTops = paintRidge(near, 17, [{ cycles: 1, amp: 5, phase: 3.3 }, { cycles: 4, amp: 3, phase: 0.9 }], HILLS.near, HILLS.nearRim);
  // Groups, not an even row: a row of evenly spaced trees reads as a fence.
  for (let group = 0; group < 9; group++) {
    const gx = Math.floor(rnd() * near.period);
    const count = 1 + Math.floor(rnd() * 4);
    for (let j = 0; j < count; j++) {
      const x = (gx + j * (5 + Math.floor(rnd() * 5))) % near.period;
      const ground = nearTops[x] + 1;
      if (rnd() < 0.55) cypress(near, x, ground, 12 + Math.floor(rnd() * 10), HILLS.near);
      else roundTree(near, x, ground, 4 + Math.floor(rnd() * 3), HILLS.near);
    }
  }
  for (const hx of [70, 318, 505]) house(near, hx, nearTops[hx] + 1, HILLS.near, HILLS.window);

  return {
    sky: sky.canvas,
    layers: [
      { canvas: clouds.canvas, period: clouds.period, parallax: 0.02, drift: 2.5 },
      { canvas: far.canvas, period: far.period, parallax: 0.05, drift: 0 },
      { canvas: mid.canvas, period: mid.period, parallax: 0.14, drift: 0 },
      { canvas: near.canvas, period: near.period, parallax: 0.36, drift: 0 },
    ],
  };
}

// ─── Scene 2: a city at night ─────────────────────────────────────────────────

/** The mid skyline's parallax and period: the beacons are drawn live and must ride on it. */
const BEACON_PARALLAX = 0.13;
const BEACON_PERIOD = 520;

const CITY = {
  sky: [
    ['#090d2a', 30], ['#0f1540', 30], ['#182056', 30], ['#252a6c', 30], ['#3a3484', 30], ['#544096', 54],
  ] as const,
  star: '#dfe6ff',
  starDim: '#8f9ad0',
  moon: '#f5f1d2',
  moonShade: '#d6d0aa',
  moonGlow: '#1c2560',
  far: '#2c2e78',
  farLit: '#7f78c4',
  mid: '#161a4a',
  midEdge: '#20255e',
  midDark: '#101440',
  near: '#0a0c26',
  nearEdge: '#141838',
  // Dim on purpose: coins are bright yellow, and a wall of bright windows hid them.
  warm: '#b98f4c',
  cool: '#4f9cb8',
  nearWarm: '#8a6a34',
  beacon: '#ff5a5a',
};

/** Window grid: most dark, some warm, a few cool (screens). */
function windows(s: Strip, rnd: () => number, x: number, top: number, w: number, h: number, dark: string, litShare: number): void {
  for (let wy = top + 3; wy < top + h - 3; wy += 4) {
    for (let wx = x + 2; wx < x + w - 2; wx += 3) {
      const roll = rnd();
      const color = roll < litShare ? (rnd() < 0.2 ? CITY.cool : CITY.warm) : dark;
      s.rect(wx, wy, 2, 2, color);
    }
  }
}

/** A rooftop solar water heater: a tank on legs over a tilted panel. Every Israeli roof has one. */
function waterHeater(s: Strip, x: number, roof: number, color: string): void {
  s.rect(x, roof - 5, 5, 2, color);
  s.rect(x, roof - 3, 1, 3, color);
  s.rect(x + 4, roof - 3, 1, 3, color);
  s.rect(x + 6, roof - 2, 4, 1, color);
  s.rect(x + 7, roof - 1, 4, 1, color);
}

function palm(s: Strip, x: number, ground: number, h: number, color: string): void {
  s.rect(x, ground - h, 1, h, color);
  for (const dir of [-1, 1]) {
    s.rect(x + dir, ground - h - 1, 1, 1, color);
    s.rect(x + dir * 2, ground - h - 2, 1, 1, color);
    s.rect(x + dir * 3, ground - h - 2, 1, 1, color);
    s.rect(x + dir * 4, ground - h - 1, 1, 2, color);
    s.rect(x + dir * 2, ground - h, 1, 1, color);
    s.rect(x + dir * 3, ground - h + 1, 1, 2, color);
  }
  s.rect(x, ground - h - 2, 1, 2, color);
}

function buildCity(): { scene: Scene; stars: Twinkle[]; beacons: Twinkle[] } | null {
  const sky = makeStrip(400);
  const far = makeStrip(400);
  const mid = makeStrip(BEACON_PERIOD);
  const near = makeStrip(640);
  if (!sky || !far || !mid || !near) return null;
  const rnd = seeded(23);
  const stars: Twinkle[] = [];
  const beacons: Twinkle[] = [];

  paintSky(sky, CITY.sky);
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rnd() * sky.period);
    // More stars high up: near the horizon the city's glow hides them.
    const y = Math.floor(rnd() * rnd() * 130);
    if (i < 14) stars.push({ x, y, phase: rnd() * 6.28 });
    else sky.rect(x, y, 1, 1, rnd() < 0.4 ? CITY.star : CITY.starDim);
  }
  // Top right is the combo panel, top left the player card: the moon hangs between them and the
  // stack panel, low enough to clear all three.
  const moonX = 318;
  const moonY = 66;
  sky.disc(moonX, moonY, 19, CITY.moonGlow);
  sky.disc(moonX, moonY, 14, CITY.moon);
  sky.disc(moonX - 5, moonY - 4, 3, CITY.moonShade);
  sky.disc(moonX + 4, moonY + 5, 2, CITY.moonShade);
  sky.rect(moonX + 6, moonY - 7, 2, 2, CITY.moonShade);

  // Far skyline: low blocks in the haze, a few dim windows.
  for (let x = 0; x < far.period;) {
    const w = 9 + Math.floor(rnd() * 16);
    const h = 30 + Math.floor(rnd() * 44);
    far.rect(x, ART_H - h, w, h, CITY.far);
    for (let k = 0; k < 4; k++) {
      if (rnd() < 0.5) far.rect(x + 2 + Math.floor(rnd() * Math.max(1, w - 4)), ART_H - h + 4 + Math.floor(rnd() * (h - 8)), 1, 1, CITY.farLit);
    }
    x += w + Math.floor(rnd() * 3);
  }

  // Mid skyline: the towers. Their bases are hidden by the near rooftops, so they may be tall.
  for (let x = 0; x < mid.period - 8;) {
    const w = Math.min(mid.period - x, 14 + Math.floor(rnd() * 18));
    const h = 62 + Math.floor(rnd() * 70);
    const top = ART_H - h;
    mid.rect(x, top, w, h, CITY.mid);
    mid.rect(x, top, 1, h, CITY.midEdge);
    mid.rect(x, top, w, 1, CITY.midEdge);
    windows(mid, rnd, x, top, w, h, CITY.midDark, 0.2);
    const roof = rnd();
    if (roof < 0.3) {
      // A mast with a beacon that blinks (drawn live).
      const mx = x + Math.floor(w / 2);
      mid.rect(mx, top - 12, 1, 12, CITY.midEdge);
      beacons.push({ x: mx, y: top - 13, phase: rnd() * 6.28 });
    } else if (roof < 0.6) {
      mid.rect(x + 3, top - 4, w - 6, 4, CITY.mid);
    } else if (roof < 0.8) {
      mid.rect(x + 2, top - 3, 4, 3, CITY.mid);
    }
    x += w + 2 + Math.floor(rnd() * 9);
  }

  // Near rooftops: low houses, water heaters, antennas, palms, warm windows.
  for (let x = 0; x < near.period - 10;) {
    const w = Math.min(near.period - x, 26 + Math.floor(rnd() * 30));
    const h = 22 + Math.floor(rnd() * 22);
    const top = ART_H - h;
    near.rect(x, top, w, h, CITY.near);
    near.rect(x, top, w, 1, CITY.nearEdge);
    for (let wy = top + 5; wy < ART_H - 6; wy += 8) {
      for (let wx = x + 4; wx < x + w - 5; wx += 7) {
        if (rnd() < 0.16) near.rect(wx, wy, 3, 3, CITY.nearWarm);
      }
    }
    if (w > 30 && rnd() < 0.75) waterHeater(near, x + 4 + Math.floor(rnd() * (w - 20)), top, CITY.near);
    if (rnd() < 0.4) {
      const ax = x + w - 5;
      near.rect(ax, top - 9, 1, 9, CITY.near);
      near.rect(ax - 2, top - 8, 5, 1, CITY.near);
      near.rect(ax - 1, top - 6, 3, 1, CITY.near);
    }
    const gap = 3 + Math.floor(rnd() * 14);
    if (gap > 9) palm(near, x + w + Math.floor(gap / 2), ART_H, 26 + Math.floor(rnd() * 12), CITY.near);
    x += w + gap;
  }

  return {
    scene: {
      sky: sky.canvas,
      layers: [
        { canvas: far.canvas, period: far.period, parallax: 0.05, drift: 0 },
        { canvas: mid.canvas, period: mid.period, parallax: BEACON_PARALLAX, drift: 0 },
        { canvas: near.canvas, period: near.period, parallax: 0.34, drift: 0 },
      ],
    },
    stars,
    beacons,
  };
}

// ─── Drawing ──────────────────────────────────────────────────────────────────

/**
 * Builds the scenes on first use and draws them. Where there is no 2D canvas (jsdom, a browser
 * that refuses an offscreen canvas) it draws nothing and says so, and the engine keeps the forest.
 */
export class Backdrop {
  private scenes: Partial<Record<SceneId, Scene>> = {};
  private stars: Twinkle[] = [];
  private beacons: Twinkle[] = [];
  /** Asked once: a failed build is not retried on every frame. */
  private built = false;

  private build(): void {
    this.built = true;
    const hills = buildHills();
    const city = buildCity();
    if (hills) this.scenes.hills = hills;
    if (city) {
      this.scenes.city = city.scene;
      this.stars = city.stars;
      this.beacons = city.beacons;
    }
  }

  /**
   * Draws a scene over everything above the grass line, at `alpha` (a zone fading in or out).
   * Returns false when the scene could not be built, so the caller knows the forest still shows.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    id: SceneId,
    alpha: number,
    groundOffset: number,
    clock: number,
    canvasW: number,
  ): boolean {
    if (alpha <= 0) return false;
    if (!this.built) this.build();
    const scene = this.scenes[id];
    if (!scene) return false;

    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.imageSmoothingEnabled = false;
    // don't touch / the clip keeps the scene off the grass: the forest sprite's ground band is
    // the game's ground in every zone, and the feet line is tuned to it.
    ctx.beginPath();
    ctx.rect(-8, -8, canvasW + 16, SCENE_BOTTOM + 8);
    ctx.clip();

    const h = ART_H * ART_SCALE;
    for (let x = -8; x < canvasW + 8; x += scene.sky.width * ART_SCALE) {
      ctx.drawImage(scene.sky, x, 0, scene.sky.width * ART_SCALE, h);
    }
    if (id === 'city') this.drawStars(ctx, clock);
    for (const layer of scene.layers) {
      const span = layer.period * ART_SCALE;
      for (let x = layerStart(groundOffset, layer.parallax, layer.drift, clock, layer.period) - span; x < canvasW + 8; x += span) {
        if (x + span <= -8) continue;
        ctx.drawImage(layer.canvas, x, 0, span, h);
      }
      if (id === 'city' && layer.parallax === BEACON_PARALLAX) this.drawBeacons(ctx, groundOffset, clock, canvasW);
    }
    ctx.restore();
    return true;
  }

  private drawStars(ctx: CanvasRenderingContext2D, clock: number): void {
    const before = ctx.globalAlpha;
    ctx.fillStyle = CITY.star;
    for (const t of this.stars) {
      const lit = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock * 2.2 + t.phase));
      ctx.globalAlpha = before * lit;
      ctx.fillRect(t.x * ART_SCALE, t.y * ART_SCALE, ART_SCALE, ART_SCALE);
    }
    ctx.globalAlpha = before;
  }

  private drawBeacons(ctx: CanvasRenderingContext2D, groundOffset: number, clock: number, canvasW: number): void {
    const span = BEACON_PERIOD * ART_SCALE;
    const start = layerStart(groundOffset, BEACON_PARALLAX, 0, clock, BEACON_PERIOD);
    ctx.fillStyle = CITY.beacon;
    for (const t of this.beacons) {
      if (Math.sin(clock * 3 + t.phase) < 0) continue;
      for (let x = start + t.x * ART_SCALE - span; x < canvasW; x += span) {
        if (x < -ART_SCALE) continue;
        ctx.fillRect(x, t.y * ART_SCALE, ART_SCALE, ART_SCALE);
      }
    }
  }
}
