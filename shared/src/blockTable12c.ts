import { B_12C as I } from "./blockIds12c.js";
import type { BlockDef, BlockDrop, BlockTextures, ToolKind } from "./blocks.js";

type Define = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
export function pistonBlocks(def: Define, drop: (item: string) => BlockDrop): BlockDef[] {
  const piston = (id: number, key: string, top: string): BlockDef =>
    def(id, key, 1.5, "pickaxe", [drop(key)], { top, bottom: "piston_bottom", side: "piston_side" },
      { render: "mechanical", meta: "piston", opaque: false, lightOpacity: 0 });
  return [
    piston(I.PISTON, "piston", "piston_top"),
    piston(I.STICKY_PISTON, "sticky_piston", "piston_top_sticky"),
    def(I.PISTON_HEAD, "piston_head", 1.5, "pickaxe", [], { top: "piston_top", bottom: "piston_top", side: "piston_side" },
      { render: "mechanical", meta: "piston_head", opaque: false, lightOpacity: 0 }),
    def(I.OBSERVER, "observer", 3, "pickaxe", [drop("observer")],
      { top: "observer_top", bottom: "observer_top", side: "observer_side", front: "observer_front" },
      { render: "mechanical", meta: "observer", toolRequired: true }),
  ];
}
