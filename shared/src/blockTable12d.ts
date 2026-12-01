import { B_12D as I } from "./blockIds12d.js";
import type { BlockDef, BlockDrop, BlockTextures, ToolKind } from "./blocks.js";

type Define = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
/** (12d) Phễu (model jar hopper / hopper_side), máy phân phát / thả (khối đặc dẫn điện, mặt trước 6 hướng như orientable của jar). */
export function machineBlocks(def: Define, drop: (item: string) => BlockDrop): BlockDef[] {
  const box = (id: number, key: string): BlockDef => def(id, key, 3.5, "pickaxe", [drop(key)],
    { top: "furnace_top", bottom: "furnace_top", side: "furnace_side", front: key + "_front" }, { meta: "dispenser", toolRequired: true });
  return [
    def(I.HOPPER, "hopper", 3, "pickaxe", [drop("hopper")], { top: "hopper_top", bottom: "hopper_outside", side: "hopper_outside" },
      { render: "mechanical", meta: "hopper", opaque: false, lightOpacity: 0, toolRequired: true }),
    box(I.DISPENSER, "dispenser"),
    box(I.DROPPER, "dropper"),
  ];
}
