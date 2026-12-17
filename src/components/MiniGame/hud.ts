import { CANVAS_CONFIG, HUD_CONFIG, RUN_CONFIG, SPRITE_PATHS } from './config';
import type { ItemKind } from './course';
import type { MissionView } from './run';
import { GLYPH_W, RUNNER_SKILLS, groupColor } from './skills';
import type { SpriteRenderer } from './SpriteRenderer';

/** Canvas palette, matched to the site's forest tokens (canvas cannot read CSS vars). */
export const HUD_COLORS = {
  ink:         '#0d1608',
  panel:       'rgba(20,36,12,0.92)',
  panelInner:  '#0f1c09',
  forestLight: '#8fb85a',
  brass:       '#e0b552',
  parchment:   '#f3e7c2',
  overlay:     'rgba(10,20,6,0.72)',
  danger:      '#ff6b5b',
  shield:      '#6fd6e8',
  magnet:      '#ff8f8f',
  white:       '#ffffff',
  /** An empty slot: a pip not yet earned, a chip not yet collected. */
  slot:        '#24331a',
  slotInk:     '#86a268',
} as const;

export const FONT_SM = '8px "Press Start 2P"';
export const FONT_MD = '10px "Press Start 2P"';
export const FONT_LG = '14px "Press Start 2P"';
export const FONT_XL = '16px "Press Start 2P"';

/** Scores always show as six digits, arcade style. */
export function pad(score: number): string {
  return String(Math.floor(score)).padStart(6, '0');
}

/**
 * Text with a dark outline, so it stays readable over any part of the bright forest.
 * The stroke goes first and is twice the visible outline width, since half of it sits
 * under the fill.
 */
export function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
): void {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = HUD_COLORS.ink;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/** A 1px-stepped frame: ink outside, brass rim, the classic RPG window edge. */
function pixelFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = HUD_COLORS.ink;
  ctx.fillRect(x + 2, y, w - 4, h);
  ctx.fillRect(x, y + 2, w, h - 4);
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = HUD_COLORS.brass;
  ctx.fillRect(x + 2, y + 1, w - 4, h - 2);
  ctx.fillRect(x + 1, y + 2, w - 2, h - 4);
}

/** A framed window filled with the panel colour. */
export function drawPanel(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  fill: string = HUD_COLORS.panel,
): void {
  pixelFrame(ctx, x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
}

// ─── Small pixel drawings ─────────────────────────────────────────────────────

const HEART = ['.oo.oo.', 'oRRoRRo', 'oRWRRRo', 'oRRRRRo', '.oRRRo.', '..oRo..', '...o...'] as const;
const HEART_PX = 2;
/** A heart's drawn size (px). */
export const HEART_SIZE = HEART.length * HEART_PX;

/** A heart with its top-left corner at (x, y); an empty one is a dark socket. */
export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, full: boolean): void {
  const colors: Record<string, string> = {
    o: HUD_COLORS.ink,
    R: full ? '#ff5a4d' : '#3b2a2a',
    W: full ? '#ffd0c8' : '#3b2a2a',
  };
  HEART.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      ctx.fillStyle = colors[ch];
      ctx.fillRect(x + c * HEART_PX, y + r * HEART_PX, HEART_PX, HEART_PX);
    }
  });
}

/** Half-widths of the spinning coin's four frames. */
const COIN_SPIN = [6, 4, 1, 4] as const;

/** A coin centred on (x, y); `phase` picks the frame of its spin. */
export function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number): void {
  const hw = COIN_SPIN[((Math.floor(phase) % 4) + 4) % 4];
  const cx = Math.round(x);
  const cy = Math.round(y);
  for (let pass = 0; pass < 2; pass++) {
    for (let r = -6; r < 6; r += 2) {
      const half = Math.max(1, Math.round(hw * Math.sqrt(1 - ((r + 1) / 7.5) ** 2)));
      if (pass === 0) {
        ctx.fillStyle = '#4a3208';
        ctx.fillRect(cx - half - 2, cy + r - 2, half * 2 + 4, 6);
      } else {
        ctx.fillStyle = r < -1 ? '#ffe27a' : '#e9ae2f';
        ctx.fillRect(cx - half, cy + r, half * 2, 2);
      }
    }
  }
  if (hw >= 4) {
    ctx.fillStyle = '#fff8d6';
    ctx.fillRect(cx - hw + 2, cy - 4, 2, 4);
  }
}

