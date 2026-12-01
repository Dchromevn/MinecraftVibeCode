// Bay và trạng thái của rồng (Giai đoạn 11c1; theo client.jar: EnderDragon.aiStep, findClosestNode, phases/*). Tính theo tick, hệ góc của
// Minecraft (yRot độ, đầu rồng hướng (sin, −cos)); đổi sang yaw của game khi gửi. Đơn giản hóa: đường bay đi thẳng giữa các nút (Minecraft
// tìm đường A* trên đồ thị 24 nút — trên đảo trống kết quả gần như đường thẳng tới nút kế).
//  · hold (canh giữ): bay vòng ngoài (r 60) qua từng nút, 1/8 đổi chiều; tới nút: 1/(tinh thể + 3) hạ cánh, hoặc nhắm người gần → strafe.
//  · strafe (lao bắn): bay về phía người chơi, trong 64 block + thấy + lệch < 10° và nạp đủ 5 tick → bắn cầu lửa rồng, về hold.
//  · approach → landing → scan (đậu, nhìn quanh) → roar (gầm 2 giây) → flame (phun hơi thở 10 giây, tối đa 4 lần) → takeoff → hold.
//    scan 5 giây không ai trong 20 block: húc (charge) người gần nhất trong 150 block. Bị đánh dồn > 50 máu khi đậu: cất cánh.
//  · dying: bay về bệ rồi bay lên chậm, quay, rơi XP, tan (dragons.ts).
import { DRAGON, DRAGON_EXTRA, lineBlocked } from "../../../shared/src/index.js";
import type { ServerPlayer } from "../player.js";
import type { Cloud } from "./clouds.js";
import type { Mob } from "../mobs/mob.js";

export type Phase = "hold" | "strafe" | "approach" | "landing" | "scan" | "roar" | "flame" | "takeoff" | "charge" | "dying";
const SITTING: ReadonlySet<Phase> = new Set<Phase>(["scan", "roar", "flame"]);
const DEG = Math.PI / 180;

export interface DragonAI {
  phase: Phase; t: number;
  vx: number; vy: number; vz: number; // block / tick
  yRot: number; yRotA: number; // độ (hệ Minecraft)
  target: { x: number; y: number; z: number } | null;
  clockwise: boolean;
  ys: number[]; // độ cao các tick trước (cuối = mới nhất)
  victim: ServerPlayer | null; charge: number;
  flames: number; sitDamage: number; cloud: Cloud | null;
  crystal: Mob | null; // tinh thể đang hồi máu
  deathT: number; inWall: boolean;
}

/** Thứ AI cần từ thế giới (dragons.ts cấp). */
export interface FlightCtx {
  rng: () => number;
  players(): ServerPlayer[];
  podium(): { x: number; y: number; z: number }; // ô trống trên đỉnh cột giữa bệ (chỗ đáp)
  nodeY(x: number, z: number, up: number): number; // độ cao nút: mặt đất + up
  crystals(): number; // số tinh thể còn trên cột
  cell(x: number, y: number, z: number): number;
  fireball(m: Mob, ai: DragonAI, at: ServerPlayer): void;
  breath(m: Mob, ai: DragonAI): void;
}

export const newAI = (yRot: number): DragonAI => ({
  phase: "hold", t: 0, vx: 0, vy: 0, vz: 0, yRot, yRotA: 0, target: null, clockwise: true, ys: [], victim: null, charge: 0, flames: 0,
  sitDamage: 0, cloud: null, crystal: null, deathT: 0, inWall: false,
});

export const isSitting = (ai: DragonAI): boolean => SITTING.has(ai.phase);
const wrap = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;

export function setPhase(ai: DragonAI, p: Phase): void {
  if (p === "flame") ai.flames++;
  if (p === "landing") ai.flames = 0;
  Object.assign(ai, { phase: p, t: 0, target: null, charge: 0, sitDamage: SITTING.has(p) ? ai.sitDamage : 0 });
}

