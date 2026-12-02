class PianoSynth {
  private ctx: AudioContext | null = null;
  private activeVoices = new Map<
    number,
    { osc1: OscillatorNode; osc2: OscillatorNode; gain: GainNode }
  >();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  public noteOn(midi: number, velocity = 0.75): void {
    const ctx = this.ensureContext();
    this.noteOff(midi);

    const now = ctx.currentTime;
    const freq = this.midiToFreq(midi);

    const gain = ctx.createGain();
    const peak = Math.max(0.05, Math.min(0.4, velocity * 0.35));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(peak * 0.45, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);

    // Warm piano-like blend: triangle fundamental + quiet 2nd harmonic sine
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(7500, freq * 6), now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(400, freq * 2.2),
      now + 0.8
    );

    osc1.connect(filter);
    osc2.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);

    this.activeVoices.set(midi, { osc1, osc2, gain });
  }

  public noteOff(midi: number): void {
    const voice = this.activeVoices.get(midi);
    if (!voice || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(
        Math.max(0.0001, voice.gain.gain.value),
        now
      );
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      voice.osc1.stop(now + 0.14);
      voice.osc2.stop(now + 0.14);
    } catch {
      // ignore already stopped
    }
    this.activeVoices.delete(midi);
  }

  public stopAll(): void {
    for (const midi of Array.from(this.activeVoices.keys())) {
      this.noteOff(midi);
    }
  }

  public playClick(accent = false): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1200 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 600 : 440, now + 0.04);

    gain.gain.setValueAtTime(accent ? 0.25 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export const pianoSynth = new PianoSynth();
