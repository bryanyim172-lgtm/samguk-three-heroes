type Cue = 'swing' | 'hit' | 'skill' | 'dodge' | 'hurt' | 'victory';

const presets: Record<Cue, { wave: OscillatorType; start: number; end: number; duration: number; volume: number }> = {
  swing: { wave: 'triangle', start: 420, end: 150, duration: 0.13, volume: 0.055 },
  hit: { wave: 'square', start: 125, end: 52, duration: 0.105, volume: 0.075 },
  skill: { wave: 'sine', start: 240, end: 720, duration: 0.32, volume: 0.075 },
  dodge: { wave: 'triangle', start: 680, end: 230, duration: 0.17, volume: 0.045 },
  hurt: { wave: 'sawtooth', start: 170, end: 68, duration: 0.24, volume: 0.06 },
  victory: { wave: 'sine', start: 440, end: 660, duration: 0.48, volume: 0.07 },
};

export class CombatAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;

  play(cue: Cue): void {
    if (typeof window === 'undefined' || !window.AudioContext) return;
    try {
      this.context ??= new AudioContext();
      const context = this.context;
      if (context.state === 'suspended') void context.resume();
      this.master ??= context.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(context.destination);

      const preset = presets[cue];
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const now = context.currentTime;
      oscillator.type = preset.wave;
      oscillator.frequency.setValueAtTime(preset.start, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, preset.end), now + preset.duration);
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(preset.volume, now + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + preset.duration);
      oscillator.connect(envelope);
      envelope.connect(this.master);
      oscillator.start(now);
      oscillator.stop(now + preset.duration + 0.015);

      if (cue === 'victory') {
        const harmony = context.createOscillator();
        const harmonyGain = context.createGain();
        harmony.type = 'sine';
        harmony.frequency.setValueAtTime(554.37, now + 0.08);
        harmonyGain.gain.setValueAtTime(0.0001, now);
        harmonyGain.gain.exponentialRampToValueAtTime(0.035, now + 0.1);
        harmonyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
        harmony.connect(harmonyGain);
        harmonyGain.connect(this.master);
        harmony.start(now + 0.08);
        harmony.stop(now + 0.54);
      }
    } catch {
      // Audio is optional; gameplay must continue if the browser blocks sound.
    }
  }
}
