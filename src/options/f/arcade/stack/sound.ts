import { isRunnerMuted } from '../../../../lib/runnerSound';

/**
 * Stack's sounds, synthesised like Roy Runner's (no audio files). The mute switch is the
 * arcade's shared one. The AudioContext is made on the first sound, which always follows a tap
 * or a key press, so the browsers' autoplay lock is never hit; where there is no Web Audio
 * (jsdom, very old browsers) every call is a silent no-op.
 */

type Ctor = typeof AudioContext;

interface ToneOptions {
  /** Slide to this frequency by the end of the note. */
  to?: number;
  gain?: number;
  type?: OscillatorType;
  /** Seconds from now. */
  delay?: number;
}

/** A pentatonic step per block, an octave up for each group of five: the tower plays a rising tune. */
const SCALE = [0, 2, 4, 7, 9];

export class StackSound {
  private ctx: AudioContext | null = null;

  private context(): AudioContext | null {
    if (isRunnerMuted() || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Audio: Ctor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
      if (!Audio) return null;
      try {
        this.ctx = new Audio();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    return this.ctx;
  }

  private tone(frequency: number, seconds: number, { to, gain = 0.1, type = 'triangle', delay = 0 }: ToneOptions = {}): void {
    const ctx = this.context();
    if (!ctx) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  }

  start(): void {
    [523, 659, 784].forEach((f, i) => this.tone(f, 0.1, { delay: i * 0.06 }));
  }

  placed(level: number, perfect: boolean): void {
    const f = 262 * 2 ** (SCALE[level % 5] / 12) * (1 + (Math.floor(level / 5) % 3) * 0.5);
    this.tone(f, 0.22, { gain: 0.11 });
    if (perfect) this.tone(f * 1.5, 0.3, { gain: 0.06, type: 'sine' });
    else this.tone(140, 0.07, { to: 70, gain: 0.08, type: 'square' });
  }

  missed(): void {
    this.tone(180, 0.3, { to: 60, gain: 0.14, type: 'sawtooth' });
  }

  fullStack(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, { delay: 0.1 + i * 0.09, gain: 0.1 }));
  }

  dispose(): void {
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}
