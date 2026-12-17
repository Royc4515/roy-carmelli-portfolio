/** Same ceiling as the database check on best_score. */
export const MAX_SCORE = 1_000_000;

/**
 * Points the first version of Roy Runner awarded per second of play: time was its whole score.
 * That version was replaced by Roy Runner DX (board `runnerdx`); this board is kept for pages
 * that were open before the change and still send their scores without a game name.
 */
export const POINTS_PER_SECOND = 8;

/**
 * The most a run of the first Roy Runner that has lasted `elapsedSeconds` on the server's clock
 * can honestly score. The engine caps a frame at 0.1s, so game time never outruns wall time; 5%
 * plus 3 seconds of slack covers a slow start request.
 */
export function maxPlausibleScore(elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return 0;
  return Math.floor(elapsedSeconds * POINTS_PER_SECOND * 1.05) + 3 * POINTS_PER_SECOND;
}

/**
 * Roy Runner DX scores from coins, close calls, skill chips and missions, all times a combo
 * multiplier, so its bound is two lines and the lower one counts. Early on the skill chips
 * dominate (one every five seconds, worth thousands at a full combo); once the 15 chips are in,
 * the score grows at the coin and combo rate. A perfect run of the real rules (every coin,
 * every obstacle a close call, the combo never dropped) stays under 1200 a second from the
 * start and under 800 a second plus 15,400 for good; api/_tests/lib.test.ts plays that run and
 * fails if a change to the game takes it past these lines. The slack (5 seconds' worth early)
 * covers a start request that waited for the idle database.
 */
const DX_EARLY = { perSecond: 1200, slack: 6000 } as const;
const DX_LATE = { perSecond: 800, slack: 25_000 } as const;

/** The most a Roy Runner DX run of `elapsedSeconds` can honestly score. */
export function maxPlausibleDxScore(elapsedSeconds: number): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return 0;
  return Math.floor(Math.min(
    elapsedSeconds * DX_EARLY.perSecond + DX_EARLY.slack,
    elapsedSeconds * DX_LATE.perSecond + DX_LATE.slack,
  ));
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
