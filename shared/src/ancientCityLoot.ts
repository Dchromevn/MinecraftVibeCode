import type { LootTable } from "./gameplay.js";

type Entry = LootTable["ENTRIES"][number];
const e = (item: string, weight: number, min = 1, max = min): Entry => ({ item, weight, min, max });
export const ANCIENT_CITY_LOOT: Readonly<Record<string, LootTable>> = {
  ancient_city: { ROLLS_MIN: 5, ROLLS_MAX: 10, ENTRIES: [
    e("coal", 7, 6, 15), e("bone", 5, 1, 15), e("soul_torch", 5, 1, 15), e("book", 5, 3, 10),
    e("healing_potion", 5, 1, 3), e("enchanted_book", 5), e("echo_shard", 4, 1, 3),
    e("sculk", 3, 4, 10), e("sculk_sensor", 3, 1, 3), { ...e("enchanted_book", 3), bookEnchant: ["swift_sneak", 1, 3] },
    { ...e("iron_leggings", 3), enchantPower: [20, 39] }, e("leather", 2, 1, 5), e("sculk_catalyst", 2, 1, 2),
    e("compass", 2), e("lead", 2), { ...e("diamond_pickaxe", 2), enchantPower: [30, 50], wear: [0.2, 0.8] },
    e("diamond_horse_armor", 2), { ...e("diamond_leggings", 2), enchantPower: [30, 50] }, e("golden_apple", 1, 1, 2),
  ] },
  ancient_city_ice_box: { ROLLS_MIN: 4, ROLLS_MAX: 10, ENTRIES: [
    e("snowball", 4, 2, 6), e("packed_ice", 2, 2, 6), e("baked_potato", 1, 1, 10), e("golden_carrot", 1, 1, 10),
  ] },
};