/** Byte gửi client: đậu / phun / gầm / chết / đang hạ cánh. */
export function extraBits(ai: DragonAI): number {
  return (isSitting(ai) ? DRAGON_EXTRA.SITTING : 0) | (ai.phase === "flame" && ai.t >= DRAGON.FLAME_START ? DRAGON_EXTRA.FLAMING : 0) |
    (ai.phase === "roar" ? DRAGON_EXTRA.ROARING : 0) | (ai.phase === "dying" ? DRAGON_EXTRA.DYING : 0) |
    (ai.phase === "landing" || ai.phase === "takeoff" ? DRAGON_EXTRA.LANDING : 0);
}

/** Nút trên vòng tròn: vòng ngoài 12 nút (i 0–11), giữa 8 (12–19), trong 4 (20–23) — findClosestNode. */
function node(c: FlightCtx, i: number): { x: number; y: number; z: number } {
  const N = DRAGON.NODES;
  const [r, n, k, up] = i < 12 ? [N.OUTER, 12, i, N.OUTER_UP] : i < 20 ? [N.MID, 8, i - 12, N.MID_UP] : [N.INNER, 4, i - 20, N.INNER_UP];
  const a = 2 * (-Math.PI + (Math.PI / n) * k); // như jar: vòng ngoài cách 30°, giữa 45°, trong 90°
  const x = Math.floor(r * Math.cos(a)), z = Math.floor(r * Math.sin(a));
  return { x, y: c.nodeY(x, z, up), z };
}

function closestOuter(m: Mob, c: FlightCtx): number {
  let best = 0, bd = Infinity;
  for (let i = 0; i < 12; i++) {
    const n = node(c, i), d = (n.x - m.x) ** 2 + (n.y - m.y) ** 2 + (n.z - m.z) ** 2;
    if (d < bd) (bd = d), (best = i);
  }
  return best;
}

const dist2 = (m: Mob, t: { x: number; y: number; z: number }): number => (t.x - m.x) ** 2 + (t.y - m.y) ** 2 + (t.z - m.z) ** 2;

/** Người chơi còn sống, không bay, gần (x, y, z) nhất trong r block (lọc thêm bằng ok). */
function nearest(c: FlightCtx, x: number, y: number, z: number, r: number, ok: (p: ServerPlayer) => boolean = () => true): ServerPlayer | null {
  let best: ServerPlayer | null = null, bd = r * r;
  for (const p of c.players()) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
    if (!p.dead && !p.flying && d <= bd && ok(p)) (bd = d), (best = p);
  }
  return best;
}

/** Canh giữ: tới nút thì quyết định hạ cánh / nhắm người, rồi chọn nút kế trên vòng ngoài. */
function holdTarget(m: Mob, ai: DragonAI, c: FlightCtx, reached: boolean): void {
  const n = c.crystals(), rng = c.rng;
  if (reached) {
    if (Math.floor(rng() * (n + 3)) === 0) return setPhase(ai, "approach");
    const pod = c.podium(), p = nearest(c, m.x, m.y, m.z, 64);
    const d = p ? ((p.x - pod.x) ** 2 + (p.y - pod.y) ** 2 + (p.z - pod.z) ** 2) / 512 : 64;
    if (p && (Math.floor(rng() * Math.floor(d + 2)) === 0 || Math.floor(rng() * (n + 2)) === 0)) return strafe(ai, p);
  }
  let k = closestOuter(m, c);
  if (rng() < DRAGON.FLIP_CHANCE) (ai.clockwise = !ai.clockwise), (k += 6);
  k = (((k + (ai.clockwise ? 1 : -1)) % 12) + 12) % 12;
  const t = node(c, k);
  ai.target = { x: t.x, y: t.y + rng() * DRAGON.NODE_UP, z: t.z };
}

export function strafe(ai: DragonAI, p: ServerPlayer): void {
  setPhase(ai, "strafe");
  ai.victim = p;
}

