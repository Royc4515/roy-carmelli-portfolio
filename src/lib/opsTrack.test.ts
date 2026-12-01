import { afterEach, describe, expect, it, vi } from 'vitest';
import { opsTrack } from './opsTrack';

type W = { ops?: unknown };

describe('opsTrack', () => {
  afterEach(() => {
    delete (window as unknown as W).ops;
  });

  it('forwards the event to the tracker when it is loaded', () => {
    const track = vi.fn();
    (window as unknown as W).ops = { track };
    opsTrack('chat_open');
    expect(track).toHaveBeenCalledWith('chat_open');
  });

  it('is a silent no-op without the tracker, and never throws', () => {
    expect(() => opsTrack('game_start')).not.toThrow();
    (window as unknown as W).ops = { track: () => { throw new Error('boom'); } };
    expect(() => opsTrack('game_start')).not.toThrow();
  });
});
