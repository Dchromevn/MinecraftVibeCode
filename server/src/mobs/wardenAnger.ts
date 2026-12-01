import { WARDEN as W, WARDEN_POSE as P, type WardenPose } from "../../../shared/src/index.js";
import type { ServerPlayer } from "../player.js";
import { type SculkPoint, distance } from "../sculk/sculkIndex.js";
import { Mob } from "./mob.js";

export type WardenTarget = ServerPlayer | Mob;
export interface WardenSound { at: SculkPoint; from?: WardenTarget; projectileOrigin?: SculkPoint }
export const wardenTarget = (t: WardenTarget): boolean => !t.dead && (t instanceof Mob ? t.def.key !== "warden" : !t.admin && !t.flying);
export const horizontal = (a: SculkPoint, b: SculkPoint): number => Math.hypot(a.x - b.x, a.z - b.z);

export class WardenMind {
  readonly anger = new Map<WardenTarget, number>();
  private readonly projectiles = new Map<WardenTarget, number>();
  sound: (WardenSound & { arrive: number }) | null = null;
  investigate: SculkPoint | null = null;
  target: WardenTarget | null = null;
  age = 0;
  lastEvidence = 0;
  nextHear = 0;
  nextTouch = 0;
  nextSniff = 0;
  lastMelee = 0;
  nextSonic = 0;
  targetSince = 0;
  pose: WardenPose = P.IDLE;
  until = 0;

  add(t: WardenTarget, points: number): void {
    if (!wardenTarget(t)) return;
    this.anger.set(t, Math.min(W.ANGER_MAX, (this.anger.get(t) ?? 0) + points));
    this.lastEvidence = this.age;
  }

  decay(online: ReadonlySet<ServerPlayer>, mobs: readonly Mob[], decay: boolean): void {
    for (const [target, amount] of this.anger) {
      const valid = wardenTarget(target) && (target instanceof Mob ? mobs.includes(target) : online.has(target));
      const next = amount - Number(decay);
      if (!valid || next <= 0) this.anger.delete(target);
      else if (decay) this.anger.set(target, next);
    }
    for (const [target, tick] of this.projectiles) if (this.age - tick > W.PROJECTILE_REPEAT_TICKS) this.projectiles.delete(target);
  }

  hottest(m: Mob): WardenTarget | null {
    let best: WardenTarget | null = null, points = 0;
    for (const [target, anger] of this.anger) {
      if (anger < W.ANGRY || distance(m, target) > W.FOLLOW_RADIUS) continue;
      if (!best || ((best instanceof Mob) === (target instanceof Mob) ? anger > points : best instanceof Mob)) {
        best = target;
        points = anger;
      }
    }
    return best;
  }

  arrived(m: Mob): void {
    const sound = this.sound;
    if (!sound || this.age < sound.arrive) return;
    this.sound = null;
    this.nextHear = this.age + W.HEARING_COOLDOWN_TICKS;
    this.lastEvidence = this.age;
    this.investigate = sound.at;
    const source = sound.from;
    if (!source || !wardenTarget(source)) return;
    if (!sound.projectileOrigin) return this.add(source, W.ANGER_HEAR);
    if (distance(m, sound.projectileOrigin) > W.PROJECTILE_SOURCE_RADIUS) return;
    const previous = this.projectiles.get(source);
    this.add(source, previous !== undefined && this.age - previous <= W.PROJECTILE_REPEAT_TICKS ? W.ANGER_HEAR : W.ANGER_PROJECTILE);
    this.projectiles.set(source, this.age);
  }

  get maxAnger(): number { return Math.max(0, ...this.anger.values()); }
  get remaining(): number { return Math.max(0, this.until - this.age); }
}
