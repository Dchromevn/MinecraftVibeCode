import { B_12A as I } from "./blockIds12a.js";
import { REDSTONE_CIRCUIT as R } from "./redstoneConstants.js";
import type { BlockDef, BlockDrop, BlockTextures, ToolKind } from "./blocks.js";

type Define = (id: number, key: string, hardness: number, tool: ToolKind, drops: BlockDrop[], tex: BlockTextures, extra?: Partial<BlockDef>) => BlockDef;
const tex = (name: string): BlockTextures => ({ top: name, bottom: name, side: name });
const thin = { transparent: true, opaque: false, lightOpacity: 0 } as const;

export function redstoneBlocks(def: Define, drop: (item: string) => BlockDrop): BlockDef[] {
  return [
    def(I.REDSTONE_WIRE, "redstone_wire", 0, "none", [drop("redstone")], tex("redstone_dust_dot"),
      { ...thin, solid: false, meta: "wire", render: "wire", box: [0, 0, 0, 1, 1 / 16, 1] }),
    ...([I.REDSTONE_TORCH, I.REDSTONE_TORCH_OFF] as const).map((id, i) => {
      const key = i ? "redstone_torch_off" : "redstone_torch";
      return def(id, key, 0, "none", [drop("redstone_torch")], tex(key),
        { ...thin, solid: false, meta: "torch", render: "torch", lightEmit: i ? 0 : R.TORCH_LIGHT });
    }),
    def(I.REDSTONE_BLOCK, "redstone_block", 5, "pickaxe", [drop("redstone_block")], tex("redstone_block"), { toolRequired: true }),
    def(I.REDSTONE_LAMP, "redstone_lamp", 0.3, "none", [drop("redstone_lamp")], tex("redstone_lamp")),
    def(I.REDSTONE_LAMP_ON, "redstone_lamp_on", 0.3, "none", [drop("redstone_lamp")], tex("redstone_lamp_on"), { lightEmit: R.LAMP_LIGHT }),
    def(I.GOLD_PRESSURE_PLATE, "light_weighted_pressure_plate", 0.5, "pickaxe", [drop("light_weighted_pressure_plate")], tex("gold_block"),
      { ...thin, solid: false, meta: "weighted_plate", render: "plate" }),
    def(I.IRON_PRESSURE_PLATE, "heavy_weighted_pressure_plate", 0.5, "pickaxe", [drop("heavy_weighted_pressure_plate")], tex("iron_block"),
      { ...thin, solid: false, meta: "weighted_plate", render: "plate" }),
    def(I.OAK_TRAPDOOR, "oak_trapdoor", 3, "axe", [drop("oak_trapdoor")], tex("oak_trapdoor"),
      { ...thin, meta: "trapdoor", render: "trapdoor" }),
    def(I.OAK_FENCE_GATE, "oak_fence_gate", 2, "axe", [drop("oak_fence_gate")], tex("planks"),
      { ...thin, meta: "gate", render: "gate" }),
  ];
}
