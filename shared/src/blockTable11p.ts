// Block Giai đoạn 11p (độ cứng / công cụ theo Minecraft Java): quặng đá đỏ (+ bản đá sâu; rơi 4–5 bụi đá đỏ — drops.ts), nấm nâu / đỏ
// (mọc chỗ tối trên khối đặc; nấm nâu sáng mức 1), khối nhầy (nảy — physics.ts). Không import B (vòng import): id ghi số, khớp B_11P.
import type { BlockDef, BlockDrop, BlockId, BlockTextures, ToolKind } from "./blocks.js";

type Def = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
const same = (t: string): BlockTextures => ({ top: t, bottom: t, side: t });

export function potionBlocks(def: Def, drop: (item: string) => BlockDrop): BlockDef[] {
  const IRON: Partial<BlockDef> = { toolRequired: true, minTier: "iron" };
  const PLANT: Partial<BlockDef> = { transparent: true, solid: false, opaque: false, lightOpacity: 0, render: "cross" };
  const out = [
    def(240, "ore_redstone", 3, "pickaxe", [drop("redstone")], same("redstone_ore"), IRON),
    def(241, "ore_redstone_deep", 4.5, "pickaxe", [drop("redstone")], same("deepslate_redstone_ore"), IRON),
    def(242, "brown_mushroom", 0, "none", [drop("brown_mushroom")], same("brown_mushroom"), { ...PLANT, lightEmit: 1 }),
    def(243, "red_mushroom", 0, "none", [drop("red_mushroom")], same("red_mushroom"), PLANT),
    def(244, "slime_block", 0, "none", [drop("slime_block")], same("slime_block"), { transparent: true, translucent: true, opaque: false, lightOpacity: 1 }),
  ];
  return out.map((b) => ({ ...b, id: b.id as BlockId }));
}
