// Rồng hư không + tinh thể ender trên server (Giai đoạn 11c1): gắn vào Mobs.special — tick riêng (không vật lý / AI / môi trường thường)
// và luật nhận sát thương. Rồng: dragonAI.ts (bay, trạng thái) + dragonAttack.ts (hất, húc, phá block, hồi máu); chết thì bay về bệ, bay
// lên chậm, quay, rơi XP rồi tan (EnderDragon.tickDeath). Tinh thể: đứng yên (ở Cõi Hư Không giữ lửa dưới chân), bị đánh / bắn / trúng
// bất cứ thứ gì (trừ rồng) thì nổ sức 6; bị vụ nổ khác chạm thì biến mất không nổ; rồng đang được nó hồi thì mất 10 máu (trúng đầu).
// Không người chơi nào trong 192 block và chunk đã gỡ: rồng / tinh thể được cất như sinh vật thường (lưu máu, chỗ).
import { B, CRYSTAL, CRYSTAL_EXTRA, DIM, DRAGON, XP, dragonParts, stack, type BlockEntities, type Rng } from "../../../shared/src/index.js";
import type { Archery } from "../archery.js";
import type { Combat } from "../combat.js";
import type { Containers } from "../containers.js";
import type { Explosions } from "../explosions.js";
import type { Mob } from "../mobs/mob.js";
import type { HurtOpts, MobDamage, Mobs } from "../mobs/mobs.js";
import type { ServerPlayer } from "../player.js";
import type { ServerItems } from "../serverItems.js";
import type { ServerWorld } from "../serverWorld.js";
import type { Clouds } from "./clouds.js";
import type { EndFight } from "./endFight.js";
import { breakWalls, heal, strike } from "./dragonAttack.js";
import { extraBits, fly, isSitting, newAI, setPhase, strafe, think, type DragonAI, type FlightCtx } from "./dragonAI.js";

const DEG = Math.PI / 180;
const HURT_BY = new Set<MobDamage>(["player", "arrow", "explosion"]); // + "magic" của người chơi (thuốc Sát thương)

export interface DragonDeps {
  w: ServerWorld; setCell(x: number, y: number, z: number, id: number, meta: number): void;
  mobs(): Mobs; players(): ServerPlayer[]; combat: Combat; archery: Archery; explosions: Explosions; items: ServerItems;
  containers: Containers; entities: BlockEntities; rng: Rng; dim: number; griefing(): boolean; clouds: Clouds;
  /** Mặt đất ở (x, z) (Cõi Hư Không: theo seed nếu chunk chưa tải). */
  ground(x: number, z: number): number;
  /** (End) trận đánh: chỗ đáp, đã từng hạ rồng chưa, rồng vừa tan. */
  fight: EndFight | null;
}

export class Dragons {
  private readonly ais = new WeakMap<Mob, DragonAI>();
  private readonly beams = new WeakSet<Mob>();
  private tickNo = 0;
  private readonly ctx: FlightCtx;

  constructor(private readonly d: DragonDeps) {
    this.ctx = {
      rng: d.rng, players: () => d.players(), cell: (x, y, z) => d.w.getCell(x, y, z),
      podium: () => d.fight?.podiumTop() ?? { x: 0, y: d.ground(0, 0) + 1, z: 0 },
      nodeY: (x, z, up) => Math.max(1, d.ground(x, z) + up),
      crystals: () => this.crystals().length,
      fireball: (m, ai, p) => this.fireball(m, ai, p),
      breath: (m, ai) => this.breath(m, ai),
    };
  }

  /** Trạng thái AI của rồng (tạo khi cần: rồng mới / vừa nạp / /summon). */
  ai(m: Mob): DragonAI {
    let a = this.ais.get(m);
    if (!a) this.ais.set(m, (a = newAI(-m.yaw / DEG)));
    return a;
  }

  crystals(): Mob[] {
    return this.d.mobs().list.filter((c) => c.def.key === "end_crystal" && !c.dead);
  }

  /** Mobs.special.tick. */
  tick(m: Mob): boolean {
    this.tickNo++;
    return m.def.key === "ender_dragon" ? this.dragon(m) : this.crystal(m);
  }

  private keep(m: Mob): void { // việc Mobs.tick vẫn làm cho sinh vật thường
    m.invulnS = Math.max(0, m.invulnS - 0.05);
    m.sinceHurtS += 0.05;
    m.ageS += 0.05;
    const now = performance.now();
    m.hist.push({ t: now, x: m.x, y: m.y, z: m.z });
    while (m.hist.length > 2 && m.hist[1]!.t <= now - 1000) m.hist.shift();
    Object.assign(m.body, { vx: 0, vy: 0, vz: 0 });
  }

  private loaded(m: Mob): boolean {
    return !!this.d.w.world.getChunk(Math.floor(m.x) >> 4, Math.floor(m.z) >> 4);
  }

