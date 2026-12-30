import { formatTime } from './island/islandGame';

/**
 * The arcade's shelf. Capped on purpose at three: this is a developer's portfolio with a few
 * games in it, not a games site, so a fourth game replaces one rather than joining the list.
 */
export type ArcadeGameId = 'stack' | 'runner' | 'island';

export interface ArcadeGame {
  id: ArcadeGameId;
  name: string;
  tag: string;
  line: string;
  meta: string;
  image: string;
  /** How the best result reads on the card, e.g. "12 high". The island's best is a time in seconds. */
  best: (value: number) => string;
}

export const ARCADE_GAMES: readonly ArcadeGame[] = [
  {
    id: 'stack',
    name: 'Stack',
    tag: 'Tower',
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
  {
    id: 'island',
    name: "Roy's Island",
    tag: 'New',
    line: 'Walk the site as an island: six places, fifteen skills.',
    meta: 'Explore · about a minute',
    image: '/assets/arcade/island.jpg',
    best: v => formatTime(v),
  },
];

/**
 * A game that lives on its own site. A slim strip under the shelf and not a fourth card: it is
 * not played here, and the shelf's cap of three stands.
 */
export const ARCADE_ELSEWHERE = {
  name: 'Sneaky Half',
  line: 'Cut exactly a third, in one stroke. Five cuts a day.',
  meta: 'Also mine · own site',
  image: '/assets/arcade/sneaky-half.jpg',
  url: 'https://sneakyhalf.pages.dev/',
} as const;
