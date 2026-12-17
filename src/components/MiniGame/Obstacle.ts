import { CANVAS_CONFIG, OBSTACLE_CONFIG, PLAYER_CONFIG } from './config';
import type { AABB, ObstacleDef, ObstacleKind } from './types';
import type { SpriteRenderer } from './SpriteRenderer';
import { drawContactShadow } from './shadow';

// ─── Single obstacle ──────────────────────────────────────────────────────────

export class Obstacle {
  x: number;
  readonly y: number;
  readonly def: ObstacleDef;
  readonly kind: ObstacleKind;
  /**
   * The least vertical clearance (px) between Roy's hitbox and this one while they overlapped
   * side to side; a small one when he is past it is a close call. Negative when he went
   * through it (he could not be hit at the time).
   */
  minGap = Number.POSITIVE_INFINITY;
  /** Roy ran into it: it hurts once, however long he stays inside it. */
  hit = false;
  /** Roy is past it (counted once). */
  passed = false;
  /** A shield smashed it: it is gone from the course. */
  broken = false;

  /** `x` is the left edge; by default just off the right edge of the canvas. */
  constructor(kind: ObstacleKind, def: ObstacleDef, x: number = CANVAS_CONFIG.width + 20) {
    this.kind = kind;
    this.def = def;
    this.x = x;

    if (kind === 'ground') {
      // Feet touch the visual ground line
      this.y = CANVAS_CONFIG.groundY - def.h - PLAYER_CONFIG.groundOffset;
    } else {
      // Air obstacle: a fixed lift above the feet line (see OBSTACLE_CONFIG.airLift)
      this.y = CANVAS_CONFIG.groundY - PLAYER_CONFIG.groundOffset - OBSTACLE_CONFIG.airLift - def.h;
    }
  }

  update(dt: number, scrollSpeed: number): void {
    this.x -= scrollSpeed * dt;
  }

  isOffScreen(): boolean {
    return this.x + this.def.w < 0;
  }

  get centerX(): number {
    return this.x + this.def.w / 2;
  }

  getHitbox(): AABB {
    const i = Math.min(
      OBSTACLE_CONFIG.hitboxInset,
      Math.floor(Math.min(this.def.w, this.def.h) * OBSTACLE_CONFIG.hitboxInsetShare),
    );
    return {
      x: this.x + i,
      y: this.y + i,
      w: this.def.w - i * 2,
      h: this.def.h - i * 2,
    };
  }

  draw(ctx: CanvasRenderingContext2D, renderer: SpriteRenderer): void {
    if (this.kind === 'ground') {
      drawContactShadow(ctx, this.x + this.def.w / 2, this.def.w * 0.7);
    }
    renderer.draw(ctx, this.def.src, this.x, this.y, this.def.w, this.def.h);
  }
}