  private dragon(m: Mob): boolean {
    const d = this.d, players = d.players();
    if (!this.loaded(m) && !players.some((p) => Math.hypot(p.x - m.x, p.z - m.z) <= DRAGON.RANGE)) return false;
    this.keep(m);
    m.persistent = true;
    const ai = this.ai(m);
    ai.ys.push(m.y);
    if (ai.ys.length > 12) ai.ys.shift();
    if (ai.phase === "dying") this.dying(m, ai);
    else {
      const rise = think(m, ai, this.ctx);
      if (isSitting(ai)) {
        const pod = this.ctx.podium();
        Object.assign(m.body, { x: pod.x + 0.5, y: pod.y, z: pod.z + 0.5 });
        ai.vx = ai.vy = ai.vz = 0;
      } else {
        const s = fly(m, ai, rise);
        m.body.x += s.x;
        m.body.y = Math.max(1, Math.min(250, m.body.y + s.y));
        m.body.z += s.z;
      }
      const parts = dragonParts(m.x, m.y, m.z, -ai.yRot * DEG, this.headDy(ai));
      strike(m, parts, isSitting(ai), players, d.combat);
      ai.inWall = breakWalls(parts, { w: d.w, setCell: d.setCell, containers: d.containers, entities: d.entities, items: d.items, griefing: d.griefing() });
      const before = ai.crystal;
      heal(m, ai, this.crystals(), this.tickNo, d.rng);
      if (before !== ai.crystal) (before && this.beams.delete(before), ai.crystal && this.beams.add(ai.crystal));
    }
    m.yaw = -ai.yRot * DEG;
    m.variant = Math.max(0, Math.ceil(m.health));
    m.spec = extraBits(ai);
    return true;
  }

  /** Đầu lệch lên xuống (hộp đầu / cổ): đang đậu −1; đang bay: độ cao 5 tick trước − hiện tại. */
  headDy(ai: DragonAI): number {
    if (isSitting(ai)) return -1;
    const n = ai.ys.length;
    return n > 5 ? ai.ys[n - 6]! - ai.ys[n - 1]! : 0;
  }

  /** Chết: bay về bệ (tối đa 10 giây), rồi bay lên 0.1 block / tick, quay, rơi XP từ tick 150, tick 200 tan. */
  private dying(m: Mob, ai: DragonAI): void {
    const pod = this.ctx.podium(), D = DRAGON;
    if (ai.deathT === 0) {
      ai.target = { x: pod.x + 0.5, y: pod.y, z: pod.z + 0.5 };
      const d2 = (m.x - ai.target.x) ** 2 + (m.y - ai.target.y) ** 2 + (m.z - ai.target.z) ** 2;
      if (d2 >= D.NEAR_SQ && d2 <= D.FAR_SQ && ++ai.t < D.DEATH_FLY_TIMEOUT) {
        const s = fly(m, ai, D.RISE);
        Object.assign(m.body, { x: m.x + s.x, y: Math.max(1, m.y + s.y), z: m.z + s.z });
        return;
      }
      ai.deathT = 1;
      m.health = 0;
    }
    ai.deathT++;
    m.body.y += D.DEATH_RISE;
    ai.yRot += 20;
    const xp = this.d.fight && !this.d.fight.previouslyKilled ? D.XP_FIRST : D.XP_AGAIN;
    if (ai.deathT > D.XP_FROM && ai.deathT % D.XP_EVERY === 0) this.dropXp(Math.floor(xp * D.XP_PART), m);
    if (ai.deathT < D.DEATH_TICKS) return;
    this.dropXp(Math.floor(xp * D.XP_LAST), m);
    this.d.mobs().remove(m);
    this.d.fight?.dragonDied(m);
  }

  private dropXp(n: number, m: Mob): void { // cục XP lớn (tối đa 500) để không có hàng trăm vật phẩm
    for (let left = n; left > 0; left -= 500) this.d.items.pop(stack(XP.ORB_KEY, Math.min(500, left)), Math.floor(m.x), Math.floor(m.y), Math.floor(m.z));
  }

  private crystal(m: Mob): boolean {
    if (!this.loaded(m)) return false; // chunk gỡ: cất lại như động vật
    this.keep(m);
    m.persistent = true;
    const x = Math.floor(m.x), y = Math.floor(m.y), z = Math.floor(m.z);
    if (this.d.dim === DIM.END && this.d.w.getCell(x, y, z) === B.AIR) this.d.setCell(x, y, z, B.FIRE, 0); // EndCrystal.tick
    m.spec = this.d.fight?.ritual.crystalBeam(m) || (this.beams.has(m) ? CRYSTAL_EXTRA.BEAM : 0);
    return true;
  }

