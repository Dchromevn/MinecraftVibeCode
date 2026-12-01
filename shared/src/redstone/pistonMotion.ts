import { B } from "../blocks.js";
import { makeCell, cellMeta, cellId } from "../blockMeta.js";
import type { NetPiston, NetPistonBlock } from "../protocol.js";
import { PISTON, oppositeFace, pistonFacing } from "./piston.js";
import { SIDES, type CircuitPos } from "./power.js";

export function pistonStep(motion: NetPiston): CircuitPos {
  const d = pistonFacing(cellMeta(motion.base[3]));
  return SIDES[motion.extending ? d : oppositeFace(d)]!;
}

export function movingHead(motion: NetPiston): NetPistonBlock {
  const [x, y, z, cell] = motion.base, d = pistonFacing(cellMeta(cell)), [dx, dy, dz] = SIDES[d]!;
  const head = makeCell(B.PISTON_HEAD, d | (cellId(cell) === B.STICKY_PISTON ? PISTON.STICKY_HEAD : 0));
  return motion.extending ? [x, y, z, head] : [x + dx, y + dy, z + dz, head];
}
