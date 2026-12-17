import {
  MAX_SCORE, MAX_STACK_HEIGHT, maxPlausibleDxScore, maxPlausibleScore, maxPlausibleStackHeight,
} from './scoring.js';

/** What a board needs to know about its game. */
export interface GameRules {
  /** The table of bests. A constant from this file, never text from a request: it is placed in SQL as is. */
  readonly scoresTable: string;
  /** The table of open runs (same rule as `scoresTable`). */
  readonly runsTable: string;
  /** The highest score the board accepts; also the database check on `best_score`. */
  readonly maxScore: number;
  /** The most a run that lasted `elapsedSeconds` on the server's clock can honestly score. */
  readonly maxPlausible: (elapsedSeconds: number) => number;
}

/** Every game with a board. Each has its own tables, so a new game needs no migration by hand. */
export const GAMES = {
  // The first Roy Runner (score = time). Its pages are gone from the site; the board stays for
  // any still open, and so its scores are not lost.
  runner: { scoresTable: 'runner_scores', runsTable: 'runner_runs', maxScore: MAX_SCORE, maxPlausible: maxPlausibleScore },
  // Roy Runner DX: a different score (coins, combos, skill chips), so a board of its own.
  runnerdx: { scoresTable: 'runner_dx_scores', runsTable: 'runner_dx_runs', maxScore: MAX_SCORE, maxPlausible: maxPlausibleDxScore },
  // Stack ranks towers by height, in blocks.
  stack: { scoresTable: 'stack_scores', runsTable: 'stack_runs', maxScore: MAX_STACK_HEIGHT, maxPlausible: maxPlausibleStackHeight },
} as const satisfies Record<string, GameRules>;

export type GameId = keyof typeof GAMES;

export const GAME_IDS = Object.keys(GAMES) as GameId[];

/**
 * The game a request is about, or `null` for a name that is not one. No name at all means the
 * first Roy Runner: its pages, from before the games had names, send none.
 */
export function parseGame(raw: unknown): GameId | null {
  if (raw === undefined || raw === null) return 'runner';
  return typeof raw === 'string' && Object.hasOwn(GAMES, raw) ? (raw as GameId) : null;
}

/** A whole score within the game's range, or `null`. */
export function parseGameScore(game: GameId, raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return null;
  return raw >= 0 && raw <= GAMES[game].maxScore ? raw : null;
}
