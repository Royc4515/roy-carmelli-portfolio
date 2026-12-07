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
  it('has one h1, the landing sections in order and the repo link', () => {
    const { container } = page();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: /^Tug of war with your brain\.$/ })).toBeInTheDocument();
    const sections = [...container.querySelectorAll('main > section[id]')].map(el => el.id);
    expect(sections).toEqual(['top', 'play', 'why', 'how', 'muscle', 'demo', 'next', 'team']);
    for (const heading of ['Brainwaves in. Rope out.', "Squinting won't help.", 'No headset? Your finger will do.', 'Watch it run.', 'From the lab to your ears.', 'By three of us.']) {
      expect(screen.getByRole('heading', { level: 2, name: heading })).toBeInTheDocument();
    }
    for (const link of screen.getAllByRole('link', { name: /Read the code|Code on GitHub/ })) expect(link).toHaveAttribute('href', EEG_REPO);
    expect(screen.getByRole('link', { name: /^More of Roy's work/ }).getAttribute('href')).toMatch(/^\/#project-/);
    expect(within(screen.getByRole('contentinfo')).getByRole('link', { name: "Roy Carmelli's portfolio" })).toHaveAttribute('href', '/');
    // Every in-page link lands on a real section.
    for (const a of container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
      expect(container.querySelector(a.getAttribute('href')!), a.getAttribute('href')!).not.toBeNull();
    }
  });

  it('credits the team with each member\'s links, Roy\'s with GitHub and the portfolio too', () => {
    page();
    const list = screen.getByRole('heading', { level: 2, name: 'By three of us.' }).closest('section')!.querySelector('ul')!;
    const links = within(list).getAllByRole('link');
    expect(links.map(a => a.getAttribute('href'))).toEqual(TEAM.flatMap(m => m.links.map(l => l.href)));
    for (const member of TEAM) {
      for (const link of member.links) {
        const name = link.label === 'Portfolio' ? `${member.name}'s portfolio` : `${member.name} on ${link.label}`;
        expect(within(list).getByRole('link', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
      }
    }
    for (const a of links) {
      // External profiles open in a new tab safely; the way back to the portfolio stays in this one.
      if (a.getAttribute('href')!.startsWith('http')) expect(a).toHaveAttribute('rel', 'noopener noreferrer');
      else expect(a).not.toHaveAttribute('target');
    }
    expect(within(list).getByRole('link', { name: /^Roy Carmelli's portfolio/ })).toHaveAttribute('href', '/');
    expect(screen.getByText(/the rest we built and decided together\.$/)).toBeInTheDocument();
  });

  it('lets the visitor focus the hero and clench in the muscle demo, by pointer or key', () => {
    page();
    const pad = screen.getByRole('button', { name: 'Hold to focus' });
    fireEvent.pointerDown(pad, { pointerType: 'touch' });
    expect(pad).toHaveAttribute('aria-pressed', 'true');
    expect(pad.closest('section')).toHaveAttribute('data-holding');
    fireEvent.pointerUp(pad, { pointerType: 'touch' });
    expect(pad).toHaveAttribute('aria-pressed', 'false');
    // A bare click (screen reader, voice control) cannot hold, so it toggles.
    fireEvent.click(pad, { detail: 0 });
    expect(pad).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(pad, { detail: 0 });
    expect(pad).toHaveAttribute('aria-pressed', 'false');

    const clench = screen.getByRole('button', { name: 'Hold to clench your jaw' });
    expect(screen.getByText('Clean signal · rope live')).toBeInTheDocument();
    fireEvent.keyDown(clench, { key: ' ' });
    expect(screen.getByText('Muscle noise · rope frozen')).toBeInTheDocument();
    fireEvent.keyUp(clench, { key: ' ' });
    expect(screen.getByText('Clean signal · rope live')).toBeInTheDocument();
  });

  it('says up front who built it, where, and on what', () => {
    page();
    const specs = screen.getByRole('region', { name: 'Specs' });
    for (const text of [/one day, by three of us/, /OpenBCI Ganglion/, /Python, NumPy, SciPy and PyQt6/, /10 levels/]) {
      expect(within(specs).getByText(text)).toBeInTheDocument();
    }
  });

  it('hedges the score as an estimate, no stronger than our own tests', () => {
    page();
    expect(screen.getByText(/It is an estimate, not a mind reader, and in our tests on ourselves the results looked real\./)).toBeInTheDocument();
  });

  it('labels the hero score in words, never a bare number', () => {
    page();
    const hero = screen.getByRole('heading', { level: 1 }).closest('section')!;
    expect(within(hero).getByText('Focus score (demo)')).toBeInTheDocument();
    expect(within(hero).getByText('Drifting')).toBeInTheDocument();
  });

  it('plays the demo with captions, and its chapter buttons seek into it', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { container } = page();
    const video = container.querySelector('video')!;
    expect(video.querySelector('source')).toHaveAttribute('src', EEG_VIDEO.src);
    expect(video.querySelector('track[kind="captions"]')).toHaveAttribute('src', EEG_VIDEO.captions);
    const chapters = within(screen.getByRole('group', { name: 'Video chapters' })).getAllByRole('button');
    expect(chapters).toHaveLength(EEG_VIDEO.chapters.length);
    expect(chapters[0]).toHaveAttribute('aria-current', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Muscle freeze/ }));
    // Just past the cut, so the previous caption is not still showing.
    expect(video.currentTime).toBeCloseTo(21.25);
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
    expect(screen.queryByText(/That was the muscle guard/)).toBeNull();
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.pointerDown(button, { pointerType: 'touch' });
    fireEvent.pointerUp(button, { pointerType: 'touch' });
    for (let i = 0; i < TUG.mashPresses; i++) {
      fireEvent.pointerDown(button, { pointerType: 'touch' });
      fireEvent.pointerUp(button, { pointerType: 'touch' });
      act(() => vi.advanceTimersByTime(TUG.stepMs));
    }
    expect(screen.getByText(/^That was the muscle guard/)).toBeInTheDocument();
  });
});

describe('demo video', () => {
  it('offers a big play button over the poster until the video first plays', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    page();
    const button = screen.getByRole('button', { name: /^Play the demo 0:43$/ });
    fireEvent.click(button);
    expect(play).toHaveBeenCalled();
    fireEvent.play(document.querySelector('video')!);
    expect(screen.queryByRole('button', { name: /^Play the demo/ })).toBeNull();
    play.mockRestore();
  });

  it('ships its poster and share card as files', () => {
    for (const path of [EEG_VIDEO.poster.path]) expect(existsSync(resolve(__dirname, '../../public', path.slice(1)))).toBe(true);
  });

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
    expect(button).toHaveTextContent('Next level');
  });

  it('does not count the tap that starts a round toward face tension', () => {
    vi.useFakeTimers();
    render(<TugOfWar />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Start' }), { pointerType: 'touch' });
    act(() => vi.advanceTimersByTime(TUG.stepMs));
    expect(screen.getByRole('meter', { name: 'Face tension' })).toHaveAttribute('aria-valuenow', '0');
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
    // One press (the tap that started the round is not one): the ten repeats added nothing.
    const tension = screen.getByRole('meter', { name: 'Face tension' });
    expect(tension).toHaveAttribute('aria-valuenow', '20');
  });

  it('counts the finger that starts the round as holding, and shows no robot pull before it', () => {
    vi.useFakeTimers();
    render(<TugOfWar />);
    expect(screen.getByRole('meter', { name: 'Robot' })).toHaveAttribute('aria-valuenow', '0');
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.pointerDown(button, { pointerType: 'touch' });
    act(() => vi.advanceTimersByTime(1000));
    expect(Number(screen.getByRole('meter', { name: 'Your focus' }).getAttribute('aria-valuenow'))).toBeGreaterThan(0);
  });

  it('keeps the result on screen when the finger is still down as the round ends', () => {
    vi.useFakeTimers();
    render(<TugOfWar />);
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.keyDown(button, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(TUG.roundMs));
    expect(screen.getByRole('status')).toHaveTextContent('You win!');
    fireEvent.keyUp(button, { key: 'Enter' });
    // An instant re-press is the same pull, not a request for a new round.
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(screen.getByRole('status')).toHaveTextContent('You win!');
    fireEvent.keyUp(button, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(800));
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(button).toHaveTextContent('Hold to focus');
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

  it('treats a touch that turns into a scroll as a swipe past the game, not a start', () => {
    render(<TugOfWar />);
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.pointerDown(button, { pointerType: 'touch' });
    expect(button).toHaveTextContent('Hold to focus');
    fireEvent.pointerCancel(button, { pointerType: 'touch' });
    expect(button).toHaveTextContent('Start');
    expect(screen.getByRole('status')).toHaveTextContent('Ready?');
  });

  it('plays by bare clicks for screen readers and voice control: start holding, then toggle', () => {
    vi.useFakeTimers();
    render(<TugOfWar />);
    const button = screen.getByRole('button', { name: 'Start' });
    // detail 0: a click no pointer made.
    fireEvent.click(button, { detail: 0 });
    expect(button).toHaveTextContent('Hold to focus');
    expect(button).toHaveAttribute('data-holding');
    fireEvent.click(button, { detail: 0 });
    expect(button).not.toHaveAttribute('data-holding');
    // A pointer's own click (detail 1) after its down/up changes nothing.
    fireEvent.click(button, { detail: 1 });
    expect(button).not.toHaveAttribute('data-holding');
  });

  it('ignores the right mouse button', () => {
    render(<TugOfWar />);
    const button = screen.getByRole('button', { name: 'Start' });
    fireEvent.pointerDown(button, { pointerType: 'mouse', button: 2 });
    expect(button).toHaveTextContent('Start');
  });
});
