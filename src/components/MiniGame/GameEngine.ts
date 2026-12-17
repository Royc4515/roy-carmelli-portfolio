import { Backdrop, type SceneId } from './backdrop';
import {
  BACKGROUND_CONFIG, CANVAS_CONFIG, PLAYER_CONFIG, RUN_CONFIG, SCROLL_CONFIG, SPRITE_PATHS,
} from './config';
import { Course, type Item, type Rng } from './course';
import { Effects, FX_COLORS } from './fx';
import {
  BANNER_SECONDS, FONT_MD, FONT_SM, FONT_XL, HUD_COLORS as C,
  drawBubble, drawChip, drawCoin, drawComboPanel, drawPlayerCard, drawPowerUp, drawRunOver, drawStackPanel,
  drawZoneBanner, outlinedText, pipCenter,
} from './hud';
import type { Obstacle } from './Obstacle';
import { Player } from './Player';
import { RunState, type RunEvent } from './run';
import { RUNNER_SKILLS, groupColor } from './skills';
import { SpriteRenderer } from './SpriteRenderer';
import type { AABB, GameCue, GameState } from './types';

// ─── AABB overlap test ────────────────────────────────────────────────────────
function overlaps(a: AABB, b: AABB): boolean {
  return a.x < b.x + b.w
    && a.x + a.w > b.x
    && a.y < b.y + b.h
    && a.y + a.h > b.y;
}

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Seconds the fall after the last hit lasts, and its physics. */
const DYING_SECONDS = 0.9;
const DYING_POP = -420;
const DYING_GRAVITY = 1500;
/** A press cannot restart for this long after the result appears, so a mashed key does not skip it. */
const RESTART_LOCK_S = 0.7;
/** The next obstacle carries its move ("JUMP!") until the player has cleared this many, ever. */
const COACHED_OBSTACLES = 6;
/** Pickup reach (px) beyond Roy's hitbox, up and down, and to each side. */
const REACH_Y = 16;
const REACH_X = 30;
const REACH_X_SLIDING = 44;
const CHIP_REACH = 22;
/** Seconds a collected chip takes to fly to its pip. */
const CHIP_FLIGHT_S = 0.42;
/** Seconds before the magnet runs out in which its badge blinks. */
const MAGNET_WARN_S = 2;
/** The coin's pitch climbs this scale as the chain grows, then starts over. */
const COIN_SCALE = [0, 2, 4, 7, 9, 12, 14, 16] as const;

/** The light of each zone (a multiply tint), in the order of run.ts ZONES. */
const ZONE_TINTS: readonly (readonly [number, number, number])[] = [
  [255, 255, 255],
  [255, 176, 128],
  [104, 124, 214],
];
const NIGHT_ZONE = 2;
/** Each zone's scenery, in the order of run.ts ZONES: the forest sprite, then the painted scenes. */
const ZONE_SCENES: readonly (SceneId | null)[] = [null, 'hills', 'city'];
/** The last part of a zone fades into the next one's light. */
const ZONE_FADE = 0.15;
const FIREFLIES = 22;
const LEAVES = 10;
/** Speed lines appear above this scroll speed (px/s). */
const SPEED_LINES_FROM = 430;

interface Mote {
  x: number;
  y: number;
  phase: number;
  speed: number;
}

interface FlyingChip {
  skill: number;
  w: number;
  fromX: number;
  fromY: number;
  /** 0..1 */
  k: number;
}

// ─── GameEngine ───────────────────────────────────────────────────────────────

/** Run lifecycle hooks, so the scoreboard can follow along without touching the canvas. */
export interface GameEngineHooks {
  /** Start pressed: a new run begins (fires once per run, before any points are scored). */
  onRunStart?: () => void;
  /** The run ended; `score` is the whole score shown on the result panel. */
  onGameOver?: (score: number) => void;
  /**
   * A moment worth a sound (see GameCue); fired synchronously, inside the input handler for
   * moves. `pitch` (semitones up) is only passed for cues that climb, like the coin.
   */
  onCue?: (cue: GameCue, pitch?: number) => void;
}

