import type { FingerNumber, Hand, SongNote } from '../types/music';

/**
 * Estimates ergonomic piano fingerings (1=thumb .. 5=pinky) for notes
 * that do not already have an explicit finger annotation.
 */
export function assignAutoFingerings(notes: SongNote[]): SongNote[] {
  const rightNotes: SongNote[] = [];
  const leftNotes: SongNote[] = [];

  for (const n of notes) {
    if (n.hand === 'right') rightNotes.push(n);
    else leftNotes.push(n);
  }

  const annotatedRight = computeHandFingerings(rightNotes, 'right');
  const annotatedLeft = computeHandFingerings(leftNotes, 'left');

  const map = new Map<string, FingerNumber>();
  for (const n of annotatedRight) {
    if (n.finger) map.set(n.id, n.finger);
  }
  for (const n of annotatedLeft) {
    if (n.finger) map.set(n.id, n.finger);
  }

  return notes.map((n) => ({
    ...n,
    finger: n.finger ?? map.get(n.id),
  }));
}

function computeHandFingerings(handNotes: SongNote[], hand: Hand): SongNote[] {
  if (handNotes.length === 0) return [];

  const sorted = [...handNotes].sort((a, b) =>
    a.time === b.time ? a.midi - b.midi : a.time - b.time
  );

  // Group simultaneous notes (chords within 40ms)
  const groups: SongNote[][] = [];
  for (const note of sorted) {
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && Math.abs(note.time - lastGroup[0].time) < 0.04) {
      lastGroup.push(note);
    } else {
      groups.push([note]);
    }
  }

  // Anchor hand position around first note or middle C area
  let anchorMidi = hand === 'right' ? 60 : 48; // C4 or C3
  let prevNoteMidi: number | null = null;
  let prevFinger: FingerNumber = hand === 'right' ? 1 : 5;

  const result: SongNote[] = [];

  for (const group of groups) {
    if (group.length > 1) {
      // Chord: sort ascending for right hand, descending for left hand
      const ordered = [...group].sort((a, b) => a.midi - b.midi);
      const chordFingers = pickChordFingers(ordered.length, hand);
      ordered.forEach((n, idx) => {
        const finger = n.finger ?? chordFingers[idx];
        result.push({ ...n, finger });
      });
      anchorMidi = ordered[0].midi;
      prevNoteMidi = ordered[ordered.length - 1].midi;
      prevFinger = chordFingers[chordFingers.length - 1];
    } else {
      const n = group[0];
      if (n.finger) {
        result.push(n);
        prevNoteMidi = n.midi;
        prevFinger = n.finger;
        continue;
      }

      const finger = pickMelodyFinger(
        n.midi,
        hand,
        anchorMidi,
        prevNoteMidi,
        prevFinger
      );

      // Gently shift anchor if we moved far from current 5-finger position
      if (hand === 'right') {
        if (n.midi < anchorMidi) anchorMidi = n.midi;
        else if (n.midi > anchorMidi + 7) anchorMidi = Math.max(48, n.midi - 7);
      } else {
        if (n.midi > anchorMidi + 7) anchorMidi = Math.min(60, n.midi - 7);
        else if (n.midi < anchorMidi) anchorMidi = n.midi;
      }

      result.push({ ...n, finger });
      prevNoteMidi = n.midi;
      prevFinger = finger;
    }
  }

  return result;
}

function pickChordFingers(count: number, hand: Hand): FingerNumber[] {
  if (hand === 'right') {
    if (count === 2) return [1, 5];
    if (count === 3) return [1, 3, 5];
    if (count === 4) return [1, 2, 3, 5];
    return Array.from({ length: count }, (_, i) =>
      Math.min(5, i + 1) as FingerNumber
    );
  } else {
    if (count === 2) return [5, 1];
    if (count === 3) return [5, 3, 1];
    if (count === 4) return [5, 3, 2, 1];
    return Array.from({ length: count }, (_, i) =>
      Math.max(1, 5 - i) as FingerNumber
    );
  }
}

function pickMelodyFinger(
  midi: number,
  hand: Hand,
  anchorMidi: number,
  prevMidi: number | null,
  prevFinger: FingerNumber
): FingerNumber {
  if (prevMidi === null) {
    // First note: map relative to anchor
    const offset = midi - anchorMidi;
    if (hand === 'right') {
      if (offset <= 1) return 1;
      if (offset <= 3) return 2;
      if (offset <= 5) return 3;
      if (offset <= 6) return 4;
      return 5;
    } else {
      if (offset <= 1) return 5;
      if (offset <= 3) return 4;
      if (offset <= 5) return 3;
      if (offset <= 6) return 2;
      return 1;
    }
  }

  const diff = midi - prevMidi;
  if (diff === 0) return prevFinger;

  if (hand === 'right') {
    if (diff > 0) {
      if (diff <= 2 && prevFinger < 5) return (prevFinger + 1) as FingerNumber;
      if (diff <= 4 && prevFinger <= 3) return (prevFinger + 2) as FingerNumber;
      if (diff >= 7) return 5;
      // Thumb under when running out of fingers going up
      if (prevFinger >= 4) return 1;
      return Math.min(5, prevFinger + 1) as FingerNumber;
    } else {
      const down = -diff;
      if (down <= 2 && prevFinger > 1) return (prevFinger - 1) as FingerNumber;
      if (down <= 4 && prevFinger >= 3) return (prevFinger - 2) as FingerNumber;
      if (down >= 7) return 1;
      // Cross over when going down from thumb
      if (prevFinger === 1) return 3;
      return Math.max(1, prevFinger - 1) as FingerNumber;
    }
  } else {
    // Left hand: higher pitch -> lower finger number (towards thumb 1)
    if (diff > 0) {
      if (diff <= 2 && prevFinger > 1) return (prevFinger - 1) as FingerNumber;
      if (diff <= 4 && prevFinger >= 3) return (prevFinger - 2) as FingerNumber;
      if (diff >= 7) return 1;
      if (prevFinger === 1) return 3;
      return Math.max(1, prevFinger - 1) as FingerNumber;
    } else {
      const down = -diff;
      if (down <= 2 && prevFinger < 5) return (prevFinger + 1) as FingerNumber;
      if (down <= 4 && prevFinger <= 3) return (prevFinger + 2) as FingerNumber;
      if (down >= 7) return 5;
      if (prevFinger >= 4) return 1;
      return Math.min(5, prevFinger + 1) as FingerNumber;
    }
  }
}
