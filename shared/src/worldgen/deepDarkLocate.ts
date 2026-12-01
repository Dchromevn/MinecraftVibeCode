import { B } from "../blocks.js";
import { isFullSolid } from "../blockRules.js";
import { blockIndex } from "../chunk.js";
import { ChunkGenerator } from "./chunkGen.js";
import { deepDarkCeiling } from "./deepDark.js";
import type { TerrainSampler } from "./terrainSampler.js";

interface Point { x: number; y: number; z: number }
const generators = new WeakMap<TerrainSampler, ChunkGenerator>();

/** Tọa độ đứng trên nền hang thật. Dò từng ô lưới chunk từ gần ra xa. */
export function locateDeepDark(s: TerrainSampler, x: number, z: number, limit = 8192): Point | null {
  const ox = Math.floor(x / 16), oz = Math.floor(z / 16), rings = Math.ceil(limit / 16);
  let g = generators.get(s);
  if (!g) generators.set(s, g = new ChunkGenerator(s.seed));
  let best: Point | null = null, distance = limit;
  for (let r = 0; r <= rings && 16 * (r - 1) <= distance; r++) {
    for (let k = -r; k <= r; k++) {
      for (const [dx, dz] of r === 0 ? [[0, 0]] : [
        [-r, k], [r, k], ...(Math.abs(k) < r ? [[k, -r], [k, r]] : []),
      ]) {
        const cx = ox + dx!, cz = oz + dz!, bx = cx * 16, bz = cz * 16;
        if (Math.hypot(bx + 8 - x, bz + 8 - z) > distance + 12) continue;
        if (!deepDarkCeiling(s, bx + 8, bz + 8)) continue;
        const { data } = g.generate(cx, cz);
        for (let iz = 0; iz < 16; iz++) for (let ix = 0; ix < 16; ix++) {
          const wx = bx + ix, wz = bz + iz, dist = Math.hypot(wx - x, wz - z);
          if (dist >= distance) continue;
          const top = deepDarkCeiling(s, wx, wz);
          for (let y = top - 2; y >= 2; y--) {
            const at = (i: number) => data[blockIndex(ix, i, iz)]!;
            if (at(y) !== B.AIR || at(y + 1) !== B.AIR || !isFullSolid(at(y - 1))) continue;
            best = { x: wx, y, z: wz };
            distance = dist;
            break;
          }
        }
      }
    }
  }
  return best;
}
