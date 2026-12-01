import { B, cellMeta, circuitId, circuitKey, makeCell, switchMeta, type CircuitPos } from "../../shared/src/index.js";
import { RedstoneEngine } from "../../server/src/redstone/engine.js";
import { RedstoneControls } from "../../server/src/redstone/controls.js";

export class Rig {
  private readonly cells = new Map<string, number>();
  private readonly acc = { getCell: (x: number, y: number, z: number) => this.cell([x, y, z]),
    setCell: (x: number, y: number, z: number, id: number, meta: number) => this.set([x, y, z], id, meta) };
  readonly engine = new RedstoneEngine(this.acc);
  readonly controls = new RedstoneControls(this.acc);

  cell(p: CircuitPos): number { return this.cells.get(circuitKey(p)) ?? B.AIR; }
  id(p: CircuitPos): number { return circuitId(this.cell(p)); }
  powered(p: CircuitPos): number { return cellMeta(this.cell(p)) & 15; }
  set(p: CircuitPos, id: number, m = 0): void {
    const key = circuitKey(p), before = this.cell(p), after = makeCell(id, m);
    if (before === after) return;
    if (after) this.cells.set(key, after); else this.cells.delete(key);
    this.engine.changed(p, before, after);
  }
  lever(p: CircuitPos, on: boolean, face = 0): void { this.set(p, B.LEVER, switchMeta(face, on)); }
  wait(n = 1): void {
    for (let i = 0; i < n; i++) { this.controls.tick(); this.controls.step([], []); this.engine.tick(); }
  }
  dust(p: CircuitPos, base: number = B.STONE): void {
    const [x, y, z] = p;
    this.set([x, y - 1, z], base);
    this.set(p, B.REDSTONE_WIRE);
  }
  line(y: number, x0: number, z0: number, x1: number, z1: number): void {
    if (x0 !== x1 && z0 !== z1) throw new Error("Đường dây phải thẳng");
    const dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0), n = Math.abs(x1 - x0) + Math.abs(z1 - z0);
    for (let i = 0; i <= n; i++) this.dust([x0 + dx * i, y, z0 + dz * i]);
  }
}
