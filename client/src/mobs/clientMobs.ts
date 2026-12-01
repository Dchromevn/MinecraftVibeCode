// Hiển thị sinh vật từ gói MOBS, nội suy vị trí và áp dụng hoạt ảnh, ánh sáng theo từng loài.
import * as THREE from "three";
import {
  DRAGON, DRAGON_EXTRA, RESUMMON, WARDEN, endSpikes, MOB_DEFS, MOB_FLAG, NET, RIDE, TEMPERATURE_VARIANTS, hasTemperatureVariant, mobRay, mobScale, type MobKey, type NetMob, type World,
} from "../../../shared/src/index.js";
import type { Atlas } from "../atlas.js";
import type { Particles } from "../fx/particles.js";
import type { BossHealth } from "../ui/dragonHud.js";
import { CageMobs } from "./cageMobs.js";
import { LeashLines } from "./leashLines.js";

/** (7d) Từ netClient: thú đang được cưỡi (id → chỗ ngồi của người cưỡi, hướng) và vị trí người chơi (đầu dây dắt). */
export interface MobView {
  riders: Map<number, { x: number; y: number; z: number; yaw: number }>;
  player(id: number): { x: number; y: number; z: number } | null;
  self: number; // thú mình đang cưỡi (tia nhìn bỏ qua)
}
import { buildMobModel, mobSkin as skin, type MobModel } from "./mobModels.js";
import { FLEECE, modelKey, pose7c, setup7c, skinName } from "./mobPose7c.js";
import { attachHeld8a } from "./mobPose8a.js";
import { attachHeld8c, castFx8c } from "./mobPose8c.js";
import { glow10d } from "./mobPose10d.js";
import { extras7b } from "./mobExtras7b.js";
import { buildVoidShell, poseVoidShell } from "./voidShellModel.js";
import { poseCrystal, poseDragon } from "./mobPose11c.js";
import { poseWarden } from "./mobModels8h.js";

const HURT_S = 0.4;
const HURT = new THREE.Color(1, 0.4, 0.4);

interface CMob {
  id: number;
  key: MobKey;
  model: MobModel;
  buf: { t: number; v: NetMob }[];
  phase: number;
  hurtT: number;
  dyingT: number;
  fxT: number;
  fuseT: number; // quái nổ: đã xì bao lâu (phồng, nháy trắng)
  carry: number; // kẻ hư không: id khối đang cầm đã vẽ
  carryMesh: THREE.Mesh | null;
  at: NetMob | null; // trạng thái đang vẽ
  skin: string; // (7c) ảnh đang dùng (đổi khi sói thuần / giận, cáo ngủ)
  rideAt: { x: number; z: number } | null; // (7d) vị trí khung trước khi đang được cưỡi (tính tốc độ bước chân)
  tint: THREE.Color | null; // (7c) màu thân (cá nhiệt đới)
  t: number; // (7c) đồng hồ riêng: cánh dơi, xúc tu, đuôi cá
}

const lightCurve = (f: number): number => {
  f = Math.max(0, Math.min(1, f));
  return Math.max(0.004, Math.pow(f / (3 - 2 * f), 1.6));
};
const SNAP_DIST = 4; // (sửa 11b) hai gói lệch quá xa (dịch chuyển): hiện thẳng ở chỗ mới, không nội suy trượt vèo
const lerpAngle = (a: number, b: number, k: number): number => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

export class ClientMobs {
  private readonly map = new Map<number, CMob>();
  /** Độ sáng ban ngày hiện tại (DayNight đặt). */
  daylight = 1;
  minLight = 0;
  private readonly color = new THREE.Color();

  /** Quái nhỏ quay trong lồng sinh quái. */
  private readonly cages: CageMobs;
  private selfRide = 0;
  /** (7d) Dây dắt. */
  readonly leashes: LeashLines;

  private readonly spikes: ReturnType<typeof endSpikes>;
  constructor(private readonly scene: THREE.Scene, private readonly world: World, private readonly fx: Particles, private readonly atlas: Atlas) {
    this.spikes = endSpikes(world.seed);
    this.cages = new CageMobs(scene, world, skin, (x, y, z) => this.brightness(x, y, z));
    this.leashes = new LeashLines(scene);
  }

  get count(): number {
    return this.map.size;
  }

