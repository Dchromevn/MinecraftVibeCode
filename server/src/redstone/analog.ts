import {
  B, cauldronLevel, cellMeta, chestPartner, circuitId, conductsRedstone, isShellBox, itemDef,
  type BlockEntities, type CircuitPos, type Slot,
} from "../../../shared/src/index.js";
import type { Containers } from "../containers.js";
import type { ServerWorld } from "../serverWorld.js";
import type { AnalogReader } from "./diodes.js";

export const analogBlock = (id: number): boolean => id === B.CHEST || id === B.FURNACE || id === B.BREWING_STAND ||
  id === B.CAULDRON || id === B.COMPOSTER || id === B.RESPAWN_ANCHOR || id === B.ITEM_FRAME || id === B.WING_DISPLAY || isShellBox(id) ||
  id === B.HOPPER || id === B.DISPENSER || id === B.DROPPER; // (12d)

export function fullness(slots: readonly Slot[]): number {
  let filled = 0;
  for (const s of slots) if (s) filled += s.count / (itemDef(s.item)?.maxStack ?? 64);
  return filled ? Math.min(15, Math.floor(1 + 14 * filled / slots.length)) : 0;
}

export function readAnalogSignal(w: ServerWorld, entities: BlockEntities, containers: Containers): AnalogReader {
  const blocked = ([x, y, z]: CircuitPos): boolean => conductsRedstone(circuitId(w.getCell(x, y + 1, z)));
  return (p, facing) => {
    const cell = w.getCell(...p), id = circuitId(cell), m = cellMeta(cell);
    switch (id) {
      case B.ITEM_FRAME: case B.WING_DISPLAY:
        return facing === (m & 3) ? (id === B.WING_DISPLAY || (m & 32) ? ((m >> 2) & 7) + 1 : 0) : undefined;
      case B.CAULDRON: return cauldronLevel(m);
      case B.COMPOSTER: return Math.min(8, m);
      case B.RESPAWN_ANCHOR: return [0, 3, 7, 11, 15][Math.min(4, m & 7)];
      case B.CHEST: {
        const partner = chestPartner(cell, ...p);
        const other: CircuitPos | undefined = partner ? [partner.x, partner.y, partner.z] : undefined;
        const paired = other && circuitId(w.getCell(...other)) === B.CHEST ? other : undefined;
        if (blocked(p) || paired && blocked(paired)) return 0;
        const open = containers.chestSignalSlots(p, paired, m);
        if (open) return fullness(open);
        const slots = entities.obtain(...p, id)?.slots ?? [];
        return fullness(paired ? [...slots, ...(entities.obtain(...paired, id)?.slots ?? [])] : slots);
      }
      default:
        return analogBlock(id) ? fullness(entities.obtain(...p, id)?.slots ?? []) : undefined;
    }
  };
}
