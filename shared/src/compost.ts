import { isFlower, isLeaves, isSapling } from "./woods.js";
import { itemDef } from "./items.js";

export const COMPOST = { FULL: 7, READY: 8, READY_TICKS: 20 } as const;
// Rates from the compostable providers in client.jar, for items present in this project.
const rates = [
  [0.30, ["seeds", "beetroot_seeds", "pumpkin_seeds", "melon_seeds"]],
  [0.50, ["cactus", "vine", "sugar_cane", "weeping_vines", "twisting_vines", "melon_slice", "nether_sprouts"]],
  [0.65, ["apple", "beetroot", "carrot", "potato", "wheat", "melon", "pumpkin", "carved_pumpkin",
    "brown_mushroom", "red_mushroom", "nether_wart", "crimson_fungus", "warped_fungus", "crimson_roots", "warped_roots", "lily_pad", "shroomlight"]],
  [0.85, ["bread", "baked_potato", "cookie", "hay_block", "brown_mushroom_block", "red_mushroom_block",
    "nether_wart_block", "warped_wart_block"]],
  [1, ["cake", "pumpkin_pie"]],
] as const;
const byItem = new Map<string, number>();
for (const [chance, items] of rates) for (const item of items) byItem.set(item, chance);

export function compostChance(item: string): number {
  const recorded = byItem.get(item);
  if (recorded !== undefined) return recorded;
  const id = itemDef(item)?.places;
  if (id === undefined) return 0;
  return isFlower(id) ? 0.65 : isLeaves(id) || isSapling(id) ? 0.30 : 0;
}
