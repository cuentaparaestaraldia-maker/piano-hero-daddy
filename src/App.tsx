import JSZip from 'jszip';
import { Piano, Sliders } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ImporterModal } from './components/ImporterModal';
import { LatencyModal } from './components/LatencyModal';
import { LibraryView } from './components/LibraryView';
import { PlayerView } from './components/PlayerView';
import { BUILTIN_SONGS } from './data/builtinSongs';
import { midiService } from './midi/midiService';
import {
  DEFAULT_SETTINGS,
  deleteImportedSong,
  loadImportedSongs,
  loadScores,
  loadSettings,
  saveBestScore,
  saveImportedSong,
  saveSettings,
} from './store/db';
import type {
  MidiDeviceInfo,
  PlaySettings,
  ScoreRecord,
  Song,
} from './types/music';

export function App() {
  const [importedSongs, setImportedSongs] = useState<Song[]>([]);
  const [scores, setScores] = useState<Record<string, ScoreRecord>>({});
  const [settings, setSettings] = useState<PlaySettings>(DEFAULT_SETTINGS);
  const [activeSong, setActiveSong] = useState<Song | null>(null);
  const [showImporter, setShowImporter] = useState(false);
  const [showMidiModal, setShowMidiModal] = useState(false);

  const [inputs, setInputs] = useState<MidiDeviceInfo[]>([]);
  const [outputs, setOutputs] = useState<MidiDeviceInfo[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string | null>(null);
  const [selectedOutputId, setSelectedOutputId] = useState<string | null>(null);

  useEffect(() => {
    void loadImportedSongs().then(setImportedSongs);
    void loadScores().then(setScores);
    void loadSettings().then(setSettings);

    const unsub = midiService.onDevices((ins, outs, inId, outId) => {
      setInputs(ins);
      setOutputs(outs);
      setSelectedInputId(inId);
      setSelectedOutputId(outId);
    });
    void midiService.init();

    return unsub;
  }, []);

  const updateSettings = useCallback((patch: Partial<PlaySettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const allSongs = useMemo(
    () => [...importedSongs, ...BUILTIN_SONGS],
    [importedSongs]
  );

  const handleImportSong = useCallback(async (song: Song) => {
    await saveImportedSong(song);
    setImportedSongs((prev) => [song, ...prev]);
  }, []);

  const handleDeleteSong = useCallback(async (id: string) => {
    await deleteImportedSong(id);
    setImportedSongs((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleSaveScore = useCallback(async (record: ScoreRecord) => {
    await saveBestScore(record);
    setScores((prev) => {
      const existing = prev[record.songId];
      if (!existing || record.score > existing.score) {
        return { ...prev, [record.songId]: record };
      }
      return prev;
    });
  }, []);

  const handleExportBackup = async () => {
    const zip = new JSZip();
    zip.file(
      'backup.json',
      JSON.stringify({ importedSongs, scores, settings }, null, 2)
    );
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `piano-hero-backup-${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const zip = await JSZip.loadAsync(file);
      const jsonFile = zip.file('backup.json');
      if (!jsonFile) return;
      const text = await jsonFile.async('string');
      const data = JSON.parse(text) as {
        importedSongs?: Song[];
        scores?: Record<string, ScoreRecord>;
      };
      if (Array.isArray(data.importedSongs)) {
        for (const s of data.importedSongs) {
          await saveImportedSong(s);
        }
        setImportedSongs(await loadImportedSongs());
      }
      if (data.scores) {
        for (const rec of Object.values(data.scores)) {
          await saveBestScore(rec);
        }
        setScores(await loadScores());
      }
    } catch {
      // ignore invalid zip
    }
  };

  const selectedInput = inputs.find((d) => d.id === selectedInputId);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Piano size={18} />
          </div>
          <div>
            <h1>Piano Hero Daddy</h1>
            <div className="brand-sub">Estudio MIDI · Casio Privia PX-130</div>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="segmented" title="Notación de notas">
            <button
              className={settings.notation === 'solfege' ? 'active' : ''}
              onClick={() => updateSettings({ notation: 'solfege' })}
            >
              Do-Re-Mi
            </button>
            <button
              className={settings.notation === 'cde' ? 'active' : ''}
              onClick={() => updateSettings({ notation: 'cde' })}
            >
              C-D-E
            </button>
          </div>

          <button
            className="midi-pill"
            onClick={() => setShowMidiModal(true)}
            title="Configurar dispositivo MIDI y latencia"
          >
            <span
              className={`midi-dot ${selectedInput ? 'connected' : ''}`}
            />
            <span>
              {selectedInput
                ? selectedInput.name
                : 'Sin MIDI (Modo teclado PC)'}
            </span>
            <Sliders size={13} />
          </button>
        </div>
      </header>

      {activeSong ? (
        <PlayerView
          song={activeSong}
          settings={settings}
          onUpdateSettings={updateSettings}
          onBack={() => setActiveSong(null)}
          onSaveScore={handleSaveScore}
        />
      ) : (
        <LibraryView
          songs={allSongs}
          scores={scores}
          onSelectSong={setActiveSong}
          onOpenImporter={() => setShowImporter(true)}
          onDeleteSong={handleDeleteSong}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
        />
      )}

      {showImporter && (
        <ImporterModal
          onClose={() => setShowImporter(false)}
          onImportSong={handleImportSong}
        />
      )}

      {showMidiModal && (
        <LatencyModal
          inputs={inputs}
          outputs={outputs}
          selectedInputId={selectedInputId}
          selectedOutputId={selectedOutputId}
          settings={settings}
          onUpdateSettings={updateSettings}
          onClose={() => setShowMidiModal(false)}
        />
      )}
    </div>
  );
}

export default App;
