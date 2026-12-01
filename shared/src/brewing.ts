// Giá ủ thuốc (Giai đoạn 11p; minecraft.wiki Brewing / Brewing Stand): 3 ô chai, 1 ô nguyên liệu, 1 ô nhiên liệu (bột quỷ lửa = 20 mẻ).
// Một mẻ 20 giây; chỉ ủ khi có nguyên liệu và ít nhất một chai đổi được; xong mẻ: mỗi chai đổi theo công thức, mất 1 nguyên liệu.
// Công thức: brewingData.ts (nhập từ client.jar). Đầu ra chưa có trong game (thuốc đọng trước 11e) thì không ủ.
import { BREWING } from "./brewingData.js";
import type { ExtRules, ItemStack, Slot } from "./inventory.js";
import { itemDef } from "./items.js";

export const BREW = {
  TIME_S: 20, // giây mỗi mẻ (400 tick)
  FUEL_BREWS: 20, // một bột quỷ lửa đủ 20 mẻ
  FUEL: "blaze_powder",
  SLOTS: 5, // 0–2 chai, 3 nguyên liệu, 4 nhiên liệu
  INGREDIENT: 3,
  FUEL_SLOT: 4,
} as const;

const RESULT = new Map<string, string>();
const REAGENTS = new Set<string>();
const BOTTLES = new Set<string>();
for (const [input, reagent, out] of BREWING) {
  RESULT.set(`${input}|${reagent}`, out);
  REAGENTS.add(reagent);
  BOTTLES.add(input);
  BOTTLES.add(out);
}

/** Chai (bottle) + nguyên liệu → chai mới (null nếu không có công thức hoặc thuốc đầu ra chưa có trong game). */
export function brewResult(bottle: string, reagent: string): string | null {
  const out = RESULT.get(`${bottle}|${reagent}`);
  return out && itemDef(out) ? out : null;
}

export const isReagent = (item: string): boolean => REAGENTS.has(item);
export const isBrewBottle = (item: string): boolean => BOTTLES.has(item) && !!itemDef(item);

/** Luật ô của giá ủ (Shift: bột quỷ lửa vào ô nhiên liệu trước, rồi ô nguyên liệu). */
export const BREWING_RULES: ExtRules = {
  accepts: (i: number, s: ItemStack) =>
    i < BREW.INGREDIENT ? isBrewBottle(s.item) && s.count === 1 : i === BREW.INGREDIENT ? isReagent(s.item) : i === BREW.FUEL_SLOT && s.item === BREW.FUEL,
  quickTargets: (s: ItemStack) =>
    s.item === BREW.FUEL ? [BREW.FUEL_SLOT, BREW.INGREDIENT] : isBrewBottle(s.item) ? [0, 1, 2] : isReagent(s.item) ? [BREW.INGREDIENT] : [],
};

export interface BrewEntity {
  kind: "brewing";
  x: number; y: number; z: number;
  slots: Slot[]; // BREW.SLOTS ô
  fuel: number; // số mẻ còn đốt được
  brew: number; // giây đã ủ mẻ hiện tại (0 = chưa ủ)
}

export const newBrewEntity = (x: number, y: number, z: number): BrewEntity =>
  ({ kind: "brewing", x, y, z, slots: new Array<Slot>(BREW.SLOTS).fill(null), fuel: 0, brew: 0 });

/** Có ủ được không: có nguyên liệu và ít nhất một chai đổi được. */
export function canBrew(e: BrewEntity): boolean {
  const r = e.slots[BREW.INGREDIENT];
  return !!r && e.slots.slice(0, BREW.INGREDIENT).some((b) => b && brewResult(b.item, r.item));
}

/** Một bước giá ủ dt giây; trả về true nếu ô đồ đổi (xong mẻ / tốn nhiên liệu). */
export function stepBrewing(e: BrewEntity, dt: number): boolean {
  if (!canBrew(e)) {
    e.brew = 0; // bỏ nguyên liệu / chai giữa chừng: mẻ hủy
    return false;
  }
  let changed = false;
  if (e.brew === 0) {
    const f = e.slots[BREW.FUEL_SLOT];
    if (e.fuel <= 0 && f?.item === BREW.FUEL) { // nạp bột quỷ lửa: 20 mẻ
      e.fuel = BREW.FUEL_BREWS;
      if (--f.count === 0) e.slots[BREW.FUEL_SLOT] = null;
      changed = true;
    }
    if (e.fuel <= 0) return changed;
    e.fuel--; // mỗi mẻ bắt đầu tốn 1
    changed = true;
  }
  e.brew += dt;
  if (e.brew < BREW.TIME_S) return changed;
  const r = e.slots[BREW.INGREDIENT]!;
  for (let i = 0; i < BREW.INGREDIENT; i++) {
    const b = e.slots[i], out = b ? brewResult(b.item, r.item) : null;
    if (b && out) e.slots[i] = { item: out, count: 1, damage: 0 };
  }
  if (--r.count === 0) e.slots[BREW.INGREDIENT] = null;
  e.brew = 0;
  return true;
}
