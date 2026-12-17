import { describe, expect, it } from 'vitest';
import type { LeaderboardEntry } from '../../../../lib/runnerScores';
import { heightMarks, wouldRank } from './board';

const row = (rank: number, name: string, score: number, isMe = false): LeaderboardEntry => ({ rank, name, score, isMe });

describe('heightMarks', () => {
  it('lists the other players lowest first and adds the visitor\'s own best', () => {
    const marks = heightMarks([row(1, 'Dana K.', 40), row(2, 'Roy C.', 31, true), row(3, 'Omer L.', 12)], 31);
    expect(marks).toEqual([
      { label: 'Omer L.', height: 12, own: false },
      { label: 'Your best', height: 31, own: true },
      { label: 'Dana K.', height: 40, own: false },
    ]);
  });

  it('keeps one mark per height: the higher rank, and the visitor over anyone', () => {
    const marks = heightMarks([row(1, 'Dana K.', 20), row(2, 'Omer L.', 20), row(3, 'Noa B.', 9)], 9);
    expect(marks).toEqual([
      { label: 'Your best', height: 9, own: true },
      { label: 'Dana K.', height: 20, own: false },
    ]);
  });

  it('has nothing to show with no board and no best, and skips empty towers', () => {
    expect(heightMarks(null, 0)).toEqual([]);
    expect(heightMarks([row(1, 'Dana K.', 0)], 0)).toEqual([]);
    expect(heightMarks(null, 7)).toEqual([{ label: 'Your best', height: 7, own: true }]);
  });

  it('shortens a long name', () => {
    const [mark] = heightMarks([row(1, 'Maximiliana-Josephine K.', 5)], 0);
    expect(mark.label.length).toBeLessThanOrEqual(16);
    expect(mark.label.startsWith('Maximiliana')).toBe(true);
  });
});

describe('wouldRank', () => {
  const board = [row(1, 'A', 40), row(2, 'B', 30), row(3, 'C', 20)];

  it('places a tower among the others; a tie goes to whoever was there first', () => {
    expect(wouldRank(50, board)).toBe(1);
    expect(wouldRank(30, board)).toBe(3);
    expect(wouldRank(5, board)).toBe(4);
  });

  it('ignores the visitor\'s own row: they would replace it, not sit under it', () => {
    expect(wouldRank(35, [row(1, 'A', 40), row(2, 'Me', 30, true), row(3, 'C', 20)])).toBe(2);
  });

  it('says nothing for a tower that would not make a full list', () => {
    const full = Array.from({ length: 10 }, (_, i) => row(i + 1, `P${i}`, 100 - i));
    expect(wouldRank(50, full)).toBeNull();
    expect(wouldRank(96, full)).toBe(6);
    // The server appends the visitor's own row below the list; it is not one of the ten.
    expect(wouldRank(50, [...full, row(14, 'Me', 3, true)])).toBeNull();
  });

  it('says nothing without a board or without a tower', () => {
    expect(wouldRank(10, null)).toBeNull();
    expect(wouldRank(0, board)).toBeNull();
    expect(wouldRank(NaN, board)).toBeNull();
  });
});
