import { describe, it, expect } from 'vitest';
import { buildFestive } from './skyModels';
import { FESTIVE_KEYS } from './calendar';
import { FLOATS } from './voxels';

/** A seeded generator, so the models are the same on every run. */
function seeded(seed = 7): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

describe('buildFestive', () => {
  const models = buildFestive(seeded());

  it('builds a decoration for every special day the calendar knows', () => {
    // The ranges are filled by a cast record, so a day without a model would draw nothing
    // instead of failing to compile.
    for (const key of FESTIVE_KEYS) expect(models.staticRanges[key]?.count, key).toBeGreaterThan(0);
  });

  it('never puts two cubes in one place within a decoration', () => {
    // Two cubes in one spot z-fight, and the detail painted over a surface flickers or vanishes.
    const data = models.statics.data;
    for (const key of FESTIVE_KEYS) {
      const { start, count } = models.staticRanges[key];
      const seen = new Set<string>();
      for (let i = start; i < start + count; i++) {
        const o = i * FLOATS;
        const spot = `${data[o].toFixed(2)},${data[o + 1].toFixed(2)},${data[o + 2].toFixed(2)},${data[o + 3].toFixed(2)}`;
        expect(seen.has(spot), `${key} at ${spot}`).toBe(false);
        seen.add(spot);
      }
    }
  });

  it('gives flames only to the days that light something', () => {
    const lit = FESTIVE_KEYS.filter(key => models.flameRanges[key].count > 0).sort();
    expect(lit).toEqual(['birthday', 'hanukkah', 'lagbaomer', 'shabbat', 'yomhashoah', 'yomhazikaron']);
  });
});
