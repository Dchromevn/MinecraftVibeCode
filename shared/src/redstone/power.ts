import { B, BLOCKS } from "../blocks.js";
import { cellId, cellMeta, chestTrapped, chestViewers, HDX, HDZ, torchWall } from "../blockMeta.js";
import { isDoor, SLAB_TOP } from "../building.js";
import { isPlate, isSwitch, switchAnchor, switchOn } from "../decor.js";
import type { CellReader } from "../collide.js";
import { REDSTONE_CIRCUIT as R } from "../redstoneConstants.js";
import { PISTON, isPiston, oppositeFace, pistonFacing } from "./piston.js";

export type CircuitPos = readonly [x: number, y: number, z: number];
export const SIDES = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0], [0, 1, 0], [0, -1, 0]] as const;
export const circuitKey = ([x, y, z]: CircuitPos): string => `${x},${y},${z}`;
export const addSide = ([x, y, z]: CircuitPos, [dx, dy, dz]: CircuitPos): CircuitPos => [x + dx, y + dy, z + dz];
const eq = (a: CircuitPos, b: CircuitPos): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
export const circuitId = (cell: number): number => cell < 0 ? B.AIR : cellId(cell);
export const weightedPlate = (id: number): boolean => id === B.GOLD_PRESSURE_PLATE || id === B.IRON_PRESSURE_PLATE;
export const redstoneTorch = (id: number): boolean => id === B.REDSTONE_TORCH || id === B.REDSTONE_TORCH_OFF;
export const redstoneLamp = (id: number): boolean => id === B.REDSTONE_LAMP || id === B.REDSTONE_LAMP_ON;
export const poweredHatch = (id: number): boolean => id === B.IRON_TRAPDOOR || id === B.OAK_TRAPDOOR || id === B.OAK_FENCE_GATE;
export const isDiode = (id: number): boolean => id === B.REPEATER || id === B.COMPARATOR;
export const { REPEATER_ON, REPEATER_LOCKED, COMPARATOR_SUBTRACT, COMPARATOR_ON } = R;
export const repeaterDelay = (meta: number): number => ((meta >> 2) & 3) + 1;
export const diodeLevel = (id: number, m: number): number => id === B.REPEATER ? (m & REPEATER_ON ? 15 : 0) : m >> 4;
export const isDispenser = (id: number): boolean => id === B.DISPENSER || id === B.DROPPER; // (12d)
export const circuitMechanism = (id: number): boolean => id === B.TNT || redstoneLamp(id) || isDoor(id) || poweredHatch(id) || isDiode(id) || isPiston(id) ||
  id === B.HOPPER || isDispenser(id);
/** (12d) Rương bẫy đang phát: mức = số người mở. */
export const trappedPower = (cell: number): number => circuitId(cell) === B.CHEST && chestTrapped(cellMeta(cell)) ? chestViewers(cellMeta(cell)) : 0;
export const circuitPart = (id: number): boolean => id === B.REDSTONE_WIRE || id === B.REDSTONE_BLOCK || id === B.OBSERVER || redstoneTorch(id) || isSwitch(id) || isPlate(id) || circuitMechanism(id);

export function conductsRedstone(id: number): boolean {
  const d = BLOCKS[id];
  return !!d && d.render === "cube" && d.opaque && d.solid && !d.liquid && id !== B.REDSTONE_BLOCK && id !== B.GLOWSTONE && id !== B.SLIME_BLOCK;
}

export function dustSupport(cell: number): boolean {
  const id = circuitId(cell), d = BLOCKS[id];
  return id === B.GLASS || id === B.STAINED_GLASS || id === B.GLOWSTONE || id === B.OBSERVER ||
    isPiston(id) && !(cellMeta(cell) & PISTON.EXTENDED) || !!d && (
    d.render === "cube" && d.solid && d.opaque && !d.liquid || d.render === "slab" && cellMeta(cell) >= SLAB_TOP || d.render === "stairs" && (cellMeta(cell) & 4) !== 0);
}

export function torchAnchor(p: CircuitPos, meta: number): CircuitPos {
  const wall = torchWall(meta);
  return switchAnchor(wall === null ? 0 : 2 + wall, ...p);
}

