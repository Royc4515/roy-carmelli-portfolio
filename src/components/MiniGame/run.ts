import { RUN_CONFIG as R } from './config';

/** What a run announces besides its numbers, for sound, banners and floating text. */
export type RunEvent =
  | { type: 'combo'; mult: number }
  | { type: 'mission'; bonus: number }
  | { type: 'zone'; index: number; name: string }
  | { type: 'fullStack'; bonus: number };

export type MissionKind = 'coins' | 'combo' | 'chips' | 'close';

export interface Mission {
  kind: MissionKind;
  goal: number;
  text: string;
}

/** Played in order, then again from the top. Combo goals are levels to reach; the rest count up. */
export const MISSIONS: readonly Mission[] = [
  { kind: 'coins', goal: 15, text: 'GRAB 15 COINS' },
  { kind: 'combo', goal: 3, text: 'REACH COMBO X3' },
  { kind: 'chips', goal: 2, text: 'GRAB 2 SKILLS' },
  { kind: 'close', goal: 2, text: '2 CLOSE CALLS' },
  { kind: 'coins', goal: 40, text: 'GRAB 40 COINS' },
  { kind: 'combo', goal: 6, text: 'REACH COMBO X6' },
];

/** Each zone is a place with its own scenery (GameEngine's ZONE_SCENES follows this order). */
export const ZONES = ['FOREST', 'GOLDEN HILLS', 'CITY LIGHTS'] as const;

/** What the HUD shows of the current mission. */
export interface MissionView {
  text: string;
  value: number;
  goal: number;
}

/** What a hit did: the shield took it, a heart was lost, or the run is over. */
export type HitResult = 'shield' | 'hurt' | 'dead';

/**
 * One run's numbers: score, coins, the combo chain, hearts, power-ups, the collected skill
 * chips, missions and zones. Pure (no canvas, no clock of its own), so the rules are tested
 * directly and the server's plausibility bound is checked against a perfect run of them.
 */
export class RunState {
  /** Seconds of play. */
  time = 0;
  score = 0;
  coins = 0;
  hearts: number = R.hearts;
  chain = 0;
  /** Seconds the chain has left. */
  chainTimer = 0;
  bestMult = 1;
  closeCalls = 0;
  shield = false;
  /** Seconds of magnet left. */
  magnet = 0;
  missionsDone = 0;
  zone = 0;
  /** Which skill chips were collected, by index. */
  readonly collected: boolean[];

  private missionIndex = 0;
  /** The counter's value when the current mission began. */
  private missionBase = 0;
  /** Seconds until the next mission starts; the HUD shows the finished one meanwhile. */
  private missionRest = 0;
  /** Seconds the current mission has been up. */
  private missionAge = 0;
  private readonly emit: (event: RunEvent) => void;

  constructor(skillCount: number, emit: (event: RunEvent) => void = () => {}) {
    this.collected = Array<boolean>(Math.max(0, Math.floor(skillCount))).fill(false);
    this.emit = emit;
  }

  get mult(): number {
    return 1 + Math.min(R.maxMult - 1, Math.floor(this.chain / R.chainPerMult));
  }

  get chips(): number {
    return this.collected.reduce((n, got) => n + (got ? 1 : 0), 0);
  }

  get stackFull(): boolean {
    return this.chips === this.collected.length;
  }

  /** How full the chain's timer is, 0..1. */
  get chainHold(): number {
    return Math.max(0, Math.min(1, this.chainTimer / R.chainHold));
  }

  /** The mission in play, or `null` in the rest after one is done. */
  get mission(): MissionView | null {
    if (this.missionRest > 0) return null;
    const m = MISSIONS[this.missionIndex];
    return { text: m.text, goal: m.goal, value: Math.max(0, Math.min(m.goal, this.missionValue(m))) };
  }

  /** Advances the run by `dt` seconds of play. */
  tick(dt: number): void {
    if (!(dt > 0)) return;
    this.time += dt;
    this.add(R.passivePerSecond * this.mult * dt);

    if (this.chainTimer > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) this.breakChain();
    }
    if (this.magnet > 0) this.magnet = Math.max(0, this.magnet - dt);

