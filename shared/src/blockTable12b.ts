import { B_12B as I } from "./blockIds12b.js";
import type { BlockDef, BlockDrop, BlockTextures, ToolKind } from "./blocks.js";

type Define = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
export function diodeBlocks(def: Define, drop: (item: string) => BlockDrop): BlockDef[] {
  return ([[I.REPEATER, "repeater"], [I.COMPARATOR, "comparator"]] as const).map(([id, key]) => def(id, key, 0, "none",
    [drop(key)], { top: key, bottom: "smooth_stone", side: "smooth_stone", front: key + "_on" }, {
      transparent: true, opaque: false, solid: false, lightOpacity: 0, meta: key, render: "diode",
      box: [0, 0, 0, 1, 1 / 8, 1],
    }));
}
