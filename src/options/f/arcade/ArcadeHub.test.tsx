import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ArcadeHub from './ArcadeHub';
import ArcadeUnavailable from './ArcadeUnavailable';
import { ARCADE_ELSEWHERE, ARCADE_GAMES } from './games';
import { STACK_BEST_KEY } from './stack/best';
import type { ArcadeHubProps, ArcadeView } from './types';
import { bio } from '../../shared/content';
import { LOCAL_BEST_KEY } from '../../../lib/runnerScores';

function hub(view: ArcadeView, open = true) {
  const props: ArcadeHubProps = { open, view, onView: vi.fn(), onClose: vi.fn(), onRunner: vi.fn(), onSeeWork: vi.fn(), onGoTo: vi.fn() };
  return { props, ...render(<ArcadeHub {...props} />) };
}

describe('ArcadeHub (option F)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('lists every game and starts the keyboard on the first one, not on Close', () => {
    hub('menu');
    const cards = screen.getAllByRole('button', { name: /play/i });
    expect(cards).toHaveLength(ARCADE_GAMES.length);
    for (const game of ARCADE_GAMES) expect(screen.getByText(game.name)).toBeInTheDocument();
    expect(cards[0]).toHaveFocus();
  });

  it('links Sneaky Half to its own site from the menu only, without a fourth card', () => {
    const { unmount } = hub('menu');
    const link = screen.getByRole('link', { name: /sneaky half.*opens in a new tab/i });
    expect(link).toHaveAttribute('href', ARCADE_ELSEWHERE.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(ARCADE_GAMES).toHaveLength(3);
    unmount();
    hub('stack');
    expect(screen.queryByRole('link', { name: /sneaky half/i })).not.toBeInTheDocument();
  });

  it('opens Stack inside the dialog and hands Roy Runner to its own dialog', () => {
    const { props } = hub('menu');
    fireEvent.click(screen.getByRole('button', { name: /^play stack\./i }));
    expect(props.onView).toHaveBeenCalledWith('stack');
    fireEvent.click(screen.getByRole('button', { name: /^play roy runner dx\./i }));
    expect(props.onRunner).toHaveBeenCalledTimes(1);
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('shows a stored best on its card, and none for a game never played', () => {
    localStorage.setItem(STACK_BEST_KEY, '12');
    hub('menu');
    expect(screen.getByText('Best 12 high')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^play stack\..*your best: 12 high\./i })).toBeInTheDocument();
    expect(screen.queryByText(/pts/)).not.toBeInTheDocument();
  });

  it('ignores a corrupted best instead of printing it', () => {
    localStorage.setItem(STACK_BEST_KEY, 'lots');
    localStorage.setItem(LOCAL_BEST_KEY, '-5');
    hub('menu');
    expect(screen.queryByText(/^Best/)).not.toBeInTheDocument();
  });

  it('closes from the close button', () => {
    const { props } = hub('menu');
    fireEvent.click(screen.getByRole('button', { name: /close the arcade/i }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  // jsdom has no WebGL, which is exactly the case the still card is for.
  it('without WebGL2, Stack shows a card that still leads to the resume and the work', () => {
    const { props } = hub('stack');
    expect(screen.getByRole('heading', { name: 'Stack' })).toBeInTheDocument();
    const card = screen.getByText(/needs webgl2/i).closest('div') as HTMLElement;
    expect(within(card).getByRole('link', { name: /download resume/i })).toHaveAttribute('href', bio.resume.href);
    fireEvent.click(within(card).getByRole('button', { name: /see the work/i }));
    expect(props.onSeeWork).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /all games/i }));
    expect(props.onView).toHaveBeenCalledWith('menu');
  });

  it("opens Roy's Island inside the dialog, with a way back to the games", () => {
    const { props } = hub('menu');
    fireEvent.click(screen.getByRole('button', { name: /^play roy's island\./i }));
    expect(props.onView).toHaveBeenCalledWith('island');
  });

  it("shows Roy's Island under its own title, and its no-WebGL card in jsdom", () => {
    const { props } = hub('island');
    expect(screen.getByRole('heading', { name: "Roy's Island" })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /roy's island needs webgl2/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /all games/i }));
    expect(props.onView).toHaveBeenCalledWith('menu');
  });

  it("reads the island's best as a time", () => {
    localStorage.setItem('roy-island-best', '75');
    hub('menu');
    expect(screen.getByRole('button', { name: /^play roy's island\..*your best: 1:15\./i })).toBeInTheDocument();
  });

  it('does not keep the game mounted behind a closed dialog', () => {
    hub('stack', false);
    expect(screen.queryByText(/needs webgl2/i)).not.toBeInTheDocument();
  });
});

describe('ArcadeUnavailable (the arcade chunk failed to load)', () => {
  const props = (open: boolean): ArcadeHubProps => ({ open, view: 'menu', onView: vi.fn(), onClose: vi.fn(), onRunner: vi.fn(), onSeeWork: vi.fn() });

  it('opens Roy Runner in place of the menu', () => {
    const p = props(true);
    render(<ArcadeUnavailable {...p} />);
    expect(p.onRunner).toHaveBeenCalledTimes(1);
  });

  it('does nothing while closed', () => {
    const p = props(false);
    render(<ArcadeUnavailable {...p} />);
    expect(p.onRunner).not.toHaveBeenCalled();
  });
});
