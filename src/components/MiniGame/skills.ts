import { skills } from '../../data/bio';

/**
 * The skill chips a run collects: the first groups of the site's Skills section (languages,
 * web, AI), so the game hands the visitor Roy's headline stack while they play. Nothing is
 * typed here by hand; an edit to `src/data/bio.ts` changes the chips.
 */
export interface RunnerSkill {
  /** Upper case, as the pixel font draws it. */
  label: string;
  /** Index into `RUNNER_SKILL_GROUPS`. */
  group: number;
}

/** Three rows of five fit the result panel and the HUD's pips. */
const GROUPS = 3;
const PER_GROUP = 5;

const groups = skills.slice(0, GROUPS);

export const RUNNER_SKILL_GROUPS: readonly string[] = groups.map(g => g.category.toUpperCase());

export const RUNNER_SKILLS: readonly RunnerSkill[] = groups.flatMap((g, group) =>
  g.items.slice(0, PER_GROUP).map(label => ({ label: label.toUpperCase(), group })),
);

/** One colour per group (canvas cannot read CSS variables). */
const GROUP_COLORS = ['#e0b552', '#6fd6e8', '#c3a6ff'] as const;

export const groupColor = (group: number): string => GROUP_COLORS[group % GROUP_COLORS.length];

/** Press Start 2P is monospace: every glyph is as wide as the font size. */
export const GLYPH_W = 8;
const CHIP_PAD_X = 7;

/** Width (px) of a chip that carries `label` in the 8px pixel font. */
export function chipWidth(label: string): number {
  return label.length * GLYPH_W + CHIP_PAD_X * 2;
}
