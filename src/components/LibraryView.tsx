import { Music2, Mic2, Plus, Trash2, Play, Download, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { STYLE_LABELS } from '../music/noteNames';
import type { ScoreRecord, Song, SongStyle } from '../types/music';

interface LibraryViewProps {
  songs: Song[];
  scores: Record<string, ScoreRecord>;
  onSelectSong: (song: Song) => void;
  onOpenImporter: () => void;
  onDeleteSong: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

const STYLE_FILTERS: Array<{ id: 'all' | SongStyle; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'beyer', label: 'Beyer Op. 101' },
  { id: 'acordes', label: 'Acordes' },
  { id: 'improvisacion', label: 'Improvisación' },
  { id: 'clasica', label: 'Clásica' },
  { id: 'jazz', label: 'Jazz / Blues' },
  { id: 'rock80s', label: 'Rock / Pop 80s' },
  { id: 'tradicional', label: 'Tradicional' },
];

export function LibraryView({
  songs,
  scores,
  onSelectSong,
  onOpenImporter,
  onDeleteSong,
  onExportBackup,
  onImportBackup,
}: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [styleFilter, setStyleFilter] = useState<'all' | SongStyle>('all');
  const [onlyLyrics, setOnlyLyrics] = useState(false);
  const [difficultyFilter, setDifficultyFilter] = useState<number>(0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return songs.filter((s) => {
      if (styleFilter !== 'all' && s.style !== styleFilter) return false;
      if (onlyLyrics && !s.hasLyrics) return false;
      if (difficultyFilter > 0 && s.difficulty !== difficultyFilter)
        return false;
      if (
        q &&
        !s.title.toLowerCase().includes(q) &&
        !s.artist.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [songs, search, styleFilter, onlyLyrics, difficultyFilter]);

  return (
    <main className="library-container">
      <div className="library-header">
        <div>
          <h2>Biblioteca de Estudio y Repertorio</h2>
          <p>
            Ejercicios Beyer, progresiones para improvisar, clásica y tus
            archivos .mid / .kar con karaoke.
          </p>
        </div>
        <div className="controls-group">
          <button className="btn btn-sm" onClick={onExportBackup} title="Exportar biblioteca">
            <Download size={14} />
            Backup
          </button>
          <label className="btn btn-sm" style={{ cursor: 'pointer' }} title="Restaurar backup .zip">
            <Upload size={14} />
            Restaurar
            <input
              type="file"
              accept=".zip"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
          </label>
          <button className="btn btn-primary" onClick={onOpenImporter}>
            <Plus size={16} />
            Importar .mid / .kar
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <input
          className="search-input"
          type="text"
          placeholder="Buscar por título o artista..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          className="form-select"
          style={{ width: 'auto' }}
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(Number(e.target.value))}
          aria-label="Filtrar por dificultad"
        >
          <option value={0}>Todas las dificultades</option>
          <option value={1}>Nivel 1 ★</option>
          <option value={2}>Nivel 2 ★★</option>
          <option value={3}>Nivel 3 ★★★</option>
          <option value={4}>Nivel 4 ★★★★</option>
          <option value={5}>Nivel 5 ★★★★★</option>
        </select>

        <button
          className={`btn btn-sm btn-toggle ${onlyLyrics ? 'active' : ''}`}
          onClick={() => setOnlyLyrics((v) => !v)}
        >
          <Mic2 size={14} />
          Con Karaoke
        </button>
      </div>

      <div className="style-chips" style={{ marginBottom: 20 }}>
        {STYLE_FILTERS.map((f) => (
          <button
            key={f.id}
            className={`chip ${styleFilter === f.id ? 'active' : ''}`}
            onClick={() => setStyleFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div
          style={{
            padding: 40,
            textAlign: 'center',
            background: 'var(--bg-surface)',
            borderRadius: 12,
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <Music2 size={32} style={{ opacity: 0.5, marginBottom: 8 }} />
          <p style={{ margin: 0 }}>
            No hay canciones con estos filtros. Prueba a importar un archivo
            .mid o .kar.
          </p>
        </div>
      ) : (
        <div className="song-grid">
          {filtered.map((song) => {
            const best = scores[song.id];
            return (
              <article key={song.id} className="song-card">
                <div>
                  <div className="song-card-top">
                    <span className="song-badge">
                      {STYLE_LABELS[song.style] || song.style}
                    </span>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {song.hasLyrics && (
                        <span
                          className="song-badge"
                          style={{
                            color: 'var(--accent-right)',
                            background: 'rgba(212,163,89,0.14)',
                          }}
                        >
                          Karaoke
                        </span>
                      )}
                      {song.source === 'imported' && (
                        <button
                          className="btn btn-sm"
                          style={{ padding: '3px 6px' }}
                          onClick={() => onDeleteSong(song.id)}
                          title="Eliminar canción importada"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="song-title">{song.title}</h3>
                  <div className="song-artist">{song.artist}</div>
                  {song.description && (
                    <p className="song-desc" style={{ marginTop: 8 }}>
                      {song.description}
                    </p>
                  )}
                </div>

                <div className="song-meta">
                  <div>
                    <span className="stars">
                      {'★'.repeat(song.difficulty)}
                      {'☆'.repeat(5 - song.difficulty)}
                    </span>
                    <span className="mono" style={{ marginLeft: 8 }}>
                      {song.bpm} BPM
                    </span>
                    {best && (
                      <span
                        className="mono"
                        style={{ marginLeft: 8, color: 'var(--accent-success)' }}
                      >
                        {best.accuracy}%
                      </span>
                    )}
                  </div>

                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => onSelectSong(song)}
                  >
                    <Play size={13} />
                    Tocar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
