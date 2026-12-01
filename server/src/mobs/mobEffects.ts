// (11p) Hiệu ứng trên sinh vật (thuốc ném; sau này đạn sò hư không): độc, héo, hồi phục, tốc độ / chậm, sức mạnh / yếu, nhầy / dệt /
// nhiễm mọt. Xác sống (undead) không bị Độc / Hồi phục; Hồi máu / Sát thương tức thì đảo ngược (người gọi xử lý — splash.ts).
// Lưu trong bộ nhớ (không lưu xuống đĩa — hiệu ứng ngắn).
import { EFFECTS, isUndeadMob, type EffectKey, type MobMove, type Rng } from "../../../shared/src/index.js";
import type { Mob } from "./mob.js";

export type MobFx = Map<EffectKey, { s: number; lvl: number; t: number }>;

/** Gắn hiệu ứng có thời gian cho sinh vật (cấp cao hơn thì thay; cùng cấp lấy thời gian dài hơn). */
export function applyMobFx(m: Mob, fx: EffectKey, s: number, lvl: number): void {
  if ((fx === "poison" || fx === "regeneration") && isUndeadMob(m.def.key)) return;
  const cur = m.fx.get(fx);
  if (!cur || lvl > cur.lvl) m.fx.set(fx, { s, lvl, t: 0 });
  else if (lvl === cur.lvl) cur.s = Math.max(cur.s, s);
}

/** Mỗi bước: độc (không làm máu dưới 1), héo (có thể chết), hồi phục; hết hạn thì bỏ. hurt(lượng) gây sát thương "magic". */
export function tickMobFx(m: Mob, dt: number, hurt: (amount: number) => void): void {
  if (m.dead || m.fx.size === 0) return;
  for (const [fx, e] of m.fx) {
    e.s -= dt;
    e.t += dt;
    const every = fx === "poison" ? EFFECTS.POISON_INTERVAL_S[Math.min(1, e.lvl - 1)] ?? 1.25
      : fx === "regeneration" ? EFFECTS.REGEN_INTERVAL_S[Math.min(1, e.lvl - 1)] ?? 2.5 : fx === "wither" ? 2 / e.lvl : 0;
    if (every && e.t >= every) {
      e.t -= every;
      if (fx === "regeneration") m.health = Math.min(m.maxHealth, m.health + 1);
      else if (fx === "wither" || m.health > 1) hurt(1);
    }
    if (e.s <= 0) m.fx.delete(fx);
  }
}

const lvl = (m: Mob, fx: EffectKey): number => m.fx.get(fx)?.lvl ?? 0;

/** Tốc độ đi: Tốc độ +20% / cấp, Chậm −15% / cấp. */
export function fxMove(m: Mob, mv: MobMove): MobMove {
  if (m.fx.size === 0) return mv;
  const k = (1 + EFFECTS.SPEED_PER_LEVEL * lvl(m, "speed")) * Math.max(0, 1 - EFFECTS.SLOW_PER_LEVEL * lvl(m, "slowness"));
  mv.vx *= k;
  mv.vz *= k;
  return mv;
}

/** Sát thương cận chiến cộng thêm: Sức mạnh +3 / cấp, Yếu −4 / cấp. */
export const fxMelee = (m: Mob): number => EFFECTS.STRENGTH_PER_LEVEL * lvl(m, "strength") - EFFECTS.WEAK_PER_LEVEL * lvl(m, "weakness");

export interface FxSpawn {
  spawn(key: "slime" | "silverfish", x: number, y: number, z: number, variant?: number): void;
  web(x: number, y: number, z: number): void;
  rng: Rng;
}

/** Chết (sinh vật hoặc người chơi) với Nhầy / Dệt: sinh khối nhầy vừa / mạng nhện quanh chỗ chết. */
export function fxDeath(has: (fx: EffectKey) => boolean, x: number, y: number, z: number, o: FxSpawn): void {
  if (has("oozing")) for (let i = 0; i < EFFECTS.OOZING_SLIMES; i++) o.spawn("slime", x + o.rng() - 0.5, y, z + o.rng() - 0.5, 2);
  if (has("weaving")) {
    const [lo, hi] = EFFECTS.WEAVING_WEBS, n = lo + Math.floor(o.rng() * (hi - lo + 1));
    for (let i = 0; i < n; i++) o.web(Math.floor(x + (o.rng() - 0.5) * 3), Math.floor(y), Math.floor(z + (o.rng() - 0.5) * 3));
  }
}

/** Bị đánh với Nhiễm mọt: 10% sinh 1–2 mọt đá. */
export function fxHurt(has: (fx: EffectKey) => boolean, x: number, y: number, z: number, o: FxSpawn): void {
  if (!has("infested") || o.rng() >= EFFECTS.INFESTED_CHANCE) return;
  const n = 1 + Math.floor(o.rng() * 2);
  for (let i = 0; i < n; i++) o.spawn("silverfish", x + o.rng() - 0.5, y, z + o.rng() - 0.5);
}
