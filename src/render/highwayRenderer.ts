import { formatNoteName, isBlackKey } from '../music/noteNames';
import type {
  HandMode,
  NoteNotation,
  Song,
} from '../types/music';

export interface ActiveJudgmentPopup {
  id: string;
  text: string;
  color: string;
  x: number;
  createdAt: number; // performance.now()
}

export interface HighwayRenderState {
  song: Song;
  songTime: number; // current time in song-seconds
  bpmScale: number;
  handMode: HandMode;
  transpose: number;
  notation: NoteNotation;
  showFingers: boolean;
  showNoteNames: boolean;
  keyboardRange: '88' | '61';
  pressedKeys: Set<number>; // actual MIDI pitches currently held by user
  sustainPressed: boolean;
  hitNotes: Set<string>;
  missedNotes: Set<string>;
  loopEnabled: boolean;
  loopStart: number;
  loopEnd: number;
  popups: ActiveJudgmentPopup[];
}

interface KeyGeometry {
  midi: number;
  x: number;
  w: number;
  isBlack: boolean;
}

const RIGHT_COLOR = '#D4A359'; // warm brass gold
const RIGHT_DARK = '#9C7232';
const LEFT_COLOR = '#4BA3A8'; // slate teal
const LEFT_DARK = '#2E6E72';
const GUIDE_COLOR = 'rgba(156, 163, 175, 0.35)';

export function computeKeyboardGeometry(
  width: number,
  range: '88' | '61'
): { keys: KeyGeometry[]; minMidi: number; maxMidi: number; whiteWidth: number } {
  const minMidi = range === '88' ? 21 : 36; // A0..C8 or C2..C7
  const maxMidi = range === '88' ? 108 : 96;

  let whiteCount = 0;
  for (let m = minMidi; m <= maxMidi; m++) {
    if (!isBlackKey(m)) whiteCount++;
  }

  const whiteWidth = width / whiteCount;
  const blackWidth = whiteWidth * 0.62;
  const keys: KeyGeometry[] = [];

  let whiteIdx = 0;
  for (let m = minMidi; m <= maxMidi; m++) {
    const black = isBlackKey(m);
    if (!black) {
      keys.push({
        midi: m,
        x: whiteIdx * whiteWidth,
        w: whiteWidth,
        isBlack: false,
      });
      whiteIdx++;
    } else {
      // Positioned over the boundary between previous white key and next
      const x = whiteIdx * whiteWidth - blackWidth / 2;
      keys.push({
        midi: m,
        x,
        w: blackWidth,
        isBlack: true,
      });
    }
  }

  return { keys, minMidi, maxMidi, whiteWidth };
}

