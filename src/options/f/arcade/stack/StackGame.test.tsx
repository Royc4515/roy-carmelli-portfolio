import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import StackGame from './StackGame';
import { STACK_BEST_KEY } from './best';
import { STACK_SKILLS } from './skills';
import { bio } from '../../../shared/content';

// The picture needs WebGL2, which jsdom lacks. The rules, the input and the cards are real.
vi.mock('./renderer', () => ({ CubeRenderer: { create: () => ({}) } }));
const viewSpy = vi.hoisted(() => ({ say: vi.fn(), setMarks: vi.fn() }));
vi.mock('./view', () => ({
  StackView: class {
    restart() {}
    setCheer() {}
    say = viewSpy.say;
    setMarks = viewSpy.setMarks;
    landed() {}
    missed() {}
    tick() {}
    draw() {}
    rebuild() {}
    dispose() {}
  },
}));

// No Google client ID in tests, as in a build without the scoreboard; the board tests switch it on.
const board = vi.hoisted(() => ({ enabled: false }));
vi.mock('../../../../lib/scoreboardConfig', () => ({ isScoreboardConfigured: () => board.enabled, googleClientId: () => 'test-client' }));
// Google's script draws the real button; here a plain one hands over a token.
vi.mock('../../../../components/MiniGame/GoogleSignInButton', () => ({
  default: ({ onCredential }: { onCredential: (credential: string) => void }) => (
    <button type="button" onClick={() => onCredential('token')}>Sign in with Google</button>
  ),
}));

interface FakeServer {
  player: { firstName: string } | null;
  best: number;
  rows: { rank: number; name: string; score: number; isMe: boolean }[];
  calls: { method: string; url: string; body: unknown }[];
}

/** Stands in for /api: answers from `server` and records every request. */
function serve(server: FakeServer) {
  const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as Response;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    server.calls.push({ method, url, body });
    if (url.startsWith('/api/leaderboard')) return json({ rows: server.rows });
    if (url.startsWith('/api/session')) {
      if (method === 'POST') server.player = { firstName: 'Roy' };
      return json({ player: server.player, best: server.best });
    }
    if (url.startsWith('/api/runs')) {
      if (body.action === 'submit') server.best = Math.max(server.best, body.score);
      return json(body.action === 'submit' ? { best: server.best } : {});
    }
    return json({ error: 'not_found' }, 404);
  }));
}

/** Lets the hook's pending requests settle. */
const settle = () => act(async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
});

const FRAME = 16;
/** Runs the game's frame loop for about `ms` of its own time. */
const run = (ms: number) => act(() => void vi.advanceTimersByTime(Math.round(ms / FRAME) * FRAME));
const space = (target: Element | Window = window) => fireEvent.keyDown(target, { code: 'Space' });
const stage = () => screen.getByRole('group', { name: /stack, a block stacking game/i });

/** After a block is gone the next one arrives in 0.28s, at the far end of its slide: a drop there misses. */
function missOnce() {
  run(340);
  space();
}

/** From a fresh game: wait for the first block to reach the middle (0.2s to arrive, 1.08s to slide there). */
function placeFirstBlock() {
  run(1280);
  space();
}

/** The second block: 0.28s to arrive, then 1.05s to the middle at level 1's speed. */
function placeNextBlock() {
  run(1330);
  space();
}