  /** Mobs.special.hurt: sát thương thật (≤ 0 = không trúng). */
  hurt(m: Mob, amount: number, src: MobDamage, o: HurtOpts): number {
    if (m.def.key === "end_crystal") {
      if (m.variant === 1 && this.d.fight?.ritual.crystalBeam(m)) return 0;
      if (o.byMob?.def.key !== "ender_dragon") this.crystalHit(m, src, o.by ?? null);
      return 0;
    }
    const ai = this.ai(m), sitting = isSitting(ai);
    if (ai.phase === "dying" || !(HURT_BY.has(src) || (src === "magic" && o.by))) return 0;
    if (sitting && src === "arrow") return 0; // đang đậu: tên bật ra (archery.ts)
    const a = o.head ? amount : amount / 4 + Math.min(amount, 1);
    if (a < 0.01) return 0;
    if (sitting && (ai.sitDamage += a) > m.maxHealth * DRAGON.SIT_TAKEOFF_FRAC) setPhase(ai, "takeoff");
    if (ai.phase === "hold") (ai.clockwise = !ai.clockwise), (ai.target = null); // bị đánh khi bay vòng: quay đầu chọn hướng khác
    if (m.health - a > 0) return a;
    setPhase(ai, "dying"); // máu về 0: không chết ngay — bay về bệ rồi tan
    return Math.max(0, m.health - 1);
  }

  private crystalHit(c: Mob, src: MobDamage, by: ServerPlayer | null): void {
    if (c.dead) return;
    this.d.fight?.ritual.destroyed(c);
    Object.assign(c, { dyingS: 0.01, health: 0 }); // dead = dyingS > 0: tick sau gỡ hẳn
    if (src !== "explosion") this.d.explosions.explode(c.x, c.y, c.z, CRYSTAL.POWER, { by: by?.name ?? "", grief: true, source: c });
    for (const m of this.d.mobs().list) {
      if (m.def.key !== "ender_dragon" || m.dead) continue;
      const ai = this.ai(m);
      if (ai.crystal === c) {
        ai.crystal = null;
        this.d.mobs().hurt(m, DRAGON.CRYSTAL_LOSS, "explosion", { by, head: true });
      }
      const p = by ?? this.nearest(c);
      if (ai.phase === "hold" && p) strafe(ai, p); // canh giữ: lao về phía người phá
    }
  }

  private nearest(c: Mob): ServerPlayer | null {
    let best: ServerPlayer | null = null, bd = 64 * 64;
    for (const p of this.d.players()) {
      const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2;
      if (!p.dead && d < bd) (bd = d), (best = p);
    }
    return best;
  }

  /** Cầu lửa rồng từ đầu về phía người chơi (DragonStrafePlayerPhase). */
  private fireball(m: Mob, ai: DragonAI, p: ServerPlayer): void {
    const fx = Math.sin(ai.yRot * DEG), fz = -Math.cos(ai.yRot * DEG);
    const x = m.x + fx * 6.5 - fx, y = m.y + this.headDy(ai) + 1, z = m.z + fz * 6.5 - fz;
    const d = [p.x - x, p.y + 0.9 - y, p.z - z], len = Math.hypot(d[0]!, d[1]!, d[2]!) || 1, v = d.map((c) => (c / len) * DRAGON.FIREBALL_SPEED);
    this.d.archery.add({ x, y, z, vx: v[0]!, vy: v[1]!, vz: v[2]!, noGravity: true, owner: 0, shooter: "mob:ender_dragon", crit: false, mobOwner: m.id,
      dmg: 0, pickup: false, kind: "dragon_fireball" });
  }

  /** Hơi thở khi đậu: đám hơi bán kính 5 trên mặt đất trước đầu (DragonSittingFlamingPhase). */
  private breath(m: Mob, ai: DragonAI): void {
    const fx = Math.sin(ai.yRot * DEG), fz = -Math.cos(ai.yRot * DEG), x = m.x + fx * (6.5 + 2.5), z = m.z + fz * (6.5 + 2.5);
    let y = Math.floor(m.y + this.headDy(ai) + 0.5);
    while (y > 0 && this.d.w.getCell(Math.floor(x), y, Math.floor(z)) === B.AIR) y--;
    ai.cloud = this.d.clouds.add(x, y + 1, z, DRAGON.BREATH_CLOUD, true);
  }

  /** Cầu lửa rồng chạm: đám hơi bán kính 3 → 7 (ngay chỗ người chơi gần nếu trong 4 block — DragonFireball.onHit). */
  fireballLanded(x: number, y: number, z: number): void {
    const p = this.d.players().find((o) => !o.dead && (o.x - x) ** 2 + (o.y - y) ** 2 + (o.z - z) ** 2 < 16);
    this.d.clouds.add(p ? p.x : x, p ? p.y : y, p ? p.z : z, DRAGON.FIRE_CLOUD);
  }

  /** Rồng mới (trận đánh ở Cõi Hư Không, /summon ender_dragon). */
  spawnDragon(x: number, y: number, z: number): Mob {
    const m = this.d.mobs().spawn("ender_dragon", x, y, z);
    m.persistent = true;
    this.ai(m);
    return m;
  }
}