export function renderHighwayFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: HighwayRenderState
): void {
  ctx.clearRect(0, 0, width, height);

  // Background
  ctx.fillStyle = '#121316';
  ctx.fillRect(0, 0, width, height);

  const keyboardHeight = Math.max(96, Math.min(148, height * 0.23));
  const hitY = height - keyboardHeight;
  const lookAheadSongSeconds = 2.6; // how many song-seconds are visible above hitY
  const pxPerSongSec = hitY / lookAheadSongSeconds;

  const { keys, minMidi, maxMidi, whiteWidth } = computeKeyboardGeometry(
    width,
    state.keyboardRange
  );
  const keyMap = new Map<number, KeyGeometry>();
  for (const k of keys) keyMap.set(k.midi, k);

  // Subtle vertical octave lanes
  for (const k of keys) {
    if (!k.isBlack && k.midi % 12 === 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(k.x, 0);
      ctx.lineTo(k.x, hitY);
      ctx.stroke();
    }
  }

  // Beat grid lines
  const secPerBeat = 60 / state.song.bpm;
  const beatsPerBar = state.song.timeSignature[0] || 4;
  const firstBeat = Math.max(0, Math.floor(state.songTime / secPerBeat));
  const lastBeat = Math.ceil(
    (state.songTime + lookAheadSongSeconds) / secPerBeat
  );

  for (let b = firstBeat; b <= lastBeat; b++) {
    const t = b * secPerBeat;
    const y = hitY - (t - state.songTime) * pxPerSongSec;
    if (y < 0 || y > hitY) continue;
    const isBar = b % beatsPerBar === 0;
    ctx.strokeStyle = isBar
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = isBar ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // A-B Loop shading
  if (state.loopEnabled && state.loopEnd > state.loopStart) {
    const yStart = hitY - (state.loopStart - state.songTime) * pxPerSongSec;
    const yEnd = hitY - (state.loopEnd - state.songTime) * pxPerSongSec;
    const top = Math.max(0, Math.min(yStart, yEnd));
    const bottom = Math.min(hitY, Math.max(yStart, yEnd));
    if (bottom > 0 && top < hitY) {
      ctx.fillStyle = 'rgba(212, 163, 89, 0.06)';
      ctx.fillRect(0, top, width, bottom - top);
    }
  }

  // Track upcoming finger tips per key (closest upcoming active note)
  const nextFingerOnKey = new Map<
    number,
    { finger: number; hand: 'right' | 'left'; dist: number }
  >();

  // Draw falling notes
  const visibleEnd = state.songTime + lookAheadSongSeconds + 0.5;
  const visibleStart = state.songTime - 0.5;

  for (const note of state.song.notes) {
    if (note.time + note.duration < visibleStart) continue;
    if (note.time > visibleEnd) break;

    const displayMidi = note.midi + state.transpose;
    if (displayMidi < minMidi || displayMidi > maxMidi) continue;
    const keyGeom = keyMap.get(displayMidi);
    if (!keyGeom) continue;

    const isPlayerActive =
      state.handMode === 'both' || note.hand === state.handMode;

    const dist = note.time - state.songTime;
    if (
      isPlayerActive &&
      note.finger &&
      dist >= -0.08 &&
      dist <= 1.2 &&
      !state.hitNotes.has(note.id)
    ) {
      const existing = nextFingerOnKey.get(displayMidi);
      if (!existing || dist < existing.dist) {
        nextFingerOnKey.set(displayMidi, {
          finger: note.finger,
          hand: note.hand,
          dist,
        });
      }
    }

    const noteBottomY = hitY - (note.time - state.songTime) * pxPerSongSec;
    const noteHeight = Math.max(18, note.duration * pxPerSongSec);
    const noteTopY = noteBottomY - noteHeight;

    if (noteBottomY < 0 || noteTopY > hitY) continue;

    const pad = keyGeom.isBlack ? 1 : 1.5;
    const x = keyGeom.x + pad;
    const w = Math.max(6, keyGeom.w - pad * 2);
    const y = Math.max(0, noteTopY);
    const h = Math.min(hitY, noteBottomY) - y;
    if (h <= 2) continue;

    const isHit = state.hitNotes.has(note.id);
    const isMissed = state.missedNotes.has(note.id);

    let fill = GUIDE_COLOR;
    let border = 'rgba(255,255,255,0.15)';
    if (isPlayerActive) {
      if (isMissed) {
        fill = 'rgba(220, 76, 76, 0.55)';
        border = '#DC4C4C';
      } else if (isHit) {
        fill =
          note.hand === 'right'
            ? 'rgba(212, 163, 89, 0.35)'
            : 'rgba(75, 163, 168, 0.35)';
        border = note.hand === 'right' ? RIGHT_COLOR : LEFT_COLOR;
      } else {
        fill = note.hand === 'right' ? RIGHT_COLOR : LEFT_COLOR;
        border = note.hand === 'right' ? RIGHT_DARK : LEFT_DARK;
      }
    }

    drawRoundedRect(ctx, x, y, w, h, Math.min(5, w / 3));
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Finger number & note name badge inside note bar
    if (h >= 16 && w >= 12) {
      const labelParts: string[] = [];
      if (state.showFingers && note.finger && isPlayerActive) {
        labelParts.push(String(note.finger));
      }
      if (state.showNoteNames && w >= 22) {
        labelParts.push(formatNoteName(displayMidi, state.notation, false));
      }

      if (labelParts.length > 0) {
        ctx.fillStyle = isPlayerActive ? '#111215' : '#E5E7EB';
        const fontSize = Math.min(12, Math.max(9, Math.floor(w * 0.55)));
        ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const textY = Math.min(hitY - 2, noteBottomY - 3);
        if (textY - y >= fontSize) {
          ctx.fillText(labelParts.join('·'), x + w / 2, textY, w - 2);
        }
      }
    }
  }

  // Hit line
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, hitY);
  ctx.lineTo(width, hitY);
  ctx.stroke();

  // Draw white keys first
  for (const k of keys) {
    if (k.isBlack) continue;
    const isPressed = state.pressedKeys.has(k.midi);
    const tip = nextFingerOnKey.get(k.midi);

    ctx.fillStyle = isPressed
      ? '#E7B96F'
      : tip
        ? tip.hand === 'right'
          ? '#F6E8CE'
          : '#D4ECEE'
        : '#F4F1EA';
    ctx.fillRect(k.x, hitY, k.w - 0.8, keyboardHeight);

    ctx.strokeStyle = '#2B2E36';
    ctx.lineWidth = 1;
    ctx.strokeRect(k.x, hitY, k.w, keyboardHeight);

    // Octave C label
    if (k.midi % 12 === 0 && whiteWidth >= 14) {
      ctx.fillStyle = '#6B7280';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(
        formatNoteName(k.midi, state.notation, true),
        k.x + k.w / 2,
        height - 5
      );
    }

    // Finger tip badge on white key
    if (state.showFingers && tip) {
      drawKeyFingerBadge(
        ctx,
        k.x + k.w / 2,
        height - 24,
        tip.finger,
        tip.hand === 'right' ? RIGHT_COLOR : LEFT_COLOR
      );
    }
  }

  // Draw black keys on top
  const blackHeight = keyboardHeight * 0.62;
  for (const k of keys) {
    if (!k.isBlack) continue;
    const isPressed = state.pressedKeys.has(k.midi);
    const tip = nextFingerOnKey.get(k.midi);

    ctx.fillStyle = isPressed
      ? '#D4A359'
      : tip
        ? tip.hand === 'right'
          ? '#614B28'
          : '#29575A'
        : '#191B20';
    drawRoundedRect(ctx, k.x, hitY, k.w, blackHeight, 3);
    ctx.fill();
    ctx.strokeStyle = '#0B0C0E';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (state.showFingers && tip) {
      drawKeyFingerBadge(
        ctx,
        k.x + k.w / 2,
        hitY + blackHeight - 13,
        tip.finger,
        tip.hand === 'right' ? RIGHT_COLOR : LEFT_COLOR,
        true
      );
    }
  }

  // Sustain pedal indicator
  if (state.sustainPressed) {
    ctx.fillStyle = 'rgba(212, 163, 89, 0.9)';
    drawRoundedRect(ctx, 12, 12, 84, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#121316';
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUSTAIN', 54, 24);
  }

  // Judgment popups
  const now = performance.now();
  for (const p of state.popups) {
    const age = (now - p.createdAt) / 1000;
    if (age > 0.65) continue;
    const alpha = Math.max(0, 1 - age / 0.65);
    const y = hitY - 18 - age * 34;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, y);
    ctx.restore();
  }
}

function drawKeyFingerBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  finger: number,
  color: string,
  small = false
): void {
  const r = small ? 7 : 9;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = '#111215';
  ctx.font = `800 ${small ? 9 : 11}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(finger), cx, cy + 0.5);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
