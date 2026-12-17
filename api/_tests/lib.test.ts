// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { SignJWT, exportJWK, generateKeyPair, createLocalJWKSet } from 'jose';
import { publicNames } from '../_lib/names.js';
import { MAX_SCORE, MAX_STACK_HEIGHT, POINTS_PER_SECOND, maxPlausibleScore, maxPlausibleStackHeight } from '../_lib/scoring.js';
import { GAMES, GAME_IDS, parseGame, parseGameScore } from '../_lib/games.js';
import { verifyGoogleIdToken } from '../_lib/google.js';
import { SCORE_CONFIG } from '../../src/components/MiniGame/config';
import { CELL, StackGame } from '../../src/options/f/arcade/stack/stackGame';
import { normalizeHeight } from '../../src/options/f/arcade/stack/best';
import { CLIENT_ID } from './fakes.js';

describe('publicNames', () => {
  it('is "First L." from the Google claims', () => {
    expect(publicNames({ given_name: 'Roy', family_name: 'Carmelli' })).toEqual({ display: 'Roy C.', first: 'Roy' });
    expect(publicNames({ name: 'רועי בן דוד כרמלי' })).toEqual({ display: 'רועי כ.', first: 'רועי' });
    expect(publicNames({ given_name: 'Madonna' })).toEqual({ display: 'Madonna', first: 'Madonna' });
    expect(publicNames({})).toEqual({ display: 'Player', first: 'Player' });
  });

  it('strips bidi overrides, zero-width and control characters', () => {
    const sneaky = 'R‮oy​\u0000';
    expect(publicNames({ given_name: sneaky, family_name: '⁦Carmelli' })).toEqual({ display: 'Roy C.', first: 'Roy' });
    expect(publicNames({ given_name: '​‮', name: '' })).toEqual({ display: 'Player', first: 'Player' });
  });

  it('caps the first name at 24 characters without splitting a code point', () => {
    const long = '😀'.repeat(30);
    expect(Array.from(publicNames({ given_name: long }).first)).toHaveLength(24);
  });
});

describe('scoring', () => {
  it('matches the game\'s points per second', () => {
    expect(POINTS_PER_SECOND).toBe(SCORE_CONFIG.pointsPerSecond);
  });

  it('allows what an honest run can score, with slack, and nothing for a bad clock', () => {
    expect(maxPlausibleScore(60)).toBe(Math.floor(60 * 8 * 1.05) + 24);
    expect(maxPlausibleScore(0)).toBe(24);
    expect(maxPlausibleScore(-5)).toBe(0);
    expect(maxPlausibleScore(NaN)).toBe(0);
  });

  it('parses only whole scores in range', () => {
    expect(parseGameScore('runner', 0)).toBe(0);
    expect(parseGameScore('runner', MAX_SCORE)).toBe(MAX_SCORE);
    for (const bad of [-1, MAX_SCORE + 1, 1.5, NaN, '5', null]) expect(parseGameScore('runner', bad)).toBeNull();
  });
});

