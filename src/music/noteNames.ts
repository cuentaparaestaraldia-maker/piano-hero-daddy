import type { NoteNotation } from '../types/music';

const CDE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SOLFEGE_NAMES = [
  'Do',
  'Do#',
  'Re',
  'Mib',
  'Mi',
  'Fa',
  'Fa#',
  'Sol',
  'Lab',
  'La',
  'Sib',
  'Si',
];

const BLACK_KEY_PCS = new Set([1, 3, 6, 8, 10]);

export function isBlackKey(midi: number): boolean {
  return BLACK_KEY_PCS.has(((midi % 12) + 12) % 12);
}

export function getMidiOctave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

export function formatNoteName(
  midi: number,
  notation: NoteNotation,
  includeOctave = false
): string {
  const pc = ((midi % 12) + 12) % 12;
  const name = notation === 'solfege' ? SOLFEGE_NAMES[pc] : CDE_NAMES[pc];
  if (!includeOctave) return name;
  return `${name}${getMidiOctave(midi)}`;
}

export function clampMidi(midi: number): number {
  return Math.max(21, Math.min(108, Math.round(midi)));
}

export const STYLE_LABELS: Record<string, string> = {
  beyer: 'Beyer Op. 101',
  acordes: 'Acordes',
  improvisacion: 'Improvisación',
  clasica: 'Clásica',
  jazz: 'Jazz / Blues',
  rock80s: 'Rock / Pop 80s',
  tradicional: 'Tradicional',
};
