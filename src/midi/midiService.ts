import type { MidiDeviceInfo } from '../types/music';

export type MidiNoteCallback = (
  type: 'noteOn' | 'noteOff',
  midi: number,
  velocity: number,
  timestamp: number
) => void;

export type MidiSustainCallback = (pressed: boolean) => void;
export type MidiDevicesCallback = (
  inputs: MidiDeviceInfo[],
  outputs: MidiDeviceInfo[],
  selectedInputId: string | null,
  selectedOutputId: string | null
) => void;

function isPriviaOrCasio(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes('casio') ||
    lower.includes('privia') ||
    lower.includes('px-130') ||
    lower.includes('px130')
  );
}

class MidiService {
  private access: MIDIAccess | null = null;
  private selectedInputId: string | null = null;
  private selectedOutputId: string | null = null;
  private noteListeners = new Set<MidiNoteCallback>();
  private sustainListeners = new Set<MidiSustainCallback>();
  private deviceListeners = new Set<MidiDevicesCallback>();

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
  }

  public async init(): Promise<{ supported: boolean; error?: string }> {
    if (!this.isSupported()) {
      return {
        supported: false,
        error:
          'Este navegador no soporta Web MIDI API. Usa Chrome o Edge para conectar tu Casio Privia.',
      };
    }

    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.access.onstatechange = () => {
        this.refreshDevices();
      };
      this.refreshDevices();
      return { supported: true };
    } catch (err) {
      return {
        supported: false,
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo acceder al puerto MIDI.',
      };
    }
  }

  private refreshDevices(): void {
    if (!this.access) return;

    const inputs: MidiDeviceInfo[] = [];
    this.access.inputs.forEach((input) => {
      inputs.push({
        id: input.id,
        name: input.name || 'Dispositivo MIDI',
        manufacturer: input.manufacturer || '',
        state: input.state,
      });
    });

    const outputs: MidiDeviceInfo[] = [];
    this.access.outputs.forEach((output) => {
      outputs.push({
        id: output.id,
        name: output.name || 'Salida MIDI',
        manufacturer: output.manufacturer || '',
        state: output.state,
      });
    });

    // Auto-select Casio Privia if available, or first connected device
    if (
      !this.selectedInputId ||
      !inputs.some((d) => d.id === this.selectedInputId)
    ) {
      const casio = inputs.find((d) => isPriviaOrCasio(d.name));
      this.selectedInputId = casio?.id ?? inputs[0]?.id ?? null;
    }

    if (
      !this.selectedOutputId ||
      !outputs.some((d) => d.id === this.selectedOutputId)
    ) {
      const casioOut = outputs.find((d) => isPriviaOrCasio(d.name));
      this.selectedOutputId = casioOut?.id ?? outputs[0]?.id ?? null;
    }

    this.bindInputListeners();
    this.notifyDevices(inputs, outputs);
  }

  private bindInputListeners(): void {
    if (!this.access) return;
    this.access.inputs.forEach((input) => {
      if (input.id === this.selectedInputId) {
        input.onmidimessage = (event) => this.handleMidiMessage(event);
      } else {
        input.onmidimessage = null;
      }
    });
  }

  private handleMidiMessage(event: MIDIMessageEvent): void {
    const data = event.data;
    if (!data || data.length < 2) return;

    const status = data[0] & 0xf0;
    const data1 = data[1];
    const data2 = data.length > 2 ? data[2] : 0;
    const ts = performance.now();

    if (status === 0x90 && data2 > 0) {
      this.emitNote('noteOn', data1, data2 / 127, ts);
    } else if (status === 0x80 || (status === 0x90 && data2 === 0)) {
      this.emitNote('noteOff', data1, 0, ts);
    } else if (status === 0xb0 && data1 === 64) {
      // Sustain pedal CC64
      const pressed = data2 >= 64;
      this.sustainListeners.forEach((cb) => cb(pressed));
    }
  }

  private emitNote(
    type: 'noteOn' | 'noteOff',
    midi: number,
    velocity: number,
    timestamp: number
  ): void {
    this.noteListeners.forEach((cb) => cb(type, midi, velocity, timestamp));
  }

  public selectInput(id: string | null): void {
    this.selectedInputId = id;
    this.bindInputListeners();
    this.refreshDevices();
  }

  public selectOutput(id: string | null): void {
    this.selectedOutputId = id;
    this.refreshDevices();
  }

  public sendNoteOn(midi: number, velocity = 0.75, channel = 0): void {
    if (!this.access || !this.selectedOutputId) return;
    const out = this.access.outputs.get(this.selectedOutputId);
    if (!out) return;
    const vel = Math.max(1, Math.min(127, Math.round(velocity * 127)));
    out.send([0x90 | (channel & 0x0f), midi & 0x7f, vel]);
  }

  public sendNoteOff(midi: number, channel = 0): void {
    if (!this.access || !this.selectedOutputId) return;
    const out = this.access.outputs.get(this.selectedOutputId);
    if (!out) return;
    out.send([0x80 | (channel & 0x0f), midi & 0x7f, 0]);
  }

  public sendAllNotesOff(): void {
    if (!this.access || !this.selectedOutputId) return;
    const out = this.access.outputs.get(this.selectedOutputId);
    if (!out) return;
    for (let ch = 0; ch < 16; ch++) {
      out.send([0xb0 | ch, 123, 0]);
    }
  }

  public onNote(cb: MidiNoteCallback): () => void {
    this.noteListeners.add(cb);
    return () => this.noteListeners.delete(cb);
  }

  public onSustain(cb: MidiSustainCallback): () => void {
    this.sustainListeners.add(cb);
    return () => this.sustainListeners.delete(cb);
  }

  public onDevices(cb: MidiDevicesCallback): () => void {
    this.deviceListeners.add(cb);
    if (this.access) this.refreshDevices();
    return () => this.deviceListeners.delete(cb);
  }

  private notifyDevices(
    inputs: MidiDeviceInfo[],
    outputs: MidiDeviceInfo[]
  ): void {
    this.deviceListeners.forEach((cb) =>
      cb(inputs, outputs, this.selectedInputId, this.selectedOutputId)
    );
  }
}

export const midiService = new MidiService();
