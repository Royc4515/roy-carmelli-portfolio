import type { Light } from './renderer';

/**
 * Stack's sky is its progress bar: the game starts in the afternoon and the day ends as the
 * tower climbs, so a tall tower is built under stars. Colours are keyed by hour and blended.
 */

type Rgb255 = [number, number, number];
type Rgb01 = [number, number, number];

interface Key {
  hour: number;
  top: Rgb255;
  bottom: Rgb255;
  key: Rgb01;
  ambient: Rgb01;
}

const NIGHT: Omit<Key, 'hour'> = { top: [11, 18, 48], bottom: [38, 50, 96], key: [0.36, 0.44, 0.74], ambient: [0.26, 0.3, 0.48] };
const DAY: Omit<Key, 'hour'> = { top: [63, 127, 224], bottom: [207, 230, 255], key: [1, 0.97, 0.9], ambient: [0.5, 0.55, 0.62] };

const KEYS: Key[] = [
  { hour: 0, ...NIGHT },
  { hour: 5.3, ...NIGHT },
  { hour: 7, top: [91, 143, 216], bottom: [255, 214, 168], key: [1, 0.82, 0.62], ambient: [0.48, 0.46, 0.5] },
  { hour: 10, ...DAY },
  { hour: 16, ...DAY },
  { hour: 17.8, top: [70, 110, 210], bottom: [255, 222, 160], key: [1, 0.78, 0.52], ambient: [0.52, 0.46, 0.46] },
  { hour: 19.1, top: [44, 50, 120], bottom: [240, 138, 107], key: [0.85, 0.52, 0.45], ambient: [0.4, 0.34, 0.46] },
  { hour: 20.4, ...NIGHT },
  { hour: 24, ...NIGHT },
];

export const START_HOUR = 14.5;
const HOURS_PER_BLOCK = 0.2;
/** The sky stops here, deep in the night, however tall the tower gets. */
const LAST_HOUR = 22;
export const NIGHTFALL = 19.6;

/** The hour over a tower `level` blocks high. */
export function hourAt(level: number): number {
  return Math.min(LAST_HOUR, START_HOUR + Math.max(0, level) * HOURS_PER_BLOCK);
}

export interface Sky extends Light {
  /** CSS for the gradient behind the canvas. */
  css: string;
  night: boolean;
}

const mix = <T extends number[]>(a: T, b: T, k: number): T => a.map((v, i) => v + (b[i] - v) * k) as T;

export function skyAt(hour: number): Sky {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].hour <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const k = Math.min(1, Math.max(0, (h - a.hour) / (b.hour - a.hour)));
  const top = mix(a.top, b.top, k), bottom = mix(a.bottom, b.bottom, k);
  const rgb = (c: number[]) => `rgb(${c.map(Math.round).join(' ')})`;
  return {
    css: `linear-gradient(${rgb(top)}, ${rgb(bottom)})`,
    key: mix(a.key, b.key, k),
    ambient: mix(a.ambient, b.ambient, k),
    fog: top.map((v, j) => (v + (bottom[j] - v) * 0.72) / 255) as Rgb01,
    night: h < 6 || h > NIGHTFALL,
  };
}