/**
 * Roy Runner: the loop, the input, and the drawing. The rules live in the pure parts it joins:
 * `Player` (moves), `Course` (what comes next), `RunState` (score, combo, hearts, missions)
 * and `Effects` (decoration).
 */
export class GameEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly renderer = new SpriteRenderer();
  private readonly player: Player;
  private readonly course: Course;
  private readonly fx: Effects;
  private run: RunState;

  private state: GameState = 'IDLE';
  private rafId = 0;
  private lastTs = 0;
  /** Seconds since the engine started drawing: drives every idle animation. */
  private clock = 0;

  private bgOffset = 0;
  private readonly backdrop = new Backdrop();
  private scrollSpeed: number = SCROLL_CONFIG.initialSpeed;

  /** 0..1 progress for the TRANSITION slide-in */
  private transitionT = 0;
  private transitionStartX = 0;
  private transitionTargetX = 0;

  private dyingT = 0;
  private dyingVy = 0;
  /** Seconds the result panel has been up. */
  private overT = 0;

  /** Personal best shown in the HUD; the owner keeps it current with setBest. */
  private best = 0;
  /** The run that just ended beat `best`. */
  private newBest = false;
  /** Obstacles cleared since the page opened, over every run: the coaching stops after a few. */
  private cleared = 0;
  private banner: { title: string; t: number } | null = null;
  private flying: FlyingChip[] = [];
  private readonly fireflies: Mote[];
  private readonly leaves: Mote[];
  private readonly hooks: GameEngineHooks;

  private readonly canvasW: number;
  private readonly canvasH: number;

  /** `rng` feeds the course and the effects; tests hand in a seeded one. */
  constructor(ctx: CanvasRenderingContext2D, hooks: GameEngineHooks = {}, rng: Rng = Math.random) {
    this.ctx = ctx;
    this.hooks = hooks;
    this.canvasW = CANVAS_CONFIG.width;
    this.canvasH = CANVAS_CONFIG.height;
    this.player = new Player(this.canvasW, this.canvasH);
    this.course = new Course(rng);
    this.fx = new Effects(rng);
    this.run = this.newRun();
    const mote = (top: number, bottom: number): Mote => ({
      x: rng() * this.canvasW,
      y: top + rng() * (bottom - top),
      phase: rng() * 6,
      speed: 0.5 + rng() * 0.9,
    });
    this.fireflies = Array.from({ length: FIREFLIES }, () => mote(150, 400));
    this.leaves = Array.from({ length: LEAVES }, () => mote(0, this.canvasH));
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  async init(): Promise<void> {
    const paths = [
      ...SPRITE_PATHS.player.wave,
      ...SPRITE_PATHS.player.run,
      ...SPRITE_PATHS.player.jumpUp,
      ...SPRITE_PATHS.player.jumpDown,
      ...SPRITE_PATHS.player.stand,
      ...SPRITE_PATHS.player.idle,
      ...SPRITE_PATHS.player.slide,
      ...SPRITE_PATHS.player.slideIn,
      ...SPRITE_PATHS.player.slideOut,
      ...SPRITE_PATHS.obstacles.ground.map(o => o.src),
      ...SPRITE_PATHS.obstacles.air.map(o => o.src),
      SPRITE_PATHS.background,
      SPRITE_PATHS.portrait,
    ];
    await this.renderer.preload(paths);
    // Ensure Press Start 2P is available before first draw
    try { await document.fonts.load(FONT_MD); } catch { /* ignore */ }
  }

  start(): void {
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  /**
   * Space / click / W / ArrowUp: start, jump (again in the air for the double jump), restart.
   * `repeat` marks a held key's auto-repeat, which may only repeat a ground move: it must not
   * spend the double jump or skip the result panel.
   */
  handleInput(repeat = false): void {
    switch (this.state) {
      case 'IDLE':
        if (!repeat) this.beginTransition();
        break;
      case 'PLAYING': {
        if (repeat && !this.player.isOnGround) break;
        const move = this.player.jump();
        if (move) this.onJump(move === 'double');
        break;
      }
      case 'GAMEOVER':
        if (!repeat && this.overT >= RESTART_LOCK_S) {
          this.resetGame();
          this.beginTransition();
        }
        break;
    }
  }

  /** S / ArrowDown: slide under air obstacles, or dive when in the air. `repeat` as in handleInput. */
  handleSlide(repeat = false): void {
    if (this.state !== 'PLAYING') return;
    if (repeat && !this.player.isOnGround) return;
    const move = this.player.slide();
    if (move === 'slide') {
      this.cue('slide');
      this.dust(4);
    } else if (move === 'dive') {
      this.cue('dive');
    }
  }

  /** Personal best to display. Ignores anything that is not a finite, non-negative number. */
  setBest(best: number): void {
    if (Number.isFinite(best) && best >= 0) this.best = Math.floor(best);
  }

  /** True while the game is waiting to be (re)started — i.e. a tap should begin play. */
  isAwaitingStart(): boolean {
    return this.state === 'IDLE' || this.state === 'GAMEOVER';
  }

  // ── Game loop ───────────────────────────────────────────────────────────────

  private readonly loop = (ts: number): void => {
    const dt = Math.min((ts - this.lastTs) / 1000, 0.1); // cap to 100 ms
    this.lastTs = ts;
    this.update(dt);
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  };

  // ── Update ──────────────────────────────────────────────────────────────────

  private update(dt: number): void {
    this.clock += dt;
    switch (this.state) {
      case 'IDLE':       this.player.update(dt);    break;
      case 'TRANSITION': this.updateTransition(dt); break;
      case 'PLAYING':    this.updatePlaying(dt);    break;
      case 'DYING':      this.updateDying(dt);      break;
      case 'GAMEOVER':
        this.overT += dt;
        this.fx.update(dt, 0);
        break;
    }
  }

  private updateTransition(dt: number): void {
    this.transitionT = Math.min(
      this.transitionT + dt / PLAYER_CONFIG.transitionDuration,
      1,
    );
    // Smooth ease-out
    const ease = 1 - Math.pow(1 - this.transitionT, 3);
    this.player.x = this.transitionStartX + (this.transitionTargetX - this.transitionStartX) * ease;

    // Scroll background at a fraction of game speed
    this.bgOffset += SCROLL_CONFIG.initialSpeed * 0.6 * dt;

    this.player.update(dt);

    if (this.transitionT >= 1) this.state = 'PLAYING';
  }

  private updatePlaying(dt: number): void {
    const { run, player } = this;
    run.tick(dt);

    // Gradually increase scroll speed
    this.scrollSpeed = Math.min(
      SCROLL_CONFIG.initialSpeed + SCROLL_CONFIG.acceleration * run.time,
      SCROLL_CONFIG.maxSpeed,
    );
    const scroll = this.scrollSpeed * dt;
    this.bgOffset += scroll;

    const event = player.update(dt);
    if (event === 'jump') this.onJump(false);
    else if (event === 'land') this.dust(3);
    else if (event === 'diveLand') { this.dust(8); this.fx.shake = Math.max(this.fx.shake, 3); }

    this.course.update(dt, {
      time: run.time,
      speed: this.scrollSpeed,
      collected: run.collected,
      hearts: run.hearts,
      maxHearts: RUN_CONFIG.hearts,
    });

    if (this.hitObstacles()) return;
    this.collectItems(dt);

    for (const f of this.flying) f.k += dt / CHIP_FLIGHT_S;
    this.flying = this.flying.filter(f => f.k < 1);
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t >= BANNER_SECONDS) this.banner = null;
    }
    this.fx.update(dt, scroll);
  }

  /** Collisions and close calls; true when the hit ended the run. */
  private hitObstacles(): boolean {
    const { player, run } = this;
    const box = player.getHitbox();
    for (const o of this.course.obstacles) {
      if (o.broken) continue;
      const ob = o.getHitbox();
      if (ob.x < box.x + box.w && ob.x + ob.w > box.x) {
        // Side by side: how much air is between them, above or below.
        o.minGap = Math.min(o.minGap, Math.max(ob.y - (box.y + box.h), box.y - (ob.y + ob.h)));
      }
      if (!o.hit && player.invulnerable <= 0 && overlaps(box, ob)) {
        o.hit = true;
        if (this.hurt(o)) return true;
      }
      if (!o.passed && ob.x + ob.w < box.x) {
        o.passed = true;
        this.cleared += 1;
        if (!o.hit && o.minGap >= 0 && o.minGap < RUN_CONFIG.closeGap) {
          const points = run.closeCall();
          this.fx.say(`CLOSE! +${points}`, player.centerX + 44, player.y - 6, C.shield);
          this.cue('close');
        }
      }
    }
    return false;
  }

  /** Roy ran into `o`; true when that was the last heart. */
  private hurt(o: Obstacle): boolean {
    const { player, fx } = this;
    const result = this.run.hit();
    if (result === 'shield') {
      o.broken = true;
      player.invulnerable = RUN_CONFIG.shieldInvulnerable;
      fx.shake = 8;
      fx.flash = 0.5;
      fx.puff(o.centerX, o.y + o.def.h / 2, 18, { colors: FX_COLORS.shield, spread: 380, life: 0.5, size: 4 });
      fx.say('SHIELD!', player.centerX + 30, player.y - 8, C.shield, 10);
      this.cue('shieldBreak');
      return false;
    }
    fx.shake = 9;
    fx.flash = 0.4;
    fx.puff(player.centerX, player.y + 40, 12, { colors: FX_COLORS.hurt, spread: 300, life: 0.45 });
    if (result === 'hurt') {
      player.invulnerable = RUN_CONFIG.hurtInvulnerable;
      fx.say('OUCH!', player.centerX + 20, player.y - 12, C.danger, 10);
      this.cue('hurt');
      return false;
    }
    this.triggerGameOver();
    return true;
  }

  private collectItems(dt: number): void {
    const { player, run } = this;
    const box = player.getHitbox();
    const royX = player.centerX;
    const chest = box.y + box.h / 2;
    const reachX = player.isSliding ? REACH_X_SLIDING : REACH_X;
    for (const it of this.course.items) {
      if (it.taken) continue;
      if (it.kind === 'coin' && run.magnet > 0) {
        const dx = royX - it.x;
        const dy = chest - it.y;
        const d = Math.hypot(dx, dy);
        if (d < RUN_CONFIG.magnetRadius && d > 1) {
          const pull = Math.min(d, RUN_CONFIG.magnetPull * dt);
          it.x += (dx / d) * pull;
          it.y += (dy / d) * pull;
        }
      }
      const cx = it.kind === 'chip' ? it.x + it.w / 2 : it.x;
      const reach = it.kind === 'chip' ? it.w / 2 + CHIP_REACH : reachX;
      if (Math.abs(cx - royX) >= reach || it.y <= box.y - REACH_Y || it.y >= box.y + box.h + REACH_Y) continue;
      it.taken = true;
      this.pickUp(it, cx);
    }
  }

  private pickUp(it: Item, cx: number): void {
    const { player, run, fx } = this;
    const sayX = player.centerX + 40;
    const sayY = player.y - 10;
    switch (it.kind) {
      case 'coin':
        run.coin();
        fx.puff(it.x, it.y, 5, { colors: FX_COLORS.coin, spread: 160, life: 0.3, gravity: 0, size: 2 });
        this.cue('coin', COIN_SCALE[run.chain % COIN_SCALE.length]);
        break;
      case 'chip': {
        const skill = RUNNER_SKILLS[it.skill];
        if (!skill || run.chip(it.skill) === 0) break;
        const color = groupColor(skill.group);
        this.flying.push({ skill: it.skill, w: it.w, fromX: it.x, fromY: it.y, k: 0 });
        fx.say(`+ ${skill.label}`, sayX + 10, sayY, color, 10);
        fx.puff(cx, it.y, 12, { colors: [color, C.white], spread: 260, life: 0.45, gravity: 0 });
        this.cue('chip');
        break;
      }
      case 'shield':
        run.gainShield();
        fx.say('SHIELD UP', sayX, sayY, C.shield, 10);
        this.cue('shield');
        break;
      case 'magnet':
        run.gainMagnet();
        fx.say('MAGNET!', sayX, sayY, C.magnet, 10);
        this.cue('magnet');
        break;
      case 'heart':
        // A heart Roy does not need is still worth something.
        if (run.heal()) fx.say('+1 HEART', sayX, sayY, C.danger, 10);
        else { run.coin(); fx.say('FULL HEALTH', sayX, sayY, C.parchment); }
        this.cue('heart');
        break;
    }
  }

  private updateDying(dt: number): void {
    this.dyingVy += DYING_GRAVITY * dt;
    this.player.y += this.dyingVy * dt;
    this.dyingT += dt;
    this.fx.update(dt, 0);
    if (this.dyingT >= DYING_SECONDS) {
      this.state = 'GAMEOVER';
      this.overT = 0;
    }
  }

  // ── Run events ──────────────────────────────────────────────────────────────

  private newRun(): RunState {
    return new RunState(RUNNER_SKILLS.length, event => this.onRunEvent(event));
  }

  private onRunEvent(event: RunEvent): void {
    const { fx, canvasW } = this;
    switch (event.type) {
      case 'combo':
        // Starts low enough that its rise ends under the combo panel, not behind it.
        fx.say(`x${event.mult}!`, canvasW - 70, 128, C.brass, 14);
        this.cue('combo', event.mult);
        break;
      case 'mission':
        // No floating text: the stack panel shows the bonus itself, and a text rising here
        // slid behind that panel.
        this.cue('mission');
        break;
      case 'zone':
        this.banner = { title: `ZONE ${event.index + 1} - ${event.name}`, t: 0 };
        this.cue('zone');
        break;
      case 'fullStack':
        fx.say(`FULL STACK! +${event.bonus}`, canvasW / 2, 150, C.brass, 14);
        fx.flash = 0.5;
        this.cue('fullStack');
        break;
    }
  }

  private onJump(double: boolean): void {
    const { player } = this;
    if (double) {
      // A ring of sparks under his feet: the air he pushed off.
      this.fx.puff(player.centerX, player.y + PLAYER_CONFIG.displayH - 6, 9, {
        colors: [C.white, C.shield], spread: 170, life: 0.3, gravity: 0, size: 3,
      });
      this.cue('doubleJump');
    } else {
      this.dust(4);
      this.cue('jump');
    }
  }

  /** Dust kicked up at Roy's feet. */
  private dust(count: number): void {
    this.fx.puff(this.player.centerX - 8, this.player.feetY - 2, count, {
      colors: FX_COLORS.dust, spread: 90, life: 0.32, gravity: 220, size: 3, lift: 40,
    });
  }

  // ── State transitions ───────────────────────────────────────────────────────

  private beginTransition(): void {
    this.state = 'TRANSITION';
    this.transitionT = 0;
    this.transitionStartX = this.player.x;
    this.transitionTargetX = this.canvasW * PLAYER_CONFIG.runFraction;
    this.player.animState = 'run';
    this.hooks.onRunStart?.();
    this.cue('start');
  }

  private triggerGameOver(): void {
    this.state = 'DYING';
    this.dyingT = 0;
    this.dyingVy = DYING_POP;
    this.player.animState = 'stand';
    this.player.invulnerable = 0;
    const final = this.run.finalScore;
    this.newBest = final > this.best;
    if (this.newBest) this.best = final;
    this.hooks.onGameOver?.(final);
    this.cue('crash');
    if (this.newBest) this.cue('newBest');
  }

  private cue(cue: GameCue, pitch?: number): void {
    try {
      if (pitch === undefined) this.hooks.onCue?.(cue);
      else this.hooks.onCue?.(cue, pitch);
    } catch {
      // Sound is optional: a Web Audio error must not kill the rAF loop and freeze the game.
    }
  }

  private resetGame(): void {
    this.run = this.newRun();
    this.newBest = false;
    this.scrollSpeed = SCROLL_CONFIG.initialSpeed;
    this.bgOffset = 0;
    this.banner = null;
    this.flying = [];
    this.course.reset();
    this.fx.reset();
    this.player.reset(this.canvasW);
    this.state = 'IDLE';
  }

  // ── Draw ────────────────────────────────────────────────────────────────────

  private draw(): void {
    const { ctx, canvasW, canvasH } = this;
    ctx.imageSmoothingEnabled = false;

    // The shake moves the whole world a few pixels; the HUD stays put.
    const shake = this.fx.shakeOffset();
    ctx.save();
    if (shake.x !== 0 || shake.y !== 0) {
      ctx.fillStyle = C.ink;
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.translate(shake.x, shake.y);
    }
    this.drawScrollingBackground();
    this.drawLight();
    this.drawItems();
    for (const o of this.course.obstacles) if (!o.broken) o.draw(ctx, this.renderer);
    this.drawCoaching();
    this.player.draw(ctx, this.renderer);
    this.drawAuras();
    this.fx.drawParticles(ctx);
    this.fx.drawTexts(ctx);
    ctx.restore();
    this.fx.drawFlash(ctx, canvasW, canvasH);

    this.drawHUD();

    switch (this.state) {
      case 'IDLE':     this.drawIdleUI();     break;
      case 'GAMEOVER': this.drawGameOverUI(); break;
    }
  }

  private drawScrollingBackground(): void {
    const { ctx } = this;
    const bgSrc = SPRITE_PATHS.background;
    const { tileW, tileH, top } = BACKGROUND_CONFIG;

    // Every other tile is mirrored, so neighbouring edges are the same column of pixels and
    // the loop has no seam whatever the art's edges look like. The pair repeats every 2 tiles.
    // Drawn from BACKGROUND_CONFIG.top, which puts the grass line on the ground.
    const offset = this.bgOffset % (tileW * 2);
    for (let i = 0; i < 3; i++) {
      const x = Math.round(i * tileW - offset);
      if (x >= this.canvasW || x + tileW <= 0) continue;
      this.renderer.draw(ctx, bgSrc, x, top, tileW, tileH, i % 2 === 1);
    }
  }

  /** The zone's light and how much of it is night (0..1), fading into the next zone. */
  private light(): { tint: readonly [number, number, number]; night: number; zone: number; next: number; fade: number } {
    const p = this.run.time / RUN_CONFIG.zoneSeconds;
    const zone = Math.floor(p) % ZONE_TINTS.length;
    const next = (zone + 1) % ZONE_TINTS.length;
    const into = p % 1;
    const k = into > 1 - ZONE_FADE ? (into - (1 - ZONE_FADE)) / ZONE_FADE : 0;
    const a = ZONE_TINTS[zone];
    const b = ZONE_TINTS[next];
    return {
      tint: [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))],
      night: (zone === NIGHT_ZONE ? 1 - k : 0) + (next === NIGHT_ZONE ? k : 0),
      zone,
      next,
      fade: k,
    };
  }

  /** The zone's tint over the forest, fireflies at night, drifting leaves, speed lines. */
  private drawLight(): void {
    const { ctx, canvasW, canvasH, clock } = this;
    const { tint, night, zone, next, fade } = this.light();
    if (tint[0] + tint[1] + tint[2] < 765) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${tint[0]},${tint[1]},${tint[2]})`;
      ctx.fillRect(-8, -8, canvasW + 16, canvasH + 16);
      ctx.globalCompositeOperation = 'source-over';
    }
    // The zone's own scenery goes over the tinted forest, above the grass line. The forest's
    // ground stays in every zone (tinted), so the feet line never moves. A scene that could not
    // be built (no offscreen canvas) draws nothing and the tinted forest stands in for it.
    const here = ZONE_SCENES[zone];
    const there = ZONE_SCENES[next];
    let painted = false;
    if (here) painted = this.backdrop.draw(ctx, here, there ? 1 : 1 - fade, this.bgOffset, clock, canvasW);
    if (there && fade > 0) painted = this.backdrop.draw(ctx, there, fade, this.bgOffset, clock, canvasW) || painted;
    // Fireflies belong to the forest at night: over the painted city they read as dust.
    if (night > 0 && !painted) {
      ctx.globalCompositeOperation = 'lighter';
      for (const f of this.fireflies) {
        const x = Math.round((((f.x - this.bgOffset * 0.3 * f.speed) % canvasW) + canvasW) % canvasW);
        const y = Math.round(f.y + Math.sin(clock * f.speed + f.phase) * 14);
        const glow = night * (0.5 + 0.5 * Math.sin(clock * 3 + f.phase));
        ctx.fillStyle = `rgba(214,255,120,${0.16 * glow})`;
        ctx.fillRect(x - 4, y - 4, 10, 10);
        ctx.fillStyle = `rgba(240,255,170,${glow})`;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const span = canvasW + 40;
    ctx.fillStyle = night > 0.5 ? '#5f7cc4' : '#b8d06a';
    for (const l of this.leaves) {
      const drift = 30 + l.speed * 30;
      const x = ((((l.x - this.bgOffset * 0.5 - clock * drift) % span) + span) % span) - 20;
      const y = (l.y + clock * drift * 0.6) % (CANVAS_CONFIG.groundY - 14);
      ctx.fillRect(Math.round(x + Math.sin(clock * 2 + l.phase) * 8), Math.round(y), 4, 2);
    }
    if (this.state === 'PLAYING' && this.scrollSpeed > SPEED_LINES_FROM) {
      const strength = (this.scrollSpeed - SPEED_LINES_FROM) / (SCROLL_CONFIG.maxSpeed - SPEED_LINES_FROM);
      ctx.fillStyle = `rgba(255,255,255,${0.22 * strength})`;
      for (let i = 0; i < 7; i++) {
        const y = 120 + ((i * 53 + Math.floor(clock * 14) * 37) % 270);
        const x = (i * 211 + Math.floor(clock * 30) * 97) % canvasW;
        ctx.fillRect(x, y, 46 + (i % 3) * 26, 2);
      }
    }
  }

  private drawItems(): void {
    const { ctx, clock } = this;
    for (const it of this.course.items) {
      if (it.taken) continue;
      if (it.kind === 'coin') {
        drawCoin(ctx, it.x, it.y, clock * 9 + it.x * 0.02);
      } else if (it.kind === 'chip') {
        const skill = RUNNER_SKILLS[it.skill];
        if (!skill) continue;
        const y = it.y + Math.sin(clock * 4 + it.skill) * 4;
        // A soft halo, so the chip reads as a prize and not as part of the forest.
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(Math.round(it.x) - 6, Math.round(y) - 17, it.w + 12, 34);
        drawChip(ctx, it.x, y, it.w, skill.label, groupColor(skill.group));
      } else {
        drawPowerUp(ctx, it.kind, it.x, it.y + Math.sin(clock * 4) * 5);
      }
    }
  }

  /** New players: the next obstacle carries the move it asks for. */
  private drawCoaching(): void {
    if (this.state !== 'PLAYING' || this.cleared >= COACHED_OBSTACLES) return;
    const royX = this.player.centerX;
    const next = this.course.obstacles.find(o => !o.broken && o.x > royX + 20);
    if (!next || next.x - royX > this.scrollSpeed * 0.95) return;
    const { ctx } = this;
    ctx.font = FONT_MD;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bob = Math.round(Math.sin(this.clock * 10) * 3);
    outlinedText(ctx, next.kind === 'air' ? 'SLIDE!' : 'JUMP!', Math.round(next.centerX), next.y - 20 + bob, C.white);
  }

  /** The shield's bubble around Roy and the magnet's badge over his head. */
  private drawAuras(): void {
    if (this.state !== 'PLAYING') return;
    const { ctx, player, run, clock } = this;
    const box = player.getHitbox();
    const cx = Math.round(box.x + box.w / 2);
    const top = Math.round(box.y);
    if (run.shield) {
      const pulse = Math.round(Math.sin(clock * 8) * 2);
      const w = box.w + 36 + pulse * 2;
      const h = box.h + 14 + pulse * 2;
      drawBubble(ctx, cx - w / 2, top - 8 - pulse, w, h, C.shield, 'rgba(111,214,232,0.14)');
    }
    // The badge blinks through the magnet's last seconds, so its end is no surprise.
    if (run.magnet > 0 && (run.magnet > MAGNET_WARN_S || Math.floor(clock * 8) % 2 === 0)) {
      drawPowerUp(ctx, 'magnet', cx, top - 26 + Math.round(Math.sin(clock * 6) * 2));
    }
  }

  private drawHUD(): void {
    const { ctx, run } = this;
    drawPlayerCard(ctx, this.renderer, {
      score: run.score, best: this.best, hearts: run.hearts, maxHearts: RUN_CONFIG.hearts, coins: run.coins,
    });
    drawStackPanel(ctx, { collected: run.collected, mission: run.mission });
    drawComboPanel(ctx, { mult: run.mult, hold: run.chainHold, shield: run.shield, magnet: run.magnet });

    for (const f of this.flying) {
      const skill = RUNNER_SKILLS[f.skill];
      if (!skill) continue;
      const k = 1 - (1 - f.k) ** 3;
      const to = pipCenter(f.skill);
      drawChip(ctx, lerp(f.fromX, to.x - f.w / 2, k), lerp(f.fromY, to.y, k), f.w, skill.label, groupColor(skill.group));
    }
    if (this.banner) drawZoneBanner(ctx, this.banner.title, this.banner.t);
  }

  private drawIdleUI(): void {
    const { ctx, canvasW, canvasH } = this;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';

    // Title, under the HUD panels and clear of Roy idling at the centre.
    ctx.font = FONT_XL;
    outlinedText(ctx, 'ROY RUNNER DX', canvasW / 2, canvasH * 0.27, C.parchment);

    if (Math.floor(this.clock * 2) % 2 === 0) {
      ctx.font = FONT_MD;
      outlinedText(ctx, '▶ PRESS START', canvasW / 2, canvasH * 0.36, C.brass);
    }

    ctx.font = FONT_SM;
    outlinedText(ctx, 'SPACE, CLICK OR TAP', canvasW / 2, canvasH * 0.43, C.parchment);
    outlinedText(ctx, 'JUMP AGAIN IN THE AIR - DOWN TO SLIDE OR DIVE', canvasW / 2, canvasH * 0.49, C.forestLight);
    outlinedText(ctx, "CATCH ROY'S SKILLS TO BUILD HIS STACK", canvasW / 2, canvasH * 0.55, C.forestLight);
  }

  private drawGameOverUI(): void {
    const { run } = this;
    drawRunOver(this.ctx, {
      score: run.finalScore,
      best: this.best,
      newBest: this.newBest,
      coins: run.coins,
      bestMult: run.bestMult,
      missions: run.missionsDone,
      collected: run.collected,
    }, this.overT >= RESTART_LOCK_S && Math.floor(this.clock * 2) % 2 === 0);
  }
}