/** Liên kết hình học. Dây trên khối trong suốt nhận tín hiệu từ dưới lên. */
export function dustLink(read: CellReader, p: CircuitPos, d: number): CircuitPos | null {
  const [x, y, z] = addSide(p, SIDES[d]!);
  const edge = read(x, y, z), upper = read(x, y + 1, z);
  if (circuitId(edge) === B.REDSTONE_WIRE) return [x, y, z];
  if (dustSupport(edge) && !conductsRedstone(circuitId(read(p[0], y + 1, p[2]))) && circuitId(upper) === B.REDSTONE_WIRE) return [x, y + 1, z];
  return !conductsRedstone(circuitId(edge)) && circuitId(read(x, y - 1, z)) === B.REDSTONE_WIRE ? [x, y - 1, z] : null;
}

export function dustCanSend(read: CellReader, p: CircuitPos, q: CircuitPos): boolean {
  return q[1] >= p[1] || conductsRedstone(circuitId(read(p[0], p[1] - 1, p[2])));
}

export function dustSides(read: CellReader, p: CircuitPos): number {
  let mask = 0;
  for (let d = 0; d < 4; d++) {
    const c = read(p[0] + HDX[d]!, p[1], p[2] + HDZ[d]!), id = circuitId(c);
    const aligned = id === B.REPEATER && (cellMeta(c) & 1) === (d & 1);
    if (dustLink(read, p, d) || isSwitch(id) || isPlate(id) || redstoneTorch(id) || id === B.REDSTONE_BLOCK ||
      id === B.COMPARATOR || id === B.OBSERVER && pistonFacing(cellMeta(c)) === d || aligned ||
      id === B.CHEST && chestTrapped(cellMeta(c))) mask |= 1 << d;
  }
  if (!mask) return (cellMeta(read(...p)) & R.WIRE_DOT) ? 0 : 15;
  if ((mask & 5) === 0) return 10;
  if ((mask & 10) === 0) return 5;
  return mask;
}

export function platePower(id: number, meta: number): number {
  return weightedPlate(id) ? meta & 15 : switchOn(meta) ? R.MAX_POWER : 0;
}

/** Phát điện trực tiếp từ thành phần p tới ô kề q. */
function output(read: CellReader, p: CircuitPos, q: CircuitPos, strong: boolean, wire: boolean): number {
  const cell = read(...p), id = circuitId(cell), m = cellMeta(cell);
  if (isDiode(id)) return eq(addSide(p, SIDES[m & 3]!), q) ? diodeLevel(id, m) : 0;
  if (id === B.OBSERVER) return m & PISTON.OBSERVER_ON && eq(addSide(p, SIDES[oppositeFace(pistonFacing(m))]!), q) ? R.MAX_POWER : 0;
  if (id === B.REDSTONE_BLOCK) return strong ? 0 : R.MAX_POWER;
  if (id === B.REDSTONE_TORCH) {
    if (eq(torchAnchor(p, m), q)) return 0;
    return !strong || q[1] > p[1] ? R.MAX_POWER : 0;
  }
  if (isSwitch(id)) return switchOn(m) && (!strong || eq(switchAnchor(m, ...p), q)) ? R.MAX_POWER : 0;
  if (isPlate(id)) return !strong || q[1] < p[1] ? platePower(id, m) : 0;
  if (id === B.CHEST) return !strong || q[1] < p[1] ? trappedPower(cell) : 0; // (12d) rương bẫy: yếu ra mọi phía, mạnh xuống dưới
  if (!wire || id !== B.REDSTONE_WIRE || q[1] > p[1]) return 0;
  if (q[1] < p[1]) return m & 15;
  const dx = q[0] - p[0], dz = q[2] - p[2], d = dx ? (dx > 0 ? 3 : 1) : dz > 0 ? 0 : 2;
  return dustSides(read, p) & (1 << d) ? m & 15 : 0;
}

function adjacentPower(read: CellReader, p: CircuitPos, strong: boolean, wire: boolean): number {
  let level = 0;
  for (const d of SIDES) {
    level = Math.max(level, output(read, addSide(p, d), p, strong, wire));
    if (level === R.MAX_POWER) break;
  }
  return level;
}

