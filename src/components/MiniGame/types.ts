/** DYING is the short fall between the last hit and the result panel. */
export type GameState = 'IDLE' | 'TRANSITION' | 'PLAYING' | 'DYING' | 'GAMEOVER';

export type PlayerAnimState =
  | 'wave'
  | 'run'
  | 'jumpUp'
  | 'jumpDown'
  | 'stand'
  | 'idle'
  | 'slide';

export interface AABB {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ObstacleDef {
  readonly src: string;
  readonly w: number;
  readonly h: number;
}

export type ObstacleKind = 'ground' | 'air';

/**
 * Moments the engine announces for sound. Moves are announced only when they actually happen
 * (a jump that left the ground, a dive that started). `crash` is the end of the run, `hurt` a
 * lost heart with the run still on; `newBest` follows a crash that beat the best.
 */
export type GameCue =
  | 'start'
  | 'jump'
  | 'doubleJump'
  | 'slide'
  | 'dive'
  | 'coin'
  | 'chip'
  | 'combo'
  | 'close'
  | 'shield'
  | 'shieldBreak'
  | 'magnet'
  | 'heart'
  | 'hurt'
  | 'mission'
  | 'zone'
  | 'fullStack'
  | 'crash'
  | 'newBest';
