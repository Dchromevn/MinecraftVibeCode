// (11p) Thuốc ném vỡ (minecraft.wiki Splash Potion): người chơi / sinh vật trong hộp 8.25 × 8.25 × 4.25 và trong 4 block quanh chỗ vỡ;
// trúng thẳng thì đủ; xa dần thì thời gian giảm tuyến tính tới 0 ở 4 block (≤ 1 giây thì bỏ), thuốc tức thì giảm độ mạnh thay vì thời
// gian; khoảng cách đo tới điểm gần nhất của thân. Xác sống: Hồi máu tức thì làm mất máu, Sát thương tức thì làm hồi máu. Chai nước ném:
// dập lửa ô trúng + 4 ô ngang quanh, kẻ hư không / quỷ lửa / kẻ lội dung nham mất 1 máu, người / sinh vật đang cháy thì tắt.
import { B, EFFECTS, PLAYER, applyEffect, isUndeadMob, potionDef, type BlockAccess } from "../../shared/src/index.js";
import type { Combat } from "./combat.js";
import type { ServerPlayer } from "./player.js";
import type { Mob } from "./mobs/mob.js";
import { applyMobFx } from "./mobs/mobEffects.js";
import type { Mobs } from "./mobs/mobs.js";

const R = 4;
const HALF_H = 4.125, HALF_V = 2.125;
const WATER_HURT = new Set(["enderman", "blaze", "strider"]);

export interface SplashCtx {
  acc: BlockAccess;
  combat: Combat;
  mobs: Mobs;
  online(): ServerPlayer[];
}

export interface SplashHit {
  potion: string; // id thuốc (potions.ts)
  shooter: string;
  owner: number; // người ném (0 = sinh vật)
}

/** Khoảng cách từ (x, y, z) tới hộp [cx ± w/2, y0..y0 + h, cz ± w/2]. */
function boxDist(x: number, y: number, z: number, cx: number, y0: number, cz: number, w: number, h: number): number {
  const dx = Math.max(0, Math.abs(x - cx) - w / 2), dz = Math.max(0, Math.abs(z - cz) - w / 2), dy = y < y0 ? y0 - y : y > y0 + h ? y - y0 - h : 0;
  return Math.hypot(dx, dy, dz);
}
const inBox = (x: number, y: number, z: number, cx: number, cy: number, cz: number): boolean =>
  Math.abs(cx - x) <= HALF_H && Math.abs(cz - z) <= HALF_H && Math.abs(cy - y) <= HALF_V;

export function splash(c: SplashCtx, a: SplashHit, x: number, y: number, z: number, hit: ServerPlayer | null, mob: Mob | null): number {
  const def = potionDef(a.potion);
  if (!def) return 0x385dc6;
  const by = c.online().find((o) => o.id === a.owner) ?? null;
  if (def.id === "water") {
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      for (const dy of [0, 1]) if ((c.acc.getCell(Math.floor(x) + dx, Math.floor(y) + dy, Math.floor(z) + dz) & 0xffff) === B.FIRE)
        c.acc.setCell(Math.floor(x) + dx, Math.floor(y) + dy, Math.floor(z) + dz, B.AIR, 0);
  }
  for (const p of c.online()) {
    if (p.dead || p.flying || !inBox(p.x, p.y + PLAYER.HEIGHT / 2, p.z, x, y, z)) continue;
    const dist = p === hit ? 0 : boxDist(x, y, z, p.x, p.y, p.z, PLAYER.WIDTH, PLAYER.HEIGHT);
    if (dist > R) continue;
    const k = 1 - dist / R;
    if (def.id === "water") p.state.burnS = 0;
    for (const e of def.effects) {
      if (e.fx === "instant_damage") c.combat.mobHit(p, EFFECTS.INSTANT_DAMAGE * 2 ** (e.lvl - 1) * k, x, z, a.shooter, "magic", false);
      else if (e.fx === "instant_health") p.state.health = Math.min(PLAYER.MAX_HEALTH, p.state.health + EFFECTS.INSTANT_HEAL * 2 ** (e.lvl - 1) * k);
      else if (e.s * k > 1) applyEffect(p.state, e.fx, Math.round(e.s * k * 20) / 20, e.lvl);
    }
    p.stateDirty = true;
  }
  for (const m of c.mobs.list) {
    if (m.dead || !inBox(m.x, m.y + m.height / 2, m.z, x, y, z)) continue;
    const dist = m === mob ? 0 : boxDist(x, y, z, m.x, m.y, m.z, m.width, m.height);
    if (dist > R) continue;
    const k = 1 - dist / R, undead = isUndeadMob(m.def.key);
    if (def.id === "water") {
      m.burnS = 0;
      if (WATER_HURT.has(m.def.key)) c.mobs.hurt(m, 1, "magic", { by });
    }
    for (const e of def.effects) {
      const amount = (e.fx === "instant_damage" ? EFFECTS.INSTANT_DAMAGE : EFFECTS.INSTANT_HEAL) * 2 ** (e.lvl - 1) * k;
      const harm = (e.fx === "instant_damage" && !undead) || (e.fx === "instant_health" && undead);
      if (harm) c.mobs.hurt(m, amount, "magic", { by });
      else if (e.fx === "instant_health" || e.fx === "instant_damage") m.health = Math.min(m.maxHealth, m.health + amount);
      else if (e.s * k > 1) applyMobFx(m, e.fx, Math.round(e.s * k * 20) / 20, e.lvl);
    }
  }
  return def.color;
}