/** Một tick trạng thái: đặt đích bay / xử lý khi đậu. Trả về hệ số độ dốc tối đa (0 = không bay). */
export function think(m: Mob, ai: DragonAI, c: FlightCtx): number {
  ai.t++;
  const d2 = ai.target ? dist2(m, ai.target) : 0, far = !ai.target || d2 < DRAGON.NEAR_SQ || d2 > DRAGON.FAR_SQ;
  const pod = c.podium();
  switch (ai.phase) {
    case "hold":
      if (far) holdTarget(m, ai, c, !!ai.target);
      return DRAGON.RISE;
    case "strafe": {
      const p = ai.victim;
      if (!p || p.dead || !c.players().includes(p) || ai.t > DRAGON.STRAFE_TIMEOUT) return setPhase(ai, "hold"), DRAGON.RISE;
      const h = Math.hypot(p.x - m.x, p.z - m.z), up = Math.min(0.4 + h / 80 - 1, 10);
      ai.target = { x: p.x, y: p.y + up, z: p.z };
      if ((p.x - m.x) ** 2 + (p.y - m.y) ** 2 + (p.z - m.z) ** 2 < DRAGON.STRAFE_RANGE ** 2) {
        const head = [m.x - Math.sin(-ai.yRot * DEG) * 6.5, m.y + 1, m.z - Math.cos(-ai.yRot * DEG) * 6.5];
        const to = [p.x - head[0]!, p.y + 1 - head[1]!, p.z - head[2]!], len = Math.hypot(...to) || 1;
        if (!lineBlocked(c.cell, head, to.map((v) => v / len), len)) {
          ai.charge++;
          const fx = Math.sin(ai.yRot * DEG), fz = -Math.cos(ai.yRot * DEG), hl = Math.hypot(p.x - m.x, p.z - m.z) || 1;
          const ang = Math.acos(Math.max(-1, Math.min(1, (fx * (p.x - m.x) + fz * (p.z - m.z)) / hl))) / DEG + 0.5;
          if (ai.charge >= DRAGON.STRAFE_CHARGE && ang < DRAGON.STRAFE_AIM_DEG) {
            c.fireball(m, ai, p);
            setPhase(ai, "hold");
          }
        } else ai.charge = Math.max(0, ai.charge - 1);
      } else ai.charge = Math.max(0, ai.charge - 1);
      return DRAGON.RISE;
    }
    case "approach": // bay về phía trên bệ; tới gần thì hạ cánh
      ai.target = { x: pod.x + 0.5, y: pod.y + DRAGON.NODES.INNER_UP * 2, z: pod.z + 0.5 };
      if (d2 < DRAGON.NEAR_SQ && ai.t > 1) setPhase(ai, "landing");
      return DRAGON.RISE;
    case "landing":
      ai.target = { x: pod.x + 0.5, y: pod.y, z: pod.z + 0.5 };
      if ((d2 < 1 || ai.t > 300) && ai.t > 1) setPhase(ai, "scan"); // 15 giây chưa đáp được: đáp luôn
      return DRAGON.LANDING_RISE;
    case "scan": {
      const p = nearest(c, m.x, m.y, m.z, DRAGON.SCAN_R, (q) => Math.abs(q.y - m.y) <= DRAGON.SCAN_DY);
      if (p) {
        if (ai.t > DRAGON.SCAN_ATTACK) setPhase(ai, "roar");
        else turnToward(ai, p.x - m.x, p.z - m.z);
      } else if (ai.t >= DRAGON.SCAN_GIVE_UP) {
        const q = nearest(c, m.x, m.y, m.z, DRAGON.CHARGE_R);
        setPhase(ai, q ? "charge" : "takeoff");
        if (q) ai.target = { x: q.x, y: q.y, z: q.z };
      }
      return 0;
    }
    case "roar":
      if (ai.t >= DRAGON.ROAR_TICKS) setPhase(ai, "flame");
      return 0;
    case "flame":
      if (ai.t === DRAGON.FLAME_START) c.breath(m, ai);
      if (ai.t >= DRAGON.FLAME_TICKS) setPhase(ai, ai.flames >= DRAGON.MAX_FLAMES ? "takeoff" : "scan");
      return 0;
    case "takeoff": { // bay ra nút vòng ngoài hướng đầu đang quay; cách bệ > 10 block thì canh giữ
      if (!ai.target) {
        const t = node(c, closestOuter(m, c));
        ai.target = { x: t.x, y: t.y + c.rng() * DRAGON.NODE_UP, z: t.z };
      }
      if ((m.x - pod.x) ** 2 + (m.y - pod.y) ** 2 + (m.z - pod.z) ** 2 > DRAGON.TAKEOFF_R ** 2) setPhase(ai, "hold");
      return DRAGON.RISE;
    }
    case "charge":
      if (!ai.target || ai.t > DRAGON.CHARGE_TIMEOUT) return setPhase(ai, "hold"), DRAGON.RISE;
      if (d2 < DRAGON.NEAR_SQ || d2 > DRAGON.FAR_SQ) ai.charge++;
      if (ai.charge >= DRAGON.CHARGE_DONE) setPhase(ai, "hold");
      return DRAGON.CHARGE_RISE;
    case "dying":
      return DRAGON.RISE; // dragons.ts lo phần bay về bệ / bay lên
  }
}

