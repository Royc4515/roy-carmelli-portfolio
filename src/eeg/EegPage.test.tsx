import { describe, it, expect, vi, afterEach } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AppProviders } from '../AppProviders';
import { isEegRoute } from '../options/route';
import EegPage from './EegPage';
import { TugOfWar } from './TugOfWar';
import { chapterAt, EEG_REPO, EEG_VIDEO, TEAM } from './content';
import { TUG } from './tugGame';

afterEach(() => vi.useRealTimers());

const page = () =>
  render(
    <AppProviders>
      <EegPage />
    </AppProviders>,
  );

describe('/eeg route', () => {
  it('matches the page path, its trailing slash and the prerendered file only', () => {
    expect(isEegRoute('/eeg')).toBe(true);
    expect(isEegRoute('/eeg/')).toBe(true);
    expect(isEegRoute('/eeg.html')).toBe(true);
    expect(isEegRoute('/')).toBe(false);
    expect(isEegRoute('/eeg/x')).toBe(false);
    expect(isEegRoute('/eegg')).toBe(false);
  });
});

describe('<EegPage>', () => {
  it('has one h1, the agreed sections and the repo link', () => {
    const { container } = page();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Tug of war with your brain' })).toBeInTheDocument();
    for (const kicker of ['01 · The idea', '02 · The week', '03 · Too good to be true', 'Under the hood', '04 · Next']) {
      expect(screen.getByText(kicker)).toBeInTheDocument();
    }
    for (const link of screen.getAllByRole('link', { name: /GitHub/ })) expect(link).toHaveAttribute('href', EEG_REPO);
    expect(screen.getByRole('link', { name: /All work/ }).getAttribute('href')).toMatch(/^\/#project-/);
  });

  it("credits the team evenly, every name linked to its member's profile", () => {
    page();
    const credit = screen.getByText(/^Built by/);
    expect(credit.textContent).toBe(
      'Built by Peleg Abraham-Oz, Yehonatan Erez and Roy Carmelli at the BCI Workshop, Gonda Brain Research Center, Bar-Ilan University.',
    );
    const linked = within(credit).getAllByRole('link');
    expect(linked.map(a => [a.textContent, a.getAttribute('href')])).toEqual(TEAM.map(m => [m.name, m.profile]));
    for (const a of linked) expect(a).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('plays the demo with captions, and its chapter buttons seek into it', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { container } = page();
    const video = container.querySelector('video')!;
    expect(video.querySelector('source')).toHaveAttribute('src', EEG_VIDEO.src);
    expect(video.querySelector('track[kind="captions"]')).toHaveAttribute('src', EEG_VIDEO.captions);
    const chapters = within(screen.getByRole('navigation', { name: 'Video chapters' })).getAllByRole('button');
    expect(chapters).toHaveLength(EEG_VIDEO.chapters.length);
    expect(chapters[0]).toHaveAttribute('aria-current', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Muscle freeze/ }));
    expect(video.currentTime).toBe(21.2);
    expect(play).toHaveBeenCalled();
    fireEvent.timeUpdate(video);
    expect(screen.getByRole('button', { name: /Muscle freeze/ })).toHaveAttribute('aria-current', 'true');
    expect(chapters[0]).not.toHaveAttribute('aria-current');
    play.mockRestore();
  });

  it('has no em dash and never says combat medic', () => {
    const { container } = page();
    expect(container.textContent).not.toMatch(/—|combat medic/i);
  });

  it('points at the real fix once the visitor has frozen the rope by mashing', () => {
    vi.useFakeTimers();
    page();
    expect(screen.queryByText(/same fix/)).toBeNull();
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.pointerDown(button, { pointerType: 'touch' });
    for (let i = 0; i < TUG.mashPresses; i++) {
      fireEvent.pointerDown(button, { pointerType: 'touch' });
      fireEvent.pointerUp(button, { pointerType: 'touch' });
      act(() => vi.advanceTimersByTime(TUG.stepMs));
    }
    expect(screen.getByText('That freeze you may have just hit is the same fix.')).toBeInTheDocument();
  });
});

