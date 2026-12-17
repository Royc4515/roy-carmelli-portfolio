import { describe, expect, it } from 'vitest';
import { skills } from '../../data/bio';
import { RUNNER_SKILL_GROUPS, RUNNER_SKILLS, chipWidth, groupColor } from './skills';

describe('Roy Runner skill chips', () => {
  it('come from the site data: the first three groups, five each', () => {
    expect(RUNNER_SKILL_GROUPS).toEqual(skills.slice(0, 3).map(g => g.category.toUpperCase()));
    expect(RUNNER_SKILLS).toHaveLength(15);
    RUNNER_SKILLS.forEach((sk, i) => {
      const group = skills[sk.group];
      expect(sk.group).toBe(Math.floor(i / 5));
      expect(group.items.map(s => s.toUpperCase())).toContain(sk.label);
    });
    expect(new Set(RUNNER_SKILLS.map(s => s.label)).size).toBe(RUNNER_SKILLS.length);
  });

  it('fit the pixel font and the result panel: plain ASCII, at most 11 characters', () => {
    for (const { label } of RUNNER_SKILLS) {
      expect(label).toMatch(/^[\x20-\x7e]+$/);
      expect(label.length).toBeLessThanOrEqual(11);
      // The result panel's chips are 100 px wide with a 2 px rim on each side.
      expect(label.length * 8).toBeLessThanOrEqual(96);
      expect(chipWidth(label)).toBe(label.length * 8 + 14);
    }
  });

  it('has a colour for every group', () => {
    const colors = RUNNER_SKILL_GROUPS.map((_, i) => groupColor(i));
    expect(new Set(colors).size).toBe(RUNNER_SKILL_GROUPS.length);
    for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });
});
