import { B } from "../blocks.js";
import { dirFromYaw, rotXZ } from "../blockMeta.js";
import type { Box } from "../blockShapes.js";
import { SIDES, addSide, circuitId, type CircuitPos } from "./power.js";

export const PISTON = {
  MAX_BLOCKS: 12, MOVE_TICKS: 2, OBSERVER_DELAY: 2, OBSERVER_PULSE_TICKS: 2,
  EXTENDED: 8, STICKY_HEAD: 8, SHORT_HEAD: 16, OBSERVER_ON: 8, LAUNCH_SPEED: 20,
  PUSH_MARGIN: 0.01, STEP_OUT: 1, VIBRATION_RETRACT: 9, VIBRATION_EXTEND: 10, // client.jar: block_deactivate 9, block_activate 10
} as const;
export const isPiston = (id: number): boolean => id === B.PISTON || id === B.STICKY_PISTON;
export const oppositeFace = (dir: number): number => dir < 4 ? dir ^ 2 : dir ^ 1;
export const pistonFacing = (m: number): number => (m & 7) <= 5 ? m & 7 : 2;
export const pistonFront = (p: CircuitPos, m: number): CircuitPos => addSide(p, SIDES[pistonFacing(m)]!);
export function lookingFace(yaw: number, lookY: number): number {
  const horizontal = Math.sqrt(Math.max(0, 1 - lookY * lookY));
  const dominant = Math.max(Math.abs(Math.sin(yaw)), Math.abs(Math.cos(yaw))) * horizontal;
  return Math.abs(lookY) > dominant ? (lookY > 0 ? 4 : 5) : dirFromYaw(yaw);
}

/** Rotate the model from its north-facing state in client.jar. */
export function orientMachine(x: number, y: number, z: number, dir: number): [number, number, number] {
  if (dir === 4) return [x, 1 - z, y];
  if (dir === 5) return [x, z, 1 - y];
  const [rx, rz] = rotXZ(x, z, dir ^ 2);
  return [rx, y, rz];
}

const px = (n: number): number => n / 16;
const BASE: Box = [0, 0, px(4), 1, 1, 1], PLATE: Box = [0, 0, 0, 1, 1, px(4)];
const FULL: Box = [0, 0, 0, 1, 1, 1];
const rod = (short: boolean): Box => [px(6), px(6), px(4), px(10), px(10), short ? 1 : px(20)];
const turnBox = (b: Box, dir: number): Box => {
  const a = orientMachine(b[0], b[1], b[2], dir), c = orientMachine(b[3], b[4], b[5], dir);
  return [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.min(a[2], c[2]),
    Math.max(a[0], c[0]), Math.max(a[1], c[1]), Math.max(a[2], c[2])];
};
const directions = [0, 1, 2, 3, 4, 5];
const bases = directions.map(d => [turnBox(BASE, d)]);
const heads = directions.map(d => [turnBox(PLATE, d), turnBox(rod(false), d)]);
const shortHeads = directions.map(d => [turnBox(PLATE, d), turnBox(rod(true), d)]);
export function pistonBoxes(id: number, m: number): readonly Box[] {
  if (id === B.HOPPER) return hopperBoxes(m);
  const d = pistonFacing(m);
  if (id === B.PISTON_HEAD) return (m & PISTON.SHORT_HEAD ? shortHeads : heads)[d]!;
  return isPiston(id) && (m & PISTON.EXTENDED) ? bases[d]! : [FULL];
}

export function attachedPiston(read: (x: number, y: number, z: number) => number, p: CircuitPos, m: number): CircuitPos | undefined {
  const base = addSide(p, SIDES[oppositeFace(pistonFacing(m))]!);
  const cell = read(...base), id = circuitId(cell);
  return isPiston(id) && ((cell >> 16) & 15) === (pistonFacing(m) | PISTON.EXTENDED) &&
    (id === B.STICKY_PISTON) === !!(m & PISTON.STICKY_HEAD) ? base : undefined;
}

/** (12d) Hình phễu của jar (HopperBlock): thành phễu rỗng ở trên, cổ phễu, vòi ra theo hướng (dưới hoặc 4 bên). */
const HOPPER_BODY: Box[] = [[0, px(10), 0, 1, px(11), 1], [0, px(11), 0, px(2), 1, 1], [px(14), px(11), 0, 1, 1, 1],
  [px(2), px(11), 0, px(14), 1, px(2)], [px(2), px(11), px(14), px(14), 1, 1], [px(4), px(4), px(4), px(12), px(10), px(12)]];
const HOPPER_SPOUT: Box[] = [[px(6), px(4), px(12), px(10), px(8), 1], [0, px(4), px(6), px(4), px(8), px(10)],
  [px(6), px(4), 0, px(10), px(8), px(4)], [px(12), px(4), px(6), 1, px(8), px(10)], FULL, [px(6), 0, px(6), px(10), px(4), px(10)]];
const hoppers = directions.map(d => [...HOPPER_BODY, HOPPER_SPOUT[d === 4 ? 5 : d]!]);
export const hopperFacing = (m: number): number => (m & 7) < 4 ? m & 7 : 5;
export const hopperBoxes = (m: number): readonly Box[] => hoppers[hopperFacing(m)]!;
