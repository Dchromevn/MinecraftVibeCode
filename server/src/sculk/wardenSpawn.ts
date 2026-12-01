import { WARDEN as W, WORLD, cellId, isFullSolid, isLiquidId, mobFits, randInt, type Rng } from "../../../shared/src/index.js";
import type { Mobs } from "../mobs/mobs.js";
import type { ServerWorld } from "../serverWorld.js";
import type { SculkPoint } from "./sculkIndex.js";

export function summonFromShrieker(w: ServerWorld, mobs: Mobs, origin: SculkPoint, rng: Rng): void {
  const diameter = 2 * W.SPAWN_XZ + 1;
  const columns = Array.from({ length: diameter * diameter }, (_, i) => i);
  const cell = (x: number, y: number, z: number) => w.getCell(x, y, z);
  for (let attempt = 0; attempt < W.SPAWN_TRIES; attempt++) {
    const i = randInt(rng, 0, columns.length - 1), column = columns[i]!;
    const last = columns.pop()!;
    if (i < columns.length) columns[i] = last;
    const x = origin.x + column % diameter - W.SPAWN_XZ, z = origin.z + Math.floor(column / diameter) - W.SPAWN_XZ;
    for (let y = Math.min(WORLD.CHUNK_HEIGHT - W.CLEARANCE, origin.y + W.SPAWN_Y); y >= Math.max(1, origin.y - W.SPAWN_Y); y--) {
      if (!isFullSolid(cellId(cell(x, y - 1, z))) || !mobs.paths.standable(x, y, z, W.CLEARANCE) ||
        isLiquidId(cellId(cell(x, y, z))) || !mobFits(cell, W.WIDTH, W.HEIGHT, x + 0.5, y, z + 0.5)) continue;
      mobs.spawn("warden", x + 0.5, y, z + 0.5);
      return;
    }
  }
}
