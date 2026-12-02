import { Midi } from '@tonejs/midi';
import { assignAutoFingerings } from '../music/fingering';
import type {
  Hand,
  LyricEvent,
  Song,
  SongNote,
  SongStyle,
} from '../types/music';

export interface ParsedTrackSummary {
  index: number;
  name: string;
  noteCount: number;
  avgMidi: number;
  channel: number;
  suggestedHand: Hand;
}

export interface ParsedMidiPreview {
  title: string;
  bpm: number;
  timeSignature: [number, number];
  tracks: ParsedTrackSummary[];
  lyrics: LyricEvent[];
  rawMidi: Midi;
}

export function inspectMidiBuffer(
  buffer: ArrayBuffer,
  fileName: string
): ParsedMidiPreview {
  const midi = new Midi(buffer);
  const bpm =
    midi.header.tempos.length > 0
      ? Math.round(midi.header.tempos[0].bpm)
      : 120;

  const ts = midi.header.timeSignatures[0]?.timeSignature;
  const timeSignature: [number, number] =
    ts && ts.length >= 2 ? [ts[0], ts[1]] : [4, 4];

  const tracks: ParsedTrackSummary[] = [];

  midi.tracks.forEach((track, index) => {
    if (track.notes.length === 0) return;
    // Skip percussion channel 9 (0-indexed)
    if (track.channel === 9) return;

    const sum = track.notes.reduce((acc, n) => acc + n.midi, 0);
    const avgMidi = sum / track.notes.length;
    const lowerName = (track.name || '').toLowerCase();

    let suggestedHand: Hand = avgMidi >= 60 ? 'right' : 'left';
    if (lowerName.includes('left') || lowerName.includes('izquierda') || lowerName.includes('bass')) {
      suggestedHand = 'left';
    } else if (lowerName.includes('right') || lowerName.includes('derecha') || lowerName.includes('melody')) {
      suggestedHand = 'right';
    }

    tracks.push({
      index,
      name: track.name || `Pista ${index + 1}`,
      noteCount: track.notes.length,
      avgMidi,
      channel: track.channel,
      suggestedHand,
    });
  });

  // Extract lyrics from .kar / .mid meta events if present
  const lyrics = extractMidiLyrics(midi);

  const cleanTitle =
    midi.name?.trim() ||
    fileName.replace(/\.(mid|midi|kar)$/i, '').replace(/[_-]+/g, ' ');

  return {
    title: cleanTitle,
    bpm,
    timeSignature,
    tracks,
    lyrics,
    rawMidi: midi,
  };
}

function extractMidiLyrics(midi: Midi): LyricEvent[] {
  const events: LyricEvent[] = [];
  const headerWithMeta = midi.header as unknown as {
    meta?: Array<{ type: string; text: string; ticks: number }>;
  };

  if (Array.isArray(headerWithMeta.meta)) {
    for (const m of headerWithMeta.meta) {
      if ((m.type === 'lyrics' || m.type === 'text') && m.text) {
        const text = m.text.replace(/[@\\]/g, '').trim();
        if (!text) continue;
        const time = midi.header.ticksToSeconds(m.ticks);
        const isLineBreak = m.text.startsWith('/') || m.text.startsWith('\\');
        events.push({ time, text, isLineBreak });
      }
    }
  }

  return events.sort((a, b) => a.time - b.time);
}

export function buildSongFromMidiPreview(
  preview: ParsedMidiPreview,
  options: {
    id: string;
    title: string;
    artist: string;
    style: SongStyle;
    difficulty?: 1 | 2 | 3 | 4 | 5;
    trackHands: Record<number, Hand | 'ignore'>;
    splitMidiPoint?: number; // used when only 1 track is selected or auto-split
    autoSplitSingleTrack?: boolean;
    lyricsOverride?: LyricEvent[];
  }
): Song {
  const notes: SongNote[] = [];
  const splitPoint = options.splitMidiPoint ?? 60;

  preview.tracks.forEach((t) => {
    const assignment = options.trackHands[t.index] ?? t.suggestedHand;
    if (assignment === 'ignore') return;

    const track = preview.rawMidi.tracks[t.index];
    track.notes.forEach((n, idx) => {
      const hand: Hand = options.autoSplitSingleTrack
        ? n.midi >= splitPoint
          ? 'right'
          : 'left'
        : assignment;

      notes.push({
        id: `${options.id}-${t.index}-${idx}`,
        midi: n.midi,
        time: n.time,
        duration: Math.max(0.08, n.duration),
        velocity: n.velocity,
        hand,
        trackIndex: t.index,
        channel: t.channel,
      });
    });
  });

  notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  const withFingers = assignAutoFingerings(notes);
  const lyrics = options.lyricsOverride ?? preview.lyrics;
  const difficulty = options.difficulty ?? estimateDifficulty(withFingers);

  return {
    id: options.id,
    title: options.title.trim() || 'Canción sin título',
    artist: options.artist.trim() || 'Importada',
    style: options.style,
    difficulty,
    bpm: preview.bpm,
    timeSignature: preview.timeSignature,
    notes: withFingers,
    lyrics,
    hasLyrics: lyrics.length > 0,
    source: 'imported',
  };
}

export function estimateDifficulty(notes: SongNote[]): 1 | 2 | 3 | 4 | 5 {
  if (notes.length === 0) return 1;
  const totalTime = Math.max(
    1,
    notes[notes.length - 1].time - notes[0].time
  );
  const notesPerSec = notes.length / totalTime;
  const hasLeft = notes.some((n) => n.hand === 'left');
  const hasRight = notes.some((n) => n.hand === 'right');
  const bothHands = hasLeft && hasRight ? 0.7 : 0;

  const score = notesPerSec + bothHands;
  if (score < 1.8) return 1;
  if (score < 3.0) return 2;
  if (score < 4.5) return 3;
  if (score < 6.5) return 4;
  return 5;
}
