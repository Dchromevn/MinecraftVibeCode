// Block Giai đoạn 11a (độ cứng / công cụ theo Minecraft Java): gạch đá nhiễm mọt (trông như gạch đá, phá ra mọt đá), tấm đá nhẵn,
// khung cổng End (không phá được, sáng mức 1; dữ liệu phụ "facing": bit 0–1 hướng, bit 2 có mắt), cổng End (không phá, không va chạm,
// sáng 15). Không import B (vòng import): id ghi số, khớp B_11A.
import type { BlockDef, BlockDrop, BlockId, BlockTextures, ToolKind } from "./blocks.js";

type Def = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
const same = (t: string): BlockTextures => ({ top: t, bottom: t, side: t });

export function strongholdBlocks(def: Def, drop: (item: string) => BlockDrop): BlockDef[] {
  const out = [
    def(245, "infested_stone_bricks", 0.75, "pickaxe", [], same("stone_bricks")),
    def(246, "smooth_stone_slab", 2, "pickaxe", [drop("smooth_stone_slab")], { top: "smooth_stone", bottom: "smooth_stone", side: "smooth_stone_slab_side" },
      { toolRequired: true, transparent: true, opaque: false, lightOpacity: 0, render: "slab", meta: "slab" }),
    def(247, "end_portal_frame", Infinity, "none", [],
      { top: "end_portal_frame_top", bottom: "end_stone", side: "end_portal_frame_side", front: "end_portal_frame_eye" },
      { transparent: true, opaque: false, lightOpacity: 0, lightEmit: 1, box: [0, 0, 0, 1, 13 / 16, 1], render: "frame", meta: "facing" }),
    def(248, "end_portal", Infinity, "none", [], same("end_portal"),
      { transparent: true, solid: false, opaque: false, lightOpacity: 0, lightEmit: 15, render: "endportal" }),
  ];
  return out.map((b) => ({ ...b, id: b.id as BlockId }));
}
