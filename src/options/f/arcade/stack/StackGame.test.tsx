import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import StackGame from './StackGame';
import { STACK_BEST_KEY } from './best';
import { STACK_SKILLS } from './skills';
import { bio } from '../../../shared/content';

// The picture needs WebGL2, which jsdom lacks. The rules, the input and the cards are real.
vi.mock('./renderer', () => ({ CubeRenderer: { create: () => ({}) } }));
vi.mock('./view', () => ({
  StackView: class {
    restart() {}
    setCheer() {}
    say() {}
    landed() {}
    missed() {}
    tick() {}
    draw() {}
    rebuild() {}
    dispose() {}
  },
}));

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

describe('StackGame', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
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
});
