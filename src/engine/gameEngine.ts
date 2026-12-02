import type {
  HandMode,
  JudgmentGrade,
  SongNote,
} from '../types/music';

export const JUDGMENT_WINDOWS = {
  perfect: 0.055,
  great: 0.105,
  good: 0.165,
} as const;

export function isNoteActiveForPlayer(
  note: SongNote,
  handMode: HandMode
): boolean {
  if (handMode === 'both') return true;
  return note.hand === handMode;
}

export function judgeTimingDiff(absDiffSeconds: number): JudgmentGrade {
  if (absDiffSeconds <= JUDGMENT_WINDOWS.perfect) return 'perfect';
  if (absDiffSeconds <= JUDGMENT_WINDOWS.great) return 'great';
  if (absDiffSeconds <= JUDGMENT_WINDOWS.good) return 'good';
  return 'miss';
}

export function gradeToPoints(grade: JudgmentGrade, combo: number): number {
  const base =
    grade === 'perfect'
      ? 100
      : grade === 'great'
        ? 75
        : grade === 'good'
          ? 40
          : 0;
  const mult = 1 + Math.min(4, Math.floor(combo / 10)) * 0.25;
  return Math.round(base * mult);
}

export function computeAccuracy(counts: Record<JudgmentGrade, number>): number {
  const total =
    counts.perfect + counts.great + counts.good + counts.miss;
  if (total === 0) return 100;
  const weighted =
    counts.perfect * 1 + counts.great * 0.8 + counts.good * 0.5;
  return Math.round((weighted / total) * 1000) / 10;
}

export function computeStars(accuracy: number): number {
  if (accuracy >= 95) return 5;
  if (accuracy >= 85) return 4;
  if (accuracy >= 70) return 3;
  if (accuracy >= 50) return 2;
  return 1;
}

/**
 * Finds the best matching unhit active note for a pressed MIDI pitch.
 */
export function findMatchingNote(
  notes: SongNote[],
  hitSet: Set<string>,
  pressedMidi: number,
  transpose: number,
  songTime: number,
  bpmScale: number,
  latencyMs: number,
  handMode: HandMode
): { note: SongNote; grade: JudgmentGrade } | null {
  // Convert real-time latency offset into song-time offset
  const adjustedSongTime = songTime - (latencyMs / 1000) * bpmScale;
  const maxSongWindow = JUDGMENT_WINDOWS.good * bpmScale;

  let bestNote: SongNote | null = null;
  let bestRealDiff = Infinity;

  for (const note of notes) {
    if (hitSet.has(note.id)) continue;
    if (!isNoteActiveForPlayer(note, handMode)) continue;
    if (note.midi + transpose !== pressedMidi) continue;

    const songDiff = Math.abs(note.time - adjustedSongTime);
    if (songDiff <= maxSongWindow) {
      const realDiff = songDiff / bpmScale;
      if (realDiff < bestRealDiff) {
        bestRealDiff = realDiff;
        bestNote = note;
      }
    }
  }

  if (!bestNote) return null;
  return {
    note: bestNote,
    grade: judgeTimingDiff(bestRealDiff),
  };
}
