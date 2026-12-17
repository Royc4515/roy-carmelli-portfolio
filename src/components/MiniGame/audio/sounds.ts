import type { GameCue } from '../types';
import { noteFrequency, type Drum } from './music';

/**
 * Sound effects as recipes: layers of oscillator tones and filtered noise, each with a pitch
 * (or filter) sweep and a decaying envelope. Synthesised at play time, so the game ships no
 * audio files and the sounds match the chiptune music.
 */

interface LayerBase {
  /** Start, in seconds after the sound is triggered. */
  at: number;
  /** Length in seconds; the envelope decays to silence over it. */
  dur: number;
  /** Peak gain (0..1) before the bus volumes. */
  gain: number;
  /** Start frequency in Hz (the pitch for a tone, the filter cutoff for noise). */
  from: number;
  /** End frequency, reached at `at + dur`; omit to hold `from`. */
  to?: number;
}

export interface ToneLayer extends LayerBase {
  kind: 'tone';
  wave: OscillatorType;
}

export interface NoiseLayer extends LayerBase {
  kind: 'noise';
  filter: BiquadFilterType;
}

export type SoundLayer = ToneLayer | NoiseLayer;
export type Sound = readonly SoundLayer[];

function tone(wave: OscillatorType, from: number, dur: number, gain: number, rest: Partial<ToneLayer> = {}): ToneLayer {
  return { kind: 'tone', wave, from, dur, gain, at: 0, ...rest };
}

function noise(filter: BiquadFilterType, from: number, dur: number, gain: number, rest: Partial<NoiseLayer> = {}): NoiseLayer {
  return { kind: 'noise', filter, from, dur, gain, at: 0, ...rest };
}

/** Rising notes, one every `step` seconds; the last one rings three times as long. */
function arpeggio(notes: readonly string[], step: number, gain: number, startAt = 0): ToneLayer[] {
  return notes.map((name, i) =>
    tone('square', noteFrequency(name), i === notes.length - 1 ? step * 3 : step, gain, { at: startAt + i * step }),
  );
}

/** Notes played one after another, `step` seconds apart, each ringing for `ring` seconds. */
function notes(wave: OscillatorType, freqs: readonly number[], step: number, ring: number, gain: number): ToneLayer[] {
  return freqs.map((freq, i) => tone(wave, freq, ring, gain, { at: i * step }));
}

export const SFX: Record<GameCue, Sound> = {
  start: arpeggio(['C5', 'E5', 'G5', 'C6'], 0.06, 0.2),
  jump: [tone('square', 280, 0.14, 0.18, { to: 620 })],
  // Higher and shorter than the jump, with a breath of air under it.
  doubleJump: [
    tone('square', 440, 0.12, 0.16, { to: 940 }),
    noise('highpass', 5000, 0.08, 0.1),
  ],
  slide: [
    noise('bandpass', 2200, 0.2, 0.35, { to: 500 }),
    tone('triangle', 300, 0.16, 0.2, { to: 120 }),
  ],
  dive: [
    tone('triangle', 760, 0.18, 0.2, { to: 170 }),
    noise('bandpass', 2600, 0.14, 0.18, { to: 700 }),
  ],
  // Short on purpose: coins come five at a time, and the game raises the pitch along a chain.
  coin: [tone('square', noteFrequency('B5'), 0.08, 0.1)],
  chip: notes('square', [784, 988, 1319], 0.045, 0.1, 0.13),
  combo: [tone('triangle', 620, 0.16, 0.16, { to: 1120 })],
  close: [tone('triangle', 1320, 0.09, 0.13)],
  shield: notes('triangle', [660, 880, 1320], 0.05, 0.11, 0.15),
  shieldBreak: [
    noise('highpass', 3000, 0.2, 0.3, { to: 600 }),
    tone('triangle', 880, 0.25, 0.16, { to: 220 }),
  ],
  magnet: [tone('sawtooth', 300, 0.3, 0.1, { to: 1200 })],
  heart: notes('triangle', [noteFrequency('E5'), noteFrequency('A5')], 0.08, 0.16, 0.16),
  // A lost heart: the crash's thud, shorter and without the long fall.
  hurt: [
    noise('lowpass', 1400, 0.25, 0.45, { to: 200 }),
    tone('square', 220, 0.3, 0.16, { to: 70 }),
  ],
  mission: arpeggio(['E5', 'G5', 'C6', 'E6'], 0.06, 0.14),
  zone: arpeggio(['C5', 'G5', 'C6'], 0.07, 0.14),
  fullStack: arpeggio(['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0.07, 0.16),
  crash: [
    noise('lowpass', 1600, 0.35, 0.5, { to: 200 }),
    tone('square', 330, 0.5, 0.2, { to: 70 }),
  ],
  // Plays with the crash, so it waits for the thud to die down.
  newBest: arpeggio(['C5', 'E5', 'G5', 'C6'], 0.09, 0.18, 0.55),
};

export const DRUM_SOUNDS: Record<Drum, Sound> = {
  kick: [tone('sine', 160, 0.14, 0.55, { to: 40 })],
  snare: [noise('bandpass', 1800, 0.1, 0.22)],
  hat: [noise('highpass', 7000, 0.035, 0.1)],
};
