import { B } from "../blocks.js";
import { DEEP_DARK as D, SCULK_FACES } from "../deepDarkConstants.js";
import { blockIndex } from "../chunk.js";
import { hashInts, mulberry32 } from "../rng.js";
import type { ChunkGenerator } from "./chunkGen.js";
import { naturalBlock } from "./natural.js";

const sculkBase = (id: number): boolean => id === B.DEEPSLATE || id === B.STONE || id === B.SCULK;

export function placeDeepDark(gen: ChunkGenerator, data: Uint16Array, meta: Uint8Array, cx: number, cz: number, ceiling: Uint8Array): void {
  const x0 = cx * 16, z0 = cz * 16;
  const at = (x: number, y: number, z: number): number =>
    x >= 0 && x < 16 && z >= 0 && z < 16 ? data[blockIndex(x, y, z)]! : naturalBlock(gen, x0 + x, y, z0 + z);
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const top = ceiling[z * 16 + x]!;
    if (!top) continue;
    const rng = mulberry32(hashInts(gen.seed, x0 + x, z0 + z, 0x5c01));
    const f = D.PATCH_FREQ;
    for (let y = D.MIN_Y + 1; y < top; y++) {
      const i = blockIndex(x, y, z);
      if (data[i] !== B.AIR) continue;
      const patch = gen.sampler.patch.noise((x0 + x) * f + y * 0.07, (z0 + z) * f - y * 0.031);
      const floor = sculkBase(at(x, y - 1, z));
      if (floor && patch >= D.PATCH_MIN) {
        data[blockIndex(x, y - 1, z)] = B.SCULK;
        if (at(x, y + 1, z) !== B.AIR) continue;
        const r = rng();
        if (r < D.SHRIEKER_CHANCE) {
          data[i] = B.SCULK_SHRIEKER;
          meta[i] = D.CAN_SUMMON;
        } else if (r < D.SHRIEKER_CHANCE + D.CATALYST_CHANCE) data[i] = B.SCULK_CATALYST;
        else if (r < D.SHRIEKER_CHANCE + D.CATALYST_CHANCE + D.SENSOR_CHANCE) data[i] = B.SCULK_SENSOR;
        continue;
      }
      if (patch < D.VEIN_MIN || (!floor && rng() >= D.WALL_VEIN_CHANCE)) continue;
      let mask = 0;
      for (const [i, [dx, dy, dz]] of SCULK_FACES.entries()) {
        if (sculkBase(at(x + dx, y + dy, z + dz))) mask |= 1 << i;
      }
      if (mask) {
        data[i] = B.SCULK_VEIN;
        meta[i] = mask;
      }
    }
  }
}
