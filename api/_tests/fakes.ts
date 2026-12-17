import type { Deps } from '../_lib/deps.js';
import type { GameId } from '../_lib/games.js';
import type { LeaderboardRow, ScoreStore } from '../_lib/store.js';
import { readServerConfig } from '../_lib/config.js';

export const ORIGIN = 'https://roy-carmelli-portfolio.vercel.app';
export const CLIENT_ID = 'client-123.apps.googleusercontent.com';

export const config = readServerConfig({
  VITE_GOOGLE_CLIENT_ID: CLIENT_ID,
  SESSION_SECRET: 'x'.repeat(40),
  DATABASE_URL: 'postgres://fake',
})!;

type Board = { runs: Map<string, number>; scores: Map<string, { name: string; best: number; at: number }> };

/** In-memory ScoreStore with a settable clock, so run lengths are exact. One board per game. */
export class MemoryStore implements ScoreStore {
  now = 0;
  fail = false;
  private readonly boards = new Map<GameId, Board>();

  /** A game's board, made on first use. */
  board(game: GameId): Board {
    let board = this.boards.get(game);
    if (!board) this.boards.set(game, (board = { runs: new Map(), scores: new Map() }));
    return board;
  }
  /** Roy Runner's board, as the first tests knew it. */
  get runs() {
    return this.board('runner').runs;
  }
  get scores() {
    return this.board('runner').scores;
  }

  private check() {
    if (this.fail) throw new Error('db down');
  }
  async getBest(game: GameId, id: string) {
    this.check();
    return this.board(game).scores.get(id)?.best ?? 0;
  }
  async startRun(game: GameId, id: string) {
    this.check();
    this.board(game).runs.set(id, this.now);
  }
  async closeRun(game: GameId, id: string) {
    this.check();
    const { runs } = this.board(game);
    const started = runs.get(id);
    runs.delete(id);
    return started === undefined ? null : this.now - started;
  }
  async saveScore(game: GameId, id: string, name: string, score: number) {
    this.check();
    const { scores } = this.board(game);
    const prev = scores.get(id);
    const best = Math.max(prev?.best ?? 0, score);
    scores.set(id, { name, best, at: prev && best === prev.best ? prev.at : this.now });
    return best;
  }
  async leaderboard(game: GameId, limit: number, me: string | null): Promise<LeaderboardRow[]> {
    this.check();
    const sorted = [...this.board(game).scores].sort((a, b) => b[1].best - a[1].best || a[1].at - b[1].at);
    return sorted
      .map(([id, s], i) => ({ id, pos: i + 1, rank: sorted.findIndex(x => x[1].best === s.best) + 1, s }))
      .filter(r => r.pos <= limit || r.id === me)
      .map(r => ({ rank: r.rank, name: r.s.name, score: r.s.best, isMe: r.id === me }));
  }
}

export function deps(store = new MemoryStore(), over: Partial<Deps> = {}): Deps {
  return {
    config,
    store: () => store,
    verifyGoogle: async token =>
      token === 'good-token' ? { sub: '42', given_name: 'Roy', family_name: 'Carmelli', name: 'Roy Carmelli' } : null,
    ...over,
  };
}

export function req(
  path: string,
  init: { method?: string; body?: unknown; origin?: string | null; cookie?: string; contentType?: string } = {},
): Request {
  const headers = new Headers();
  if (init.origin !== null) headers.set('origin', init.origin ?? ORIGIN);
  if (init.cookie) headers.set('cookie', init.cookie);
  if (init.body !== undefined) headers.set('content-type', init.contentType ?? 'application/json');
  return new Request(ORIGIN + path, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : typeof init.body === 'string' ? init.body : JSON.stringify(init.body),
  });
}

/** "name=value" from a Set-Cookie header, ready for a Cookie header. */
export function cookieFrom(res: Response): string {
  return (res.headers.get('set-cookie') ?? '').split(';')[0];
}
