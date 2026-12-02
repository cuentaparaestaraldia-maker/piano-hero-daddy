import { FileAudio, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { parseLrc } from '../song/lrcParser';
import {
  buildSongFromMidiPreview,
  inspectMidiBuffer,
  type ParsedMidiPreview,
} from '../song/midiParser';
import type { Hand, Song, SongStyle } from '../types/music';

interface ImporterModalProps {
  onClose: () => void;
  onImportSong: (song: Song) => void;
}

export function ImporterModal({ onClose, onImportSong }: ImporterModalProps) {
  const [preview, setPreview] = useState<ParsedMidiPreview | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [style, setStyle] = useState<SongStyle>('rock80s');
  const [difficulty, setDifficulty] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [trackHands, setTrackHands] = useState<
    Record<number, Hand | 'ignore'>
  >({});
  const [autoSplit, setAutoSplit] = useState(false);
  const [splitMidiPoint, setSplitMidiPoint] = useState(60); // C4
  const [lrcText, setLrcText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = inspectMidiBuffer(buffer, file.name);
      if (parsed.tracks.length === 0) {
        setError('El archivo MIDI no contiene pistas con notas.');
        return;
      }
      setPreview(parsed);
      setTitle(parsed.title);
      setArtist('Importada');
      const map: Record<number, Hand | 'ignore'> = {};
      parsed.tracks.forEach((t) => {
        map[t.index] = t.suggestedHand;
      });
      setTrackHands(map);
      setAutoSplit(parsed.tracks.length === 1);
    } catch (e) {
      setError(
        e instanceof Error
          ? `No se pudo leer el MIDI: ${e.message}`
          : 'Error al leer el archivo.'
      );
    }
  };

  const handleSave = () => {
    if (!preview) return;
    const lrcParsed = lrcText.trim() ? parseLrc(lrcText) : undefined;
    const song = buildSongFromMidiPreview(preview, {
      id: `imported-${Date.now()}`,
      title,
      artist,
      style,
      difficulty,
      trackHands,
      autoSplitSingleTrack: autoSplit,
      splitMidiPoint,
      lyricsOverride: lrcParsed && lrcParsed.length > 0 ? lrcParsed : undefined,
    });
    onImportSong(song);
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h3>Importar archivo .mid o .kar</h3>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {!preview ? (
          <div>
            <label
              className="dropzone"
              style={{ display: 'block' }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) void handleFile(f);
              }}
            >
              <Upload size={28} style={{ color: 'var(--accent-right)', marginBottom: 8 }} />
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                Arrastra un archivo .mid o .kar aquí, o haz clic para elegir
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Los archivos .kar extraen automáticamente la letra karaoke.
              </div>
              <input
                type="file"
                accept=".mid,.midi,.kar"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                }}
              />
            </label>
            {error && (
              <p style={{ color: 'var(--accent-danger)', fontSize: '0.85rem' }}>
                {error}
              </p>
            )}
          </div>
        ) : (
          <div className="form-grid">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                background: 'var(--bg-app)',
                borderRadius: 8,
                fontSize: '0.82rem',
              }}
            >
              <FileAudio size={16} style={{ color: 'var(--accent-right)' }} />
              <span>
                {preview.tracks.length} pistas · {preview.bpm} BPM ·{' '}
                {preview.lyrics.length > 0
                  ? `${preview.lyrics.length} eventos de letra detectados`
                  : 'Sin letra integrada'}
              </span>
            </div>

            <div className="form-row">
              <label>Título</label>
              <input
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="form-row">
                <label>Artista</label>
                <input
                  className="form-input"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                />
              </div>
              <div className="form-row">
                <label>Estilo</label>
                <select
                  className="form-select"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as SongStyle)}
                >
                  <option value="rock80s">Rock / Pop 80s</option>
                  <option value="jazz">Jazz / Blues</option>
                  <option value="clasica">Clásica</option>
                  <option value="beyer">Beyer / Técnica</option>
                  <option value="acordes">Acordes</option>
                  <option value="improvisacion">Improvisación</option>
                  <option value="tradicional">Tradicional</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <label>Dificultad (1 a 5)</label>
              <select
                className="form-select"
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                }
              >
                <option value={1}>1 ★ — Muy fácil</option>
                <option value={2}>2 ★★ — Fácil</option>
                <option value={3}>3 ★★★ — Intermedio</option>
                <option value={4}>4 ★★★★ — Avanzado</option>
                <option value={5}>5 ★★★★★ — Experto</option>
              </select>
            </div>

            <div className="form-row">
              <label>Asignación de pistas y manos</label>
              <div style={{ display: 'grid', gap: 6 }}>
                {preview.tracks.map((t) => (
                  <div
                    key={t.index}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      background: 'var(--bg-app)',
                      borderRadius: 8,
                      fontSize: '0.82rem',
                    }}
                  >
                    <span>
                      {t.name} ({t.noteCount} notas)
                    </span>
                    <select
                      className="form-select"
                      style={{ width: 'auto', padding: '4px 8px' }}
                      value={trackHands[t.index] ?? t.suggestedHand}
                      onChange={(e) =>
                        setTrackHands((prev) => ({
                          ...prev,
                          [t.index]: e.target.value as Hand | 'ignore',
                        }))
                      }
                    >
                      <option value="right">Mano Derecha</option>
                      <option value="left">Mano Izquierda</option>
                      <option value="ignore">Ignorar pista</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={autoSplit}
                onChange={(e) => setAutoSplit(e.target.checked)}
              />
              Separar automáticamente por punto de corte (MIDI {splitMidiPoint}{' '}
              = Do4)
            </label>

            {autoSplit && (
              <div className="form-row">
                <label>Punto de corte (MIDI 48=Do3, 60=Do4, 72=Do5)</label>
                <input
                  className="form-input"
                  type="number"
                  min={36}
                  max={84}
                  value={splitMidiPoint}
                  onChange={(e) => setSplitMidiPoint(Number(e.target.value))}
                />
              </div>
            )}

            <div className="form-row">
              <label>Letra LRC opcional (sobreescribe la del archivo)</label>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="[00:05.00]Primera línea de la canción&#10;[00:10.50]Segunda línea..."
                value={lrcText}
                onChange={(e) => setLrcText(e.target.value)}
              />
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
                marginTop: 6,
              }}
            >
              <button className="btn" onClick={() => setPreview(null)}>
                Elegir otro archivo
              </button>
              <button className="btn btn-primary" onClick={handleSave}>
                Guardar en Biblioteca
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
