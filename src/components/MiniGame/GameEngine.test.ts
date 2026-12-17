import { describe, it, expect, vi } from 'vitest';
import { CANVAS_CONFIG, PLAYER_CONFIG, RUN_CONFIG, SPRITE_PATHS } from './config';
import { GameEngine } from './GameEngine';
import type { Course, Item } from './course';
import { Obstacle } from './Obstacle';
import type { Player } from './Player';
import type { RunState } from './run';
import { seededRng } from './testRng';
import type { ObstacleDef } from './types';

/** The private parts the tests reach, without running the rAF loop. */
type EngineInternals = {
  best: number;
  newBest: boolean;
  state: string;
  overT: number;
  player: Player;
  course: Course;
  run: RunState;
  triggerGameOver(): void;
  update(dt: number): void;
};

const ctx = {} as CanvasRenderingContext2D;
const FRAME = 1 / 60;
const stump = SPRITE_PATHS.obstacles.ground[1] as ObstacleDef;
const FEET_Y = CANVAS_CONFIG.groundY - PLAYER_CONFIG.groundOffset;

/** An engine already in a run, with its cues recorded and an empty course ahead. */
function playing(hooks: { onGameOver?: (score: number) => void; onRunStart?: () => void } = {}) {
  const onCue = vi.fn();
  const engine = new GameEngine(ctx, { ...hooks, onCue }, seededRng(1));
  const e = engine as unknown as EngineInternals;
  engine.handleInput(); // IDLE -> TRANSITION
  while (e.state === 'TRANSITION') e.update(FRAME);
  onCue.mockClear();
  return { engine, e, onCue };
}

const cues = (onCue: ReturnType<typeof vi.fn>) => onCue.mock.calls.map(([c]) => c as string);

/** Puts an obstacle right on Roy. */
function obstacleOnRoy(e: EngineInternals): Obstacle {
  const o = new Obstacle('ground', stump, e.player.x + 10);
  e.course.obstacles.push(o);
  return o;
}

function itemOnRoy(e: EngineInternals, kind: Item['kind'], skill = -1): Item {
  const it: Item = { kind, x: e.player.centerX - (kind === 'chip' ? 30 : 0), y: FEET_Y - 46, w: kind === 'chip' ? 60 : 0, skill, taken: false };
  e.course.items.push(it);
  return it;
}

/** Runs the engine until `done` or for `seconds`. */
function run(e: EngineInternals, seconds: number, done: () => boolean = () => false): void {
  for (let t = 0; t < seconds && !done(); t += FRAME) e.update(FRAME);
}

describe('GameEngine scoreboard hooks', () => {
  it('reports a run start once per run, on the press that starts it', () => {
    const onRunStart = vi.fn();
    const engine = new GameEngine(ctx, { onRunStart });
    engine.handleInput(); // IDLE -> TRANSITION
    engine.handleInput(); // still in TRANSITION: no second start
    expect(onRunStart).toHaveBeenCalledTimes(1);
  });

  it('reports the whole score when the run ends and tracks a new best', () => {
    const onGameOver = vi.fn();
    const { engine, e } = playing({ onGameOver });
    engine.setBest(100);

    e.run.score = 150.9;
    e.triggerGameOver();
    expect(onGameOver).toHaveBeenCalledWith(150);
    expect(e.newBest).toBe(true);
    expect(e.best).toBe(150);
    expect(e.state).toBe('DYING');

    run(e, 3, () => e.overT >= 1);
    engine.handleInput(); // straight into a new run
    expect(e.state).toBe('TRANSITION');
    expect(e.newBest).toBe(false);
    expect(e.run.score).toBe(0);
    run(e, 2, () => e.state === 'PLAYING');
    e.run.score = 20;
    e.triggerGameOver();
    expect(e.newBest).toBe(false);
    expect(e.best).toBe(150);
    expect(onGameOver).toHaveBeenLastCalledWith(20);
  });

  it('ignores a best that is not a finite, non-negative number', () => {
    const engine = new GameEngine(ctx);
    const e = engine as unknown as EngineInternals;
    engine.setBest(42.7);
    for (const bad of [NaN, -1, Infinity]) engine.setBest(bad);
    expect(e.best).toBe(42);
  });
});