export const CHIP_H = 26;

/**
 * A skill chip: left edge at `x`, centred on `y`. Lit in its group's colour, or a dark slot
 * whose name can still be read (the visitor should see the whole stack, earned or not).
 */
export function drawChip(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, label: string, color: string, lit = true,
): void {
  const left = Math.round(x);
  const mid = Math.round(y);
  ctx.fillStyle = HUD_COLORS.ink;
  ctx.fillRect(left - 2, mid - 11, w + 4, 22);
  ctx.fillRect(left, mid - 13, w, CHIP_H);
  ctx.fillStyle = lit ? color : HUD_COLORS.slot;
  ctx.fillRect(left, mid - 11, w, 22);
  ctx.fillStyle = lit ? '#10200a' : '#1a2612';
  ctx.fillRect(left + 2, mid - 9, w - 4, 18);
  ctx.font = FONT_SM;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = lit ? color : HUD_COLORS.slotInk;
  ctx.fillText(label, left + w / 2, mid + 1);
}

const POWER_LOOK: Record<Exclude<ItemKind, 'coin' | 'chip'>, { rim: string; fill: string; letter: string }> = {
  shield: { rim: HUD_COLORS.shield, fill: '#0b4a57', letter: 'S' },
  magnet: { rim: '#ff6b5b', fill: '#5a0f0f', letter: 'M' },
  heart: { rim: '#ff9aa8', fill: '#4a1420', letter: '' },
};

/** A power-up box centred on (x, y): S for the shield, M for the magnet, a heart for a heart. */
export function drawPowerUp(
  ctx: CanvasRenderingContext2D, kind: Exclude<ItemKind, 'coin' | 'chip'>, x: number, y: number,
): void {
  const { rim, fill, letter } = POWER_LOOK[kind];
  const cx = Math.round(x);
  const cy = Math.round(y);
  ctx.fillStyle = HUD_COLORS.ink;
  ctx.fillRect(cx - 14, cy - 12, 28, 24);
  ctx.fillRect(cx - 12, cy - 14, 24, 28);
  ctx.fillStyle = rim;
  ctx.fillRect(cx - 12, cy - 12, 24, 24);
  ctx.fillStyle = fill;
  ctx.fillRect(cx - 9, cy - 9, 18, 18);
  if (kind === 'heart') {
    drawHeart(ctx, cx - HEART_SIZE / 2, cy - HEART_SIZE / 2, true);
    return;
  }
  ctx.font = FONT_MD;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = HUD_COLORS.white;
  ctx.fillText(letter, cx + 1, cy + 1);
}

/** A pixel bubble: a 2px outline with stepped corners and a faint fill, e.g. Roy's shield. */
export function drawBubble(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = color;
  ctx.fillRect(x + 6, y, w - 12, 2);
  ctx.fillRect(x + 6, y + h - 2, w - 12, 2);
  ctx.fillRect(x, y + 6, 2, h - 12);
  ctx.fillRect(x + w - 2, y + 6, 2, h - 12);
  for (const [cx, cy] of [[x + 2, y + 2], [x + w - 6, y + 2], [x + 2, y + h - 6], [x + w - 6, y + h - 6]]) {
    ctx.fillRect(cx, cy + 2, 2, 2);
    ctx.fillRect(cx + 2, cy, 2, 2);
  }
}

// ─── Player card (top left) ───────────────────────────────────────────────────

export interface PlayerCardData {
  score: number;
  best: number;
  hearts: number;
  maxHearts: number;
  coins: number;
}