  private create(v: NetMob): CMob {
    const def = MOB_DEFS[v.kind]!, key = def.key;
    const name = skinName(key, v) ?? (hasTemperatureVariant(key) ? `${key}_${TEMPERATURE_VARIANTS[v.variant] ?? "temperate"}` : key);
    const model = key === "shulker" ? buildVoidShell(skin("void_shell")) : buildMobModel(modelKey(key, v.id), skin(name), skin);
    const tint = setup7c(model, key, v.id, skin, v.variant);
    attachHeld8a(model, key, this.atlas); // (8b) nỏ trên tay kẻ cướp; (8c) rìu đao phủ, kiếm tiểu quỷ
    attachHeld8c(model, key, this.atlas);
    if (model.overlayMat) model.overlayMat.userData.base = new THREE.Color(key === "sheep" ? FLEECE[v.variant & 15]! : 0xffffff);
    this.scene.add(model.root);
    const m: CMob = { id: v.id, key, model, buf: [], phase: 0, hurtT: 0, dyingT: 0, fxT: 0, fuseT: 0, carry: 0, carryMesh: null, at: null, skin: name, tint, t: 0, rideAt: null };
    this.map.set(v.id, m);
    return m;
  }

  /** Gói MOBS. */
  clear(): void {
    this.apply([], [...this.map.keys()]);
  }

  apply(up: NetMob[], gone: number[]): void {
    const now = performance.now();
    for (const id of gone) {
      const m = this.map.get(id);
      if (m) this.scene.remove(m.model.root);
      this.map.delete(id);
    }
    for (const v of up) {
      const m = this.map.get(v.id) ?? this.create(v);
      const last = m.buf[m.buf.length - 1];
      // đứng yên lâu không gửi: chèn lại mốc cũ ngay trước gói mới để nội suy không trượt chậm từ quá khứ xa
      if (last && now - last.t > 150) m.buf.push({ t: now - 50, v: last.v });
      m.buf.push({ t: now, v });
      if (m.buf.length > 30) m.buf.shift();
    }
  }

  /** Gói "mobHurt": nháy đỏ (chí mạng: hạt chí mạng). */
  hurt(id: number, crit: boolean): void {
    const m = this.map.get(id);
    if (!m) return;
    m.hurtT = HURT_S;
    if (crit && m.at) this.fx.critBurst(m.at.x, m.at.y, m.at.z);
  }

  /** Sinh vật gần nhất bị tia (o, d — d đơn vị) trúng trong khoảng max. */
  pick(o: readonly number[], d: readonly number[], max: number): { id: number; dist: number } | null {
    let best: { id: number; dist: number } | null = null;
    for (const m of this.map.values()) {
      const v = m.at;
      if (!v || v.flags & MOB_FLAG.DYING || m.id === this.selfRide) continue;
      const def = MOB_DEFS[v.kind]!, r = mobRay(def, v.x, v.y, v.z, mobScale(def, (v.flags & MOB_FLAG.BABY) !== 0, v.variant), v.yaw,
        v.extra & DRAGON_EXTRA.SITTING ? -1 : 0, 0, o, d, v.extra); // (11c1) rồng: theo từng phần
      if (r && r.t <= max && (!best || r.t < best.dist)) best = { id: m.id, dist: r.t };
    }
    return best;
  }

  /** Độ sáng tại ô như shader chunk. */
  private brightness(x: number, y: number, z: number): number {
    const raw = this.world.lightRaw(Math.floor(x), Math.floor(y), Math.floor(z));
    if (raw < 0) return this.daylight;
    return Math.max(lightCurve((raw >> 4) / 15) * this.daylight, lightCurve((raw & 15) / 15), this.minLight, 0.05);
  }

  update(dt: number, cam?: THREE.Vector3, view?: MobView): void {
    if (cam) this.cages.update(dt, cam);
    this.selfRide = view?.self ?? 0;
    const at = performance.now() - NET.INTERP_DELAY_MS;
    for (const m of this.map.values()) {
      if (!m.buf.length) continue;
      while (m.buf.length > 2 && m.buf[1]!.t <= at) m.buf.shift();
      const a = m.buf[0]!, b = m.buf[1] ?? a;
      const jump = Math.hypot(b.v.x - a.v.x, b.v.y - a.v.y, b.v.z - a.v.z) > SNAP_DIST;
      const k = jump ? (at >= b.t ? 1 : 0) : b.t > a.t ? Math.max(0, Math.min(1, (at - a.t) / (b.t - a.t))) : 1;
      const v: NetMob = { ...b.v, x: a.v.x + (b.v.x - a.v.x) * k, y: a.v.y + (b.v.y - a.v.y) * k, z: a.v.z + (b.v.z - a.v.z) * k,
        yaw: lerpAngle(a.v.yaw, b.v.yaw, k), pitch: a.v.pitch + (b.v.pitch - a.v.pitch) * k };
      let speed = jump ? 0 : b.t > a.t ? Math.hypot(b.v.x - a.v.x, b.v.z - a.v.z) / ((b.t - a.t) / 1000) : 0;
      const r = view?.riders.get(m.id); // (7d) đang được cưỡi: vẽ ngay dưới người cưỡi (không trễ, không lệch)
      if (r) {
        const nx = r.x, ny = r.y - (RIDE.SEAT[m.key] ?? 0.6), nz = r.z;
        speed = m.rideAt && dt > 0 ? Math.hypot(nx - m.rideAt.x, nz - m.rideAt.z) / dt : 0;
        m.rideAt = { x: nx, z: nz };
        Object.assign(v, { x: nx, y: ny, z: nz, yaw: r.yaw, pitch: 0 });
      } else m.rideAt = null;
      m.at = v;
      this.pose(m, v, speed, dt, cam);
    }
    if (view) // dây dắt: cổ con vật (60% chiều cao) ↔ đầu dây
      this.leashes.update((id) => {
        const v = this.map.get(id)?.at;
        if (!v) return null;
        const d = MOB_DEFS[v.kind]!;
        return { x: v.x, y: v.y + d.height * mobScale(d, (v.flags & MOB_FLAG.BABY) !== 0, v.variant) * 0.6, z: v.z };
      }, view.player);
  }

