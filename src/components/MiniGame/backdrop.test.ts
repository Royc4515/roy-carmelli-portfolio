import { describe, expect, it, vi } from 'vitest';
import { ART_H, ART_SCALE, Backdrop, SCENE_BOTTOM, layerStart, ridge, seeded } from './backdrop';
import { CANVAS_CONFIG } from './config';

describe('backdrop helpers', () => {
  it('paints the same picture every time (a seeded stream)', () => {
    const a = seeded(7);
    const b = seeded(7);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    for (const v of first) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(seeded(8)()).not.toBe(first[0]);
  });

  it('a ridge meets itself at the end of its period, so the loop has no step', () => {
    const waves = [{ cycles: 1, amp: 12, phase: 0.6 }, { cycles: 3, amp: 7, phase: 2.1 }, { cycles: 7, amp: 3, phase: 4 }];
    for (const x of [0, 1, 57, 199, 399]) {
      expect(ridge(x + 400, 400, 58, waves)).toBe(ridge(x, 400, 58, waves));
    }
  });

  it('rounds a fractional cycle count, which would otherwise break the loop', () => {
    const waves = [{ cycles: 2.4, amp: 10, phase: 0 }];
    expect(ridge(400, 400, 30, waves)).toBe(ridge(0, 400, 30, waves));
  });

  it('a ridge never goes below the strip', () => {
    expect(ridge(100, 400, 2, [{ cycles: 1, amp: 50, phase: 0 }])).toBeGreaterThanOrEqual(0);
  });

  it('starts a layer within one period to the left of the canvas, whatever the offset', () => {
    const span = 400 * ART_SCALE;
    for (const offset of [0, 1, 799, 800, 123456.7, -50]) {
      const start = layerStart(offset, 0.36, 0, 0, 400);
      expect(start).toBeLessThanOrEqual(0);
      expect(start).toBeGreaterThan(-span - 1);
      expect(Number.isInteger(start)).toBe(true);
    }
  });

  it('moves a far layer less than a near one, and a drifting layer with the clock alone', () => {
    expect(Math.abs(layerStart(100, 0.05, 0, 0, 400))).toBeLessThan(Math.abs(layerStart(100, 0.36, 0, 0, 400)));
    expect(layerStart(0, 0.02, 2.5, 10, 520)).toBe(-50);
  });

  it('fills the canvas down to the grass line and no further', () => {
    expect(SCENE_BOTTOM).toBeLessThan(CANVAS_CONFIG.groundY);
    expect(SCENE_BOTTOM).toBeGreaterThan(CANVAS_CONFIG.groundY - 40);
    expect(ART_H * ART_SCALE).toBeGreaterThanOrEqual(SCENE_BOTTOM);
  });
});

describe('Backdrop without a 2D canvas (jsdom, a refused offscreen canvas)', () => {
  it('draws nothing, says so, and does not try to build again', () => {
    const create = vi.spyOn(document, 'createElement');
    const ctx = { save: vi.fn(), restore: vi.fn(), drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    const backdrop = new Backdrop();
    expect(backdrop.draw(ctx, 'hills', 1, 0, 0, 800)).toBe(false);
    const asked = create.mock.calls.length;
    expect(backdrop.draw(ctx, 'city', 1, 0, 0, 800)).toBe(false);
    expect(create.mock.calls.length).toBe(asked);
    expect(ctx.drawImage).not.toHaveBeenCalled();
    create.mockRestore();
  });

  it('skips a scene that is fully faded out', () => {
    const create = vi.spyOn(document, 'createElement');
    expect(new Backdrop().draw({} as CanvasRenderingContext2D, 'hills', 0, 0, 0, 800)).toBe(false);
    expect(create).not.toHaveBeenCalled();
    create.mockRestore();
  });
});
