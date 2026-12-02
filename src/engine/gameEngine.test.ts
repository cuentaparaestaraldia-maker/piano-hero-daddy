import { describe, expect, it } from 'vitest';
import { assignAutoFingerings } from '../music/fingering';
import { formatNoteName, isBlackKey } from '../music/noteNames';
import { parseLrc } from '../song/lrcParser';
import type { SongNote } from '../types/music';
import {
  computeAccuracy,
  computeStars,
  findMatchingNote,
  gradeToPoints,
  judgeTimingDiff,
} from './gameEngine';

describe('noteNames', () => {
  it('formats C4 in both Do-Re-Mi and C-D-E', () => {
    expect(formatNoteName(60, 'solfege', true)).toBe('Do4');
    expect(formatNoteName(60, 'cde', true)).toBe('C4');
    expect(isBlackKey(61)).toBe(true);
    expect(isBlackKey(60)).toBe(false);
  });
});

describe('fingering', () => {
  it('preserves explicit fingerings and assigns 1-5 to unannotated notes', () => {
    const notes: SongNote[] = [
      { id: '1', midi: 60, time: 0, duration: 0.5, velocity: 0.8, hand: 'right', finger: 1 },
      { id: '2', midi: 62, time: 0.5, duration: 0.5, velocity: 0.8, hand: 'right' },
      { id: '3', midi: 64, time: 1.0, duration: 0.5, velocity: 0.8, hand: 'right' },
      { id: '4', midi: 48, time: 0, duration: 1.0, velocity: 0.8, hand: 'left' },
    ];
    const res = assignAutoFingerings(notes);
    expect(res[0].finger).toBe(1);
    expect(res[1].finger).toBe(2);
    expect(res[2].finger).toBe(3);
    expect(res[3].finger).toBeGreaterThanOrEqual(1);
    expect(res[3].finger).toBeLessThanOrEqual(5);
  });
});

describe('gameEngine', () => {
  it('judges timing windows and computes accuracy/stars', () => {
    expect(judgeTimingDiff(0.02)).toBe('perfect');
    expect(judgeTimingDiff(0.08)).toBe('great');
    expect(judgeTimingDiff(0.14)).toBe('good');
    expect(judgeTimingDiff(0.25)).toBe('miss');

    expect(gradeToPoints('perfect', 0)).toBe(100);
    expect(gradeToPoints('perfect', 20)).toBe(150);

    const acc = computeAccuracy({ perfect: 9, great: 1, good: 0, miss: 0 });
    expect(acc).toBe(98);
    expect(computeStars(acc)).toBe(5);
  });

  it('matches notes respecting handMode and transpose', () => {
    const notes: SongNote[] = [
      { id: 'r1', midi: 60, time: 1.0, duration: 0.5, velocity: 0.8, hand: 'right' },
      { id: 'l1', midi: 48, time: 1.0, duration: 0.5, velocity: 0.8, hand: 'left' },
    ];
    const hitSet = new Set<string>();

    // Left hand ignored when handMode === 'right'
    expect(
      findMatchingNote(notes, hitSet, 48, 0, 1.0, 1, 0, 'right')
    ).toBeNull();

    // Right hand matched with +2 transpose (C4 -> D4 = 62)
    const match = findMatchingNote(notes, hitSet, 62, 2, 1.01, 1, 0, 'right');
    expect(match?.note.id).toBe('r1');
    expect(match?.grade).toBe('perfect');
  });
});

describe('lrcParser', () => {
  it('parses LRC timestamps and lyrics', () => {
    const parsed = parseLrc('[00:05.50]Hola mundo\n[00:12.00]Segunda línea');
    expect(parsed).toHaveLength(2);
    expect(parsed[0].time).toBeCloseTo(5.5, 2);
    expect(parsed[0].text).toBe('Hola mundo');
    expect(parsed[1].time).toBeCloseTo(12.0, 2);
  });
});
