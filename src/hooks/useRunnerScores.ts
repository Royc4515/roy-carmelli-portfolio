import { ScoreApi, readLocalBest, saveLocalBest } from '../lib/runnerScores';
import { useGameScores, type GameScores, type LocalBest } from './useGameScores';

export type { ScoreboardStatus } from './useGameScores';
export type RunnerScores = GameScores;

// Roy Runner DX's board: a new one, since its scores do not compare with the first version's.
const defaultApi = new ScoreApi(undefined, undefined, 'runnerdx');
const localBest: LocalBest = { read: () => readLocalBest(), save: score => saveLocalBest(score) };

/** Roy Runner's personal best and leaderboard; see `useGameScores`. */
export function useRunnerScores(api: ScoreApi = defaultApi): RunnerScores {
  return useGameScores(api, localBest);
}