/** The player card: portrait, hearts and coins, live score and best. */
export function drawPlayerCard(
  ctx: CanvasRenderingContext2D,
  renderer: SpriteRenderer,
  { score, best, hearts, maxHearts, coins }: PlayerCardData,
): void {
  const { x, y, w, h, portrait } = HUD_CONFIG;

  drawPanel(ctx, x, y, w, h);

  // Portrait window, sized to the sprite so it is drawn 1:1.
  const inset = Math.floor((h - portrait.h) / 2);
  const px = x + inset;
  const py = y + inset;
  pixelFrame(ctx, px - 3, py - 3, portrait.w + 6, portrait.h + 6);
  ctx.fillStyle = HUD_COLORS.panelInner;
  ctx.fillRect(px, py, portrait.w, portrait.h);
  renderer.draw(ctx, SPRITE_PATHS.portrait, px, py, portrait.w, portrait.h);

  const tx = px + portrait.w + 12;
  for (let i = 0; i < maxHearts; i++) drawHeart(ctx, tx + i * (HEART_SIZE + 4), y + 10, i < hearts);
  const coinX = tx + maxHearts * (HEART_SIZE + 4) + 12;
  drawCoin(ctx, coinX, y + 17, 0);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = FONT_SM;
  outlinedText(ctx, String(coins), coinX + 12, y + 13, HUD_COLORS.parchment);
  outlinedText(ctx, 'SCORE', tx, y + 34, HUD_COLORS.forestLight);
  outlinedText(ctx, pad(score), tx + 48, y + 34, HUD_COLORS.brass);
  outlinedText(ctx, 'BEST', tx, y + 50, HUD_COLORS.forestLight);
  outlinedText(ctx, best > 0 ? pad(best) : '------', tx + 48, y + 50, HUD_COLORS.parchment);
}

// ─── Stack panel (top centre) ─────────────────────────────────────────────────

const TOP = HUD_CONFIG.y;
const PANEL_H = HUD_CONFIG.h;
const MID_X = CANVAS_CONFIG.width / 2;
const STACK_W = 256;
const PIP = 11;
const PIP_STEP = 15;
/** Extra px between two groups of pips. */
const PIP_GROUP_GAP = 6;
const PIPS_Y = TOP + 30;

const groupCount = RUNNER_SKILLS.reduce((n, sk) => Math.max(n, sk.group + 1), 0);
const pipsWidth = RUNNER_SKILLS.length * PIP_STEP - (PIP_STEP - PIP) + Math.max(0, groupCount - 1) * PIP_GROUP_GAP;

function pipX(i: number): number {
  return Math.round(MID_X - pipsWidth / 2) + i * PIP_STEP + (RUNNER_SKILLS[i]?.group ?? 0) * PIP_GROUP_GAP;
}

/** Where chip `i`'s pip sits (its centre): a collected chip flies there. */
export function pipCenter(i: number): { x: number; y: number } {
  return { x: pipX(i) + PIP / 2, y: PIPS_Y + PIP / 2 };
}

export interface StackPanelData {
  collected: readonly boolean[];
  /** The mission in play, or `null` just after one was done. */
  mission: MissionView | null;
}

