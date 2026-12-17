import { describe, expect, it } from 'vitest';
import { CANVAS_CONFIG, MOVES_CONFIG, PHYSICS_CONFIG, PLAYER_CONFIG } from './config';
import { Player, type PlayerEvent } from './Player';

const FRAME = 1 / 120;

function roy(): Player {
  const p = new Player(CANVAS_CONFIG.width, CANVAS_CONFIG.height);
  p.animState = 'run';
  return p;
}

/** Steps the player `seconds` on; returns the events and the highest lift on the way. */
function step(p: Player, seconds: number): { events: PlayerEvent[]; top: number } {
  const events: PlayerEvent[] = [];
  let top = p.lift;
  for (let t = 0; t < seconds; t += FRAME) {
    const e = p.update(FRAME);
    if (e) events.push(e);
    top = Math.max(top, p.lift);
  }
  return { events, top };
}

const APEX = (PHYSICS_CONFIG.jumpForce * PHYSICS_CONFIG.jumpForce) / (2 * PHYSICS_CONFIG.gravity);
const APEX_T = -PHYSICS_CONFIG.jumpForce / PHYSICS_CONFIG.gravity;

describe('Player jumps', () => {
  it('jumps from the ground, to the height the physics give, and lands', () => {
    const p = roy();
    expect(p.jump()).toBe('jump');
    expect(p.isOnGround).toBe(false);
    const { events, top } = step(p, 1);
    // Stepped physics top out a few px under the formula's apex.
    expect(top).toBeGreaterThan(APEX - 6);
    expect(top).toBeLessThanOrEqual(APEX + 0.5);
    expect(events).toEqual(['land']);
    expect(p.isOnGround).toBe(true);
    expect(p.lift).toBe(0);
  });

  it('jumps a second time in the air, once', () => {
    const p = roy();
    p.jump();
    step(p, APEX_T);
    expect(p.jump()).toBe('double');
    expect(p.velocityY).toBe(MOVES_CONFIG.doubleJumpForce);
    expect(p.jump()).toBeNull(); // no third
    const { top } = step(p, 1.5);
    const second = (MOVES_CONFIG.doubleJumpForce * MOVES_CONFIG.doubleJumpForce) / (2 * PHYSICS_CONFIG.gravity);
    expect(top).toBeGreaterThan(APEX + second - 10);
    // Still under the HUD panels (76 px tall, 8 px from the top).
    const headY = CANVAS_CONFIG.groundY - PLAYER_CONFIG.groundOffset - PLAYER_CONFIG.displayH - top;
    expect(headY).toBeGreaterThan(84);
  });

  it('gives the double jump back after landing', () => {
    const p = roy();
    p.jump();
    step(p, 0.2);
    p.jump();
    step(p, 2);
    expect(p.jump()).toBe('jump');
    step(p, 0.2);
    expect(p.jump()).toBe('double');
  });

  it('keeps a jump pressed just before landing and jumps on landing', () => {
    const p = roy();
    p.jump();
    // Fall to within the buffer zone above the ground.
    while (!(p.velocityY > 0 && p.lift < MOVES_CONFIG.bufferLift)) p.update(FRAME);
    expect(p.jump()).toBeNull(); // not the double jump: he is about to land
    const { events } = step(p, 0.1);
    expect(events).toEqual(['jump']);
    expect(p.isOnGround).toBe(false);
    expect(p.velocityY).toBeLessThan(0);
  });

  it('forgets a buffered jump that came too early', () => {
    const p = roy();
    p.jump();
    step(p, 0.1);
    p.jump(); // double
    step(p, 0.05);
    expect(p.jump()).toBeNull(); // third press, high in the air: buffered, but far from landing
    const { events } = step(p, 2);
    expect(events).toEqual(['land']);
    expect(p.isOnGround).toBe(true);
  });
});

describe('Player slide and dive', () => {
  it('slides on the ground for the slide time, once at a time', () => {
    const p = roy();
    expect(p.slide()).toBe('slide');
    expect(p.slide()).toBeNull();
    expect(p.isSliding).toBe(true);
    step(p, PLAYER_CONFIG.slideDuration + 0.05);
    expect(p.isSliding).toBe(false);
    expect(p.animState).toBe('run');
  });

  it('dives from the air: falls fast and lands in a slide', () => {
    const p = roy();
    p.jump();
    step(p, APEX_T);
    const lift = p.lift;
    expect(p.slide()).toBe('dive');
    expect(p.velocityY).toBe(MOVES_CONFIG.diveSpeed);
    expect(p.slide()).toBeNull(); // already diving
    // From the top of a jump the dive is on the ground in well under the plain fall's time.
    const { events } = step(p, lift / MOVES_CONFIG.diveSpeed + 0.02);
    expect(events).toEqual(['diveLand']);
    expect(p.isSliding).toBe(true);
    step(p, MOVES_CONFIG.diveSlide + 0.05);
    expect(p.isSliding).toBe(false);
  });

  it('lets a double jump cancel a dive', () => {
    const p = roy();
    p.jump();
    step(p, 0.15);
    p.slide();
    expect(p.jump()).toBe('double');
    const { events } = step(p, 2);
    expect(events).toEqual(['land']); // a plain landing, not a dive's slide
    expect(p.isSliding).toBe(false);
  });

  it('lets a jump cancel a slide', () => {
    const p = roy();
    p.slide();
    step(p, 0.1);
    expect(p.jump()).toBe('jump');
    p.update(FRAME);
    expect(p.isSliding).toBe(false);
  });
});

describe('Player invulnerability and reset', () => {
  it('counts the invulnerable time down to zero', () => {
    const p = roy();
    p.invulnerable = 0.5;
    step(p, 0.3);
    expect(p.invulnerable).toBeGreaterThan(0);
    step(p, 0.3);
    expect(p.invulnerable).toBe(0);
  });

  it('forgets every move on reset', () => {
    const p = roy();
    p.jump();
    step(p, 0.1);
    p.jump();
    p.slide();
    p.invulnerable = 1;
    p.reset(CANVAS_CONFIG.width);
    expect(p.isOnGround).toBe(true);
    expect(p.invulnerable).toBe(0);
    expect(p.jump()).toBe('jump');
    step(p, 0.1);
    expect(p.jump()).toBe('double');
    const { events } = step(p, 2);
    expect(events).toEqual(['land']);
  });
});
