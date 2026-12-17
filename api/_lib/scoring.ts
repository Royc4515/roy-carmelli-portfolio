/** Same ceiling as the database check on best_score. */
export const MAX_SCORE = 1_000_000;

/**
 * Points the game awards per second of play. Must equal SCORE_CONFIG.pointsPerSecond in
 * src/components/MiniGame/config.ts (scoring.test.ts fails if they drift); kept here so the
 * functions never import browser code.
 */
export const POINTS_PER_SECOND = 8;

/**
 * The most a run that has lasted `elapsedSeconds` on the server's clock can honestly score.
 * The engine caps a frame at 0.1s, so game time never outruns wall time; 5% plus 3 seconds
 * of slack covers a slow start request.
 */
export function maxPlausibleScore(elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return 0;
  return Math.floor(elapsedSeconds * POINTS_PER_SECOND * 1.05) + 3 * POINTS_PER_SECOND;
}

/** Stack's ceiling: the same as the client keeps for its local best (src/options/f/arcade/stack/best.ts). */
export const MAX_STACK_HEIGHT = 100_000;

/**
 * No Stack tower grows faster than this many blocks a second. A new block takes 0.28s to
 * arrive, then has to slide over the tower: a drop on the centre at the top slide speed comes
 * to about 1.3 blocks a second, and dropping earlier cuts the block down until it misses.
 * api/_tests/lib.test.ts plays the real rules as fast as they allow and fails if this is too low.
 */
export const STACK_BLOCKS_PER_SECOND = 2;

/**
 * Blocks allowed before the clock counts. The run is stamped when the start request reaches the
 * database, and the first request of a day can wait seconds for the idle database to wake: an
 * honest tower built meanwhile must not be refused. Ten blocks is no place on the board.
 */
const STACK_SLACK_BLOCKS = 10;

/** The tallest tower a run of `elapsedSeconds` can honestly hold. */
export function maxPlausibleStackHeight(elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return 0;
  return Math.floor(elapsedSeconds * STACK_BLOCKS_PER_SECOND) + STACK_SLACK_BLOCKS;
}
