/**
 * The arcade's shelf. Capped on purpose: this is a developer's portfolio with a couple of games
 * in it, not a games site, so a new game replaces one rather than joining the list.
 */
export type ArcadeGameId = 'stack' | 'runner';

export interface ArcadeGame {
  id: ArcadeGameId;
  name: string;
  tag: string;
  line: string;
  meta: string;
  image: string;
  /** How the best result reads on the card, e.g. "12 high". */
  best: (value: number) => string;
}

export const ARCADE_GAMES: readonly ArcadeGame[] = [
  {
    id: 'stack',
    name: 'Stack',
    tag: 'New',
    line: "Build Roy's tech stack, one block at a time.",
    meta: 'One button · about a minute',
    image: '/assets/arcade/stack.jpg',
    best: v => `${v} high`,
  },
  {
    id: 'runner',
    name: 'Roy Runner DX',
    tag: 'Upgraded',
    line: "The site's pixel runner, rebuilt: double jump, combos, three worlds.",
    meta: 'Jump, dive, collect · endless',
    image: '/assets/arcade/runner-dx.jpg',
    best: v => `${v} pts`,
  },
];