describe('StackGame', () => {
  beforeEach(() => {
    localStorage.clear();
    board.enabled = false;
    viewSpy.say.mockClear();
    viewSpy.setMarks.mockClear();
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('opens on a start card, with the keyboard on Play', () => {
    render(<StackGame onSeeWork={() => {}} />);
    expect(stage()).toHaveAttribute('data-phase', 'demo');
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
  });

  it('counts a block dropped over the tower, and names the skill set it came from', () => {
    render(<StackGame onSeeWork={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(stage()).toHaveAttribute('data-phase', 'play');
    expect(screen.getByRole('status')).toHaveTextContent(/press space or tap/i);
    placeFirstBlock();
    expect(screen.getByText(`1/${STACK_SKILLS.length}`)).toBeInTheDocument();
    expect(screen.getByText('1 high')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /3 of 3 lives left/i })).toBeInTheDocument();
  });

  it('ignores a held key and a key pressed on a button', () => {
    render(<StackGame onSeeWork={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    run(340);
    fireEvent.keyDown(window, { code: 'Space', repeat: true });
    space(screen.getByRole('button', { name: /sound/i }));
    expect(screen.getByRole('img', { name: /3 of 3 lives left/i })).toBeInTheDocument();
    space();
    expect(screen.getByRole('img', { name: /2 of 3 lives left/i })).toBeInTheDocument();
  });

  it('ends after three misses with the result, the resume and the whole toolbox', () => {
    const onSeeWork = vi.fn();
    render(<StackGame onSeeWork={onSeeWork} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    placeFirstBlock();
    missOnce();
    missOnce();
    expect(stage()).toHaveAttribute('data-phase', 'play');
    missOnce();
    expect(stage()).toHaveAttribute('data-phase', 'over');
    expect(screen.getByRole('heading', { name: /1 block high\./i })).toBeInTheDocument();
    expect(screen.getByText('New best')).toBeInTheDocument();
    expect(screen.getByText(`1 of ${STACK_SKILLS.length} skills stacked`)).toBeInTheDocument();
    expect(localStorage.getItem(STACK_BEST_KEY)).toBe('1');
    expect(screen.getByRole('link', { name: /download resume/i })).toHaveAttribute('href', bio.resume.href);
    // Every skill is listed; the ones that never landed say so to a screen reader.
    expect(screen.getAllByRole('listitem')).toHaveLength(STACK_SKILLS.length);
    expect(screen.getAllByText('(not stacked)', { exact: false })).toHaveLength(STACK_SKILLS.length - 1);
    expect(screen.getByRole('status')).toHaveTextContent(/game over\. 1 block high, 1 of/i);
    fireEvent.click(screen.getByRole('button', { name: /see the work/i }));
    expect(onSeeWork).toHaveBeenCalledTimes(1);
  });

  it('keeps the result up against a late key or a tap on the scene, then offers Play again', () => {
    render(<StackGame onSeeWork={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    missOnce();
    missOnce();
    missOnce();
    expect(stage()).toHaveAttribute('data-phase', 'over');
    run(300);
    space(); // still tapping in rhythm
    fireEvent.pointerDown(stage(), { pointerType: 'touch' });
    expect(stage()).toHaveAttribute('data-phase', 'over');
    run(800);
    const again = screen.getByRole('button', { name: /play again/i });
    expect(again).toHaveFocus();
    fireEvent.click(again);
    expect(stage()).toHaveAttribute('data-phase', 'play');
    expect(screen.getByRole('img', { name: /3 of 3 lives left/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /high\./i })).not.toBeInTheDocument();
  });

  it('does not call a lower tower a new best', () => {
    localStorage.setItem(STACK_BEST_KEY, '9');
    render(<StackGame onSeeWork={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    placeFirstBlock();
    missOnce();
    missOnce();
    missOnce();
    expect(screen.queryByText('New best')).not.toBeInTheDocument();
    expect(screen.getByText(/your best 9 high/i)).toBeInTheDocument();
    expect(localStorage.getItem(STACK_BEST_KEY)).toBe('9');
  });

  it('starts on a tap on the scene, and M switches the sound', () => {
    render(<StackGame onSeeWork={() => {}} />);
    fireEvent.pointerDown(stage(), { pointerType: 'touch' });
    expect(stage()).toHaveAttribute('data-phase', 'play');
    const sound = screen.getByRole('button', { name: /sound/i });
    const before = sound.getAttribute('aria-pressed');
    fireEvent.keyDown(window, { code: 'KeyM' });
    expect(sound.getAttribute('aria-pressed')).not.toBe(before);
    fireEvent.keyDown(window, { code: 'KeyM' });
    expect(sound.getAttribute('aria-pressed')).toBe(before);
  });
  it('without a scoreboard in the build: no leaderboard, no request, the best stays on this device', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    render(<StackGame onSeeWork={() => {}} />);
    expect(screen.queryByRole('button', { name: /leaderboard/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    placeFirstBlock();
    missOnce();
    missOnce();
    missOnce();
    expect(screen.queryByRole('button', { name: /leaderboard/i })).not.toBeInTheDocument();
    expect(localStorage.getItem(STACK_BEST_KEY)).toBe('1');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  describe('with the scoreboard', () => {
    const rivals = [
      { rank: 1, name: 'Dana K.', score: 12, isMe: false },
      { rank: 2, name: 'Omer L.', score: 1, isMe: false },
    ];
    const signedOut = (): FakeServer => ({ player: null, best: 0, rows: rivals, calls: [] });

    beforeEach(() => {
      board.enabled = true;
    });

    it('opens the leaderboard from the start card; Space does not start a game behind it and Esc goes back', async () => {
      serve(signedOut());
      render(<StackGame onSeeWork={() => {}} />);
      await settle();
      const open = screen.getByRole('button', { name: /leaderboard/i });
      fireEvent.click(open);
      await settle();
      expect(screen.getByRole('heading', { name: 'Leaderboard' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /back/i })).toHaveFocus();
      const rows = screen.getAllByRole('listitem');
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveTextContent('1Dana K.12 high');
      expect(screen.getByText(/only your first name and last initial are shown/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /privacy/i })).toHaveAttribute('href', '/privacy.html');

      space();
      fireEvent.pointerDown(stage(), { pointerType: 'touch' });
      expect(stage()).toHaveAttribute('data-phase', 'demo');

      const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      act(() => void window.dispatchEvent(esc));
      // Cancelled: the arcade's <dialog> must stay open; only the board closes.
      expect(esc.defaultPrevented).toBe(true);
      expect(screen.queryByRole('heading', { name: 'Leaderboard' })).not.toBeInTheDocument();
      run(FRAME);
      expect(screen.getByRole('button', { name: /leaderboard/i })).toHaveFocus();
    });

    it('signed out: a tower is not sent anywhere, and the result says where it would have placed', async () => {
      const server = signedOut();
      serve(server);
      render(<StackGame onSeeWork={() => {}} />);
      await settle();
      fireEvent.click(screen.getByRole('button', { name: 'Play' }));
      // The other players' heights are handed to the scene when the run starts.
      expect(viewSpy.setMarks).toHaveBeenLastCalledWith([
        { label: 'Omer L.', height: 1, own: false },
        { label: 'Dana K.', height: 12, own: false },
      ]);
      placeFirstBlock();
      missOnce();
      missOnce();
      missOnce();
      await settle();
      expect(screen.getByText('This tower would be #3. Sign in before your next game to save it.')).toBeInTheDocument(); // a tie with Omer goes to Omer, who was there first
      expect(server.calls.filter(c => c.url.startsWith('/api/runs'))).toEqual([]);
    });

    it('signed in: opens a Stack run, saves the height, and reports the place', async () => {
      const server: FakeServer = { player: { firstName: 'Roy' }, best: 0, rows: rivals, calls: [] };
      serve(server);
      render(<StackGame onSeeWork={() => {}} />);
      await settle();
      fireEvent.click(screen.getByRole('button', { name: 'Play' }));
      await settle();
      placeFirstBlock();
      placeNextBlock();
      // Two blocks high: one more than Omer's tower.
      // The name is wrapped in bidi isolates, so a Hebrew name cannot reorder the words around it.
      expect(viewSpy.say).toHaveBeenCalledWith({ text: 'Passed \u2068Omer L.\u2069', tone: 'good' });
      server.rows = [rivals[0], { rank: 2, name: 'Roy C.', score: 2, isMe: true }, { ...rivals[1], rank: 3 }];
      missOnce();
      missOnce();
      missOnce();
      await settle();
      const runs = server.calls.filter(c => c.url.startsWith('/api/runs')).map(c => c.body);
      expect(runs).toEqual([{ action: 'start', game: 'stack' }, { action: 'submit', score: 2, game: 'stack' }]);
      expect(screen.getByText('Your best is #2 on the leaderboard.')).toBeInTheDocument();
      expect(screen.getByText('New best')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /leaderboard/i }));
      await settle();
      expect(screen.getByText(/signed in as/i)).toHaveTextContent('Signed in as Roy. Your best: 2 high.');
      expect(screen.getByText('(you)', { exact: false }).closest('li')).toHaveAttribute('aria-current', 'true');
      fireEvent.click(screen.getByRole('button', { name: /back/i }));
      expect(screen.getByRole('heading', { name: /2 blocks high\./i })).toBeInTheDocument();
    });

    it('signs in from the board, asking for the Stack best', async () => {
      const server = signedOut();
      server.best = 7;
      serve(server);
      render(<StackGame onSeeWork={() => {}} />);
      await settle();
      fireEvent.click(screen.getByRole('button', { name: /leaderboard/i }));
      await settle();
      fireEvent.click(screen.getByRole('button', { name: /sign in with google/i }));
      await settle();
      expect(server.calls.find(c => c.method === 'POST' && c.url === '/api/session')?.body).toEqual({ credential: 'token', game: 'stack' });
      expect(screen.getByText(/signed in as/i)).toHaveTextContent('Your best: 7 high.');
      expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
    });

    it('says so when the tower could not be saved', async () => {
      const server: FakeServer = { player: { firstName: 'Roy' }, best: 0, rows: [], calls: [] };
      serve(server);
      const answer = vi.mocked(fetch).getMockImplementation()!;
      vi.mocked(fetch).mockImplementation(async (url, init) =>
        String(url).startsWith('/api/runs') ? ({ ok: false, status: 500, json: async () => ({ error: 'server_error' }) }) as Response : answer(url, init));
      render(<StackGame onSeeWork={() => {}} />);
      await settle();
      fireEvent.click(screen.getByRole('button', { name: 'Play' }));
      await settle();
      placeFirstBlock();
      missOnce();
      missOnce();
      missOnce();
      await settle();
      expect(screen.getByText('This tower was not saved online.')).toBeInTheDocument();
      // The height is still kept on this device.
      expect(localStorage.getItem(STACK_BEST_KEY)).toBe('1');
    });
  });
});
