import { HUD_COLORS, outlinedText } from './hud';
import type { Rng } from './course';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
}

interface FloatText {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

export interface PuffOptions {
  colors: readonly string[];
  /** Top speed (px/s) of a particle. */
  spread?: number;
  /** Seconds a particle lives (each gets 60-100% of it). */
  life?: number;
  gravity?: number;
  size?: number;
  /** Extra upward speed, for dust that rises. */
  lift?: number;
}

/** Caps so a long magnet streak cannot pile up thousands of squares. */
const MAX_PARTICLES = 180;
const MAX_TEXTS = 12;
const TEXT_LIFE = 0.9;
const TEXT_RISE = 34;
/** The screen shake dies down at this rate (px per second), and never moves more than this. */
const SHAKE_DECAY = 26;
const SHAKE_MAX = 6;

/**
 * The game's juice: square particles, floating score text, screen shake and a white flash.
 * All of it is decoration on top of the rules: nothing here changes a run.
 */
export class Effects {
  shake = 0;
  flash = 0;
  private particles: Particle[] = [];
  private texts: FloatText[] = [];
  private readonly rng: Rng;

  constructor(rng: Rng = Math.random) {
    this.rng = rng;
  }

  reset(): void {
    this.particles = [];
    this.texts = [];
    this.shake = 0;
    this.flash = 0;
  }

  /** A burst of `count` squares from a point. */
  puff(x: number, y: number, count: number, o: PuffOptions): void {
    const spread = o.spread ?? 200;
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const angle = this.rng() * Math.PI * 2;
      const speed = spread * (0.3 + this.rng() * 0.7);
      const life = (o.life ?? 0.4) * (0.6 + this.rng() * 0.4);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (o.lift ?? 0),
        life, max: life,
        size: o.size ?? 3,
        color: o.colors[Math.floor(this.rng() * o.colors.length) % o.colors.length],
        gravity: o.gravity ?? 600,
      });
    }
  }

  /** Text that rises from a point and fades. */
  say(text: string, x: number, y: number, color: string, size = 8): void {
    if (this.texts.length >= MAX_TEXTS) this.texts.shift();
    // Texts born on the same spot in the same moment would print over each other.
    const taken = this.texts.filter(t => t.life > TEXT_LIFE - 0.25 && Math.abs(t.x - x) < 90).length;
    this.texts.push({ text, x, y: y - taken * (size + 6), life: TEXT_LIFE, max: TEXT_LIFE, color, size });
  }

  /** `scroll` is how far (px) the world moved this frame: dust is left behind, as it should be. */
  update(dt: number, scroll: number): void {
    for (const p of this.particles) {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt - scroll;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const t of this.texts) {
      t.y -= TEXT_RISE * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter(t => t.life > 0);
    this.shake = Math.max(0, this.shake - SHAKE_DECAY * dt);
    this.flash = Math.max(0, this.flash - dt * 2.4);
  }

  /** This frame's shake offset, in whole pixels. */
  shakeOffset(): { x: number; y: number } {
    if (this.shake <= 0) return { x: 0, y: 0 };
    const amp = Math.min(SHAKE_MAX, this.shake);
    return {
      x: Math.round((this.rng() * 2 - 1) * amp),
      y: Math.round((this.rng() * 2 - 1) * amp * 0.6),
    };
  }

  drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      // Shrinking squares instead of fading ones: alpha would blur the pixel look.
      const size = Math.max(1, Math.round(p.size * Math.min(1, (p.life / p.max) * 1.6)));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - size / 2), Math.round(p.y - size / 2), size, size);
    }
  }

  drawTexts(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life / (t.max * 0.35));
      ctx.font = `${t.size}px "Press Start 2P"`;
      outlinedText(ctx, t.text, Math.round(t.x), Math.round(t.y), t.color);
    }
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.flash <= 0) return;
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.5, this.flash * 0.6)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export const FX_COLORS = {
  dust: ['#cfe0a6', '#9cbf6a', '#f3e7c2'],
  coin: ['#ffe27a', '#fff8d6'],
  shield: ['#6fd6e8', '#ffffff'],
  hurt: [HUD_COLORS.danger, '#ffd0c8'],
} as const;
