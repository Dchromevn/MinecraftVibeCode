import {
  B, PISTON, REDSTONE_CIRCUIT as R, SIDES, addSide, cellMeta, chunkKey, circuitId, circuitKey, circuitMechanism, circuitPart, conductsRedstone,
  conductorPower, doorUpper, dustSupport, isDiode, isDoor, poweredHatch, redstoneInput, redstoneLamp, redstoneTorch, torchAnchor,
  isDispenser, isPiston, oppositeFace, pistonFacing, type BlockAccess, type ChunkData, type CircuitPos,
} from "../../../shared/src/index.js";
import { solveWires } from "./wires.js";
import { advanceDiode, type AnalogReader } from "./diodes.js";
import { analogBlock } from "./analog.js";
import { Pistons } from "./pistons.js";

const near: CircuitPos[] = [[0, 0, 0], ...SIDES];
for (const d of SIDES) for (const e of SIDES) {
  const p = addSide(d, e);
  if (Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) === 2 && !near.some(q => q.every((v, i) => v === p[i]))) near.push(p);
}
interface Work { p: CircuitPos; stamp: number }
interface Torch { offs: number[]; retry: number }

export class RedstoneEngine {
  private readonly queue = new Map<string, Work>();
  private readonly parts = new Map<number, Map<string, CircuitPos>>();
  private readonly scheduled = new Map<string, { at: number; priority: number }>();
  private readonly due = new Map<number, Map<string, CircuitPos>[]>();
  private readonly torches = new Map<string, Torch>();
  private network: Generator<void> | undefined;
  private now = 0;
  private oldest = 1;
  private stamp = 0;
  private writingWire = false;
  private warned = false;
  private readonly read = (x: number, y: number, z: number): number => this.pistons.mask([x, y, z], this.world.getCell(x, y, z));
  prime: (x: number, y: number, z: number) => void = () => undefined;
  smoke: (x: number, y: number, z: number) => void = () => undefined;
  readAnalog: AnalogReader = () => undefined;
  /** (12d) Phễu, máy phân phát / thả: true nếu đã xử lý (schedule: hẹn lượt sau delay tick game). */
  machine: (p: CircuitPos, id: number, m: number, ready: boolean, schedule: (delay: number) => void) => boolean = () => false;

  readonly pistons: Pistons;

  constructor(private readonly world: BlockAccess) {
    this.pistons = new Pistons(world, p => this.touch(p), p => this.observe(p));
  }

  private remember(p: CircuitPos, add: boolean): void {
    const ck = chunkKey(p[0] >> 4, p[2] >> 4), key = circuitKey(p);
    let parts = this.parts.get(ck);
    if (add) {
      if (!parts) this.parts.set(ck, parts = new Map());
      parts.set(key, p);
    } else if (parts) {
      parts.delete(key);
      if (!parts.size) this.parts.delete(ck);
    }
  }