describe('GameEngine moves and their cues', () => {
  it('keeps playing when the sound throws', () => {
    const engine = new GameEngine(ctx, { onCue: () => { throw new Error('InvalidStateError'); } });
    expect(() => engine.handleInput()).not.toThrow();
    expect((engine as unknown as EngineInternals).state).toBe('TRANSITION');
  });

  it('cues the start of a run once', () => {
    const onCue = vi.fn();
    const engine = new GameEngine(ctx, { onCue });
    engine.handleInput();
    engine.handleInput();
    expect(onCue.mock.calls).toEqual([['start']]);
  });

  it('cues a jump, then a double jump, then nothing', () => {
    const { engine, e, onCue } = playing();
    engine.handleInput();
    run(e, 0.2);
    engine.handleInput();
    engine.handleInput(); // no third jump
    expect(cues(onCue)).toEqual(['jump', 'doubleJump']);
  });

  it('cues a slide only when one starts, and a dive from the air', () => {
    const { engine, e, onCue } = playing();
    engine.handleSlide();
    engine.handleSlide(); // already sliding
    expect(cues(onCue)).toEqual(['slide']);
    run(e, 1);
    onCue.mockClear();
    engine.handleInput();
    run(e, 0.2);
    engine.handleSlide();
    engine.handleSlide(); // already diving
    expect(cues(onCue)).toEqual(['jump', 'dive']);
  });

  it('lets a held key hop again on the ground, but never double jump, dive or start a run', () => {
    const idle = new GameEngine(ctx);
    idle.handleInput(true);
    expect((idle as unknown as EngineInternals).state).toBe('IDLE');

    const { engine, e, onCue } = playing();
    engine.handleInput(true); // on the ground: a repeat jumps
    run(e, 0.2);
    engine.handleInput(true); // in the air: ignored
    engine.handleSlide(true); // in the air: ignored
    expect(cues(onCue)).toEqual(['jump']);
    run(e, 1);
    engine.handleSlide(true); // on the ground: a repeat slides
    expect(cues(onCue)).toEqual(['jump', 'slide']);
  });

  it('cues the jump a buffered press makes on landing', () => {
    const { engine, e, onCue } = playing();
    engine.handleInput();
    run(e, 0.1);
    engine.handleInput(); // double
    run(e, 1.2, () => e.player.velocityY > 0 && e.player.lift < 20);
    onCue.mockClear();
    engine.handleInput(); // about to land: kept for the landing
    expect(cues(onCue)).toEqual([]);
    run(e, 0.2, () => cues(onCue).includes('jump'));
    expect(cues(onCue)).toEqual(['jump']);
  });
});

