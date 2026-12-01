import { NET, WARDEN as W, WARDEN_POSE as P, applyEffect, lineBlocked, randInt, wardenLow,
  type MobMove, type ServerMsg, type WardenPose } from "../../../shared/src/index.js";
import { type SculkPoint, distance, tuple } from "../sculk/sculkIndex.js";
import { type Brain, face } from "./brain.js";
import { Mob } from "./mob.js";
import type { HurtOpts, MobDamage, MobHost, Mobs } from "./mobs.js";
import { type WardenMind, type WardenSound, type WardenTarget, horizontal, wardenTarget } from "./wardenAnger.js";

const TICKS = NET.SERVER_TICK_RATE;
const STILL: MobMove = { vx: 0, vz: 0, jump: false };

export class WardenBrain {
  readonly active = new Set<Mob>();

  constructor(private readonly mobs: Mobs, private readonly host: MobHost, private readonly pathBrain: Brain) {}

  spawn(m: Mob, emerging: boolean): void {
    this.active.add(m);
    const s = m.warden!;
    if (emerging) this.pose(m, s, P.EMERGE, W.EMERGE_TICKS, "emerge");
    s.nextSniff = s.until + this.sniffDelay();
  }

  near(at: SculkPoint, radius: number): boolean {
    for (const m of this.active) if (!m.dead && distance(m, at) <= radius) return true;
    return false;
  }

  hear(sound: WardenSound, frequency: number, blocked: (from: SculkPoint, to: SculkPoint) => boolean,
    visual: (at: SculkPoint, msg: Extract<ServerMsg, { t: "sculkFx" }>) => void): void {
    if (sound.from && (!wardenTarget(sound.from) || (!(sound.from instanceof Mob) && sound.from.sneaking && !sound.projectileOrigin))) return;
    const { x, y, z } = sound.at;
    const from = { x, y, z };
    for (const m of this.active) {
      const s = m.warden!, to = { x: m.x, y: m.eyeY, z: m.z }, d = distance(from, to);
      if (m.dead || wardenLow(s.pose) || s.sound || s.age < s.nextHear || d > W.HEARING_RADIUS || blocked(from, to)) continue;
      const ticks = Math.max(1, Math.ceil(d));
      s.sound = { ...sound, at: from, arrive: s.age + ticks };
      visual(to, { t: "sculkFx", kind: "vibration", from: tuple(from), to: tuple(to), ticks, frequency });
    }
  }

  hurt(m: Mob, s: WardenMind, source: MobDamage, opts: HurtOpts): void {
    const t = opts.by ?? opts.byMob;
    if (!t || source === "arrow" || !wardenTarget(t)) return;
    s.add(t, W.ANGER_HURT);
    if (distance(m, t) <= W.SKIP_ROAR_RADIUS) {
      s.target = t;
      s.targetSince = s.age;
      this.pose(m, s, P.IDLE, 0);
    }
  }

  /** null means the digging animation finished and the mob can be removed. */
  tick(m: Mob, s: WardenMind): MobMove | null {
    s.age++;
    const players = this.host.online();
    if (s.age % W.DARK_PULSE_TICKS === 0) for (const p of players) {
      if (!wardenTarget(p) || distance(m, p) > W.DARK_RADIUS) continue;
      applyEffect(p.state, "darkness", W.DARK_S);
      p.stateDirty = true;
    }
    if (wardenLow(s.pose)) {
      if (s.remaining > 0) return STILL;
      if (s.pose === P.DIG) return null;
      this.pose(m, s, P.IDLE, 0);
      s.lastEvidence = s.age;
    }
    s.arrived(m);
    const decay = s.age % TICKS === 0;
    if (s.anger.size || decay) s.decay(new Set(players), this.mobs.list, decay);
    const nearby = (): WardenTarget[] => [...players, ...this.mobs.list].filter(t => wardenTarget(t) &&
      Math.abs(t.y - m.y) <= W.SNIFF_Y && horizontal(m, t) <= W.SNIFF_XZ);
    if (s.age >= s.nextTouch) {
      const touched = nearby().find(t => Math.abs(t.y - m.y) <= W.TOUCH_Y &&
        horizontal(m, t) < (m.width + (t instanceof Mob ? t.width : 0.6)) / 2);
      if (touched) s.add(touched, W.ANGER_TOUCH);
      s.nextTouch = s.age + W.TOUCH_COOLDOWN_TICKS;
    }
    if (s.target) {
      const anger = s.anger.get(s.target);
      if (anger === undefined || (anger < W.ANGRY && s.pose !== P.ROAR) || distance(m, s.target) > W.FOLLOW_RADIUS) s.target = null;
    }
    m.target = s.target instanceof Mob ? null : s.target;
    if (s.pose === P.ROAR || s.pose === P.SNIFF || s.pose === P.SONIC) {
      if (s.remaining > 0) return STILL;
      this.finish(m, s, nearby);
    }
    if (s.pose === P.ATTACK && s.remaining <= 0) this.pose(m, s, P.IDLE, 0);

    const hottest = s.hottest(m);
    if (hottest && hottest !== s.target) {
      s.target = hottest;
      s.targetSince = s.age;
      face(m, hottest.x, hottest.z);
      this.pose(m, s, P.ROAR, W.ROAR_TICKS, "roar");
      return STILL;
    }
    if (s.target) return this.attack(m, s, s.target);
    if (s.age - s.lastEvidence >= W.DESPAWN_TICKS && !s.sound && !nearby().length) {
      this.pose(m, s, P.DIG, W.DIG_TICKS);
      return STILL;
    }
    if (s.age >= s.nextSniff) {
      s.nextSniff = s.age + this.sniffDelay();
      if (s.investigate || nearby().length) {
        this.pose(m, s, P.SNIFF, W.SNIFF_TICKS);
        return STILL;
      }
    }
    const dest = s.investigate;
    if (!dest || (horizontal(m, dest) < W.INVESTIGATED_XZ && Math.abs(m.y - dest.y) < W.MELEE_VERTICAL)) {
      s.investigate = null;
      return STILL;
    }
    return this.chase(m, dest, W.WALK);
  }