  load(cx: number, cz: number, c: ChunkData): void {
    for (let i = 0; i < c.data.length; i++) if (circuitPart(c.data[i]!) || analogBlock(c.data[i]!)) {
      const p: CircuitPos = [cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15)];
      this.remember(p, true);
      this.touch(p);
      if (c.data[i] === B.OBSERVER && (c.meta[i]! & PISTON.OBSERVER_ON)) this.schedule(p, PISTON.OBSERVER_PULSE_TICKS, 0);
    }
  }

  unload(cx: number, cz: number): void {
    const ck = chunkKey(cx, cz), parts = this.parts.get(ck);
    this.parts.delete(ck);
    for (const [k, p] of parts ?? []) {
      this.queue.delete(k);
      this.cancel(k);
      this.torches.delete(k);
      this.pistons.forget(p);
      if ((p[0] & 15) < 2 || (p[0] & 15) > 13 || (p[2] & 15) < 2 || (p[2] & 15) > 13) this.touch(p);
    }
  }

  changed(p: CircuitPos, before: number, after: number): void {
    const a = circuitId(before), b = circuitId(after);
    const was = circuitPart(a) || analogBlock(a), is = circuitPart(b) || analogBlock(b);
    if (was !== is) this.remember(p, is);
    if ((was || is) && a !== b && !(redstoneTorch(a) && redstoneTorch(b)) && !(redstoneLamp(a) && redstoneLamp(b))) {
      this.torches.delete(circuitKey(p));
      this.cancel(circuitKey(p));
      if (isPiston(a)) this.pistons.forget(p);
    }
    if (was || is || conductsRedstone(a) !== conductsRedstone(b) || dustSupport(before) !== dustSupport(after)) this.touch(p, !this.writingWire);
    if (conductsRedstone(a) !== conductsRedstone(b) && circuitId(this.read(p[0], p[1] - 1, p[2])) === B.CHEST)
      this.analogChanged([p[0], p[1] - 1, p[2]]);
    if (before !== after) {
      this.observeChange(p, a, b, cellMeta(before), cellMeta(after));
      const stamp = ++this.stamp;
      for (const d of SIDES) {
        const q = addSide(p, d);
        if (isPiston(circuitId(this.read(...q)))) this.queue.set(circuitKey(q), { p: q, stamp });
      }
    }
  }

  private observe(p: CircuitPos): void {
    const cell = this.read(...p);
    if (circuitId(cell) === B.OBSERVER && !(cellMeta(cell) & PISTON.OBSERVER_ON)) this.schedule(p, PISTON.OBSERVER_DELAY, 1);
  }

  private observeChange(p: CircuitPos, a: number, b: number, am: number, bm: number): void {
    if (a === b && (a === B.REPEATER && (am ^ bm) === R.REPEATER_LOCKED ||
      a === B.COMPARATOR && (am & 15) === (bm & 15) || a === B.CHEST && (am & 31) === (bm & 31))) return; // (12d) rương bẫy chỉ đổi số người mở
    SIDES.forEach((d, i) => {
      const q = addSide(p, d), cell = this.read(...q);
      if (circuitId(cell) === B.OBSERVER && pistonFacing(cellMeta(cell)) === oppositeFace(i)) this.observe(q);
    });
  }

  analogChanged(p: CircuitPos): void {
    const stamp = ++this.stamp;
    for (const d of SIDES.slice(0, 4)) {
      const adjacent = addSide(p, d);
      for (const q of [adjacent, addSide(adjacent, d)]) if (circuitId(this.read(...q)) === B.COMPARATOR)
        this.queue.set(circuitKey(q), { p: q, stamp });
    }
  }

  private touch(p: CircuitPos, wires = true): void {
    const stamp = ++this.stamp;
    for (const d of near) {
      const q = addSide(p, d), id = circuitId(this.read(...q));
      if (wires && id === B.REDSTONE_WIRE || redstoneTorch(id) || circuitMechanism(id)) this.queue.set(circuitKey(q), { p: q, stamp });
    }
  }

  private cancel(key: string): void {
    const time = this.scheduled.get(key);
    if (time) this.due.get(time.at)?.[time.priority]?.delete(key);
    this.scheduled.delete(key);
  }

  private schedule(p: CircuitPos, delay: number, priority = 2): void {
    const key = circuitKey(p);
    if (this.scheduled.has(key)) return;
    const at = this.now + delay;
    this.scheduled.set(key, { at, priority });
    let bucket = this.due.get(at);
    if (!bucket) this.due.set(at, bucket = [new Map(), new Map(), new Map()]);
    bucket[priority]!.set(key, p);
  }

  private torch(p: CircuitPos, on: boolean, m: number, ready: boolean): void {
    const key = circuitKey(p), state = this.torches.get(key);
    if (state && state.retry > this.now) return;
    const want = conductorPower(this.read, torchAnchor(p, m)) === 0;
    if (want === on) return;
    if (!ready) return this.schedule(p, R.GAME_TICKS);
    if (!want) {
      const offs = (state?.offs ?? []).filter(t => this.now - t <= R.BURN_WINDOW);
      offs.push(this.now);
      const retry = offs.length > R.BURN_OFFS ? this.now + R.BURN_RETRY : 0;
      this.torches.set(key, { offs, retry });
      if (retry) { this.smoke(...p); this.schedule(p, R.BURN_RETRY); }
    }
    this.world.setCell(...p, want ? B.REDSTONE_TORCH : B.REDSTONE_TORCH_OFF, m);
  }

  private device(p: CircuitPos, id: number, m: number, ready = false): void {
    if (this.machine(p, id, m, ready, delay => this.schedule(p, delay))) return;
    if (isPiston(id)) return this.pistons.act(this.read, p, id, m, this.now);
    if (id === B.OBSERVER) {
      const on = !!(m & PISTON.OBSERVER_ON);
      if (!on) this.schedule(p, PISTON.OBSERVER_PULSE_TICKS, 0);
      this.world.setCell(...p, id, m ^ PISTON.OBSERVER_ON);
      return;
    }
    if (isDiode(id)) {
      const next = advanceDiode(this.read, this.readAnalog, p, id, m, ready,
        (delay, priority) => this.schedule(p, delay, priority));
      if (next !== m) this.world.setCell(...p, id, next);
      return;
    }
    if (redstoneTorch(id)) return this.torch(p, id === B.REDSTONE_TORCH, m, ready);
    let on = redstoneInput(this.read, p) > 0;
    if (redstoneLamp(id)) {
      if (on) this.cancel(circuitKey(p));
      if (on && id === B.REDSTONE_LAMP) this.world.setCell(...p, B.REDSTONE_LAMP_ON, 0);
      if (!on && id === B.REDSTONE_LAMP_ON) {
        if (ready) this.world.setCell(...p, B.REDSTONE_LAMP, 0);
        else this.schedule(p, R.LAMP_OFF_TICKS);
      }
      return;
    }
    if (id === B.TNT) { if (on) this.prime(...p); return; }
    if (isDoor(id)) {
      if (doorUpper(m)) {
        const lower = addSide(p, SIDES[5]), c = this.read(...lower);
        if (circuitId(c) === id && !doorUpper(cellMeta(c))) this.device(lower, id, cellMeta(c));
        return;
      }
      const upper = addSide(p, SIDES[4]), c = this.read(...upper);
      if (circuitId(c) !== id) return;
      on ||= redstoneInput(this.read, upper) > 0;
      this.setDoor(p, id, m, on, R.DOOR_POWERED);
      this.setDoor(upper, id, cellMeta(c), on, R.DOOR_POWERED);
    } else if (poweredHatch(id)) this.setDoor(p, id, m, on, R.HATCH_POWERED);
  }

  private setDoor(p: CircuitPos, id: number, m: number, on: boolean, poweredBit: number): void {
    const iron = id === B.IRON_DOOR || id === B.IRON_TRAPDOOR;
    if (!!(m & poweredBit) === on && (!iron || !!(m & R.OPEN) === on)) return;
    this.world.setCell(...p, id, (m & ~(R.OPEN | poweredBit)) | (on ? R.OPEN | poweredBit : 0));
  }

  private writeWire(p: CircuitPos, power: number): void {
    const c = this.read(...p), m = cellMeta(c);
    if (circuitId(c) !== B.REDSTONE_WIRE || (m & 15) === power) return;
    this.writingWire = true;
    try { this.world.setCell(...p, B.REDSTONE_WIRE, (m & R.WIRE_DOT) | power); }
    finally { this.writingWire = false; }
  }

  private work(): boolean {
    if (this.network) {
      if (this.network.next().done) this.network = undefined;
      return true;
    }
    while (this.oldest <= this.now) {
      const bucket = this.due.get(this.oldest), entry = bucket?.find(b => b.size > 0)?.entries().next().value;
      if (entry) {
        const [key, p] = entry, c = this.read(...p);
        this.cancel(key);
        const id = circuitId(c);
        if (redstoneTorch(id) || redstoneLamp(id) || isDiode(id) || id === B.OBSERVER || isDispenser(id)) this.device(p, id, cellMeta(c), true);
        return true;
      }
      this.due.delete(this.oldest++);
    }
    const entry = this.queue.entries().next().value;
    if (!entry) return false;
    const [key, { p }] = entry, c = this.read(...p), id = circuitId(c);
    this.queue.delete(key);
    if (id === B.REDSTONE_WIRE) {
      const stamp = this.stamp;
      this.network = solveWires(this.read, p, k => { if ((this.queue.get(k)?.stamp ?? Infinity) <= stamp) this.queue.delete(k); },
        (q, n) => this.writeWire(q, n));
    } else if (redstoneTorch(id) || circuitMechanism(id)) this.device(p, id, cellMeta(c));
    return true;
  }

  tick(): void {
    this.now++;
    for (let i = this.pistons.tick(this.now); i < R.UPDATE_LIMIT; i++) if (!this.work()) { this.warned = false; return; }
    if (!this.warned) console.warn("[redstone] Chạm giới hạn cập nhật, chuyển phần còn lại sang tick tiếp theo.");
    this.warned = true;
  }
}
