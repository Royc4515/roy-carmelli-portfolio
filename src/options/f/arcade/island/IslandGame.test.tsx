import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import IslandGame, { ISLAND_SKILLS } from './IslandGame';
import { ISLAND_BEST_KEY } from './best';
import { CHIP_COUNT, CHIP_SPOTS, doorstep, PLACES } from './islandGame';
import { bio, skillGroups } from '../../../shared/content';

// The picture needs WebGL2, which jsdom lacks. The rules, the input and the cards are real.
const gl = vi.hoisted(() => ({ ok: true }));
vi.mock('../stack/renderer', () => ({ CubeRenderer: { create: () => (gl.ok ? {} : null) } }));
const viewSpy = vi.hoisted(() => ({ say: vi.fn(), ground: null as { x: number; z: number } | null }));
vi.mock('./view', () => ({
  IslandView: class {
    restart() {}
    say = viewSpy.say;
    groundAt() {
      return viewSpy.ground;
    }
    tick() {}
    draw() {}
    rebuild() {}
    dispose() {}
  },
}));

const FRAME = 16;
/** Runs the game's frame loop for about `ms` of its own time. */
const run = (ms: number) => act(() => void vi.advanceTimersByTime(Math.round(ms / FRAME) * FRAME));
const stage = () => screen.getByRole('group', { name: /roy's island, an exploring game/i });
const hold = (code: string, ms: number) => {
  fireEvent.keyDown(window, { code });
  run(ms);
  fireEvent.keyUp(window, { code });
};
/** A tap on the ground at a spot of the island (the mocked view says where the tap landed). */
const tap = (x: number, z: number, ms = 4000) => {
  viewSpy.ground = { x, z };
  fireEvent.pointerDown(stage());
  run(ms);
};

function game() {
  const props = { onSeeWork: vi.fn(), onGoTo: vi.fn(), onGames: vi.fn() };
  return { props, ...render(<IslandGame {...props} />) };
}
const play = () => fireEvent.click(screen.getByRole('button', { name: 'Play' }));

describe("Roy's Island", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    gl.ok = true;
    viewSpy.say.mockClear();
    viewSpy.ground = null;
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('opens on a start card, and the tour behind it finds nothing for the visitor', () => {
    game();
    expect(screen.getByRole('heading', { name: "Roy's Island" })).toBeInTheDocument();
    run(8000);
    expect(screen.getByText(`0/${CHIP_COUNT}`)).toBeInTheDocument();
    expect(viewSpy.say).not.toHaveBeenCalled();
    expect(localStorage.getItem(ISLAND_BEST_KEY)).toBeNull();
  });

  it('uses the first fifteen skills of the site, in order', () => {
    expect(ISLAND_SKILLS).toHaveLength(CHIP_COUNT);
    expect(ISLAND_SKILLS[0].label).toBe(skillGroups[0].items[0]);
  });

  it('starts from the button and from Space, and focuses the stage', () => {
    game();
    fireEvent.keyDown(window, { code: 'Space' });
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    expect(stage()).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent(/walk with the arrow keys/i);
  });

  it('walks with a held key and picks up the chip on the way', () => {
    game();
    play();
    hold('ArrowDown', 300);
    expect(screen.getByText(`1/${CHIP_COUNT}`)).toBeInTheDocument();
    expect(viewSpy.say).toHaveBeenCalledWith(`+ ${ISLAND_SKILLS[4].label}`);
  });

  it('does not walk before the game starts', () => {
    game();
    hold('ArrowDown', 300);
    play();
    expect(screen.getByText(`0/${CHIP_COUNT}`)).toBeInTheDocument();
  });

  it('stops walking when the window loses focus with a key down', () => {
    game();
    play();
    fireEvent.keyDown(window, { code: 'KeyD' });
    run(100);
    fireEvent.blur(window);
    run(3000);
    // Chip 7 lies due east of the start: a walk that went on would have picked it up.
    expect(screen.getByText(`0/${CHIP_COUNT}`)).toBeInTheDocument();
  });

  it('shows the card of the place Roy reaches, with the real resume link', () => {
    game();
    play();
    hold('ArrowDown', 450);
    hold('ArrowLeft', 200);
    const card = screen.getByRole('group', { name: 'Resume' });
    const link = within(card).getByRole('link', { name: /download resume/i });
    expect(link).toHaveAttribute('href', bio.resume.href);
    expect(link).toHaveAttribute('download', bio.resume.fileName);
    expect(screen.getByText(`1/${PLACES.length}`)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^Resume\./);
  });

  it("a place's button and Space both open that part of the site", () => {
    const { props } = game();
    play();
    hold('ArrowUp', 600);
    hold('ArrowRight', 250);
    fireEvent.click(within(screen.getByRole('group', { name: 'About' })).getByRole('button', { name: /read about roy/i }));
    expect(props.onGoTo).toHaveBeenCalledWith('about');
    fireEvent.keyDown(window, { code: 'Space' });
    expect(props.onGoTo).toHaveBeenCalledTimes(2);
  });

  it('walks to a tapped spot, but a tap on a card does not move Roy', () => {
    game();
    viewSpy.ground = { x: CHIP_SPOTS[7][0], z: CHIP_SPOTS[7][1] };
    // On the start card: not a walk.
    fireEvent.pointerDown(screen.getByRole('heading', { name: "Roy's Island" }));
    play();
    run(1500);
    expect(screen.getByText(`0/${CHIP_COUNT}`)).toBeInTheDocument();
    tap(CHIP_SPOTS[7][0], CHIP_SPOTS[7][1], 1500);
    expect(screen.getByText(`1/${CHIP_COUNT}`)).toBeInTheDocument();
  });

  it('ignores a tap on the sky', () => {
    game();
    play();
    viewSpy.ground = null;
    fireEvent.pointerDown(stage());
    run(1000);
    expect(screen.getByText(`0/${CHIP_COUNT}`)).toBeInTheDocument();
  });

  it('ends when everything is found: the time, a new best, and the way into the site', () => {
    const { props } = game();
    play();
    // Every leg in short steps, to stand at the very moment the run ends (a place can be found
    // on the way to a chip, so the last leg is not always the one that ends it).
    const explored = () => screen.queryByRole('heading', { name: /island explored/i });
    const spots = [...CHIP_SPOTS.map(([x, z]) => ({ x, z })), ...PLACES.map(doorstep)];
    for (const spot of spots) {
      if (explored()) break;
      tap(spot.x, spot.z, 0);
      for (let i = 0; i < 45 && !explored(); i++) run(96);
    }
    expect(screen.getByRole('heading', { name: /island explored in \d+:\d\d\./i })).toBeInTheDocument();
    // A key pressed as the run ends must not skip the result.
    fireEvent.keyDown(window, { code: 'Space' });
    expect(screen.getByRole('heading', { name: /island explored/i })).toBeInTheDocument();
    expect(screen.getByText('New best')).toBeInTheDocument();
    expect(Number(localStorage.getItem(ISLAND_BEST_KEY))).toBeGreaterThan(0);
    expect(screen.getByRole('status')).toHaveTextContent(/all 15 skills and all 6 places found/i);
    expect(screen.getByRole('link', { name: /download resume/i })).toHaveAttribute('href', bio.resume.href);
    fireEvent.click(screen.getByRole('button', { name: /^contact/i }));
    expect(props.onGoTo).toHaveBeenCalledWith('contact');
    fireEvent.click(screen.getByRole('button', { name: /see the work/i }));
    expect(props.onSeeWork).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /walk again/i }));
    expect(screen.queryByRole('heading', { name: /island explored/i })).toBeNull();
    expect(screen.getByText(`0/${CHIP_COUNT}`)).toBeInTheDocument();
  });

  it('without WebGL2 shows a card that still leads to the resume and the work', () => {
    gl.ok = false;
    const { props } = game();
    expect(screen.getByRole('heading', { name: /needs webgl2/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /download resume/i })).toHaveAttribute('href', bio.resume.href);
    fireEvent.click(screen.getByRole('button', { name: /see the work/i }));
    expect(props.onSeeWork).toHaveBeenCalledTimes(1);
  });

  it('M mutes and the sound button says so', () => {
    game();
    const button = screen.getByRole('button', { name: 'Sound', hidden: true });
    const before = button.getAttribute('aria-pressed');
    fireEvent.keyDown(window, { code: 'KeyM' });
    expect(button.getAttribute('aria-pressed')).not.toBe(before);
    fireEvent.keyDown(window, { code: 'KeyM' });
  });
});
