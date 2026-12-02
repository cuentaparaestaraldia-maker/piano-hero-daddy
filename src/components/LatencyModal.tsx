import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { pianoSynth } from '../audio/synth';
import { midiService } from '../midi/midiService';
import type { MidiDeviceInfo, PlaySettings } from '../types/music';

interface LatencyModalProps {
  inputs: MidiDeviceInfo[];
  outputs: MidiDeviceInfo[];
  selectedInputId: string | null;
  selectedOutputId: string | null;
  settings: PlaySettings;
  onUpdateSettings: (patch: Partial<PlaySettings>) => void;
  onClose: () => void;
}

export function LatencyModal({
  inputs,
  outputs,
  selectedInputId,
  selectedOutputId,
  settings,
  onUpdateSettings,
  onClose,
}: LatencyModalProps) {
  const [calibrating, setCalibrating] = useState(false);
  const [offsets, setOffsets] = useState<number[]>([]);
  const lastBeatTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!calibrating) return;
    pianoSynth.unlock();
    const intervalMs = 600; // 100 BPM
    lastBeatTimeRef.current = performance.now();
    pianoSynth.playClick(true);

    const id = window.setInterval(() => {
      lastBeatTimeRef.current = performance.now();
      pianoSynth.playClick(false);
    }, intervalMs);

    const recordTap = () => {
      const now = performance.now();
      const diffFromLast = now - lastBeatTimeRef.current;
      const diffToNext = diffFromLast - intervalMs;
      const signed =
        Math.abs(diffFromLast) < Math.abs(diffToNext)
          ? diffFromLast
          : diffToNext;
      setOffsets((prev) => [...prev.slice(-7), Math.round(signed)]);
    };

    const unsubMidi = midiService.onNote((type) => {
      if (type === 'noteOn') recordTap();
    });
    const onKey = (e: KeyboardEvent) => {
      if (!e.repeat) recordTap();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      clearInterval(id);
      unsubMidi();
      window.removeEventListener('keydown', onKey);
    };
  }, [calibrating]);

  const avgOffset =
    offsets.length > 0
      ? Math.round(offsets.reduce((a, b) => a + b, 0) / offsets.length)
      : null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 500 }}>
        <div className="modal-header">
          <h3>Configuración MIDI y Latencia</h3>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="form-grid">
          <div className="form-row">
            <label>Entrada MIDI (Tu Casio Privia PX-130)</label>
            <select
              className="form-select"
              value={selectedInputId ?? ''}
              onChange={(e) => midiService.selectInput(e.target.value || null)}
            >
              {inputs.length === 0 ? (
                <option value="">Ningún teclado MIDI detectado</option>
              ) : (
                inputs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="form-row">
            <label>Salida MIDI (para que la app suene en el Privia)</label>
            <select
              className="form-select"
              value={selectedOutputId ?? ''}
              onChange={(e) => midiService.selectOutput(e.target.value || null)}
            >
              {outputs.length === 0 ? (
                <option value="">Ninguna salida MIDI detectada</option>
              ) : (
                outputs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="form-row">
            <label>Rango de teclas en pantalla</label>
            <select
              className="form-select"
              value={settings.keyboardRange}
              onChange={(e) =>
                onUpdateSettings({
                  keyboardRange: e.target.value as '88' | '61',
                })
              }
            >
              <option value="88">88 teclas completas (Privia PX-130)</option>
              <option value="61">61 teclas (vista ampliada)</option>
            </select>
          </div>

          <div className="form-row">
            <label>Compensación de latencia: {settings.latencyMs} ms</label>
            <input
              type="range"
              min={-150}
              max={150}
              step={5}
              value={settings.latencyMs}
              onChange={(e) =>
                onUpdateSettings({ latencyMs: Number(e.target.value) })
              }
              style={{ accentColor: 'var(--accent-right)' }}
            />
          </div>

          <div
            style={{
              padding: 12,
              background: 'var(--bg-app)',
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.84rem', marginBottom: 8 }}>
              <strong>Test de latencia:</strong> Pulsa una tecla de tu Privia
              (o del ordenador) al ritmo del clic.
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button
                className={`btn btn-sm ${calibrating ? 'btn-primary' : ''}`}
                onClick={() => {
                  setOffsets([]);
                  setCalibrating((c) => !c);
                }}
              >
                {calibrating ? 'Detener test' : 'Iniciar test'}
              </button>
              {avgOffset !== null && (
                <button
                  className="btn btn-sm"
                  onClick={() => onUpdateSettings({ latencyMs: avgOffset })}
                >
                  Aplicar {avgOffset} ms
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