    if (this.missionRest > 0) {
      this.missionRest -= dt;
      if (this.missionRest <= 0) this.beginMission();
    } else {
      this.missionAge += dt;
      this.checkMission();
    }

    const zone = Math.floor(this.time / R.zoneSeconds);
    if (zone !== this.zone) {
      this.zone = zone;
      this.emit({ type: 'zone', index: zone, name: ZONES[zone % ZONES.length] });
    }
  }

  /** A coin was picked up; returns the points it gave. */
  coin(): number {
    this.coins += 1;
    const points = this.add(R.coin * this.mult);
    this.bump(R.chainCoin);
    return points;
  }

  /** An obstacle was cleared by a hair; returns the points. */
  closeCall(): number {
    this.closeCalls += 1;
    const points = this.add(R.closeCall * this.mult);
    this.bump(R.chainClose);
    return points;
  }

  /** Skill chip `index` was picked up; returns the points (0 for one already held or unknown). */
  chip(index: number): number {
    if (!Number.isInteger(index) || index < 0 || index >= this.collected.length) return 0;
    if (this.collected[index]) return 0;
    this.collected[index] = true;
    let points = this.add(R.chip * this.mult);
    this.bump(R.chainChip);
    if (this.stackFull) {
      points += this.add(R.fullStack);
      this.emit({ type: 'fullStack', bonus: R.fullStack });
    }
    return points;
  }

  gainShield(): void {
    this.shield = true;
  }

  gainMagnet(): void {
    this.magnet = R.magnetSeconds;
  }

  /** Gives a heart back; false when Roy already has them all. */
  heal(): boolean {
    if (this.hearts >= R.hearts) return false;
    this.hearts += 1;
    return true;
  }

  /** Roy ran into an obstacle. */
  hit(): HitResult {
    if (this.shield) {
      this.shield = false;
      return 'shield';
    }
    this.hearts = Math.max(0, this.hearts - 1);
    this.breakChain();
    return this.hearts > 0 ? 'hurt' : 'dead';
  }

  /** The whole score, as the board and the HUD show it. */
  get finalScore(): number {
    return Math.floor(this.score);
  }

  // ── Internals ───────────────────────────────────────────────────────────────

  private add(points: number): number {
    this.score = Math.min(R.maxScore, this.score + points);
    return points;
  }

  private bump(chain: number): void {
    const before = this.mult;
    this.chain += chain;
    this.chainTimer = R.chainHold;
    const mult = this.mult;
    if (mult > before) {
      this.bestMult = Math.max(this.bestMult, mult);
      this.emit({ type: 'combo', mult });
    }
  }

  private breakChain(): void {
    this.chain = 0;
    this.chainTimer = 0;
  }

  private counter(kind: MissionKind): number {
    switch (kind) {
      case 'coins': return this.coins;
      case 'chips': return this.chips;
      case 'close': return this.closeCalls;
      case 'combo': return this.mult;
    }
  }

  private missionValue(m: Mission): number {
    // A combo goal is a level to stand on, not an amount gathered since the mission began.
    return m.kind === 'combo' ? this.mult : this.counter(m.kind) - this.missionBase;
  }

  private checkMission(): void {
    const m = MISSIONS[this.missionIndex];
    if (this.missionValue(m) < m.goal) {
      // Close calls and high combos are not for everyone: a mission that stays undone moves on.
      if (this.missionAge >= R.missionPatience) this.beginMission();
      return;
    }
    this.missionsDone += 1;
    this.add(R.mission);
    this.missionRest = R.missionRest;
    this.emit({ type: 'mission', bonus: R.mission });
  }

  private beginMission(): void {
    this.missionRest = 0;
    this.missionAge = 0;
    for (let tries = 0; tries < MISSIONS.length; tries++) {
      this.missionIndex = (this.missionIndex + 1) % MISSIONS.length;
      const m = MISSIONS[this.missionIndex];
      // A chip mission the remaining chips cannot finish would block every mission after it.
      if (m.kind === 'chips' && this.collected.length - this.chips < m.goal) continue;
      break;
    }
    this.missionBase = this.counter(MISSIONS[this.missionIndex].kind);
  }
}