  private finish(m: Mob, s: WardenMind, nearby: () => WardenTarget[]): void {
    if (s.pose === P.ROAR && s.target) s.add(s.target, W.ANGER_ROAR);
    if (s.pose === P.SNIFF) {
      const t = nearby().sort((a, b) => distance(m, a) - distance(m, b))[0];
      if (t) s.add(t, W.ANGER_SNIFF);
      s.nextSniff = s.age + this.sniffDelay();
    }
    if (s.pose === P.SONIC) {
      const t = s.target;
      s.nextSonic = s.age + W.SONIC_DURATION_TICKS - W.CHARGE_TICKS + W.SONIC_COOLDOWN_TICKS; // jar: 60 tick hành động + hồi 40
      if (t && this.sonicRange(m, t)) {
        const from = { x: m.x, y: m.y + W.CHEST_Y, z: m.z }, to = { x: t.x, y: this.targetY(t), z: t.z };
        this.mobs.broadcast(m, { t: "wardenFx", kind: "sonic", from: tuple(from), to: tuple(to) });
        if (t instanceof Mob) this.mobs.hurt(t, W.SONIC_DAMAGE, "magic", { byMob: m });
        else this.host.wardenHit(m, t, true);
      }
    }
    this.pose(m, s, P.IDLE, 0);
  }

  private targetY(t: WardenTarget): number { return t instanceof Mob ? t.eyeY : t.eye()[1]; }
  private sonicRange(m: Mob, t: WardenTarget): boolean { return horizontal(m, t) <= W.SONIC_XZ && Math.abs(m.y - t.y) <= W.SONIC_Y; }

  private attack(m: Mob, s: WardenMind, t: WardenTarget): MobMove {
    const eye = [m.x, m.y + W.CHEST_Y, m.z], dir = [t.x - m.x, this.targetY(t) - eye[1]!, t.z - m.z];
    const length = Math.hypot(...dir);
    const melee = horizontal(m, t) <= W.MELEE_REACH && Math.abs(m.y - t.y) <= W.MELEE_VERTICAL &&
      !lineBlocked((x, y, z) => this.host.w.getCell(x, y, z), eye, dir.map(n => n / (length || 1)), length);
    if (melee) {
      face(m, t.x, t.z);
      if (s.age - s.lastMelee >= W.MELEE_TICKS) {
        s.lastMelee = s.age;
        this.pose(m, s, P.ATTACK, W.ATTACK_POSE_TICKS);
        if (t instanceof Mob) this.mobs.hurt(t, W.MELEE_DAMAGE, "mob", { byMob: m, from: m, kb: 1 });
        else this.host.wardenHit(m, t, false);
      }
      return STILL;
    }
    if (s.age - s.targetSince >= W.SONIC_MIN_TARGET_TICKS && s.age - s.lastMelee >= W.SONIC_COOLDOWN_TICKS &&
      s.age >= s.nextSonic && this.sonicRange(m, t)) {
      face(m, t.x, t.z);
      this.pose(m, s, P.SONIC, W.CHARGE_TICKS, "charge");
      return STILL;
    }
    return this.chase(m, t, W.RUN);
  }

  private chase(m: Mob, t: SculkPoint, speed: number): MobMove {
    const mv = { ...STILL };
    m.repathS -= 1 / TICKS;
    this.pathBrain.chase(m, mv, t.x, t.y, t.z, speed);
    mv.jump = m.jumpNext;
    m.jumpNext = false;
    return mv;
  }

  private sniffDelay(): number { return randInt(this.host.rng, W.SNIFF_MIN_TICKS, W.SNIFF_MAX_TICKS); }

  private pose(m: Mob, s: WardenMind, pose: WardenPose, ticks: number, kind?: "emerge" | "roar" | "charge"): void {
    s.pose = pose;
    s.until = s.age + ticks;
    if (kind) this.mobs.broadcast(m, { t: "wardenFx", kind });
  }
}
