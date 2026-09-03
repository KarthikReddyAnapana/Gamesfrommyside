type SoundName =
  | 'pop'
  | 'whack'
  | 'golden'
  | 'bomb'
  | 'combo'
  | 'countdown'
  | 'start'
  | 'gameover'
  | 'miss';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  play(name: SoundName) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    switch (name) {
      case 'pop':
        this.tone(ctx, gain, 420, 680, 0.06, now, 0.08);
        break;
      case 'whack':
        this.noise(ctx, gain, 0.12, now, 180, 0.15);
        this.tone(ctx, gain, 120, 60, 0.08, now, 0.12);
        break;
      case 'golden':
        this.tone(ctx, gain, 880, 1320, 0.1, now, 0.2);
        this.tone(ctx, gain, 1100, 1760, 0.06, now + 0.05, 0.18);
        break;
      case 'bomb':
        this.noise(ctx, gain, 0.2, now, 80, 0.35);
        this.tone(ctx, gain, 200, 40, 0.15, now, 0.3);
        break;
      case 'combo':
        this.tone(ctx, gain, 660, 990, 0.08, now, 0.15);
        break;
      case 'countdown':
        this.tone(ctx, gain, 520, 520, 0.06, now, 0.1);
        break;
      case 'start':
        this.tone(ctx, gain, 440, 880, 0.08, now, 0.2);
        this.tone(ctx, gain, 660, 1320, 0.06, now + 0.08, 0.25);
        break;
      case 'gameover':
        this.tone(ctx, gain, 440, 220, 0.1, now, 0.4);
        this.tone(ctx, gain, 330, 165, 0.08, now + 0.15, 0.5);
        break;
      case 'miss':
        this.tone(ctx, gain, 200, 140, 0.05, now, 0.08);
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    gain: GainNode,
    startFreq: number,
    endFreq: number,
    volume: number,
    start: number,
    duration: number,
  ) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  private noise(
    ctx: AudioContext,
    gain: GainNode,
    volume: number,
    start: number,
    cutoff: number,
    duration: number,
  ) {
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(gain);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.start(start);
    source.stop(start + duration + 0.05);
  }
}

export const soundEngine = new SoundEngine();
