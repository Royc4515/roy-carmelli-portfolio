import { defaultDeps, type Deps } from './_lib/deps.js';
import { parseGame } from './_lib/games.js';
import { errors, json } from './_lib/http.js';
import { readSession } from './_lib/session.js';

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

/** GET /api/leaderboard?limit=10&game=stack: a game's top scores (Roy Runner's with no `game`), the caller's own row marked (and added). */
export async function handleLeaderboard(request: Request, deps: Deps): Promise<Response> {
  const { config } = deps;
  if (!config) return errors.notConfigured();
  const params = new URL(request.url).searchParams;
  const game = parseGame(params.get('game'));
  if (!game) return errors.badRequest('unknown_game');
  const raw = Number(params.get('limit') ?? DEFAULT_LIMIT);
  const limit = Number.isInteger(raw) ? Math.min(Math.max(raw, 1), MAX_LIMIT) : DEFAULT_LIMIT;
  const session = await readSession(request, config.sessionSecret);
  try {
    const rows = await deps.store(config).leaderboard(game, limit, session?.playerId ?? null);
    return json({ rows });
  } catch {
    return errors.serverError();
  }
}

export const GET = (request: Request) => handleLeaderboard(request, defaultDeps());
