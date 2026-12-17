import { useGameScores, type GameScores, type LocalBest } from '../../../../hooks/useGameScores';
import { ScoreApi } from '../../../../lib/runnerScores';
import { readStackBest, saveStackBest } from './best';

const defaultApi = new ScoreApi(undefined, undefined, 'stack');
const localBest: LocalBest = { read: () => readStackBest(), save: height => saveStackBest(height) };

/**
 * Stack's personal best and leaderboard. The score is the tower's height in blocks. It shares
 * Roy Runner's Google sign-in (one session cookie) but has its own board on the server.
 */
export function useStackScores(api: ScoreApi = defaultApi): GameScores {
  return useGameScores(api, localBest);
}
