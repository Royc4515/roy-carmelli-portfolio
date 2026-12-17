import { MAX_SECONDS } from './islandGame';

/** The fastest full exploration in this browser, in whole seconds: the menu card's figure. */
export const ISLAND_BEST_KEY = 'roy-island-best';

function storage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined; // storage blocked (private mode, sandboxed iframe)
  }
}

/** Whole seconds in 1..MAX_SECONDS, or `null` for anything else (an edited or corrupted value). */
export function normalizeSeconds(raw: unknown): number | null {
  const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_SECONDS ? n : null;
}

/** The best time, or 0 when the island has not been finished here. */
export function readIslandBest(store: Pick<Storage, 'getItem'> | undefined = storage()): number {
  try {
    return normalizeSeconds(store?.getItem(ISLAND_BEST_KEY)) ?? 0;
  } catch {
    return 0;
  }
}

/** Keeps the faster of the stored best and `seconds` (rounded up: 61.2s is not "1:01"); returns the best afterwards. */
export function saveIslandBest(seconds: number, store: Pick<Storage, 'getItem' | 'setItem'> | undefined = storage()): number {
  const before = readIslandBest(store);
  const mine = normalizeSeconds(Math.ceil(seconds));
  if (mine === null) return before;
  const next = before === 0 ? mine : Math.min(before, mine);
  try {
    store?.setItem(ISLAND_BEST_KEY, String(next));
  } catch {
    // Not persisted; the best still holds for this visit's card.
  }
  return next;
}
