import { skillGroups } from '../../../shared/content';
import type { Rgb } from '../../voxels';

/**
 * What Stack builds with: every skill on the site, in the order the Skills section lists them,
 * so the headline groups (languages, web, AI) are the first blocks a short game reaches.
 * Nothing is typed here by hand; a skill added to `src/data/bio.ts` becomes a block.
 */
export interface StackSkill {
  label: string;
  /** Index into `STACK_GROUPS`. */
  group: number;
}

export const STACK_GROUPS: readonly string[] = skillGroups.map(g => g.category);

export const STACK_SKILLS: readonly StackSkill[] = skillGroups.flatMap((g, group) =>
  g.items.map(label => ({ label, group })),
);

/** One block colour per group, cycled if the data ever grows past six groups. */
const TINTS: readonly Rgb[] = [
  [0.92, 0.72, 0.28], // gold
  [0.34, 0.76, 0.87], // cyan
  [0.68, 0.56, 0.97], // violet
  [0.42, 0.8, 0.52], // green
  [0.96, 0.57, 0.46], // coral
  [0.52, 0.64, 0.93], // blue
];

export const groupTint = (group: number): Rgb => TINTS[group % TINTS.length];

/** The same tint as a CSS colour, for the HUD pips and the result chips. */
export function groupCss(group: number): string {
  const [r, g, b] = groupTint(group);
  return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;
}
