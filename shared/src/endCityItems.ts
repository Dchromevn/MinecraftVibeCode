import { B, type BlockId } from "./blocks.js";
import { COLORS } from "./colors.js";
import { WINGS } from "./endCityConstants.js";
import type { ItemDef } from "./items.js";

export const isShellBox = (id: number): boolean => id >= B.SHULKER_BOX && id < B.SHULKER_BOX + 1 + COLORS.length;
export const isShellBoxItem = (key: string): boolean => key === "shulker_box" || key.endsWith("_shulker_box");
export const FIREWORK_ITEMS = ["firework_rocket", "firework_rocket_2", "firework_rocket_3"] as const;
export function fireworkDuration(item: string): number { return FIREWORK_ITEMS.findIndex(key => key === item) + 1; }

export function addCityItems(add: (d: ItemDef) => void): void {
  for (const [key, id] of [
    ["purpur_block", B.PURPUR], ["purpur_pillar", B.PURPUR_PILLAR], ["purpur_stairs", B.PURPUR_STAIRS],
    ["purpur_slab", B.PURPUR_SLAB], ["end_rod", B.END_ROD], ["dragon_head", B.DRAGON_MASK], ["ender_chest", B.ENDER_CHEST], ["item_frame", B.ITEM_FRAME],
  ] as const) {
    add({ key, maxStack: 64, icon: { type: "shape", block: id }, places: id, ...(key === "dragon_head" ? { equipment: "helmet" as const } : {}) });
  }
  for (let i = 0; i <= COLORS.length; i++) {
    const id = (B.SHULKER_BOX + i) as BlockId;
    add({ key: i ? COLORS[i - 1] + "_shulker_box" : "shulker_box", maxStack: 1, icon: { type: "cube", block: id }, places: id });
  }
  add({ key: "elytra", maxStack: 1, icon: { type: "icon", name: "sky_wings" }, equipment: "chestplate", durability: WINGS.DURABILITY });
  add({ key: "shulker_shell", maxStack: 64, icon: { type: "icon", name: "void_shell" } });
  for (const key of FIREWORK_ITEMS) add({ key, maxStack: 64, icon: { type: "icon", name: "flight_rocket" }, use: "throw" });
}
