// Block Giai đoạn 11b (độ cứng / công cụ theo Minecraft Java): đá End, gạch đá End (cứng 3, cần cuốc, chống nổ 9 — explosion.ts),
// cây chorus (cứng 0.4, rìu; nối 6 hướng như ống — chorus.ts; rơi 0–1 quả chorus), hoa chorus (cứng 0.4, rìu; dữ liệu phụ "age" 0–5,
// 5 = hoa tàn — ảnh trước (front) là ảnh hoa tàn); (11c1) trứng rồng. Không import B (vòng import): id ghi số, khớp B_11B.
import type { BlockDef, BlockDrop, BlockId, BlockTextures, ToolKind } from "./blocks.js";

type Def = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
const same = (t: string): BlockTextures => ({ top: t, bottom: t, side: t });
const P = 3 / 16; // hộp va chạm lõi cây chorus (PipeBlock apothem 0.3125) — tay nối thêm theo ô kề (blockShapes.ts)

export function endBlocks(def: Def, drop: (item: string, chance?: number) => BlockDrop): BlockDef[] {
  const plant = { transparent: true, opaque: false, lightOpacity: 0 };
  const out = [
    def(249, "end_stone", 3, "pickaxe", [drop("end_stone")], same("end_stone"), { toolRequired: true }),
    def(250, "end_stone_bricks", 3, "pickaxe", [drop("end_stone_bricks")], same("end_stone_bricks"), { toolRequired: true }),
    def(251, "chorus_plant", 0.4, "axe", [drop("chorus_fruit", 0.5)], same("chorus_plant"), { ...plant, box: [P, P, P, 1 - P, 1 - P, 1 - P], render: "chorus" }),
    def(252, "chorus_flower", 0.4, "axe", [drop("chorus_flower")],
      { top: "chorus_flower", bottom: "chorus_plant", side: "chorus_flower", front: "chorus_flower_dead" }, { ...plant, render: "chorusflower", meta: "age" }),
    // (11c1) trứng rồng: rơi như cát, sáng 1, hộp 14/16; không đào được (bấm: dịch chuyển; Shift + bấm: nhặt — người dùng chọn)
    def(253, "dragon_egg", Infinity, "none", [], same("dragon_egg"), { ...plant, falls: true, lightEmit: 1, box: [1 / 16, 0, 1 / 16, 15 / 16, 1, 15 / 16], render: "egg" }),
  ];
  out.push(def(254, "end_gateway", Infinity, "none", [], same("end_portal"), { ...plant, solid: false, lightEmit: 15 }));
  return out.map((b) => ({ ...b, id: b.id as BlockId }));
}
