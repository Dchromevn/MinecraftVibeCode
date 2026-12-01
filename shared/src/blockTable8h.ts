import { B_8H as I } from "./blockIds8h.js";
import { SCULK } from "./deepDarkConstants.js";
import type { BlockDef, BlockDrop, BlockTextures, ToolKind } from "./blocks.js";

type Define = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
const same = (name: string): BlockTextures => ({ top: name, bottom: name, side: name });
const faced = (key: string): BlockTextures => ({ top: key + "_top", bottom: key + "_bottom", side: key + "_side" });
const half: Partial<BlockDef> = { transparent: true, opaque: false, lightOpacity: 0, box: [0, 0, 0, 1, 0.5, 1] };

export const ANCIENT_CITY_STONES = [
  [I.COBBLED_DEEPSLATE, "cobbled_deepslate"], [I.POLISHED_DEEPSLATE, "polished_deepslate"],
  [I.DEEPSLATE_BRICKS, "deepslate_bricks"], [I.DEEPSLATE_TILES, "deepslate_tiles"], [I.CHISELED_DEEPSLATE, "chiseled_deepslate"],
  [I.CRACKED_DEEPSLATE_BRICKS, "cracked_deepslate_bricks"], [I.CRACKED_DEEPSLATE_TILES, "cracked_deepslate_tiles"],
] as const;

export const ANCIENT_CITY_SHAPES = [
  ["cobbled_deepslate", I.COBBLED_DEEPSLATE], ["polished_deepslate", I.POLISHED_DEEPSLATE],
  ["deepslate_brick", I.DEEPSLATE_BRICKS], ["deepslate_tile", I.DEEPSLATE_TILES],
] as const;

export function deepDarkBlocks(def: Define, drop: (item: string) => BlockDrop): BlockDef[] {
  return [
    def(I.SCULK, "sculk", 0.2, "pickaxe", [], same("sculk")),
    def(I.SCULK_VEIN, "sculk_vein", 0.2, "pickaxe", [], same("sculk_vein"),
      { transparent: true, opaque: false, lightOpacity: 0, solid: false, meta: "vein", render: "vein" }),
    def(I.SCULK_SENSOR, "sculk_sensor", 1.5, "pickaxe", [], faced("sculk_sensor"), { ...half, meta: "sculk_state", lightEmit: 1 }),
    def(I.SCULK_SHRIEKER, "sculk_shrieker", 3, "pickaxe", [], faced("sculk_shrieker"), { ...half, meta: "sculk_state", lightEmit: SCULK.CATALYST_AND_SHRIEKER_LIGHT }),
    def(I.SCULK_CATALYST, "sculk_catalyst", 3, "pickaxe", [], faced("sculk_catalyst"), { meta: "sculk_state", lightEmit: SCULK.CATALYST_AND_SHRIEKER_LIGHT }),
    def(I.REINFORCED_DEEPSLATE, "reinforced_deepslate", Infinity, "none", [], faced("reinforced_deepslate")),
    ...([[I.ORE_COAL_DEEP, "coal", "coal", "wood"], [I.ORE_IRON_DEEP, "iron", "raw_iron", "stone"],
      [I.ORE_DIAMOND_DEEP, "diamond", "diamond", "iron"], [I.ORE_EMERALD_DEEP, "emerald", "emerald", "iron"]] as const)
      .map(([id, ore, item, minTier]) => def(id, `ore_${ore}_deep`, 4.5, "pickaxe", [drop(item)],
        same(`deepslate_${ore}_ore`), { toolRequired: true, minTier })),
  ];
}

export function ancientCityBlocks(def: Define, drop: (item: string) => BlockDrop): BlockDef[] {
  const shaped: Partial<BlockDef> = { transparent: true, opaque: false, lightOpacity: 0 };
  const stone = (id: number, name: string, tex = same(name), extra?: Partial<BlockDef>) =>
    def(id, name, 3.5, "pickaxe", [drop(name)], tex, { toolRequired: true, ...extra });
  return [
    ...ANCIENT_CITY_STONES.map(([id, key]) => stone(id, key)),
    stone(I.SOUL_LANTERN, "soul_lantern", same("soul_lantern"), { ...shaped, render: "lantern", meta: "lantern", lightEmit: 10 }),
    def(I.SKELETON_SKULL, "skeleton_skull", 1, "none", [drop("skeleton_skull")],
      { top: "skeleton_skull_top", bottom: "skeleton_skull_bottom", side: "skeleton_skull_side", front: "skeleton_skull_front" },
      { ...shaped, box: [0.25, 0, 0.25, 0.75, 0.5, 0.75], render: "skull", meta: "facing" }),
    stone(I.PACKED_ICE, "packed_ice"), stone(I.BLUE_ICE, "blue_ice"),
    stone(I.IRON_TRAPDOOR, "iron_trapdoor", same("iron_trapdoor"), { ...shaped, render: "trapdoor", meta: "trapdoor" }),
    ...ANCIENT_CITY_SHAPES.flatMap(([key, base], i) => {
      const tex = same(ANCIENT_CITY_STONES.find(([id]) => id === base)![1]);
      return (["stairs", "slab", "wall"] as const).map((render, j) => stone(I.COBBLED_DEEPSLATE_STAIRS + i * 3 + j,
        `${key}_${render}`, tex, { ...shaped, render, meta: render === "wall" ? "none" : render }));
    }),
  ];
}
