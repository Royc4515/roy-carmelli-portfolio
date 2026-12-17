import { ScoreApi, readLocalBest, saveLocalBest } from '../lib/runnerScores';
import { useGameScores, type GameScores, type LocalBest } from './useGameScores';

export type { ScoreboardStatus } from './useGameScores';
export type RunnerScores = GameScores;

const defaultApi = new ScoreApi();
const localBest: LocalBest = { read: () => readLocalBest(), save: score => saveLocalBest(score) };

/** Roy Runner's personal best and leaderboard; see `useGameScores`. */
export function useRunnerScores(api: ScoreApi = defaultApi): RunnerScores {
  return useGameScores(api, localBest);
}
