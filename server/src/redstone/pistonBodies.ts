import {
  B, PISTON, addSide, boxBlocked, cellMeta, circuitId, circuitKey, collisionBoxes, moveBox, movingHead, pistonStep,
  type CellReader, type CircuitPos, type NetPiston,
} from "../../../shared/src/index.js";

interface Body {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  onGround: boolean;
}

const axes = ["x", "y", "z"] as const;
const velocity = ["vx", "vy", "vz"] as const;
const noStep = { step: 0, edgeDrop: 0 };

export function pistonPusher(read: CellReader, motion: NetPiston): (b: Body, box: number[]) => boolean {
  const step = pistonStep(motion), axis = step.findIndex(v => v !== 0), sign = step[axis]!;
  const u = (axis + 1) % 3, v = (axis + 2) % 3;
  const ignored = new Set<string>();
  const shapes: { box: number[]; slime: boolean }[] = [];
  const idAt = (x: number, y: number, z: number): number => circuitId(read(x, y, z));
  for (const [x, y, z, cell] of [...motion.blocks, movingHead(motion)]) {
    const from: CircuitPos = [x, y, z], id = circuitId(cell);
    ignored.add(circuitKey(from));
    ignored.add(circuitKey(addSide(from, step)));
    const shape = id === B.PISTON_HEAD ? id | ((cellMeta(cell) | PISTON.SHORT_HEAD) << 16) : cell;
    for (const box of collisionBoxes(shape, x, y, z, idAt))
      shapes.push({ box: box.map((n, i) => n + from[i % 3]!), slime: id === B.SLIME_BLOCK });
  }
  const staticCell: CellReader = (x, y, z) => ignored.has(circuitKey([x, y, z])) ? B.AIR : read(x, y, z);
  return (body, box) => {
    let needed = 0, launch = false;
    for (const { box: s, slime } of shapes) {
      if (box[u]! >= s[u + 3]! || box[u + 3]! <= s[u]! || box[v]! >= s[v + 3]! || box[v + 3]! <= s[v]!) continue;
      if (sign > 0 ? box[axis + 3]! <= s[axis]! : box[axis]! >= s[axis + 3]!) continue;
      const gap = sign > 0 ? s[axis + 3]! + 1 - box[axis]! : box[axis + 3]! - (s[axis]! - 1);
      if (gap <= 0) continue;
      needed = Math.max(needed, Math.min(1, gap + PISTON.PUSH_MARGIN));
      launch ||= slime && motion.extending;
    }
    if (!needed) return false;
    const initial = box.slice();
    let moved = moveBox(staticCell, box, step[0] * needed, step[1] * needed, step[2] * needed, noStep);
    if (boxBlocked(read, box)) {
      const escapes = [[0, PISTON.STEP_OUT, 0], ...[-1, 1].map(s => axis === 0 ? [0, 0, s] : [s, 0, 0])];
      for (const [x, y, z] of escapes) {
        const test = box.slice(), extra = moveBox(staticCell, test, x!, y!, z!, noStep);
        if (boxBlocked(read, test)) continue;
        moved = { ...moved, dx: moved.dx + extra.dx, dy: moved.dy + extra.dy, dz: moved.dz + extra.dz };
        break;
      }
    }
    body.x += moved.dx; body.y += moved.dy; body.z += moved.dz;
    if (launch) body[velocity[axis]!] = sign * PISTON.LAUNCH_SPEED;
    if (Math.abs(body[axes[axis]!] - (initial[axis]! + initial[axis + 3]!) / 2) > 0 || launch) body.onGround = false;
    return true;
  };
}
