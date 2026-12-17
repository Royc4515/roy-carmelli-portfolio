/** The tallest tower built in this browser: the best of a signed-out player, and the menu card's figure. */
export const STACK_BEST_KEY = 'roy-stack-best';
/** Same ceiling as `MAX_STACK_HEIGHT` in api/_lib/scoring.ts (a test there fails if they drift). */
const MAX_HEIGHT = 100_000;

function storage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined; // storage blocked (private mode, sandboxed iframe)
  }
}

/** A whole height in 0..MAX_HEIGHT, or `null` for anything else (an edited or corrupted value). */
export function normalizeHeight(raw: unknown): number | null {
  const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_HEIGHT ? n : null;
}

export function readStackBest(store: Pick<Storage, 'getItem'> | undefined = storage()): number {
  try {
    return normalizeHeight(store?.getItem(STACK_BEST_KEY)) ?? 0;
  } catch {
    return 0;
  }
}

/** Keeps the higher of the stored best and `height`; returns the best afterwards. */
export function saveStackBest(height: number, store: Pick<Storage, 'getItem' | 'setItem'> | undefined = storage()): number {
  const next = Math.max(readStackBest(store), normalizeHeight(height) ?? 0);
  try {
    store?.setItem(STACK_BEST_KEY, String(next));
  } catch {
    // Not persisted; the best still holds for this visit's card.
  }
  return next;
}
