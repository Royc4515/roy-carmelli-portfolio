import { describe, expect, it } from 'vitest';
import { normalizeHeight, readStackBest, saveStackBest, STACK_BEST_KEY } from './best';

function fakeStore(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[STACK_BEST_KEY, initial]]);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe('Stack best height', () => {
  it('accepts whole heights only', () => {
    expect(normalizeHeight('12')).toBe(12);
    expect(normalizeHeight(0)).toBe(0);
    for (const bad of ['', ' ', 'abc', '1.5', '-1', '1e9', null, undefined, Number.NaN, {}]) expect(normalizeHeight(bad)).toBeNull();
  });

  it('reads 0 when nothing valid is stored', () => {
    expect(readStackBest(fakeStore())).toBe(0);
    expect(readStackBest(fakeStore('lots'))).toBe(0);
    expect(readStackBest(undefined)).toBe(0);
  });

  it('keeps the higher value', () => {
    const store = fakeStore('9');
    expect(saveStackBest(4, store)).toBe(9);
    expect(saveStackBest(14, store)).toBe(14);
    expect(store.data.get(STACK_BEST_KEY)).toBe('14');
  });

  it('survives storage that throws', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(readStackBest(broken)).toBe(0);
    expect(saveStackBest(7, broken)).toBe(7);
  });
});
