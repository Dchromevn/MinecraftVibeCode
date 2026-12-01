import { B, type BlockAccess, type BlockEntities } from "../../shared/src/index.js";
import type { ServerPlayer } from "./player.js";
import type { ServerItems } from "./serverItems.js";

/** Khung trưng bày giữ nguyên vật phẩm, kể cả độ mòn và phù phép. */
export function useWingFrame(acc: BlockAccess, entities: BlockEntities, items: ServerItems, p: ServerPlayer,
  x: number, y: number, z: number, cell: number, sneaking: boolean): void {
  const id = cell & 0xffff, m = cell >> 16, held = p.inv.held;
  if (id === B.WING_DISPLAY || (m & 32)) {
    const remove = id === B.WING_DISPLAY ? !sneaking && !held : sneaking;
    if (!remove) {
      acc.setCell(x, y, z, id, (m & ~28) | ((((m >> 2) + 1) & 7) << 2));
      return;
    }
    const [item] = entities.remove(x, y, z, id);
    acc.setCell(x, y, z, B.ITEM_FRAME, m & 3);
    if (item && p.inv.add(item)) items.pop(item, x, y, z);
  } else {
    if (!held || sneaking) return;
    entities.frame(x, y, z, p.inv.takeHeld(1)!);
    const wing = held.item === "elytra";
    acc.setCell(x, y, z, wing ? B.WING_DISPLAY : B.ITEM_FRAME, (m & 3) | (wing ? 0 : 32));
  }
  p.invDirty = true;
}
