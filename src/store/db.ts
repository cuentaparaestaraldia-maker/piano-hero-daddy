import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { PlaySettings, ScoreRecord, Song } from '../types/music';

interface PianoHeroDB extends DBSchema {
  songs: {
    key: string;
    value: Song;
  };
  scores: {
    key: string;
    value: ScoreRecord;
  };
  settings: {
    key: string;
    value: PlaySettings;
  };
}

let dbPromise: Promise<IDBPDatabase<PianoHeroDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<PianoHeroDB>('piano-hero-daddy-db', 1, {
      upgrade(db) {
        db.createObjectStore('songs', { keyPath: 'id' });
        db.createObjectStore('scores', { keyPath: 'songId' });
        db.createObjectStore('settings');
      },
    });
  }
  return dbPromise;
}

export async function loadImportedSongs(): Promise<Song[]> {
  const db = await getDB();
  return db.getAll('songs');
}

export async function saveImportedSong(song: Song): Promise<void> {
  const db = await getDB();
  await db.put('songs', song);
}

export async function deleteImportedSong(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('songs', id);
}

export async function loadScores(): Promise<Record<string, ScoreRecord>> {
  const db = await getDB();
  const all = await db.getAll('scores');
  const map: Record<string, ScoreRecord> = {};
  for (const s of all) {
    map[s.songId] = s;
  }
  return map;
}

export async function saveBestScore(record: ScoreRecord): Promise<void> {
  const db = await getDB();
  const existing = await db.get('scores', record.songId);
  if (!existing || record.score > existing.score) {
    await db.put('scores', record);
  }
}

export const DEFAULT_SETTINGS: PlaySettings = {
  bpmScale: 1,
  handMode: 'both',
  otherHandBehavior: 'play',
  waitMode: false,
  metronome: false,
  countInBars: 1,
  transpose: 0,
  latencyMs: 0,
  notation: 'solfege',
  showFingers: true,
  showNoteNames: true,
  audioOut: 'both',
  keyboardRange: '88',
  loopEnabled: false,
  loopStart: 0,
  loopEnd: 8,
};

export async function loadSettings(): Promise<PlaySettings> {
  try {
    const db = await getDB();
    const saved = await db.get('settings', 'user');
    return saved ? { ...DEFAULT_SETTINGS, ...saved } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: PlaySettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', settings, 'user');
}
