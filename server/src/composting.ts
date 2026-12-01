import { B, COMPOST, circuitId, circuitKey, cellMeta, compostChance, stack, type BlockAccess, type CircuitPos, type Rng } from "../../shared/src/index.js";
import type { ServerPlayer } from "./player.js";
import type { ServerItems } from "./serverItems.js";

export class Composting {
  private now = 0;
  private readonly ready = new Map<string, { p: CircuitPos; at: number }>();

  constructor(private readonly world: BlockAccess, private readonly items: ServerItems, private readonly rng: Rng) {}

  changed(p: CircuitPos, after: number): void {
    const key = circuitKey(p);
    if (circuitId(after) === B.COMPOSTER && cellMeta(after) === COMPOST.FULL) {
      if (!this.ready.has(key)) this.ready.set(key, { p, at: this.now + COMPOST.READY_TICKS });
    } else this.ready.delete(key);
  }

  tick(): void {
    this.now++;
    for (const [k, { p, at }] of this.ready) {
      if (at > this.now) continue;
      this.ready.delete(k);
      const cell = this.world.getCell(...p);
      if (circuitId(cell) === B.COMPOSTER && cellMeta(cell) === COMPOST.FULL)
        this.world.setCell(...p, B.COMPOSTER, COMPOST.READY);
    }
  }

  use(p: ServerPlayer, x: number, y: number, z: number, level: number): void {
    if (level === COMPOST.READY) {
      this.world.setCell(x, y, z, B.COMPOSTER, 0);
      this.items.pop(stack("bone_meal", 1), x, y + 1, z);
      return;
    }
    const held = p.inv.held;
    if (!held || level >= COMPOST.FULL) return;
    const chance = compostChance(held.item);
    if (!chance) return;
    p.inv.takeHeld(1);
    p.invDirty = true;
    if (level === 0 || this.rng() < chance) this.world.setCell(x, y, z, B.COMPOSTER, level + 1);
  }
}