/**
 * Điện của khối dẫn điện — như Level.getDirectSignalTo của jar: chỉ tín hiệu trực tiếp (đuốc vào khối trên, cần gạt / nút vào khối gắn,
 * tấm vào khối dưới, bộ lặp / bộ so sánh / quan sát viên vào khối trước, rương bẫy vào khối dưới); strong = false thì cộng thêm dây
 * trỏ vào (khối "cấp yếu": bật cơ cấu kề, không cấp cho dây). Khối đá đỏ, mặt bên đuốc, cần gạt không gắn không cấp cho khối.
 */
export function conductorPower(read: CellReader, p: CircuitPos, strong = false): number {
  return conductsRedstone(circuitId(read(...p))) ? adjacentPower(read, p, true, !strong) : 0;
}

export function diodeRearPower(read: CellReader, p: CircuitPos, rear: CircuitPos): number {
  const c = read(...rear);
  if (circuitId(c) === B.REDSTONE_WIRE) return cellMeta(c) & 15;
  return Math.max(output(read, rear, p, false, true), conductorPower(read, rear));
}

export function pistonInput(read: CellReader, p: CircuitPos, meta: number): number {
  const facing = pistonFacing(meta);
  const above = addSide(p, SIDES[4]);
  let power = 0;
  for (const [q, ignored] of [[p, facing], [above, 5]] as const) {
    for (let i = 0; i < SIDES.length; i++) {
      if (i === ignored) continue;
      const source = addSide(q, SIDES[i]!);
      power = Math.max(power, output(read, source, q, false, true), conductorPower(read, source));
      if (power === R.MAX_POWER) return power;
    }
  }
  return power;
}

/** (12d) Máy phân phát / thả: điện tới ô của nó hoặc ô ngay trên (quasi-connectivity như Java, mọi mặt kể cả mặt trước). */
export function dispenserInput(read: CellReader, p: CircuitPos): number {
  return Math.max(redstoneInput(read, p), redstoneInput(read, addSide(p, SIDES[4])));
}

export function diodeSidePower(read: CellReader, p: CircuitPos, id: number, m: number): number {
  const side = (m + 1) & 3;
  let level = 0;
  for (const d of [side, side ^ 2]) {
    const q = addSide(p, SIDES[d]!), c = read(...q), source = circuitId(c);
    if (isDiode(source)) level = Math.max(level, output(read, q, p, false, false));
    else if (id === B.COMPARATOR) {
      if (source === B.REDSTONE_BLOCK) return 15;
      if (source === B.REDSTONE_WIRE) level = Math.max(level, cellMeta(c) & 15);
    }
  }
  return level;
}

/** Điện đến cơ cấu hoặc nguồn ngoài của mạng dây. Khối chỉ truyền một lần. */
export function redstoneInput(read: CellReader, p: CircuitPos, toWire = false): number {
  let level = adjacentPower(read, p, false, !toWire);
  for (const d of SIDES) {
    if (level === R.MAX_POWER) break;
    level = Math.max(level, conductorPower(read, addSide(p, d), toWire));
  }
  return level;
}

export function signalAt(read: CellReader, p: CircuitPos): { level: number; strong: number; toDevice: number } {
  const c = read(...p), id = circuitId(c), m = cellMeta(c), strong = conductorPower(read, p, true);
  if (isDiode(id)) {
    const level = diodeLevel(id, m);
    return { level, strong: level, toDevice: diodeRearPower(read, p, addSide(p, SIDES[(m & 3) ^ 2]!)) };
  }
  if (id === B.OBSERVER) {
    const level = m & PISTON.OBSERVER_ON ? R.MAX_POWER : 0;
    return { level, strong: level, toDevice: 0 };
  }
  if (isPiston(id)) return { level: 0, strong: 0, toDevice: pistonInput(read, p, m) };
  if (isDispenser(id)) return { level: conductorPower(read, p), strong, toDevice: dispenserInput(read, p) };
  if (id === B.CHEST) return { level: trappedPower(c), strong: 0, toDevice: 0 };
  const level = id === B.REDSTONE_WIRE ? m & 15 : isPlate(id) ? platePower(id, m) :
    id === B.REDSTONE_BLOCK || id === B.REDSTONE_TORCH || (isSwitch(id) && switchOn(m)) ? R.MAX_POWER : conductorPower(read, p);
  return { level, strong, toDevice: redstoneInput(read, p) };
}
