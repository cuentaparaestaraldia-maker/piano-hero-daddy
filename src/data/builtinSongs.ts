import { assignAutoFingerings } from '../music/fingering';
import type {
  ChordMarker,
  FingerNumber,
  Hand,
  LyricEvent,
  Song,
  SongNote,
  SongStyle,
} from '../types/music';

interface BeatNote {
  midi: number;
  beat: number; // 0-indexed beat
  dur: number; // duration in beats
  hand: Hand;
  finger?: FingerNumber;
  vel?: number;
}

interface BeatLyric {
  beat: number;
  text: string;
  isLineBreak?: boolean;
}

interface BeatChord {
  beat: number;
  dur: number;
  name: string;
  scaleHint?: string;
}

function buildSong(params: {
  id: string;
  title: string;
  artist: string;
  style: SongStyle;
  difficulty: 1 | 2 | 3 | 4 | 5;
  bpm: number;
  timeSignature?: [number, number];
  description: string;
  beatNotes: BeatNote[];
  beatLyrics?: BeatLyric[];
  beatChords?: BeatChord[];
}): Song {
  const secPerBeat = 60 / params.bpm;
  const rawNotes: SongNote[] = params.beatNotes.map((bn, i) => ({
    id: `${params.id}-n-${i}`,
    midi: bn.midi,
    time: bn.beat * secPerBeat,
    duration: Math.max(0.08, bn.dur * secPerBeat * 0.92),
    velocity: bn.vel ?? 0.78,
    hand: bn.hand,
    finger: bn.finger,
  }));

  const notes = assignAutoFingerings(rawNotes);

  const lyrics: LyricEvent[] = (params.beatLyrics ?? []).map((bl) => ({
    time: bl.beat * secPerBeat,
    text: bl.text,
    isLineBreak: bl.isLineBreak,
  }));

  const chords: ChordMarker[] | undefined = params.beatChords?.map((bc) => ({
    time: bc.beat * secPerBeat,
    duration: bc.dur * secPerBeat,
    name: bc.name,
    scaleHint: bc.scaleHint,
  }));

  return {
    id: params.id,
    title: params.title,
    artist: params.artist,
    style: params.style,
    difficulty: params.difficulty,
    bpm: params.bpm,
    timeSignature: params.timeSignature ?? [4, 4],
    notes,
    lyrics,
    chords,
    hasLyrics: lyrics.length > 0,
    source: 'builtin',
    description: params.description,
  };
}

// MIDI helpers: C4 = 60, C3 = 48, C5 = 72
const C3 = 48, D3 = 50, E3 = 52, F3 = 53, G3 = 55, A3 = 57, Bb3 = 58, B3 = 59;
const C4 = 60, D4 = 62, Eb4 = 63, E4 = 64, F4 = 65, Fs4 = 66, G4 = 67, A4 = 69, Bb4 = 70, B4 = 71;
const C5 = 72, D5 = 74, E5 = 76, Fs5 = 78, G5 = 79;
const G2 = 43, A2 = 45, F2 = 41;