describe('demo video', () => {
  const vtt = readFileSync(resolve(__dirname, '../../public', EEG_VIDEO.captions.slice(1)), 'utf8');
  const seconds = (stamp: string) => stamp.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  const length = Number(EEG_VIDEO.duration.match(/^PT(\d+)S$/)![1]);

  it('ships the file and valid captions that stay inside the video', () => {
    expect(existsSync(resolve(__dirname, '../../public', EEG_VIDEO.src.slice(1)))).toBe(true);
    expect(vtt.startsWith('WEBVTT')).toBe(true);
    const ends = [...vtt.matchAll(/--> (\d\d:\d\d\.\d{3})/g)].map(m => seconds(m[1]));
    expect(ends.length).toBeGreaterThan(5);
    expect(Math.max(...ends)).toBeLessThanOrEqual(length);
    expect(vtt).not.toMatch(/[–—]/);
  });

  it('has chapters in order from 0, inside the video', () => {
    const times = EEG_VIDEO.chapters.map(c => c.at);
    expect(times[0]).toBe(0);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(Math.max(...times)).toBeLessThan(length);
    expect(chapterAt(0)).toBe(0);
    expect(chapterAt(21.19)).toBe(2);
    expect(chapterAt(999)).toBe(times.length - 1);
  });
});

describe('<TugOfWar>', () => {
  it('starts on a press, pulls while held, and announces the end of the round', () => {
    vi.useFakeTimers();
    render(<TugOfWar />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Ready?');
    const button = screen.getByRole('button', { name: 'Start' });

    fireEvent.keyDown(button, { key: ' ' });
    fireEvent.keyUp(button, { key: ' ' });
    expect(button).toHaveTextContent('Hold to focus');
    expect(status).toHaveTextContent('');

    fireEvent.keyDown(button, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(1000));
    const focus = screen.getByRole('meter', { name: 'Your focus' });
    expect(Number(focus.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    act(() => vi.advanceTimersByTime(TUG.roundMs));
    expect(status).toHaveTextContent('You win!');
    expect(button).toHaveTextContent('Play again');
  });

  it('ignores key repeats, so holding a key is one press, not a mash', () => {
    vi.useFakeTimers();
    render(<TugOfWar />);
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.keyDown(button, { key: ' ' });
    fireEvent.keyUp(button, { key: ' ' });
    fireEvent.keyDown(button, { key: ' ' });
    for (let i = 0; i < 10; i++) fireEvent.keyDown(button, { key: ' ', repeat: true });
    act(() => vi.advanceTimersByTime(TUG.stepMs));
    expect(screen.getByRole('status')).not.toHaveTextContent('Relax your face');
    const tension = screen.getByRole('meter', { name: 'Face tension' });
    expect(tension).toHaveAttribute('aria-valuenow', '20');
  });

  it('freezes on mashing: banner, full face-tension meter, timer stopped', () => {
    vi.useFakeTimers();
    render(<TugOfWar />);
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.pointerDown(button, { pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(button, { pointerType: 'mouse', button: 0 });
    for (let i = 0; i < TUG.mashPresses; i++) {
      fireEvent.pointerDown(button, { pointerType: 'mouse', button: 0 });
      fireEvent.pointerUp(button, { pointerType: 'mouse', button: 0 });
    }
    expect(screen.getByRole('status')).toHaveTextContent('Relax your face');
    expect(screen.getByRole('meter', { name: 'Face tension' })).toHaveAttribute('aria-valuenow', '100');
    const timer = () => screen.getByText(/^Time left:/).parentElement!.textContent;
    const before = timer();
    act(() => vi.advanceTimersByTime(2000));
    expect(timer()).toBe(before);
  });

  it('ignores the right mouse button', () => {
    render(<TugOfWar />);
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.pointerDown(button, { pointerType: 'mouse', button: 2 });
    expect(button).toHaveTextContent('Start');
  });
});
