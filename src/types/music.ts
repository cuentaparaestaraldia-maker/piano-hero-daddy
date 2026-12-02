export type Hand = 'right' | 'left';
export type HandMode = 'both' | 'right' | 'left';
export type NoteNotation = 'solfege' | 'cde';
export type FingerNumber = 1 | 2 | 3 | 4 | 5;

export type SongStyle =
  | 'beyer'
  | 'acordes'
  | 'improvisacion'
  | 'clasica'
  | 'jazz'
  | 'rock80s'
  | 'tradicional';

export interface SongNote {
  id: string;
  midi: number; // 21 (A0) .. 108 (C8)
  time: number; // seconds at 100% BPM
  duration: number; // seconds at 100% BPM
  velocity: number; // 0..1
  hand: Hand;
  finger?: FingerNumber;
  trackIndex?: number;
  channel?: number;
}

export interface LyricEvent {
  time: number; // seconds at 100% BPM
  text: string;
  isLineBreak?: boolean;
}

export interface ChordMarker {
  time: number; // seconds at 100% BPM
  duration: number;
  name: string;
  scaleHint?: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  style: SongStyle;
  difficulty: 1 | 2 | 3 | 4 | 5;
  bpm: number;
  timeSignature: [number, number];
  notes: SongNote[];
  lyrics: LyricEvent[];
  chords?: ChordMarker[];
  hasLyrics: boolean;
  source: 'builtin' | 'imported';
  description?: string;
}

export interface PlaySettings {
  bpmScale: number; // 0.25 .. 1.5
  handMode: HandMode;
  otherHandBehavior: 'play' | 'mute' | 'guide';
  waitMode: boolean;
  metronome: boolean;
  countInBars: number;
  transpose: number; // -12 .. +12 semitones
  latencyMs: number; // -200 .. +200 ms
  notation: NoteNotation;
  showFingers: boolean;
  showNoteNames: boolean;
  audioOut: 'both' | 'midi' | 'synth' | 'none';
  keyboardRange: '88' | '61';
  loopEnabled: boolean;
  loopStart: number;
  loopEnd: number;
}

export type JudgmentGrade = 'perfect' | 'great' | 'good' | 'miss';

export interface ScoreRecord {
  songId: string;
  accuracy: number;
  score: number;
  maxCombo: number;
  stars: number;
  date: string;
  handMode: HandMode;
  bpmScale: number;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}
