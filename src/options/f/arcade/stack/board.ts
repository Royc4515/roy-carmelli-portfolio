import { LEADERBOARD_SIZE, type LeaderboardEntry } from '../../../../lib/runnerScores';

/** A height drawn beside the tower: another player's best, or the visitor's own. */
export interface HeightMark {
  label: string;
  /** In blocks. The tower passes the mark when it is taller than this. */
  height: number;
  /** The visitor's own best, drawn in the accent colour. */
  own: boolean;
}

/**
 * A name for a line of canvas or status text that goes on in English. Names come from Google
 * profiles and can be Hebrew or Arabic: without the isolate marks a number after such a name is
 * drawn before it ("18 · the name"). In the DOM, `<bdi>` does this job.
 */
export const isolate = (name: string) => `\u2068${name}\u2069`;

/** A long name must not cover the tower. */
const MAX_NAME = 16;
const short = (name: string) => (name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1).trimEnd()}.` : name);

/**
 * The heights worth chasing, lowest first: the board's other players and the visitor's own best.
 * One mark per height (the higher-ranked name wins, the visitor's own best wins over anyone's),
 * because two labels on one line cannot be read.
 */
export function heightMarks(rows: readonly LeaderboardEntry[] | null, ownBest: number): HeightMark[] {
  const byHeight = new Map<number, HeightMark>();
  for (const row of rows ?? []) {
    if (row.isMe || row.score < 1 || byHeight.has(row.score)) continue;
    byHeight.set(row.score, { label: short(row.name), height: row.score, own: false });
  }
  if (ownBest >= 1) byHeight.set(ownBest, { label: 'Your best', height: ownBest, own: true });
  return [...byHeight.values()].sort((a, b) => a.height - b.height);
}

/**
 * The place a tower of `height` would take on the board, or `null` when it would not make the
 * list (or the list is unknown). A tie goes to whoever got there first, as on the server.
 */
export function wouldRank(height: number, rows: readonly LeaderboardEntry[] | null): number | null {
  if (!rows || !Number.isInteger(height) || height < 1) return null;
  const others = rows.filter(r => !r.isMe && r.rank <= LEADERBOARD_SIZE);
  const ahead = others.filter(r => r.score >= height).length;
  return ahead < LEADERBOARD_SIZE ? ahead + 1 : null;
}
