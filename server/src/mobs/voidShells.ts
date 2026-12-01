import { ARROW_TICK, B, SHELL, SHELL_FACES as FACES, type EndCities, applyEffect, armorReduce, isFullSolid, lineBlocked, randInt, type Rng } from "../../../shared/src/index.js";
import type { Archery, Arrow } from "../archery.js";
import type { Combat } from "../combat.js";
import type { ServerPlayer } from "../player.js";
import type { ServerWorld } from "../serverWorld.js";
import type { Mob } from "./mob.js";
import type { HurtOpts, MobDamage, Mobs } from "./mobs.js";

const distance = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class VoidShells {
  private readonly cell = (x: number, y: number, z: number) => this.world.getCell(x, y, z);
  constructor(private readonly world: ServerWorld, private readonly mobs: Mobs, private readonly players: () => ServerPlayer[],
    private readonly archery: Archery, private readonly combat: Combat, private readonly rng: Rng) {}

  populate(cx: number, cz: number, cities: EndCities, spawned: Set<string>): void {
    for (const [x, y, z, variant] of cities.guards(cx, cz)) {
      const key = `end_city:${x},${y},${z}`;
      if (spawned.has(key) || this.cell(x, y, z) !== B.AIR) continue;
      spawned.add(key);
      this.mobs.spawn("shulker", x + 0.5, y, z + 0.5, { variant }).persistent = true;
    }
  }

  tick(m: Mob): boolean {
    const x = Math.floor(m.x), y = Math.floor(m.y), z = Math.floor(m.z);
    if (!this.world.world.isLoaded(x, z)) return false;
    m.invulnS = Math.max(0, m.invulnS - ARROW_TICK);
    m.ageS += ARROW_TICK;
    m.hist.push({ t: performance.now(), x: m.x, y: m.y, z: m.z });
    if (m.hist.length > 22) m.hist.shift();
    const face = m.variant % FACES.length;
    if (!this.canAttach(x, y, z, face) && !this.relocate(m)) {
      m.spec = 0;
      return true;
    }
    const target = m.target && !m.target.dead && !m.target.flying && distance(m, m.target) < SHELL.RANGE ? m.target
      : this.players().filter(p => !p.dead && !p.flying && distance(m, p) <= SHELL.RANGE)
        .sort((a,b) => distance(m,a) - distance(m,b)).find(p => this.canSee(m,p)) ?? null;
    m.target = target;
    m.spec = target ? 2 : (m.ageS + m.id) % SHELL.PEEK_EVERY < SHELL.PEEK_MIN + (m.id % 3) ? 1 : 0;
    m.attackCdS = Math.max(0, m.attackCdS - ARROW_TICK);
    if (target && !m.attackCdS && this.canSee(m, target)) {
      m.attackCdS = SHELL.SHOT_MIN + this.rng() * (SHELL.SHOT_MAX - SHELL.SHOT_MIN);
      const [dx, dy, dz] = FACES[m.variant % FACES.length]!;
      const a = { x: m.x - dx * 0.56, y: m.y + 0.45 - dy * 0.56, z: m.z - dz * 0.56, vx: 0, vy: 0, vz: 0,
        owner: 0, shooter: "mob:shulker", crit: false, pickup: false, mobOwner: m.id, dmg: SHELL.DAMAGE, noGravity: true,
        kind: "shell_bolt" as const, targetId: target.id };
      this.steer(a, target);
      this.archery.add(a);
    }
    return true;
  }

  steer(a: Pick<Arrow, "x" | "y" | "z" | "vx" | "vy" | "vz">, p: ServerPlayer): void {
    const delta = [p.x - a.x, p.y + 0.9 - a.y, p.z - a.z];
    const axis = ["vx", "vy", "vz"] as const;
    const order = [0, 1, 2].sort((i, j) => Math.abs(delta[j]!) - Math.abs(delta[i]!));
    for (const i of order) {
      if (lineBlocked(this.cell, [a.x,a.y,a.z], axis.map((_, j) => i === j ? Math.sign(delta[i]!) : 0), 0.9)) continue;
      const speed = Math.min(SHELL.SPEED, Math.abs(delta[i]!) / ARROW_TICK);
      for (let j = 0; j < 3; j++) a[axis[j]!] = j === i ? speed * Math.sign(delta[j]!) : 0;
      return;
    }
  }

  landed(a: Arrow, x: number, y: number, z: number, p: ServerPlayer | null, m: Mob | null): void {
    if (p && this.combat.mobHit(p, SHELL.DAMAGE, x - a.vx * ARROW_TICK, z - a.vz * ARROW_TICK, a.shooter, "arrow")
      && !p.state.inWater && !p.state.rideId) {
      applyEffect(p.state, "levitation", SHELL.LEVITATION);
      p.stateDirty = true;
    }
    if (m?.def.key === "shulker" && m.spec && this.mobs.hurt(m, SHELL.DAMAGE, "arrow") && m.health > m.maxHealth / 2) {
      const at = { x: m.x, y: m.y, z: m.z }, variant = m.variant;
      const count = this.mobs.list.filter(o => o.def.key === "shulker" && o !== m && !o.dead && distance(o, at) <= SHELL.REPRODUCE_RANGE).length;
      if (this.relocate(m) && this.rng() < 1 - count * 0.2) this.mobs.spawn("shulker", at.x, at.y, at.z, { variant }).persistent = true;
    }
    for (const o of this.players()) if (distance(o, { x,y,z }) < 48) o.send({ t: "fx", kind: "snowball", x,y,z });
  }

  hurt(m: Mob, amount: number, src: MobDamage, o: HurtOpts): number {
    if (src === "fire" || src === "lava" || src === "fall" || (src === "arrow" && !m.spec)) return 0;
    if (!m.spec && src !== "magic") amount = armorReduce(amount, SHELL.ARMOR, 0);
    if (o.by) for (const shell of this.mobs.list) {
      if (shell.def.key === "shulker" && !shell.dead && Math.abs(shell.x - m.x) <= 16 && Math.abs(shell.z - m.z) <= 16 && Math.abs(shell.y - m.y) <= 10)
        shell.target = o.by;
    }
    if (m.health < m.maxHealth / 2 && amount < m.health && m.invulnS <= 0 && this.rng() < SHELL.TELEPORT_ODDS) this.relocate(m);
    return amount;
  }

  private canSee(m: Mob, p: ServerPlayer): boolean {
    const src = [m.x,m.y + 0.45,m.z], d = [p.x - m.x,p.y + 0.9 - src[1]!,p.z - m.z];
    const len = Math.hypot(...d);
    return !len || !lineBlocked(this.cell, src, d.map(v => v / len), len);
  }

  private canAttach(x: number, y: number, z: number, face: number): boolean {
    const [dx,dy,dz] = FACES[face]!;
    return this.cell(x,y,z) === B.AIR && isFullSolid(this.cell(x + dx,y + dy,z + dz) & 0xffff)
      && this.cell(x - dx,y - dy,z - dz) === B.AIR;
  }

  private relocate(m: Mob): boolean {
    const r = SHELL.TELEPORT_RANGE;
    for (let n = 0; n < SHELL.TELEPORT_ATTEMPTS; n++) {
      const x = Math.floor(m.x) + randInt(this.rng, -r, r), y = Math.floor(m.y) + randInt(this.rng, -r, r), z = Math.floor(m.z) + randInt(this.rng, -r, r);
      if (y < 1 || y > 125 || this.mobs.list.some(o => o !== m && !o.dead && Math.floor(o.x) === x && Math.floor(o.y) === y && Math.floor(o.z) === z)) continue;
      const face = FACES.findIndex((_, i) => this.canAttach(x,y,z,i));
      if (face < 0) continue;
      Object.assign(m.body, { x: x + 0.5, y, z: z + 0.5 });
      m.variant = face; m.spec = 0; m.target = null;
      return true;
    }
    return false;
  }
}