function turnToward(ai: DragonAI, dx: number, dz: number): void {
  const want = 180 - Math.atan2(dx, dz) / DEG, d = Math.max(-100, Math.min(100, wrap(want - ai.yRot)));
  ai.yRotA = ai.yRotA * 0.8 + d * 0.7 * 0.3;
  ai.yRot += ai.yRotA * 0.1;
}

/** Bay một tick về ai.target (EnderDragon.aiStep): quay đầu dần, tăng tốc theo hướng đầu, cản theo độ lệch hướng. */
export function fly(m: Mob, ai: DragonAI, rise: number): { x: number; y: number; z: number } {
  const t = ai.target;
  if (!t) return { x: ai.vx, y: ai.vy, z: ai.vz };
  const dx = t.x - m.x, dyRaw = t.y - m.y, dz = t.z - m.z, distSq = dx * dx + dyRaw * dyRaw + dz * dz, horiz = Math.hypot(dx, dz);
  const dy = horiz > 0 ? Math.max(-rise, Math.min(rise, dyRaw / horiz)) : 0;
  ai.vy += dy * 0.01;
  ai.yRot = wrap(ai.yRot);
  const len = Math.sqrt(distSq) || 1, tx = dx / len, ty = dyRaw / len, tz = dz / len;
  const fx = Math.sin(ai.yRot * DEG), fz = -Math.cos(ai.yRot * DEG), fl = Math.hypot(fx, ai.vy, fz) || 1;
  const align = Math.max(((fx * tx + ai.vy * ty + fz * tz) / fl + 0.5) / 1.5, 0);
  if (Math.abs(dx) > 1e-5 || Math.abs(dz) > 1e-5) {
    const turn = Math.max(-DRAGON.TURN_CLAMP, Math.min(DRAGON.TURN_CLAMP, wrap(180 - Math.atan2(dx, dz) / DEG - ai.yRot)));
    const hs = Math.hypot(ai.vx, ai.vz) + 1, speedTurn = ai.phase === "landing" ? Math.min(hs, 40) / hs : 0.7 / Math.min(hs, 40) / hs;
    ai.yRotA = ai.yRotA * 0.8 + turn * speedTurn;
    ai.yRot += ai.yRotA * 0.1;
  }
  const near = 2 / (distSq + 1), acc = DRAGON.ACCEL * (align * near + (1 - near));
  ai.vx += Math.sin(ai.yRot * DEG) * acc;
  ai.vz += -Math.cos(ai.yRot * DEG) * acc;
  const k = ai.inWall ? 0.8 : 1, step = { x: ai.vx * k, y: ai.vy * k, z: ai.vz * k };
  const sl = Math.hypot(ai.vx, ai.vy, ai.vz) || 1, dot = (ai.vx * fx + ai.vy * 0 + ai.vz * fz) / sl;
  const h = 0.8 + (0.15 * (dot + 1)) / 2;
  ai.vx *= h;
  ai.vz *= h;
  ai.vy *= 0.91;
  return step;
}
