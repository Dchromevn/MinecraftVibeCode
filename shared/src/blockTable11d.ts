import { COLORS } from "./colors.js";
import type { BlockDef, BlockDrop, BlockTextures, ToolKind } from "./blocks.js";

type Def = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
const same = (name: string): BlockTextures => ({ top: name, bottom: name, side: name });

export function cityBlocks(def: Def, drop: (item: string) => BlockDrop): BlockDef[] {
  const stone = { toolRequired: true };
  const shape = { ...stone, transparent: true, opaque: false, lightOpacity: 0 };
  return [
    def(255, "purpur_block", 1.5, "pickaxe", [drop("purpur_block")], same("purpur_block"), stone),
    def(256, "purpur_pillar", 1.5, "pickaxe", [drop("purpur_pillar")], { ...same("purpur_pillar"), top: "purpur_pillar_top", bottom: "purpur_pillar_top" }, stone),
    def(257, "purpur_stairs", 1.5, "pickaxe", [drop("purpur_stairs")], same("purpur_block"), { ...shape, render: "stairs", meta: "stairs" }),
    def(258, "purpur_slab", 1.5, "pickaxe", [drop("purpur_slab")], same("purpur_block"), { ...shape, render: "slab", meta: "slab" }),
    def(259, "end_rod", 0, "none", [drop("end_rod")], same("end_rod"), { ...shape, solid: false, lightEmit: 14, meta: "end_rod" }),
    def(260, "wing_display", 0.5, "axe", [drop("item_frame")], same("wing_display"), { ...shape, meta: "frame_rotation", box: [0.08, 0.05, 0, 0.92, 0.95, 0.12] }),
    def(261, "dragon_head", 1, "none", [drop("dragon_head")], same("dragon_head"), { ...shape, meta: "facing", box: [0.05, 0, 0.12, 0.95, 0.75, 0.88] }),
    def(262, "ender_chest", 6, "pickaxe", [drop("obsidian")], same("ender_chest"), { ...shape, box: [0.05, 0, 0.05, 0.95, 0.88, 0.95] }),
    def(263, "item_frame", 0.5, "axe", [drop("item_frame")], same("item_frame"), { ...shape, meta: "frame_rotation", box: [0.08, 0.05, 0, 0.92, 0.95, 0.12] }),
    def(264, "shulker_box", 2, "pickaxe", [], same("shulker_box"), { ...shape, meta: "color" }),
    ...COLORS.map((color, i) => def(265 + i, `${color}_shulker_box`, 2, "pickaxe", [], same(`${color}_shulker_box`), shape)),
  ];
}