/** Roy's stack so far (one pip per skill chip, in its group's colour) and the current mission. */
export function drawStackPanel(ctx: CanvasRenderingContext2D, { collected, mission }: StackPanelData): void {
  const x = MID_X - STACK_W / 2;
  drawPanel(ctx, x, TOP, STACK_W, PANEL_H);

  const have = collected.reduce((n, got) => n + (got ? 1 : 0), 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = FONT_SM;
  outlinedText(ctx, `ROY'S STACK  ${have}/${collected.length}`, MID_X, TOP + 17, HUD_COLORS.parchment);

  RUNNER_SKILLS.forEach((sk, i) => {
    const px = pipX(i);
    ctx.fillStyle = HUD_COLORS.ink;
    ctx.fillRect(px - 1, PIPS_Y - 1, PIP + 2, PIP + 2);
    ctx.fillStyle = collected[i] ? groupColor(sk.group) : HUD_COLORS.slot;
    ctx.fillRect(px, PIPS_Y, PIP, PIP);
  });

  ctx.fillStyle = HUD_COLORS.slot;
  ctx.fillRect(x + 12, TOP + 48, STACK_W - 24, 1);
  ctx.font = FONT_SM;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (mission) {
    outlinedText(ctx, `${mission.text}  ${mission.value}/${mission.goal}`, MID_X, TOP + 61, HUD_COLORS.forestLight);
  } else {
    outlinedText(ctx, `MISSION DONE! +${RUN_CONFIG.mission}`, MID_X, TOP + 61, HUD_COLORS.brass);
  }
}

// ─── Combo panel (top right) ──────────────────────────────────────────────────

const COMBO_W = 124;
const COMBO_X = CANVAS_CONFIG.width - HUD_CONFIG.x - COMBO_W;
const HOLD_BAR_W = COMBO_W - 24;

export interface ComboPanelData {
  mult: number;
  /** 0..1: how long the chain has left. */
  hold: number;
  shield: boolean;
  /** Seconds of magnet left. */
  magnet: number;
}

/** The multiplier, the time its chain has left, and the power-ups Roy holds. */
export function drawComboPanel(ctx: CanvasRenderingContext2D, { mult, hold, shield, magnet }: ComboPanelData): void {
  const x = COMBO_X;
  drawPanel(ctx, x, TOP, COMBO_W, PANEL_H);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = FONT_SM;
  outlinedText(ctx, 'COMBO', x + 12, TOP + 18, HUD_COLORS.forestLight);
  ctx.textAlign = 'right';
  ctx.font = mult > 1 ? FONT_XL : FONT_LG;
  outlinedText(ctx, `x${mult}`, x + COMBO_W - 11, TOP + 19, mult > 1 ? HUD_COLORS.brass : HUD_COLORS.parchment);

  ctx.fillStyle = HUD_COLORS.ink;
  ctx.fillRect(x + 11, TOP + 33, HOLD_BAR_W + 2, 10);
  ctx.fillStyle = '#0a1405';
  ctx.fillRect(x + 12, TOP + 34, HOLD_BAR_W, 8);
  ctx.fillStyle = mult >= 4 ? '#ff9b4a' : HUD_COLORS.brass;
  ctx.fillRect(x + 12, TOP + 34, Math.round(HOLD_BAR_W * Math.max(0, Math.min(1, hold))), 8);

  ctx.font = FONT_SM;
  ctx.textAlign = 'left';
  outlinedText(ctx, 'BOOST', x + 12, TOP + 58, HUD_COLORS.forestLight);
  ctx.textAlign = 'right';
  const right = x + COMBO_W - 12;
  if (!shield && magnet <= 0) {
    outlinedText(ctx, '--', right, TOP + 58, HUD_COLORS.slotInk);
    return;
  }
  let at = right;
  if (magnet > 0) {
    const text = `M${Math.ceil(magnet)}`;
    outlinedText(ctx, text, at, TOP + 58, HUD_COLORS.magnet);
    at -= text.length * GLYPH_W + 8;
  }
  if (shield) outlinedText(ctx, 'S', at, TOP + 58, HUD_COLORS.shield);
}

// ─── Zone banner ──────────────────────────────────────────────────────────────

export const BANNER_SECONDS = 2;

/** A band across the screen that names the new zone; `t` is seconds since it appeared. */
export function drawZoneBanner(ctx: CanvasRenderingContext2D, title: string, t: number): void {
  const w = CANVAS_CONFIG.width;
  const alpha = t < 0.25 ? t / 0.25 : t > BANNER_SECONDS - 0.3 ? (BANNER_SECONDS - t) / 0.3 : 1;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(10,20,6,0.78)';
  ctx.fillRect(0, 196, w, 44);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = FONT_LG;
  // Slides in from the right, in whole pixels.
  outlinedText(ctx, title, Math.round(w / 2 + (1 - Math.min(1, t * 4)) * 120), 211, HUD_COLORS.brass);
  ctx.font = FONT_SM;
  outlinedText(ctx, 'SPEED UP', w / 2, 230, HUD_COLORS.parchment);
  ctx.globalAlpha = 1;
}

// ─── Run over ─────────────────────────────────────────────────────────────────

export interface RunSummary {
  score: number;
  best: number;
  newBest: boolean;
  coins: number;
  bestMult: number;
  missions: number;
  collected: readonly boolean[];
}

const OVER = { x: 110, y: 30, w: 580, h: 386 } as const;
const OVER_CHIP_W = 100;
const OVER_CHIP_GAP = 8;
const OVER_ROW_STEP = 36;

/**
 * The result panel: the run's numbers, then every skill chip, the collected ones lit. The
 * names of the missing ones stay readable on purpose: a visitor who fell early still gets the
 * whole stack.
 */
export function drawRunOver(ctx: CanvasRenderingContext2D, run: RunSummary, promptVisible: boolean): void {
  const { width, height } = CANVAS_CONFIG;
  ctx.fillStyle = HUD_COLORS.overlay;
  ctx.fillRect(0, 0, width, height);
  drawPanel(ctx, OVER.x, OVER.y, OVER.w, OVER.h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = FONT_XL;
  outlinedText(ctx, 'RUN OVER', MID_X, OVER.y + 30, HUD_COLORS.danger);

  const stats: [string, string][] = [
    ['SCORE', pad(run.score)],
    ['COINS', String(run.coins)],
    ['BEST COMBO', `x${run.bestMult}`],
    ['MISSIONS', String(run.missions)],
  ];
  const colW = (OVER.w - 40) / stats.length;
  stats.forEach(([label, value], i) => {
    const cx = OVER.x + 20 + colW * (i + 0.5);
    ctx.font = FONT_SM;
    outlinedText(ctx, label, cx, OVER.y + 62, HUD_COLORS.forestLight);
    ctx.font = FONT_MD;
    outlinedText(ctx, value, cx, OVER.y + 82, i === 0 ? HUD_COLORS.brass : HUD_COLORS.parchment);
  });

  ctx.font = FONT_SM;
  outlinedText(
    ctx,
    run.newBest ? 'NEW BEST!' : `BEST  ${pad(run.best)}`,
    MID_X, OVER.y + 108,
    run.newBest ? HUD_COLORS.brass : HUD_COLORS.parchment,
  );

  ctx.fillStyle = HUD_COLORS.slot;
  ctx.fillRect(OVER.x + 20, OVER.y + 124, OVER.w - 40, 1);

  const have = run.collected.reduce((n, got) => n + (got ? 1 : 0), 0);
  ctx.font = FONT_MD;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  outlinedText(ctx, `ROY'S STACK  ${have}/${run.collected.length}`, MID_X, OVER.y + 146, HUD_COLORS.parchment);

  // One row per group, each row centred on its own chips.
  for (let group = 0; group < groupCount; group++) {
    const row = RUNNER_SKILLS.map((sk, i) => ({ sk, i })).filter(({ sk }) => sk.group === group);
    const rowW = row.length * OVER_CHIP_W + (row.length - 1) * OVER_CHIP_GAP;
    row.forEach(({ sk, i }, n) => {
      drawChip(
        ctx,
        Math.round(MID_X - rowW / 2) + n * (OVER_CHIP_W + OVER_CHIP_GAP),
        OVER.y + 182 + group * OVER_ROW_STEP,
        OVER_CHIP_W, sk.label, groupColor(sk.group), run.collected[i] === true,
      );
    });
  }

  ctx.font = FONT_SM;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  outlinedText(ctx, 'EVERY CHIP IS A TOOL ROY BUILDS WITH', MID_X, OVER.y + 300, HUD_COLORS.forestLight);

  if (promptVisible) {
    ctx.font = FONT_MD;
    outlinedText(ctx, '▶ PRESS TO RUN AGAIN', MID_X, OVER.y + 344, HUD_COLORS.white);
  }
}
