import type { LootTable } from "./constants.js";

const entry = (item: string, weight: number, min = 1, max = min) => ({ item, weight, min, max });
export const END_CITY_LOOT: LootTable = {
  ROLLS_MIN: 2, ROLLS_MAX: 6,
  ENTRIES: [
    entry("gold_ingot", 15, 2, 7), entry("iron_ingot", 10, 4, 8), entry("beetroot_seeds", 5, 1, 10),
    entry("diamond", 5, 2, 7), entry("emerald", 2, 2, 6), entry("saddle", 3),
    ...["iron", "diamond"].flatMap(tier => ["pickaxe", "shovel", "sword", "helmet", "chestplate", "leggings", "boots"].map(k => entry(tier + "_" + k, 3))),
    ...["iron", "golden", "diamond"].map(k => entry(k + "_horse_armor", 1)),
  ],
};
