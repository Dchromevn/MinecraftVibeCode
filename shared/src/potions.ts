// Thuốc (Giai đoạn 11p; PLAN 11p, số theo minecraft.wiki Brewing): bảng loại thuốc → hiệu ứng (cấp, giây), màu; khóa vật phẩm theo dạng
// (uống / ném / đọng). Khóa giữ tương thích bản cũ: chai nước = "water_bottle", thuốc kháng lửa = "fire_resistance_potion" /
// "fire_resistance_splash_potion" (10d1). Bỏ (người dùng chọn 2026-11-23): Bậc thầy rùa, Gió. Thuốc đọng dùng được từ 11e.
import type { EffectKey, FoodDef } from "./survivalConstants.js";

export type PotionForm = "drink" | "splash" | "lingering";

export interface PotionDef {
  id: string;
  effects: readonly { fx: EffectKey; lvl: number; s: number }[];
  color: number; // màu nước thuốc (icon, hạt khi vỡ / quanh người)
}

/** Màu hiệu ứng (bản Java). Thuốc không hiệu ứng: màu nước. */
export const FX_COLOR: Readonly<Partial<Record<EffectKey, number>>> = {
  speed: 0x33ebff, slowness: 0x8bafe0, strength: 0xffc700, instant_health: 0xf82423, instant_damage: 0xa9656a, jump_boost: 0xfdff84,
  regeneration: 0xcd5cab, fire_resistance: 0xff9900, water_breathing: 0x98dac0, invisibility: 0xf6f6f6, night_vision: 0xc2ff66,
  weakness: 0x484d48, poison: 0x87a363, slow_falling: 0xf3cfb9, infested: 0x8c9b8c, oozing: 0x99ffa3, weaving: 0x78695a, levitation: 0xceffff,
};
export const WATER_COLOR = 0x385dc6;

const list: PotionDef[] = [];
const pot = (id: string, fx: EffectKey | null, lvl = 1, s = 0): void => {
  list.push({ id, effects: fx ? [{ fx, lvl, s }] : [], color: fx ? FX_COLOR[fx] ?? WATER_COLOR : WATER_COLOR });
};
/** Thuốc có bản thường / kéo dài (đá đỏ) / tăng cấp (bụi đá phát sáng); 0 = không có bản đó. */
const family = (id: string, fx: EffectKey, s: number, long: number, strong: number, strongLvl = 2): void => {
  pot(id, fx, 1, s);
  if (long) pot(`long_${id}`, fx, 1, long);
  if (strong) pot(`strong_${id}`, fx, strongLvl, strong);
};

for (const id of ["water", "mundane", "thick", "awkward"]) pot(id, null);
family("night_vision", "night_vision", 180, 480, 0);
family("invisibility", "invisibility", 180, 480, 0);
family("leaping", "jump_boost", 180, 480, 90);
family("fire_resistance", "fire_resistance", 180, 480, 0);
family("swiftness", "speed", 180, 480, 90);
family("slowness", "slowness", 90, 240, 20, 4);
family("water_breathing", "water_breathing", 180, 480, 0);
family("healing", "instant_health", 0, 0, 0);
pot("strong_healing", "instant_health", 2);
family("harming", "instant_damage", 0, 0, 0);
pot("strong_harming", "instant_damage", 2);
family("poison", "poison", 45, 90, 21.6);
family("regeneration", "regeneration", 45, 90, 22.5);
family("strength", "strength", 180, 480, 90);
family("weakness", "weakness", 90, 240, 0);
family("slow_falling", "slow_falling", 90, 240, 0);
for (const [id, fx] of [["weaving", "weaving"], ["oozing", "oozing"], ["infested", "infested"]] as const) pot(id, fx, 1, 180);

export const POTIONS: readonly PotionDef[] = list;
const BY_ID = new Map(list.map((p) => [p.id, p]));
export const potionDef = (id: string): PotionDef | undefined => BY_ID.get(id);

/** Khóa vật phẩm của thuốc id ở dạng form. */
export function potionItemKey(id: string, form: PotionForm): string {
  if (form === "drink") return id === "water" ? "water_bottle" : `${id}_potion`;
  return `${id}_${form === "splash" ? "splash" : "lingering"}_potion`;
}

/** Khóa vật phẩm → thuốc + dạng (null nếu không phải thuốc). */
export function parsePotionItem(key: string): { def: PotionDef; form: PotionForm } | null {
  if (key === "water_bottle") return { def: BY_ID.get("water")!, form: "drink" };
  const m = /^(.+?)_(splash|lingering)?_?potion$/.exec(key);
  const id = m?.[1], def = id ? BY_ID.get(id) : undefined;
  if (!def || !m) return null;
  return { def, form: m[2] === "splash" ? "splash" : m[2] === "lingering" ? "lingering" : "drink" };
}

/** Tên ảnh icon (scripts/mc-texture-map.json: nước thuốc tô màu + chai) theo dạng và màu. */
export const potionIcon = (p: PotionDef, form: PotionForm): string => `${form}_potion_${p.color.toString(16).padStart(6, "0")}`;

/** Thuốc uống: "ăn" 1.6 giây, trả lại chai, hiệu ứng chắc chắn (server áp dụng). */
export function potionFood(p: PotionDef): FoodDef {
  return { hunger: 0, saturation: 0, alwaysEdible: true, returns: "glass_bottle", single: true,
    effects: p.effects.map((e) => ({ fx: e.fx, chance: 1, s: e.s, lvl: e.lvl })) };
}
