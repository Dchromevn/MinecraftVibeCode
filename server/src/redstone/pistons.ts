import {
  B, PISTON as P, SIDES, addSide, cellMeta, circuitId, circuitKey, linkedCell, makeCell,
  oppositeFace, pistonFacing, pistonInput, type BlockAccess, type CellReader, type CircuitPos, type Dropped, type NetPiston,
} from "../../../shared/src/index.js";
import { planPiston, type PistonBlock } from "./pistonStructure.js";

interface Motion {
  until: number;
  busy: Map<string, CircuitPos>;
  observers: CircuitPos[];
}

export class Pistons {
  private readonly motions = new Set<Motion>();
  private readonly busy = new Set<string>();
  private readonly hidden = new Set<string>();
  private readonly extension = new Map<string, { tick: number; moved: boolean }>();
  onMotion: (motion: NetPiston, changed: CircuitPos[], drops: Dropped[]) => void = () => undefined;

  constructor(private readonly world: BlockAccess, private readonly notify: (p: CircuitPos) => void,
    private readonly observerMoved: (p: CircuitPos) => void) {}

  moving(p: CircuitPos): boolean { return this.busy.has(circuitKey(p)); }

  mask(p: CircuitPos, cell: number): number { return this.hidden.size && this.hidden.has(circuitKey(p)) ? B.PISTON_HEAD : cell; }

  forget(p: CircuitPos): void { this.extension.delete(circuitKey(p)); }

  tick(now: number): number {
    let completed = 0;
    for (const motion of this.motions) {
      if (motion.until > now) continue;
      this.motions.delete(motion);
      for (const key of motion.busy.keys()) {
        this.busy.delete(key);
        this.hidden.delete(key);
      }
      for (const p of motion.busy.values()) this.notify(p);
      for (const p of motion.observers) this.observerMoved(p);
      completed++;
    }
    return completed;
  }

  act(read: CellReader, base: CircuitPos, id: number, meta: number, now: number): void {
    if (this.moving(base)) return;
    const extending = pistonInput(read, base, meta) > 0;
    if (extending === !!(meta & P.EXTENDED)) return;
    const metaFace = pistonFacing(meta), facing = SIDES[metaFace]!, front = addSide(base, facing), key = circuitKey(base);
    if (this.moving(front)) return;
    const step = SIDES[extending ? metaFace : oppositeFace(metaFace)]!;
    const previous = this.extension.get(key);
    const pull = id === B.STICKY_PISTON && (!previous?.moved || now - previous.tick > P.MOVE_TICKS);
    const plan = extending || pull ? planPiston(read, base, meta, extending) : null;
    if (extending && !plan) return;
    const blocks = plan?.moved ?? [];
    if (blocks.some(({ p }) => this.moving(p) || this.moving(addSide(p, step)))) return;

    const motion: Motion = { until: now + P.MOVE_TICKS, busy: new Map(), observers: [] };
    const reserve = (p: CircuitPos, hide: boolean): void => {
      const k = circuitKey(p);
      this.busy.add(k);
      if (hide) this.hidden.add(k);
      motion.busy.set(k, p);
    };
    reserve(base, false);
    reserve(front, true);
    for (const { p } of blocks) {
      reserve(p, true);
      reserve(addSide(p, step), true);
    }
    this.motions.add(motion);
    const drops = this.breakBlocks(plan?.broken ?? []);
    for (const { p } of blocks) this.world.setCell(...p, B.AIR, 0);
    const h = this.world.getCell(...front);
    if (!extending && circuitId(h) === B.PISTON_HEAD) this.world.setCell(...front, B.AIR, 0);
    for (const { p, cell } of blocks) {
      const q = addSide(p, step), id = circuitId(cell), m = cellMeta(cell);
      if (id === B.OBSERVER && !(m & P.OBSERVER_ON)) motion.observers.push(q);
      this.world.setCell(...q, id, id === B.OBSERVER ? m & ~P.OBSERVER_ON : m);
    }
    const next = metaFace | (extending ? P.EXTENDED : 0);
    this.world.setCell(...base, id, next);
    if (extending) {
      this.world.setCell(...front, B.PISTON_HEAD, metaFace | (id === B.STICKY_PISTON ? P.STICKY_HEAD : 0));
      this.extension.set(key, { tick: now, moved: blocks.length > 0 });
    } else this.extension.delete(key);
    this.onMotion({ base: [...base, makeCell(id, next)], extending, blocks: blocks.map(b => [...b.p, b.cell]) },
      [...motion.busy.values(), ...drops.map((d): CircuitPos => [d.x, d.y, d.z])], drops);
  }

  private breakBlocks(blocks: readonly PistonBlock[]): Dropped[] {
    const drops: Dropped[] = [];
    for (const { p, cell } of blocks) {
      if (this.world.getCell(...p) !== cell) continue;
      const id = circuitId(cell), meta = cellMeta(cell), other = linkedCell(cell, ...p);
      this.world.setCell(...p, B.AIR, 0);
      if (other && circuitId(this.world.getCell(other.x, other.y, other.z)) === id) this.world.setCell(other.x, other.y, other.z, B.AIR, 0);
      drops.push({ id, meta, forced: true, x: p[0], y: p[1], z: p[2] });
    }
    return drops;
  }
}