  boss(cam: THREE.Vector3): BossHealth | null {
    let boss: BossHealth | null = null, nearest = Infinity;
    for (const { key, at } of this.map.values()) {
      if (!at || (key !== "warden" && key !== "ender_dragon")) continue;
      const warden = key === "warden";
      const hp = warden ? at.hp ?? 0 : at.variant;
      const dist = Math.hypot(at.x - cam.x, warden ? at.y - cam.y : 0, at.z - cam.z);
      if (dist >= nearest || dist > (warden ? WARDEN.HEALTH_BAR_RADIUS : DRAGON.RANGE) || (warden && hp <= 0)) continue;
      boss = { key, hp, max: warden ? WARDEN.HEALTH : DRAGON.HEALTH };
      nearest = dist;
    }
    return boss;
  }

  /** (11c1) Rồng, tinh thể: cử động riêng (mobPose11c.ts), nháy đỏ khi trúng đòn. */
  private poseSpecial(m: CMob, v: NetMob, dt: number, viewer?: THREE.Vector3): void {
    m.t += dt;
    m.model.root.position.set(v.x, v.y, v.z);
    if (m.key === "ender_dragon") (m.model.root.rotation.set(0, v.yaw + Math.PI, 0), poseDragon(m.model, v, dt));
    else if (m.key === "shulker") poseVoidShell(m.model, v, m.t, dt, viewer);
    else poseCrystal(m.model, v, m.t, () => {
      if (v.extra === RESUMMON.SKY_BEAM) return new THREE.Vector3(0.5, DRAGON.SPAWN.Y, 0.5);
      const spike = this.spikes[v.extra - RESUMMON.SPIKE_BEAM];
      if (spike) return new THREE.Vector3(spike.x + 0.5, spike.top + 1, spike.z + 0.5);
      for (const o of this.map.values()) if (o.key === "ender_dragon" && o.at) return new THREE.Vector3(o.at.x, o.at.y + 2, o.at.z);
      return null;
    });
    m.hurtT = Math.max(0, m.hurtT - dt);
    this.color.setScalar(Math.max(0.6, this.brightness(v.x, v.y + 1, v.z)));
    if (m.hurtT > 0) this.color.multiply(HURT);
    for (const mat of m.model.materials) mat.color.copy(this.color);
  }

