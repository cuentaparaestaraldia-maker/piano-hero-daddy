import {
  ArrowLeft,
  Gauge,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pianoSynth } from '../audio/synth';
import {
  computeAccuracy,
  computeStars,
  findMatchingNote,
  gradeToPoints,
  isNoteActiveForPlayer,
} from '../engine/gameEngine';
import { midiService } from '../midi/midiService';
import {
  computeKeyboardGeometry,
  renderHighwayFrame,
  type ActiveJudgmentPopup,
} from '../render/highwayRenderer';
import type {
  JudgmentGrade,
  PlaySettings,
  ScoreRecord,
  Song,
} from '../types/music';

interface PlayerViewProps {
  song: Song;
  settings: PlaySettings;
  onUpdateSettings: (patch: Partial<PlaySettings>) => void;
  onBack: () => void;
  onSaveScore: (record: ScoreRecord) => void;
}

const PC_KEY_TO_MIDI: Record<string, number> = {
  a: 60, // C4
  w: 61,
  s: 62, // D4
  e: 63,
  d: 64, // E4
  f: 65, // F4
  t: 66,
  g: 67, // G4
  y: 68,
  h: 69, // A4
  u: 70,
  j: 71, // B4
  k: 72, // C5
  o: 73,
  l: 74, // D5
};