describe('games', () => {
  it('reads no name as Roy Runner and refuses names that are not games', () => {
    expect(parseGame(undefined)).toBe('runner');
    expect(parseGame(null)).toBe('runner');
    expect(parseGame('stack')).toBe('stack');
    for (const bad of ['', 'Stack', 'runner_scores; drop table x', 'constructor', '__proto__', 7, {}]) expect(parseGame(bad)).toBeNull();
  });

  it('gives every game its own tables, with plain names that are safe to place in SQL', () => {
    const tables = GAME_IDS.flatMap(id => [GAMES[id].scoresTable, GAMES[id].runsTable]);
    expect(new Set(tables).size).toBe(tables.length);
    for (const table of tables) expect(table).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  it('holds each game to its own ceiling', () => {
    expect(parseGameScore('stack', MAX_STACK_HEIGHT)).toBe(MAX_STACK_HEIGHT);
    expect(parseGameScore('stack', MAX_STACK_HEIGHT + 1)).toBeNull();
    expect(parseGameScore('runner', MAX_STACK_HEIGHT + 1)).toBe(MAX_STACK_HEIGHT + 1);
  });
});

describe('Stack scoring', () => {
  it('keeps the same ceiling as the browser', () => {
    expect(normalizeHeight(MAX_STACK_HEIGHT)).toBe(MAX_STACK_HEIGHT);
    expect(normalizeHeight(MAX_STACK_HEIGHT + 1)).toBeNull();
  });

  it('allows a few blocks at once and nothing for a bad clock', () => {
    expect(maxPlausibleStackHeight(0)).toBe(10);
    expect(maxPlausibleStackHeight(30)).toBe(70);
    expect(maxPlausibleStackHeight(-1)).toBe(0);
    expect(maxPlausibleStackHeight(NaN)).toBe(0);
  });

  const STEP = 1 / 240;
  /** Plays the real rules with `shouldDrop` deciding each frame; calls `placed` with the game clock after every block. */
  function play(shouldDrop: (game: StackGame, before: number) => boolean, blocks: number, placed: (game: StackGame, seconds: number) => void) {
    const game = new StackGame(30);
    let seconds = 0;
    while (!game.over && game.level < blocks && seconds < 3600) {
      const before = game.offset;
      game.step(STEP);
      seconds += STEP;
      if (game.moving && shouldDrop(game, before)) {
        const level = game.level;
        game.drop();
        if (game.level > level) placed(game, seconds);
      }
    }
    return game;
  }

  // The server must never refuse a tower that the game really let someone build.
  it('never refuses a flawless player, however long they go on', () => {
    const game = play((g, before) => before < 0 && g.offset >= 0, 400, (g, seconds) => {
      expect(g.level).toBeLessThanOrEqual(maxPlausibleStackHeight(seconds));
    });
    expect(game.level).toBe(400);
  });

  it('never refuses the fastest drops the rules accept', () => {
    // As soon as any of the block would land: the quickest way up, until the block is cut to nothing.
    const game = play(g => Math.abs(g.offset) <= (g.moving!.axis === 'x' ? g.top.w : g.top.d) - CELL, 400, (g, seconds) => {
      expect(g.level).toBeLessThanOrEqual(maxPlausibleStackHeight(seconds));
    });
    expect(game.level).toBeGreaterThan(0);
  });
});

describe('verifyGoogleIdToken', async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' }] });
  const token = (claims: { iss?: string; aud?: string; exp?: string; sub?: string } = {}) =>
    new SignJWT({ name: 'Roy Carmelli' })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(claims.iss ?? 'https://accounts.google.com')
      .setAudience(claims.aud ?? CLIENT_ID)
      .setSubject(claims.sub ?? '42')
      .setIssuedAt()
      .setExpirationTime(claims.exp ?? '1h')
      .sign(privateKey);

  it('accepts a token Google issued to this client', async () => {
    expect(await verifyGoogleIdToken(await token(), CLIENT_ID, jwks)).toMatchObject({ sub: '42', name: 'Roy Carmelli' });
    expect(await verifyGoogleIdToken(await token({ iss: 'accounts.google.com' }), CLIENT_ID, jwks)).not.toBeNull();
  });

  it('rejects another app\'s token, another issuer, an expired token and a foreign signature', async () => {
    expect(await verifyGoogleIdToken(await token({ aud: 'other-app' }), CLIENT_ID, jwks)).toBeNull();
    expect(await verifyGoogleIdToken(await token({ iss: 'https://evil.example' }), CLIENT_ID, jwks)).toBeNull();
    expect(await verifyGoogleIdToken(await token({ exp: '-1m' }), CLIENT_ID, jwks)).toBeNull();
    const other = await generateKeyPair('RS256');
    const forged = await new SignJWT({})
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer('https://accounts.google.com')
      .setAudience(CLIENT_ID)
      .setSubject('42')
      .setExpirationTime('1h')
      .sign(other.privateKey);
    expect(await verifyGoogleIdToken(forged, CLIENT_ID, jwks)).toBeNull();
    expect(await verifyGoogleIdToken('not-a-jwt', CLIENT_ID, jwks)).toBeNull();
  });
});