  private pose(m: CMob, v: NetMob, speed: number, dt: number, viewer?: THREE.Vector3): void {
    const r = m.model.root, P = m.model.parts, baby = (v.flags & MOB_FLAG.BABY) !== 0, def = MOB_DEFS[v.kind]!;
    if (def.special) return this.poseSpecial(m, v, dt, viewer);
    const scale = mobScale(def, baby, v.variant);
    r.position.set(v.x, v.y, v.z);
    r.rotation.set(0, v.yaw + Math.PI, 0);
    // quái nổ sắp nổ: phồng to dần, nháy trắng
    m.fuseT = v.flags & MOB_FLAG.FUSE ? m.fuseT + dt : Math.max(0, m.fuseT - dt);
    const swell = Math.min(1, m.fuseT / 1.5);
    r.scale.setScalar(scale * (1 + swell * swell * 0.25));
    // chết: ngã nghiêng trong 1 giây
    if (v.flags & MOB_FLAG.DYING) m.dyingT = Math.min(1, m.dyingT + dt);
    r.rotation.z = (m.dyingT * Math.PI) / 2;
    m.phase += dt * Math.min(speed, 6) * 3.2;
    const amp = Math.min(1, speed / 2) * 0.9, s = Math.sin(m.phase) * amp;
    const set = (name: string, x: number, y = 0, z = 0): void => {
      for (const g of [P.get(name), ...m.model.layers.map((l) => l.get(name))]) {
        if (!g) continue;
        const rest = g.userData.rest as THREE.Euler;
        g.rotation.set(rest.x + x, rest.y + y, rest.z + z);
      }
    };
    for (const [n, sg] of [["rLeg", 1], ["lLeg", -1], ["rLegB", 1], ["lLegF", 1], ["lLegB", -1], ["rLegF", -1],
      ["right_hind_leg", 1], ["left_front_leg", 1], ["left_hind_leg", -1], ["right_front_leg", -1]] as const) set(n, s * sg);
    set("head", -v.pitch);
    set("hat", 0);
    const carrying = m.key === "enderman" && v.variant > 0;
    if (carrying) {
      set("rArm", -0.5);
      set("lArm", -0.5);
    } else if (m.key === "zombie" || m.key === "husk" || m.key === "drowned" || ((m.key === "skeleton" || m.key === "stray" || m.key === "wither_skeleton") && v.flags & MOB_FLAG.ANGRY)) { // (10c) bộ xương héo giơ tay khi đuổi
      set("rArm", -Math.PI / 2 - v.pitch + s * 0.1);
      set("lArm", -Math.PI / 2 - v.pitch - s * 0.1);
    } else {
      set("rArm", -s * 0.8);
      set("lArm", s * 0.8);
    }
    for (let i = 0; i < 4; i++) {
      const w = Math.sin(m.phase + i * 1.3) * amp * 0.4;
      set(`rLeg${i}`, 0, w, -Math.abs(w) * 0.5);
      set(`lLeg${i}`, 0, -w, Math.abs(w) * 0.5);
    }
    const flap = m.key === "chicken" && speed > 0.1 ? Math.sin(m.phase * 3) * 0.6 : 0;
    set("rWing", 0, 0, flap);
    set("lWing", 0, 0, -flap);
    extras7b(m, v, dt, carrying, this.atlas);
    m.t += dt;
    pose7c(m.model, m.key, v, m.phase, m.t, amp, set);
    const sk = skinName(m.key, v);
    if (sk && sk !== m.skin) { // đổi ảnh (sói thuần / giận, cáo ngủ)
      m.skin = sk;
      for (const mat of m.model.materials) mat.map = skin(sk);
    }
    // lông cừu: ẩn khi đã tỉa
    if (m.key === "sheep") for (const g of m.model.overlay.values()) g.visible = !(v.flags & MOB_FLAG.SHEARED);
    // màu: ánh sáng × nháy đỏ
    m.hurtT = Math.max(0, m.hurtT - dt);
    const L = m.key === "glow_squid" ? 1 : this.brightness(v.x, v.y + 0.6, v.z); // mực phát sáng: không tối
    this.color.setScalar(L);
    if (m.hurtT > 0 || v.flags & MOB_FLAG.DYING) this.color.multiply(HURT);
    if (swell > 0 && Math.floor(m.fuseT * 8) % 2 === 0) this.color.setScalar(1.6); // nháy trắng
    for (const mat of m.model.materials) mat.color.copy(this.color);
    if (m.tint) for (const mat of m.model.materials) mat.color.multiply(m.tint);
    if (m.model.overlayMat) m.model.overlayMat.color.copy(this.color).multiply(m.model.overlayMat.userData.base as THREE.Color);
    for (const l of m.model.extra.values()) l.mat.color.copy(this.color).multiply(l.mat.userData.base as THREE.Color);
    if (m.key === "warden") poseWarden(m.model, v, m.t, m.phase, amp);
    glow10d(m.model, v); // (10d1) Phát sáng
    castFx8c(this.fx, m.key, v, dt); // (8c) hạt phép của pháp sư
    m.fxT -= dt;
    if (m.fxT <= 0 && v.flags & (MOB_FLAG.BURNING | MOB_FLAG.LOVE)) {
      m.fxT = v.flags & MOB_FLAG.BURNING ? 0.08 : 0.6;
      const w = def.width * scale, h = def.height * scale;
      const x = v.x + (Math.random() - 0.5) * w, y = v.y + Math.random() * h, z = v.z + (Math.random() - 0.5) * w;
      if (v.flags & MOB_FLAG.BURNING) this.fx.flame(x, y, z);
      else this.fx.heart(x, v.y + h + 0.3, z);
    }
  }
}