export function PlayerView({
  song,
  settings,
  onUpdateSettings,
  onBack,
  onSaveScore,
}: PlayerViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [waitingForNote, setWaitingForNote] = useState(false);
  const [songTimeUI, setSongTimeUI] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [counts, setCounts] = useState<Record<JudgmentGrade, number>>({
    perfect: 0,
    great: 0,
    good: 0,
    miss: 0,
  });
  const [finished, setFinished] = useState(false);

  // Mutable refs for 60fps loop
  const songTimeRef = useRef(-1.2); // 1.2s lead-in
  const isPlayingRef = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const pressedKeysRef = useRef(new Set<number>());
  const sustainRef = useRef(false);
  const hitNotesRef = useRef(new Set<string>());
  const missedNotesRef = useRef(new Set<string>());
  const autoPlayedNotesRef = useRef(new Set<string>());
  const activeAutoOffRef = useRef<Array<{ midi: number; offAt: number }>>([]);
  const popupsRef = useRef<ActiveJudgmentPopup[]>([]);
  const lastBeatRef = useRef<number>(-999);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const countsRef = useRef<Record<JudgmentGrade, number>>({
    perfect: 0,
    great: 0,
    good: 0,
    miss: 0,
  });

  const songEndTime = useMemo(() => {
    if (song.notes.length === 0) return 5;
    const last = song.notes[song.notes.length - 1];
    return last.time + last.duration + 1.5;
  }, [song]);

  const stopAutoSounds = useCallback(() => {
    for (const item of activeAutoOffRef.current) {
      midiService.sendNoteOff(item.midi);
      pianoSynth.noteOff(item.midi);
    }
    activeAutoOffRef.current = [];
    midiService.sendAllNotesOff();
  }, []);

  const resetPlayback = useCallback(() => {
    stopAutoSounds();
    songTimeRef.current = -1.2;
    setSongTimeUI(-1.2);
    hitNotesRef.current.clear();
    missedNotesRef.current.clear();
    autoPlayedNotesRef.current.clear();
    popupsRef.current = [];
    lastBeatRef.current = -999;
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    countsRef.current = { perfect: 0, great: 0, good: 0, miss: 0 };
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setCounts({ perfect: 0, great: 0, good: 0, miss: 0 });
    setFinished(false);
    setWaitingForNote(false);
  }, [stopAutoSounds]);

  useEffect(() => {
    resetPlayback();
    return () => {
      stopAutoSounds();
    };
  }, [song.id, resetPlayback, stopAutoSounds]);

  const pushPopup = useCallback((midi: number, text: string, color: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth || 800;
    const { keys } = computeKeyboardGeometry(
      width,
      settingsRef.current.keyboardRange
    );
    const k = keys.find((item) => item.midi === midi);
    const x = k ? k.x + k.w / 2 : width / 2;
    popupsRef.current.push({
      id: `${performance.now()}-${Math.random()}`,
      text,
      color,
      x,
      createdAt: performance.now(),
    });
  }, []);

  const handleNoteInput = useCallback(
    (type: 'noteOn' | 'noteOff', midi: number, velocity: number, fromPC = false) => {
      const s = settingsRef.current;
      if (type === 'noteOn') {
        pianoSynth.unlock();
        pressedKeysRef.current.add(midi);

        if (fromPC && (s.audioOut === 'synth' || s.audioOut === 'both')) {
          pianoSynth.noteOn(midi, velocity);
        }

        if (!isPlayingRef.current) return;

        // Evaluate hit
        const match = findMatchingNote(
          song.notes,
          hitNotesRef.current,
          midi,
          s.transpose,
          songTimeRef.current,
          s.bpmScale,
          s.latencyMs,
          s.handMode
        );

        if (match) {
          hitNotesRef.current.add(match.note.id);
          const pts = gradeToPoints(match.grade, comboRef.current);
          scoreRef.current += pts;
          comboRef.current += 1;
          maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
          countsRef.current[match.grade] += 1;

          setScore(scoreRef.current);
          setCombo(comboRef.current);
          setMaxCombo(maxComboRef.current);
          setCounts({ ...countsRef.current });

          const label =
            match.grade === 'perfect'
              ? 'PERFECT'
              : match.grade === 'great'
                ? 'GREAT'
                : 'GOOD';
          const color =
            match.grade === 'perfect'
              ? '#D4A359'
              : match.grade === 'great'
                ? '#58B37B'
                : '#4BA3A8';
          pushPopup(midi, label, color);
        }
      } else {
        pressedKeysRef.current.delete(midi);
        if (fromPC) {
          pianoSynth.noteOff(midi);
        }
      }
    },
    [song.notes, pushPopup]
  );

  // Subscribe to Web MIDI
  useEffect(() => {
    const unsubNote = midiService.onNote((type, midi, vel) => {
      handleNoteInput(type, midi, vel, false);
    });
    const unsubSustain = midiService.onSustain((pressed) => {
      sustainRef.current = pressed;
    });
    return () => {
      unsubNote();
      unsubSustain();
    };
  }, [handleNoteInput]);

  // PC Keyboard fallback
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => {
          const next = !p;
          isPlayingRef.current = next;
          if (!next) stopAutoSounds();
          return next;
        });
        return;
      }
      const midi = PC_KEY_TO_MIDI[e.key.toLowerCase()];
      if (midi !== undefined) {
        handleNoteInput('noteOn', midi, 0.8, true);
      }
    };
    const up = (e: KeyboardEvent) => {
      const midi = PC_KEY_TO_MIDI[e.key.toLowerCase()];
      if (midi !== undefined) {
        handleNoteInput('noteOff', midi, 0, true);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [handleNoteInput, stopAutoSounds]);

  // Main 60fps animation + playback loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const s = settingsRef.current;

      if (isPlayingRef.current) {
        // Check Wait Mode: any unhit active note at or before current songTime?
        let blockedByWait = false;
        if (s.waitMode) {
          for (const note of song.notes) {
            if (hitNotesRef.current.has(note.id)) continue;
            if (!isNoteActiveForPlayer(note, s.handMode)) continue;
            if (note.time <= songTimeRef.current) {
              // Check if user is currently holding the expected key
              if (pressedKeysRef.current.has(note.midi + s.transpose)) {
                hitNotesRef.current.add(note.id);
                countsRef.current.perfect += 1;
                comboRef.current += 1;
                maxComboRef.current = Math.max(
                  maxComboRef.current,
                  comboRef.current
                );
                scoreRef.current += gradeToPoints('perfect', comboRef.current);
                setScore(scoreRef.current);
                setCombo(comboRef.current);
                setCounts({ ...countsRef.current });
              } else {
                blockedByWait = true;
                break;
              }
            } else if (note.time > songTimeRef.current + 0.05) {
              break;
            }
          }
        }

        setWaitingForNote(blockedByWait);

        if (!blockedByWait) {
          songTimeRef.current += dt * s.bpmScale;
        }

        // A-B Loop check
        if (
          s.loopEnabled &&
          s.loopEnd > s.loopStart + 0.5 &&
          songTimeRef.current >= s.loopEnd
        ) {
          songTimeRef.current = s.loopStart;
          stopAutoSounds();
          // Allow notes in loop to be hit again
          for (const note of song.notes) {
            if (note.time >= s.loopStart - 0.1 && note.time <= s.loopEnd) {
              hitNotesRef.current.delete(note.id);
              missedNotesRef.current.delete(note.id);
              autoPlayedNotesRef.current.delete(note.id);
            }
          }
        }

        // Metronome
        if (s.metronome && !blockedByWait) {
          const secPerBeat = 60 / song.bpm;
          const beatIdx = Math.floor(songTimeRef.current / secPerBeat);
          if (beatIdx !== lastBeatRef.current && songTimeRef.current >= -secPerBeat * 4) {
            lastBeatRef.current = beatIdx;
            const beatsPerBar = song.timeSignature[0] || 4;
            const isDownbeat = ((beatIdx % beatsPerBar) + beatsPerBar) % beatsPerBar === 0;
            pianoSynth.playClick(isDownbeat);
          }
        }

        // Auto-play inactive hand (accompaniment)
        if (s.handMode !== 'both' && s.otherHandBehavior === 'play' && !blockedByWait) {
          for (const note of song.notes) {
            if (isNoteActiveForPlayer(note, s.handMode)) continue;
            if (autoPlayedNotesRef.current.has(note.id)) continue;
            if (note.time <= songTimeRef.current && note.time >= songTimeRef.current - 0.15) {
              autoPlayedNotesRef.current.add(note.id);
              const outMidi = note.midi + s.transpose;
              if (s.audioOut === 'midi' || s.audioOut === 'both') {
                midiService.sendNoteOn(outMidi, note.velocity);
              }
              if (s.audioOut === 'synth' || s.audioOut === 'both') {
                pianoSynth.noteOn(outMidi, note.velocity);
              }
              activeAutoOffRef.current.push({
                midi: outMidi,
                offAt: note.time + note.duration,
              });
            }
          }
        }

        // Release finished auto-played notes
        if (activeAutoOffRef.current.length > 0) {
          const remaining: Array<{ midi: number; offAt: number }> = [];
          for (const item of activeAutoOffRef.current) {
            if (songTimeRef.current >= item.offAt) {
              midiService.sendNoteOff(item.midi);
              pianoSynth.noteOff(item.midi);
            } else {
              remaining.push(item);
            }
          }
          activeAutoOffRef.current = remaining;
        }

        // Mark missed notes (when not in Wait Mode)
        if (!s.waitMode) {
          const missThreshold = songTimeRef.current - 0.18 * s.bpmScale;
          for (const note of song.notes) {
            if (note.time > missThreshold) break;
            if (
              isNoteActiveForPlayer(note, s.handMode) &&
              !hitNotesRef.current.has(note.id) &&
              !missedNotesRef.current.has(note.id)
            ) {
              missedNotesRef.current.add(note.id);
              countsRef.current.miss += 1;
              comboRef.current = 0;
              setCombo(0);
              setCounts({ ...countsRef.current });
            }
          }
        }

        // Check song completion
        if (!s.loopEnabled && songTimeRef.current >= songEndTime) {
          isPlayingRef.current = false;
          setIsPlaying(false);
          stopAutoSounds();
          setFinished(true);
          const acc = computeAccuracy(countsRef.current);
          onSaveScore({
            songId: song.id,
            accuracy: acc,
            score: scoreRef.current,
            maxCombo: maxComboRef.current,
            stars: computeStars(acc),
            date: new Date().toISOString(),
            handMode: s.handMode,
            bpmScale: s.bpmScale,
          });
        }
      }

      // Sync React UI ~15fps for lyrics & time display
      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.065) {
        uiSyncAccum = 0;
        setSongTimeUI(songTimeRef.current);
      }

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        if (
          canvas.width !== Math.floor(rect.width * dpr) ||
          canvas.height !== Math.floor(rect.height * dpr)
        ) {
          canvas.width = Math.floor(rect.width * dpr);
          canvas.height = Math.floor(rect.height * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderHighwayFrame(ctx, rect.width, rect.height, {
            song,
            songTime: songTimeRef.current,
            bpmScale: s.bpmScale,
            handMode: s.handMode,
            transpose: s.transpose,
            notation: s.notation,
            showFingers: s.showFingers,
            showNoteNames: s.showNoteNames,
            keyboardRange: s.keyboardRange,
            pressedKeys: pressedKeysRef.current,
            sustainPressed: sustainRef.current,
            hitNotes: hitNotesRef.current,
            missedNotes: missedNotesRef.current,
            loopEnabled: s.loopEnabled,
            loopStart: s.loopStart,
            loopEnd: s.loopEnd,
            popups: popupsRef.current,
          });
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [song, songEndTime, stopAutoSounds, onSaveScore]);

  const togglePlay = () => {
    pianoSynth.unlock();
    setIsPlaying((prev) => {
      const next = !prev;
      isPlayingRef.current = next;
      if (!next) stopAutoSounds();
      return next;
    });
  };

  // Current & next karaoke line
  const { currentLyric, nextLyric } = useMemo(() => {
    if (!song.lyrics.length) return { currentLyric: '', nextLyric: '' };
    let idx = -1;
    for (let i = 0; i < song.lyrics.length; i++) {
      if (song.lyrics[i].time <= songTimeUI + 0.1) idx = i;
      else break;
    }
    return {
      currentLyric: idx >= 0 ? song.lyrics[idx].text : '♪ ♪ ♪',
      nextLyric:
        idx + 1 < song.lyrics.length ? song.lyrics[idx + 1].text : '',
    };
  }, [song.lyrics, songTimeUI]);

  // Active chord / improv hint
  const activeChord = useMemo(() => {
    if (!song.chords?.length) return null;
    return (
      song.chords.find(
        (c) => songTimeUI >= c.time && songTimeUI < c.time + c.duration
      ) ?? song.chords[0]
    );
  }, [song.chords, songTimeUI]);

  const accuracy = computeAccuracy(counts);
  const effectiveBpm = Math.round(song.bpm * settings.bpmScale);

  return (
    <div className="player-layout">
      {/* Top HUD */}
      <div className="player-hud">
        <div className="controls-group">
          <button className="btn btn-sm" onClick={onBack}>
            <ArrowLeft size={14} />
            Biblioteca
          </button>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
              {song.title}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {song.artist} · Teclas PC: A-L para probar sin piano
            </div>
          </div>
        </div>

        <div className="hud-stats">
          <div>
            <span className="hud-stat-label">Puntos</span>
            <strong>{score}</strong>
          </div>
          <div>
            <span className="hud-stat-label">Combo</span>
            <strong style={{ color: 'var(--accent-right)' }}>{combo}x</strong>
          </div>
          <div>
            <span className="hud-stat-label">Precisión</span>
            <strong style={{ color: 'var(--accent-success)' }}>{accuracy}%</strong>
          </div>
        </div>
      </div>

      {/* Karaoke + Chord Hint Strip */}
      {(song.hasLyrics || activeChord) && (
        <div className="karaoke-strip">
          <div className="karaoke-lines">
            {song.hasLyrics ? (
              <>
                <div className="karaoke-current">{currentLyric}</div>
                {nextLyric && <div className="karaoke-next">{nextLyric}</div>}
              </>
            ) : (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                {song.description}
              </div>
            )}
          </div>

          {activeChord && (
            <div className="chord-hint-box">
              <div className="chord-name">{activeChord.name}</div>
              {activeChord.scaleHint && (
                <div className="chord-scale">{activeChord.scaleHint}</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Highway + 88-Key Piano Canvas */}
      <div className="canvas-wrap">
        <canvas ref={canvasRef} />
        {waitingForNote && (
          <div className="wait-banner">
            Modo Espera — Toca la tecla indicada para continuar
          </div>
        )}
      </div>

      {/* Studio Controls Bar */}
      <div className="controls-bar">
        <div className="controls-group">
          <button className="btn btn-primary" onClick={togglePlay}>
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            {isPlaying ? 'Pausar' : 'Tocar'}
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              isPlayingRef.current = false;
              setIsPlaying(false);
              resetPlayback();
            }}
            title="Reiniciar"
          >
            <RotateCcw size={14} />
          </button>

          <div className="bpm-control">
            <Gauge size={14} />
            <input
              type="range"
              min={0.25}
              max={1.5}
              step={0.05}
              value={settings.bpmScale}
              onChange={(e) =>
                onUpdateSettings({ bpmScale: Number(e.target.value) })
              }
            />
            <span className="mono" style={{ minWidth: 82 }}>
              {effectiveBpm} BPM ({Math.round(settings.bpmScale * 100)}%)
            </span>
          </div>
        </div>

        <div className="controls-group">
          {/* Hand Mode */}
          <div className="segmented" title="Mano a practicar">
            <button
              className={settings.handMode === 'left' ? 'active' : ''}
              onClick={() => onUpdateSettings({ handMode: 'left' })}
            >
              Izq
            </button>
            <button
              className={settings.handMode === 'both' ? 'active' : ''}
              onClick={() => onUpdateSettings({ handMode: 'both' })}
            >
              Ambas
            </button>
            <button
              className={settings.handMode === 'right' ? 'active' : ''}
              onClick={() => onUpdateSettings({ handMode: 'right' })}
            >
              Der
            </button>
          </div>

          <button
            className={`btn btn-sm btn-toggle ${settings.waitMode ? 'active' : ''}`}
            onClick={() => onUpdateSettings({ waitMode: !settings.waitMode })}
            title="La canción espera hasta que pulses la nota correcta"
          >
            Modo Espera
          </button>

          <button
            className={`btn btn-sm btn-toggle ${settings.metronome ? 'active' : ''}`}
            onClick={() => onUpdateSettings({ metronome: !settings.metronome })}
          >
            Metrónomo
          </button>

          <button
            className={`btn btn-sm btn-toggle ${settings.showFingers ? 'active' : ''}`}
            onClick={() =>
              onUpdateSettings({ showFingers: !settings.showFingers })
            }
          >
            Dedos 1-5
          </button>

          <button
            className={`btn btn-sm btn-toggle ${settings.showNoteNames ? 'active' : ''}`}
            onClick={() =>
              onUpdateSettings({ showNoteNames: !settings.showNoteNames })
            }
          >
            Notas
          </button>

          {/* Transpose for karaoke */}
          <div className="bpm-control" title="Transponer tono para cantar">
            <span>Tono:</span>
            <button
              className="btn btn-sm"
              style={{ padding: '2px 6px' }}
              onClick={() =>
                onUpdateSettings({
                  transpose: Math.max(-12, settings.transpose - 1),
                })
              }
            >
              -
            </button>
            <span className="mono" style={{ minWidth: 28, textAlign: 'center' }}>
              {settings.transpose > 0
                ? `+${settings.transpose}`
                : settings.transpose}
            </span>
            <button
              className="btn btn-sm"
              style={{ padding: '2px 6px' }}
              onClick={() =>
                onUpdateSettings({
                  transpose: Math.min(12, settings.transpose + 1),
                })
              }
            >
              +
            </button>
          </div>

          {/* A-B Loop */}
          <button
            className={`btn btn-sm btn-toggle-left ${settings.loopEnabled ? 'active' : ''}`}
            onClick={() => {
              if (!settings.loopEnabled) {
                const start = Math.max(0, songTimeRef.current);
                onUpdateSettings({
                  loopEnabled: true,
                  loopStart: start,
                  loopEnd: Math.min(songEndTime, start + 8),
                });
              } else {
                onUpdateSettings({ loopEnabled: false });
              }
            }}
            title="Activar/desactivar bucle A-B de 8 segundos desde aquí"
          >
            <Repeat size={13} />
            Bucle A-B
          </button>

          {/* Audio Out */}
          <label className="bpm-control" title="Salida de acompañamiento">
            <Volume2 size={13} />
            <select
              value={settings.audioOut}
              onChange={(e) =>
                onUpdateSettings({
                  audioOut: e.target.value as PlaySettings['audioOut'],
                })
              }
              style={{
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontSize: '0.78rem',
              }}
            >
              <option value="both" style={{ background: '#17191e' }}>
                Privia + Synth
              </option>
              <option value="midi" style={{ background: '#17191e' }}>
                Solo Privia MIDI
              </option>
              <option value="synth" style={{ background: '#17191e' }}>
                Solo Synth Web
              </option>
              <option value="none" style={{ background: '#17191e' }}>
                Silencio
              </option>
            </select>
          </label>
        </div>
      </div>

      {/* Results Modal */}
      {finished && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440, textAlign: 'center' }}>
            <h3 style={{ marginTop: 0 }}>¡Pieza completada!</h3>
            <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
              {song.title}
            </p>
            <div
              className="stars"
              style={{ fontSize: '2rem', margin: '12px 0' }}
            >
              {'★'.repeat(computeStars(accuracy))}
              {'☆'.repeat(5 - computeStars(accuracy))}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                margin: '16px 0',
                padding: 12,
                background: 'var(--bg-app)',
                borderRadius: 10,
              }}
            >
              <div>
                <span className="hud-stat-label">Precisión</span>
                <strong className="mono">{accuracy}%</strong>
              </div>
              <div>
                <span className="hud-stat-label">Puntos</span>
                <strong className="mono">{score}</strong>
              </div>
              <div>
                <span className="hud-stat-label">Combo Máx</span>
                <strong className="mono">{maxCombo}x</strong>
              </div>
            </div>
            <div
              style={{
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
                marginBottom: 18,
              }}
            >
              Perfect: {counts.perfect} · Great: {counts.great} · Good:{' '}
              {counts.good} · Miss: {counts.miss}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn" onClick={onBack}>
                Volver a Biblioteca
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  resetPlayback();
                  isPlayingRef.current = true;
                  setIsPlaying(true);
                }}
              >
                <RotateCcw size={15} />
                Repetir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
