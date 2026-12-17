import { describe, expect, it } from 'vitest';
import { ISLAND_BEST_KEY, normalizeSeconds, readIslandBest, saveIslandBest } from './best';

function store(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[ISLAND_BEST_KEY, initial]]);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe('the island best time', () => {
  it('is 0 until the island has been finished', () => {
    expect(readIslandBest(store())).toBe(0);
  });

  it('rejects anything that is not whole seconds on the clock', () => {
    for (const bad of ['', 'abc', '-3', '0', '12.5', '999999', null, undefined, {}]) expect(normalizeSeconds(bad)).toBeNull();
    expect(normalizeSeconds('75')).toBe(75);
    expect(readIslandBest(store('nonsense'))).toBe(0);
  });

  it('keeps the faster time, and rounds a time up', () => {
    const s = store();
    expect(saveIslandBest(81.2, s)).toBe(82);
    expect(saveIslandBest(120, s)).toBe(82);
    expect(saveIslandBest(64, s)).toBe(64);
    expect(s.data.get(ISLAND_BEST_KEY)).toBe('64');
  });

  it('ignores a time that cannot be real, and a store that throws', () => {
    const s = store('90');
    expect(saveIslandBest(Number.NaN, s)).toBe(90);
    expect(saveIslandBest(-4, s)).toBe(90);
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(readIslandBest(broken)).toBe(0);
    expect(saveIslandBest(70, broken)).toBe(70);
  });
});