export const BUILTIN_SONGS: Song[] = [
  // 1. BEYER OP. 101 Nº 1
  buildSong({
    id: 'beyer-101-1',
    title: 'Beyer Op. 101 — Ejercicio Nº 1',
    artist: 'Ferdinand Beyer (1851)',
    style: 'beyer',
    difficulty: 1,
    bpm: 84,
    description:
      'Posición fija de 5 dedos en Do mayor. Ideal para soltar dedos 1 a 5 sin mover la muñeca.',
    beatNotes: [
      // Right hand 5-finger ascent & descent (beats 0..15)
      { midi: C4, beat: 0, dur: 1, hand: 'right', finger: 1 },
      { midi: D4, beat: 1, dur: 1, hand: 'right', finger: 2 },
      { midi: E4, beat: 2, dur: 1, hand: 'right', finger: 3 },
      { midi: F4, beat: 3, dur: 1, hand: 'right', finger: 4 },
      { midi: G4, beat: 4, dur: 2, hand: 'right', finger: 5 },
      { midi: F4, beat: 6, dur: 1, hand: 'right', finger: 4 },
      { midi: E4, beat: 7, dur: 1, hand: 'right', finger: 3 },
      { midi: D4, beat: 8, dur: 1, hand: 'right', finger: 2 },
      { midi: C4, beat: 9, dur: 3, hand: 'right', finger: 1 },
      // Left hand mirror (beats 12..23)
      { midi: C3, beat: 12, dur: 1, hand: 'left', finger: 5 },
      { midi: D3, beat: 13, dur: 1, hand: 'left', finger: 4 },
      { midi: E3, beat: 14, dur: 1, hand: 'left', finger: 3 },
      { midi: F3, beat: 15, dur: 1, hand: 'left', finger: 2 },
      { midi: G3, beat: 16, dur: 2, hand: 'left', finger: 1 },
      { midi: F3, beat: 18, dur: 1, hand: 'left', finger: 2 },
      { midi: E3, beat: 19, dur: 1, hand: 'left', finger: 3 },
      { midi: D3, beat: 20, dur: 1, hand: 'left', finger: 4 },
      { midi: C3, beat: 21, dur: 3, hand: 'left', finger: 5 },
    ],
  }),

  // 2. BEYER OP. 101 Nº 3
  buildSong({
    id: 'beyer-101-3',
    title: 'Beyer Op. 101 — Ejercicio Nº 3 (Manos juntas)',
    artist: 'Ferdinand Beyer (1851)',
    style: 'beyer',
    difficulty: 2,
    bpm: 88,
    description:
      'Coordinación simultánea de ambas manos en movimiento paralelo y contrario.',
    beatNotes: [
      { midi: C4, beat: 0, dur: 1, hand: 'right', finger: 1 },
      { midi: C3, beat: 0, dur: 2, hand: 'left', finger: 5 },
      { midi: E4, beat: 1, dur: 1, hand: 'right', finger: 3 },
      { midi: G4, beat: 2, dur: 1, hand: 'right', finger: 5 },
      { midi: G3, beat: 2, dur: 2, hand: 'left', finger: 1 },
      { midi: E4, beat: 3, dur: 1, hand: 'right', finger: 3 },

      { midi: F4, beat: 4, dur: 1, hand: 'right', finger: 4 },
      { midi: F3, beat: 4, dur: 2, hand: 'left', finger: 2 },
      { midi: D4, beat: 5, dur: 1, hand: 'right', finger: 2 },
      { midi: E4, beat: 6, dur: 1, hand: 'right', finger: 3 },
      { midi: E3, beat: 6, dur: 2, hand: 'left', finger: 3 },
      { midi: C4, beat: 7, dur: 1, hand: 'right', finger: 1 },

      { midi: D4, beat: 8, dur: 1, hand: 'right', finger: 2 },
      { midi: G3, beat: 8, dur: 2, hand: 'left', finger: 1 },
      { midi: F4, beat: 9, dur: 1, hand: 'right', finger: 4 },
      { midi: E4, beat: 10, dur: 1, hand: 'right', finger: 3 },
      { midi: D4, beat: 11, dur: 1, hand: 'right', finger: 2 },
      { midi: C4, beat: 12, dur: 4, hand: 'right', finger: 1 },
      { midi: C3, beat: 12, dur: 4, hand: 'left', finger: 5 },
    ],
  }),

  // 3. BEYER OP. 101 Nº 14 (Escala con paso de pulgar)
  buildSong({
    id: 'beyer-101-14',
    title: 'Beyer Op. 101 — Escala de Do (Paso de pulgar)',
    artist: 'Ferdinand Beyer (1851)',
    style: 'beyer',
    difficulty: 2,
    bpm: 80,
    description:
      'Domina el paso del pulgar (1-2-3-1-2-3-4-5) en la escala de Do mayor.',
    beatNotes: [
      { midi: C4, beat: 0, dur: 1, hand: 'right', finger: 1 },
      { midi: D4, beat: 1, dur: 1, hand: 'right', finger: 2 },
      { midi: E4, beat: 2, dur: 1, hand: 'right', finger: 3 },
      { midi: F4, beat: 3, dur: 1, hand: 'right', finger: 1 },
      { midi: G4, beat: 4, dur: 1, hand: 'right', finger: 2 },
      { midi: A4, beat: 5, dur: 1, hand: 'right', finger: 3 },
      { midi: B4, beat: 6, dur: 1, hand: 'right', finger: 4 },
      { midi: C5, beat: 7, dur: 1, hand: 'right', finger: 5 },
      { midi: B4, beat: 8, dur: 1, hand: 'right', finger: 4 },
      { midi: A4, beat: 9, dur: 1, hand: 'right', finger: 3 },
      { midi: G4, beat: 10, dur: 1, hand: 'right', finger: 2 },
      { midi: F4, beat: 11, dur: 1, hand: 'right', finger: 1 },
      { midi: E4, beat: 12, dur: 1, hand: 'right', finger: 3 },
      { midi: D4, beat: 13, dur: 1, hand: 'right', finger: 2 },
      { midi: C4, beat: 14, dur: 2, hand: 'right', finger: 1 },
      // Left hand bass pedal
      { midi: C3, beat: 0, dur: 4, hand: 'left', finger: 5 },
      { midi: F3, beat: 4, dur: 4, hand: 'left', finger: 2 },
      { midi: G3, beat: 8, dur: 4, hand: 'left', finger: 1 },
      { midi: C3, beat: 12, dur: 4, hand: 'left', finger: 5 },
    ],
  }),

  // 4. ACORDES: Triadas y enlaces básicos
  buildSong({
    id: 'chords-triads',
    title: 'Triadas Mayores y Menores (I - IV - V - vi)',
    artist: 'Estudio de Acordes',
    style: 'acordes',
    difficulty: 2,
    bpm: 76,
    description:
      'Practica acordes fundamentales con digitación 1-3-5 en derecha y bajos en izquierda.',
    beatChords: [
      { beat: 0, dur: 4, name: 'C (Do Mayor)', scaleHint: 'Do - Mi - Sol' },
      { beat: 4, dur: 4, name: 'F (Fa Mayor)', scaleHint: 'Fa - La - Do' },
      { beat: 8, dur: 4, name: 'G (Sol Mayor)', scaleHint: 'Sol - Si - Re' },
      { beat: 12, dur: 4, name: 'Am (La menor)', scaleHint: 'La - Do - Mi' },
    ],
    beatNotes: [
      // C
      { midi: C3, beat: 0, dur: 4, hand: 'left', finger: 5 },
      { midi: C4, beat: 0, dur: 2, hand: 'right', finger: 1 },
      { midi: E4, beat: 0, dur: 2, hand: 'right', finger: 3 },
      { midi: G4, beat: 0, dur: 2, hand: 'right', finger: 5 },
      { midi: C4, beat: 2, dur: 2, hand: 'right', finger: 1 },
      { midi: E4, beat: 2, dur: 2, hand: 'right', finger: 3 },
      { midi: G4, beat: 2, dur: 2, hand: 'right', finger: 5 },
      // F
      { midi: F3, beat: 4, dur: 4, hand: 'left', finger: 2 },
      { midi: C4, beat: 4, dur: 2, hand: 'right', finger: 1 },
      { midi: F4, beat: 4, dur: 2, hand: 'right', finger: 3 },
      { midi: A4, beat: 4, dur: 2, hand: 'right', finger: 5 },
      { midi: C4, beat: 6, dur: 2, hand: 'right', finger: 1 },
      { midi: F4, beat: 6, dur: 2, hand: 'right', finger: 3 },
      { midi: A4, beat: 6, dur: 2, hand: 'right', finger: 5 },
      // G
      { midi: G3, beat: 8, dur: 4, hand: 'left', finger: 1 },
      { midi: B3, beat: 8, dur: 2, hand: 'right', finger: 1 },
      { midi: D4, beat: 8, dur: 2, hand: 'right', finger: 2 },
      { midi: G4, beat: 8, dur: 2, hand: 'right', finger: 5 },
      { midi: B3, beat: 10, dur: 2, hand: 'right', finger: 1 },
      { midi: D4, beat: 10, dur: 2, hand: 'right', finger: 2 },
      { midi: G4, beat: 10, dur: 2, hand: 'right', finger: 5 },
      // Am
      { midi: A2, beat: 12, dur: 4, hand: 'left', finger: 5 },
      { midi: C4, beat: 12, dur: 4, hand: 'right', finger: 1 },
      { midi: E4, beat: 12, dur: 4, hand: 'right', finger: 3 },
      { midi: A4, beat: 12, dur: 4, hand: 'right', finger: 5 },
    ],
  }),

  // 5. POP 80s PROGRESSIÓN + IMPROVISACIÓN
  buildSong({
    id: 'improv-pop-80s',
    title: 'Progresión Pop/Rock 80s (I - V - vi - IV)',
    artist: 'Taller de Improvisación',
    style: 'rock80s',
    difficulty: 2,
    bpm: 105,
    description:
      'La progresión clásica de los 80s. Silencia la mano derecha para improvisar con la pentatónica de Do.',
    beatChords: [
      { beat: 0, dur: 4, name: 'C', scaleHint: 'Pentatónica Do: C D E G A' },
      { beat: 4, dur: 4, name: 'G', scaleHint: 'Pentatónica Do: C D E G A' },
      { beat: 8, dur: 4, name: 'Am', scaleHint: 'Pentatónica Do: C D E G A' },
      { beat: 12, dur: 4, name: 'F', scaleHint: 'Pentatónica Do: C D E G A' },
    ],
    beatNotes: [
      // Pulsing 80s synth bass in left hand
      ...[0, 1, 2, 3].map((b) => ({ midi: C3, beat: b, dur: 0.75, hand: 'left' as Hand, finger: 3 as FingerNumber })),
      ...[4, 5, 6, 7].map((b) => ({ midi: G2, beat: b, dur: 0.75, hand: 'left' as Hand, finger: 5 as FingerNumber })),
      ...[8, 9, 10, 11].map((b) => ({ midi: A2, beat: b, dur: 0.75, hand: 'left' as Hand, finger: 4 as FingerNumber })),
      ...[12, 13, 14, 15].map((b) => ({ midi: F2, beat: b, dur: 0.75, hand: 'left' as Hand, finger: 5 as FingerNumber })),
      // Sample pentatonic riff in right hand
      { midi: G4, beat: 0, dur: 1, hand: 'right', finger: 4 },
      { midi: E4, beat: 1, dur: 1, hand: 'right', finger: 2 },
      { midi: C4, beat: 2, dur: 2, hand: 'right', finger: 1 },
      { midi: D4, beat: 4, dur: 1, hand: 'right', finger: 2 },
      { midi: G4, beat: 5, dur: 1.5, hand: 'right', finger: 5 },
      { midi: E4, beat: 7, dur: 1, hand: 'right', finger: 3 },
      { midi: C4, beat: 8, dur: 1.5, hand: 'right', finger: 1 },
      { midi: A4, beat: 10, dur: 2, hand: 'right', finger: 5 },
      { midi: G4, beat: 12, dur: 1, hand: 'right', finger: 4 },
      { midi: E4, beat: 13, dur: 1, hand: 'right', finger: 3 },
      { midi: D4, beat: 14, dur: 1, hand: 'right', finger: 2 },
      { midi: C4, beat: 15, dur: 1, hand: 'right', finger: 1 },
    ],
  }),

  // 6. BLUES EN DO (Improvisación)
  buildSong({
    id: 'improv-blues-c',
    title: 'Blues en Do — Escala y Fraseo',
    artist: 'Taller de Improvisación',
    style: 'improvisacion',
    difficulty: 3,
    bpm: 92,
    description:
      'Base de Blues con la mano izquierda y frases de escala Blues (Do-Mib-Fa-Fa#-Sol-Sib) en la derecha.',
    beatChords: [
      { beat: 0, dur: 8, name: 'C7', scaleHint: 'Escala Blues Do: C Eb F F# G Bb' },
      { beat: 8, dur: 4, name: 'F7', scaleHint: 'Escala Blues Do: C Eb F F# G Bb' },
      { beat: 12, dur: 4, name: 'G7', scaleHint: 'Escala Blues Do: C Eb F F# G Bb' },
    ],
    beatNotes: [
      // Left hand walking boogie
      { midi: C3, beat: 0, dur: 1, hand: 'left', finger: 5 },
      { midi: E3, beat: 1, dur: 1, hand: 'left', finger: 3 },
      { midi: G3, beat: 2, dur: 1, hand: 'left', finger: 2 },
      { midi: A3, beat: 3, dur: 1, hand: 'left', finger: 1 },
      { midi: Bb3, beat: 4, dur: 1, hand: 'left', finger: 1 },
      { midi: A3, beat: 5, dur: 1, hand: 'left', finger: 2 },
      { midi: G3, beat: 6, dur: 1, hand: 'left', finger: 3 },
      { midi: E3, beat: 7, dur: 1, hand: 'left', finger: 4 },
      { midi: F3, beat: 8, dur: 1, hand: 'left', finger: 5 },
      { midi: A3, beat: 9, dur: 1, hand: 'left', finger: 3 },
      { midi: C4, beat: 10, dur: 1, hand: 'left', finger: 2 },
      { midi: Eb4, beat: 11, dur: 1, hand: 'left', finger: 1 },
      { midi: G3, beat: 12, dur: 1, hand: 'left', finger: 5 },
      { midi: B3, beat: 13, dur: 1, hand: 'left', finger: 3 },
      { midi: D4, beat: 14, dur: 1, hand: 'left', finger: 2 },
      { midi: F4, beat: 15, dur: 1, hand: 'left', finger: 1 },
      // Right hand blues licks
      { midi: C4, beat: 0, dur: 0.75, hand: 'right', finger: 1 },
      { midi: Eb4, beat: 1, dur: 0.75, hand: 'right', finger: 2 },
      { midi: F4, beat: 2, dur: 0.75, hand: 'right', finger: 3 },
      { midi: Fs4, beat: 3, dur: 0.75, hand: 'right', finger: 4 },
      { midi: G4, beat: 4, dur: 1.5, hand: 'right', finger: 5 },
      { midi: Bb4, beat: 6, dur: 1, hand: 'right', finger: 5 },
      { midi: G4, beat: 7, dur: 1, hand: 'right', finger: 3 },
      { midi: F4, beat: 8, dur: 1.5, hand: 'right', finger: 2 },
      { midi: Eb4, beat: 10, dur: 1, hand: 'right', finger: 2 },
      { midi: C4, beat: 11, dur: 1, hand: 'right', finger: 1 },
      { midi: G4, beat: 12, dur: 1, hand: 'right', finger: 4 },
      { midi: Fs4, beat: 13, dur: 0.5, hand: 'right', finger: 3 },
      { midi: F4, beat: 13.5, dur: 0.5, hand: 'right', finger: 2 },
      { midi: Eb4, beat: 14, dur: 1, hand: 'right', finger: 2 },
      { midi: C4, beat: 15, dur: 1, hand: 'right', finger: 1 },
    ],
  }),

  // 7. JAZZ ii - V - I
  buildSong({
    id: 'jazz-251',
    title: 'Jazz Standard ii - V - I (Dm7 - G7 - Cmaj7)',
    artist: 'Estudio de Jazz',
    style: 'jazz',
    difficulty: 3,
    bpm: 96,
    description:
      'La cadencia esencial del jazz con voicings de 7ª y guía de escalas para improvisar.',
    beatChords: [
      { beat: 0, dur: 4, name: 'Dm7', scaleHint: 'Re Dórico: D E F G A B C' },
      { beat: 4, dur: 4, name: 'G7', scaleHint: 'Sol Mixolidio: G A B C D E F' },
      { beat: 8, dur: 8, name: 'Cmaj7', scaleHint: 'Do Jónico: C D E F G A B' },
    ],
    beatNotes: [
      // Dm7
      { midi: D3, beat: 0, dur: 4, hand: 'left', finger: 5 },
      { midi: F4, beat: 0, dur: 3.5, hand: 'right', finger: 1 },
      { midi: A4, beat: 0, dur: 3.5, hand: 'right', finger: 2 },
      { midi: C5, beat: 0, dur: 3.5, hand: 'right', finger: 4 },
      { midi: E5, beat: 0, dur: 3.5, hand: 'right', finger: 5 },
      // G7
      { midi: G2, beat: 4, dur: 4, hand: 'left', finger: 5 },
      { midi: F4, beat: 4, dur: 3.5, hand: 'right', finger: 1 },
      { midi: G4, beat: 4, dur: 3.5, hand: 'right', finger: 2 },
      { midi: B4, beat: 4, dur: 3.5, hand: 'right', finger: 3 },
      { midi: E5, beat: 4, dur: 3.5, hand: 'right', finger: 5 },
      // Cmaj7
      { midi: C3, beat: 8, dur: 8, hand: 'left', finger: 5 },
      { midi: E4, beat: 8, dur: 4, hand: 'right', finger: 1 },
      { midi: G4, beat: 8, dur: 4, hand: 'right', finger: 2 },
      { midi: B4, beat: 8, dur: 4, hand: 'right', finger: 3 },
      { midi: D5, beat: 8, dur: 4, hand: 'right', finger: 5 },
      // Melodic turnaround
      { midi: E5, beat: 12, dur: 1, hand: 'right', finger: 5 },
      { midi: D5, beat: 13, dur: 1, hand: 'right', finger: 4 },
      { midi: B4, beat: 14, dur: 1, hand: 'right', finger: 3 },
      { midi: G4, beat: 15, dur: 1, hand: 'right', finger: 1 },
    ],
  }),

  // 8. CLÁSICA + KARAOKE: Himno a la Alegría (Beethoven)
  buildSong({
    id: 'beethoven-ode',
    title: 'Himno a la Alegría (Oda a la Alegría)',
    artist: 'Ludwig van Beethoven',
    style: 'clasica',
    difficulty: 1,
    bpm: 100,
    description:
      'Melodía clásica ideal para empezar con digitación fija 1-5 y letra en español.',
    beatLyrics: [
      { beat: 0, text: 'Es-cu-cha her-ma-no la can-ción', isLineBreak: true },
      { beat: 8, text: 'de la a-le-grí-a', isLineBreak: true },
      { beat: 16, text: 'el can-to a-le-gre del que es-pe-ra', isLineBreak: true },
      { beat: 24, text: 'un nue-vo dí-a.', isLineBreak: true },
    ],
    beatNotes: [
      // Bar 1-2
      { midi: E4, beat: 0, dur: 1, hand: 'right', finger: 3 },
      { midi: C3, beat: 0, dur: 4, hand: 'left', finger: 5 },
      { midi: E4, beat: 1, dur: 1, hand: 'right', finger: 3 },
      { midi: F4, beat: 2, dur: 1, hand: 'right', finger: 4 },
      { midi: G4, beat: 3, dur: 1, hand: 'right', finger: 5 },
      { midi: G4, beat: 4, dur: 1, hand: 'right', finger: 5 },
      { midi: G3, beat: 4, dur: 4, hand: 'left', finger: 1 },
      { midi: F4, beat: 5, dur: 1, hand: 'right', finger: 4 },
      { midi: E4, beat: 6, dur: 1, hand: 'right', finger: 3 },
      { midi: D4, beat: 7, dur: 1, hand: 'right', finger: 2 },
      // Bar 3-4
      { midi: C4, beat: 8, dur: 1, hand: 'right', finger: 1 },
      { midi: C3, beat: 8, dur: 4, hand: 'left', finger: 5 },
      { midi: C4, beat: 9, dur: 1, hand: 'right', finger: 1 },
      { midi: D4, beat: 10, dur: 1, hand: 'right', finger: 2 },
      { midi: E4, beat: 11, dur: 1, hand: 'right', finger: 3 },
      { midi: E4, beat: 12, dur: 1.5, hand: 'right', finger: 3 },
      { midi: G3, beat: 12, dur: 4, hand: 'left', finger: 1 },
      { midi: D4, beat: 13.5, dur: 0.5, hand: 'right', finger: 2 },
      { midi: D4, beat: 14, dur: 2, hand: 'right', finger: 2 },
      // Bar 5-6
      { midi: E4, beat: 16, dur: 1, hand: 'right', finger: 3 },
      { midi: C3, beat: 16, dur: 4, hand: 'left', finger: 5 },
      { midi: E4, beat: 17, dur: 1, hand: 'right', finger: 3 },
      { midi: F4, beat: 18, dur: 1, hand: 'right', finger: 4 },
      { midi: G4, beat: 19, dur: 1, hand: 'right', finger: 5 },
      { midi: G4, beat: 20, dur: 1, hand: 'right', finger: 5 },
      { midi: G3, beat: 20, dur: 4, hand: 'left', finger: 1 },
      { midi: F4, beat: 21, dur: 1, hand: 'right', finger: 4 },
      { midi: E4, beat: 22, dur: 1, hand: 'right', finger: 3 },
      { midi: D4, beat: 23, dur: 1, hand: 'right', finger: 2 },
      // Bar 7-8
      { midi: C4, beat: 24, dur: 1, hand: 'right', finger: 1 },
      { midi: C3, beat: 24, dur: 4, hand: 'left', finger: 5 },
      { midi: C4, beat: 25, dur: 1, hand: 'right', finger: 1 },
      { midi: D4, beat: 26, dur: 1, hand: 'right', finger: 2 },
      { midi: E4, beat: 27, dur: 1, hand: 'right', finger: 3 },
      { midi: D4, beat: 28, dur: 1.5, hand: 'right', finger: 2 },
      { midi: G3, beat: 28, dur: 2, hand: 'left', finger: 1 },
      { midi: C4, beat: 29.5, dur: 0.5, hand: 'right', finger: 1 },
      { midi: C4, beat: 30, dur: 2, hand: 'right', finger: 1 },
      { midi: C3, beat: 30, dur: 2, hand: 'left', finger: 5 },
    ],
  }),

  // 9. CLÁSICA: Bach Minueto en Sol Mayor
  buildSong({
    id: 'bach-minuet-g',
    title: 'Minueto en Sol Mayor (BWV Anh. 114)',
    artist: 'J. S. Bach / C. Petzold',
    style: 'clasica',
    difficulty: 3,
    bpm: 108,
    timeSignature: [3, 4],
    description:
      'Clásico barroco en 3/4. Excelente para trabajar independencia entre ambas manos.',
    beatNotes: [
      { midi: D5, beat: 0, dur: 1, hand: 'right', finger: 5 },
      { midi: G3, beat: 0, dur: 2, hand: 'left', finger: 2 },
      { midi: B3, beat: 0, dur: 2, hand: 'left', finger: 1 },
      { midi: G4, beat: 1, dur: 0.5, hand: 'right', finger: 1 },
      { midi: A4, beat: 1.5, dur: 0.5, hand: 'right', finger: 2 },
      { midi: B4, beat: 2, dur: 0.5, hand: 'right', finger: 3 },
      { midi: C5, beat: 2.5, dur: 0.5, hand: 'right', finger: 4 },
      { midi: D5, beat: 3, dur: 1, hand: 'right', finger: 5 },
      { midi: G3, beat: 3, dur: 3, hand: 'left', finger: 2 },
      { midi: G4, beat: 4, dur: 1, hand: 'right', finger: 1 },
      { midi: G4, beat: 5, dur: 1, hand: 'right', finger: 1 },
      { midi: E5, beat: 6, dur: 1, hand: 'right', finger: 4 },
      { midi: C4, beat: 6, dur: 3, hand: 'left', finger: 1 },
      { midi: C5, beat: 7, dur: 0.5, hand: 'right', finger: 2 },
      { midi: D5, beat: 7.5, dur: 0.5, hand: 'right', finger: 3 },
      { midi: E5, beat: 8, dur: 0.5, hand: 'right', finger: 4 },
      { midi: Fs5, beat: 8.5, dur: 0.5, hand: 'right', finger: 5 },
      { midi: G5, beat: 9, dur: 1, hand: 'right', finger: 5 },
      { midi: B3, beat: 9, dur: 3, hand: 'left', finger: 2 },
      { midi: G4, beat: 10, dur: 1, hand: 'right', finger: 1 },
      { midi: G4, beat: 11, dur: 1, hand: 'right', finger: 1 },
    ],
  }),

  // 10. TRADICIONAL / JAZZ KARAOKE: When the Saints Go Marching In
  buildSong({
    id: 'saints-marching',
    title: 'When the Saints Go Marching In',
    artist: 'Tradicional Jazz / Gospel',
    style: 'tradicional',
    difficulty: 2,
    bpm: 112,
    description:
      'Estándar tradicional muy agradecido para cantar mientras acompañas con acordes.',
    beatLyrics: [
      { beat: 0, text: 'Oh when the saints', isLineBreak: true },
      { beat: 4, text: 'go march-ing in', isLineBreak: true },
      { beat: 8, text: 'Oh when the saints go march-ing in', isLineBreak: true },
    ],
    beatNotes: [
      { midi: C4, beat: 0, dur: 1, hand: 'right', finger: 1 },
      { midi: E4, beat: 1, dur: 1, hand: 'right', finger: 2 },
      { midi: F4, beat: 2, dur: 1, hand: 'right', finger: 3 },
      { midi: G4, beat: 3, dur: 2, hand: 'right', finger: 4 },
      { midi: C3, beat: 3, dur: 2, hand: 'left', finger: 5 },
      { midi: C4, beat: 5, dur: 1, hand: 'right', finger: 1 },
      { midi: E4, beat: 6, dur: 1, hand: 'right', finger: 2 },
      { midi: F4, beat: 7, dur: 1, hand: 'right', finger: 3 },
      { midi: G4, beat: 8, dur: 2, hand: 'right', finger: 4 },
      { midi: G3, beat: 8, dur: 2, hand: 'left', finger: 1 },
      { midi: C4, beat: 10, dur: 1, hand: 'right', finger: 1 },
      { midi: E4, beat: 11, dur: 1, hand: 'right', finger: 2 },
      { midi: F4, beat: 12, dur: 1, hand: 'right', finger: 3 },
      { midi: G4, beat: 13, dur: 2, hand: 'right', finger: 4 },
      { midi: E4, beat: 15, dur: 2, hand: 'right', finger: 2 },
      { midi: C4, beat: 17, dur: 2, hand: 'right', finger: 1 },
      { midi: E4, beat: 19, dur: 2, hand: 'right', finger: 3 },
      { midi: D4, beat: 21, dur: 3, hand: 'right', finger: 2 },
      { midi: G3, beat: 21, dur: 3, hand: 'left', finger: 1 },
    ],
  }),
];
