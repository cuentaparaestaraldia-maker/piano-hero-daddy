import type { LyricEvent } from '../types/music';

const LRC_LINE_RE = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

export function parseLrc(lrcText: string): LyricEvent[] {
  const events: LyricEvent[] = [];
  const lines = lrcText.split(/\r?\n/);

  for (const rawLine of lines) {
    const matches = Array.from(rawLine.matchAll(LRC_LINE_RE));
    if (matches.length === 0) continue;

    const text = rawLine.replace(LRC_LINE_RE, '').trim();
    if (!text) continue;

    for (const m of matches) {
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const fracStr = m[3] || '0';
      const frac = Number(fracStr) / Math.pow(10, fracStr.length);
      const time = mins * 60 + secs + frac;
      events.push({ time, text, isLineBreak: true });
    }
  }

  return events.sort((a, b) => a.time - b.time);
}

export function splitPlainLyricsLines(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}
