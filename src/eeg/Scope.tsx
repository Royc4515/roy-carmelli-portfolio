import { useEffect, useRef } from 'react';
import { readTokens, useCanvasLoop } from './motion';

/**
 * A small live oscilloscope for the explainer sections. It is an illustration, not a recording:
 * the waves are synthesised at the real bands' frequencies (theta 6 Hz, alpha 10 Hz, beta 21 Hz)
 * so each step of the pipeline can be shown on its own.
 *  - read:   two raw channels, as the electrodes see them
 *  - score:  the same signal split into theta, alpha and beta, with the focus score they make
 *  - pull:   the focus score over time and the rope it moves
 *  - muscle: one raw channel; a clench floods it with fast muscle noise
 */
export type ScopeMode = 'read' | 'score' | 'pull' | 'muscle';

const TOKENS = ['ink', 'line', 'alpha', 'beta', 'theta', 'muscle', 'faint'] as const;
const N = 320; // samples across the screen
const RATE = 300; // samples per second of signal: the screen shows about one second
const SPEED = 105; // samples per second of wall time, so the signal runs at about a third of real speed
const TAU = Math.PI * 2;
const SCORES = 24; // readings shown in the pull step: six seconds of play

/** Deterministic white noise in [-1, 1]. */
function noise(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

class Signal {
  theta = new Float32Array(N);
  alpha = new Float32Array(N);
  beta = new Float32Array(N);
  hiss = new Float32Array(N);
  muscle = new Float32Array(N);
  focus = new Float32Array(N);
  head = 0;
  n = 0;
  acc = 0;
  tension = 0;
  rope = 0;
  /** The last focus readings, one every quarter second of signal, as the game scores them. */
  scores: number[] = [];

  constructor(private fixedFocus: number | null) {
    // A full row of score bars from the first frame, not an empty chart filling up.
    for (let i = 0; i < Math.max(N, (SCORES * RATE) / 4); i++) this.push(0);
  }

  private push(tense: number) {
    const tau = this.n / RATE;
    const f = this.fixedFocus ?? 0.5 + 0.3 * Math.sin(tau * 1.15) + 0.14 * Math.sin(tau * 3.7 + 1);
    // Tension eases in and out over a few tens of samples, like a muscle.
    this.tension += (tense - this.tension) * 0.05;
    const i = this.head;
    this.theta[i] = (0.5 - 0.25 * f) * Math.sin(TAU * 6 * tau + 0.4) * (0.8 + 0.2 * Math.sin(TAU * 0.5 * tau));
    this.alpha[i] = (0.8 - 0.5 * f) * Math.sin(TAU * 10 * tau + 1.3) * (0.7 + 0.3 * Math.sin(TAU * 0.7 * tau));
    this.beta[i] = (0.14 + 0.5 * f) * Math.sin(TAU * 21 * tau + 2.1) * (0.6 + 0.4 * Math.sin(TAU * 1.3 * tau));
    this.hiss[i] = noise(this.n) * 0.12;
    this.muscle[i] = this.tension * noise(this.n * 7 + 3) * 1.6;
    this.focus[i] = f;
    if (this.n % (RATE / 4) === 0) {
      this.scores.push(Math.max(0.04, Math.min(0.96, f + noise(this.n + 11) * 0.12)));
      if (this.scores.length > SCORES) this.scores.shift();
    }
    this.head = (i + 1) % N;
    this.n++;
  }

  advance(dt: number, tense: boolean) {
    this.acc += dt * SPEED;
    while (this.acc >= 1) {
      this.push(tense ? 1 : 0);
      this.acc -= 1;
    }
    const f = this.at(this.focus, N - 1);
    this.rope = Math.max(-1, Math.min(1, this.rope + (f - 0.5) * dt * 1.1));
  }

  /** Fills the whole screen at once: the still frame of reduced motion. */
  settle(tense: boolean) {
    // Enough signal for a full screen and a full row of score bars.
    for (let i = 0; i < Math.max(N, (SCORES * RATE) / 4); i++) this.push(tense ? 1 : 0);
    this.tension = tense ? 1 : 0;
  }

  /** Sample k of the visible window, 0 the oldest. */
  at(buf: Float32Array, k: number): number {
    return buf[(this.head + k) % N];
  }
}

interface ScopeProps {
  mode: ScopeMode;
  /** muscle mode: the visitor is clenching. */
  tense?: boolean;
  label: string;
}

export function Scope({ mode, tense = false, label }: ScopeProps) {
  const sig = useRef<Signal | null>(null);
  sig.current ??= new Signal(mode === 'muscle' ? 0.7 : null);
  const modeRef = useRef(mode);
  const tenseRef = useRef(tense);
  tenseRef.current = tense;
  const fade = useRef({ mode, since: 0 });
  const colors = useRef<Record<(typeof TOKENS)[number], string> | null>(null);

  const { canvasRef, redraw } = useCanvasLoop(({ ctx, w, h, t, dt, still }) => {
    const s = sig.current!;
    colors.current ??= readTokens(ctx.canvas, TOKENS);
    const c = colors.current;
    if (still) s.settle(tenseRef.current);
    else s.advance(dt, tenseRef.current);
    if (fade.current.mode !== modeRef.current) fade.current = { mode: modeRef.current, since: t };

    ctx.clearRect(0, 0, w, h);
    // A new step fades in, so the stage reads as one instrument changing its view.
    ctx.globalAlpha = still ? 1 : Math.min(1, (t - fade.current.since) / 0.45);
    const base = ctx.globalAlpha;
    const x0 = 0;
    const plotW = modeRef.current === 'score' ? w - 54 : w;

    const grid = (y: number) => {
      ctx.globalAlpha = base * 0.6;
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, Math.round(y) + 0.5);
      ctx.lineTo(plotW, Math.round(y) + 0.5);
      ctx.stroke();
      ctx.globalAlpha = base;
    };
    const trace = (value: (k: number) => number, y: number, scale: number, color: string, width = 1.6, from = 0) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = from; k < N; k++) {
        const x = x0 + (k / (N - 1)) * (plotW - x0);
        const v = y - value(k) * scale;
        if (k === from) ctx.moveTo(x, v);
        else ctx.lineTo(x, v);
      }
      ctx.stroke();
    };
    const raw = (k: number) => s.at(s.theta, k) + s.at(s.alpha, k) + s.at(s.beta, k) + s.at(s.hiss, k);
    // The second electrode sees the same sources in a different mix, as a neighbour on the scalp does.
    const raw2 = (k: number) => 0.8 * s.at(s.theta, k) - 1.1 * s.at(s.alpha, k) + 0.9 * s.at(s.beta, k) - s.at(s.hiss, (k + 97) % N);

    switch (modeRef.current) {
      case 'read': {
        grid(h * 0.34);
        trace(raw, h * 0.34, h * 0.13, c.ink, 1.5);
        grid(h * 0.72);
        trace(raw2, h * 0.72, h * 0.13, c.ink, 1.5);
        break;
      }
      case 'score': {
        const lanes = [
          [s.theta, c.theta, 0.24],
          [s.alpha, c.alpha, 0.53],
          [s.beta, c.beta, 0.82],
        ] as const;
        for (const [buf, color, y] of lanes) {
          grid(h * y);
          trace(k => s.at(buf, k), h * y, h * 0.14, color, 1.8);
        }
        // The score bar: beta against alpha and theta, as the game computes it.
        const f = s.at(s.focus, N - 1);
        const barX = w - 30;
        const barTop = h * 0.08;
        const barH = h * 0.84;
        ctx.fillStyle = c.line;
        ctx.globalAlpha = base;
        roundRect(ctx, barX, barTop, 14, barH, 7);
        ctx.fill();
        ctx.fillStyle = c.beta;
        roundRect(ctx, barX, barTop + barH * (1 - f), 14, barH * f, 7);
        ctx.fill();
        break;
      }
      case 'pull': {
        // One bar per reading: above the robot's line it pulls your way (mint), below it the robot's (violet).
        const y = h * 0.4;
        const slot = w / SCORES;
        const barW = Math.max(3, slot * 0.55);
        const offset = SCORES - s.scores.length;
        s.scores.forEach((score, i) => {
          const d = (score - 0.5) * h * 0.56;
          ctx.fillStyle = d >= 0 ? c.beta : c.alpha;
          ctx.globalAlpha = base * (0.35 + 0.65 * ((i + offset + 1) / SCORES));
          roundRect(ctx, (i + offset) * slot + (slot - barW) / 2, d >= 0 ? y - d : y, barW, Math.max(2, Math.abs(d)), 2);
          ctx.fill();
        });
        ctx.globalAlpha = base;
        ctx.strokeStyle = c.muscle;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(w, Math.round(y) + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        // The rope: the flag moves with the running sum of focus minus the robot's pull.
        const ry = h * 0.86;
        const left = w * 0.08;
        const right = w * 0.92;
        ctx.strokeStyle = c.ink;
        ctx.globalAlpha = base * 0.5;
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(left, ry);
        ctx.lineTo(right, ry);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = base * 0.7;
        ctx.fillStyle = c.ink;
        ctx.fillRect(w / 2 - 1, ry - 12, 2, 24);
        const fx = w / 2 + s.rope * (right - left) * 0.42;
        ctx.globalAlpha = base;
        ctx.fillStyle = s.rope >= 0 ? c.beta : c.muscle;
        ctx.beginPath();
        ctx.moveTo(fx, ry - 22);
        ctx.lineTo(fx + 16 * Math.sign(s.rope || 1), ry - 15);
        ctx.lineTo(fx, ry - 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(fx - 1, ry - 22, 2, 22);
        break;
      }
      case 'muscle': {
        const y = h * 0.42;
        grid(y);
        trace(k => raw(k) + s.at(s.muscle, k), y, h * 0.12, c.ink, 1.5);
        // Redraw the stretches where muscle dominates in the warning colour.
        ctx.strokeStyle = c.muscle;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        let open = false;
        for (let k = 0; k < N; k++) {
          const m = Math.abs(s.at(s.muscle, k));
          const x = (k / (N - 1)) * w;
          const v = y - (raw(k) + s.at(s.muscle, k)) * h * 0.12;
          if (m > 0.12 || (open && m > 0.04)) {
            if (open) ctx.lineTo(x, v);
            else ctx.moveTo(x, v);
            open = true;
          } else open = false;
        }
        ctx.stroke();
        // The face-tension meter, labelled on the canvas so the label sits on the bar it names.
        const inset = 18;
        const meterY = h - 22;
        const meterW = w - inset * 2;
        ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = c.faint;
        ctx.fillText('FACE TENSION', inset, meterY - 10);
        ctx.fillStyle = c.line;
        roundRect(ctx, inset, meterY, meterW, 6, 3);
        ctx.fill();
        // No sliver at zero: an empty meter must read as calm.
        if (s.tension > 0.01) {
          ctx.fillStyle = c.muscle;
          roundRect(ctx, inset, meterY, meterW * s.tension, 6, 3);
          ctx.fill();
        }
        break;
      }
    }
    ctx.globalAlpha = 1;
  });

  useEffect(() => {
    modeRef.current = mode;
    redraw();
  }, [mode, redraw]);
  useEffect(redraw, [tense, redraw]);

  return <canvas ref={canvasRef} className="eeg-scope" role="img" aria-label={label} />;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