describe('GameEngine hits, hearts and the end of a run', () => {
  it('takes a heart on a hit, once per obstacle, and Roy cannot be hit for a while', () => {
    const { e, onCue } = playing();
    obstacleOnRoy(e);
    e.update(FRAME);
    expect(e.run.hearts).toBe(RUN_CONFIG.hearts - 1);
    expect(cues(onCue)).toContain('hurt');
    expect(e.player.invulnerable).toBeGreaterThan(1);

    obstacleOnRoy(e); // a second one while he blinks: no harm
    run(e, 0.3);
    expect(e.run.hearts).toBe(RUN_CONFIG.hearts - 1);
    expect(e.state).toBe('PLAYING');
  });

  it('ends the run on the last heart: crash, the score reported once, then the result', () => {
    const onGameOver = vi.fn();
    const { engine, e, onCue } = playing({ onGameOver });
    engine.setBest(1_000_000);
    e.run.hearts = 1;
    e.run.score = 321;
    obstacleOnRoy(e);
    e.update(FRAME);
    expect(e.state).toBe('DYING');
    expect(cues(onCue)).toContain('crash');
    expect(cues(onCue)).not.toContain('newBest');
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver.mock.calls[0][0]).toBeGreaterThanOrEqual(321);
    expect(engine.isAwaitingStart()).toBe(false);

    run(e, 2, () => e.state === 'GAMEOVER');
    expect(e.state).toBe('GAMEOVER');
    expect(engine.isAwaitingStart()).toBe(true);
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it('cues a new best after the crash', () => {
    const { engine, e, onCue } = playing();
    engine.setBest(10);
    e.run.score = 50;
    e.triggerGameOver();
    expect(cues(onCue)).toEqual(['crash', 'newBest']);
  });

  it('does not restart for a moment after the result appears, nor on a held key', () => {
    const onRunStart = vi.fn();
    const { engine, e } = playing({ onRunStart });
    onRunStart.mockClear();
    e.triggerGameOver();
    run(e, 2, () => e.state === 'GAMEOVER');
    engine.handleInput(); // mashed at once: ignored
    expect(e.state).toBe('GAMEOVER');
    run(e, 1);
    engine.handleInput(true); // a key still held from the run: ignored
    expect(e.state).toBe('GAMEOVER');
    engine.handleInput();
    expect(e.state).toBe('TRANSITION');
    expect(onRunStart).toHaveBeenCalledTimes(1);
    expect(e.course.obstacles).toHaveLength(0);
    expect(e.run.hearts).toBe(RUN_CONFIG.hearts);
  });

  it('lets the shield smash one obstacle', () => {
    const { e, onCue } = playing();
    e.run.gainShield();
    const o = obstacleOnRoy(e);
    e.update(FRAME);
    expect(e.run.hearts).toBe(RUN_CONFIG.hearts);
    expect(e.run.shield).toBe(false);
    expect(o.broken).toBe(true);
    expect(cues(onCue)).toContain('shieldBreak');
    e.update(FRAME);
    expect(e.course.obstacles).not.toContain(o);
  });
});

describe('GameEngine pickups', () => {
  it('collects a coin on Roy: points, a coin count and a climbing pitch', () => {
    const { e, onCue } = playing();
    itemOnRoy(e, 'coin');
    e.update(FRAME);
    expect(e.run.coins).toBe(1);
    itemOnRoy(e, 'coin');
    e.update(FRAME);
    const coinCues = onCue.mock.calls.filter(([c]) => c === 'coin');
    expect(coinCues).toHaveLength(2);
    expect(coinCues[1][1]).toBeGreaterThan(coinCues[0][1] as number);
  });

  it('leaves a coin that is out of reach', () => {
    const { e } = playing();
    const far = itemOnRoy(e, 'coin');
    far.y = FEET_Y - 250; // far over his head
    e.update(FRAME);
    expect(e.run.coins).toBe(0);
    expect(far.taken).toBe(false);
  });

  it('collects a skill chip into the stack', () => {
    const { e, onCue } = playing();
    itemOnRoy(e, 'chip', 2);
    e.update(FRAME);
    expect(e.run.collected[2]).toBe(true);
    expect(cues(onCue)).toContain('chip');
  });

  it('picks up the shield, the magnet and a heart', () => {
    const { e, onCue } = playing();
    itemOnRoy(e, 'shield');
    itemOnRoy(e, 'magnet');
    e.run.hearts = 2;
    itemOnRoy(e, 'heart');
    e.update(FRAME);
    expect(e.run.shield).toBe(true);
    expect(e.run.magnet).toBeGreaterThan(0);
    expect(e.run.hearts).toBe(3);
    expect(cues(onCue)).toEqual(expect.arrayContaining(['shield', 'magnet', 'heart']));
  });

  it('pulls coins to Roy while the magnet is on', () => {
    const { e } = playing();
    e.run.gainMagnet();
    const coin = itemOnRoy(e, 'coin');
    coin.x = e.player.centerX + 120;
    coin.y = FEET_Y - 150;
    run(e, 1, () => coin.taken);
    expect(coin.taken).toBe(true);
    expect(e.run.coins).toBe(1);
  });

  it('counts a close call for an obstacle cleared by a hair', () => {
    const { e, onCue } = playing();
    // The obstacle's last few px are still under Roy, who is 6 px above it and starting to fall.
    const o = new Obstacle('ground', stump, 0);
    const roy = e.player.getHitbox();
    const hit = o.getHitbox();
    o.x = roy.x + 5 - (hit.x + hit.w);
    e.course.obstacles.push(o);
    e.player.isOnGround = false;
    e.player.y = o.getHitbox().y - 6 - roy.h;
    e.player.velocityY = 0;
    run(e, 1, () => o.passed);
    expect(o.passed).toBe(true);
    expect(e.run.hearts).toBe(RUN_CONFIG.hearts);
    expect(e.run.closeCalls).toBe(1);
    expect(cues(onCue)).toContain('close');
  });
});
