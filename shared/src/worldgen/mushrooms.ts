// (11p) Nấm nâu / đỏ: lác đác trên mặt cỏ ở đầm lầy, rừng sồi tối (chỗ râm) và trên nền hang (chỗ tối). Mỗi cột tự quyết theo seed +
// tọa độ (một khối lẻ) nên chunk sinh độc lập vẫn khớp. Nấm nâu nhiều hơn nấm đỏ (như Minecraft).
import { B } from "../blocks.js";
import { CHUNK_HEIGHT, blockIndex } from "../chunk.js";
import { BIOME, hash01, type Column, type TerrainSampler } from "./terrainSampler.js";
import { deepDarkCeiling } from "./deepDark.js";

const SURFACE_CHANCE = 0.006; // mỗi cột mặt đất ở đầm lầy / rừng sồi tối
const CAVE_CHANCE = 0.03; // mỗi cột: thử một chỗ trên nền hang
const BROWN_SHARE = 0.65;
const CAVE_MIN_Y = 8;
const ROOF = 6; // nền hang: phải có trần trong 6 block phía trên (chỗ tối)

const solid = (id: number): boolean => id !== B.AIR && id !== B.WATER && id !== B.LAVA;

export function placeMushrooms(sampler: TerrainSampler, data: Uint16Array, cx: number, cz: number, cols: Column[]): void {
  const seed = sampler.seed;
  for (let lz = 0; lz < 16; lz++)
    for (let lx = 0; lx < 16; lx++) {
      const wx = cx * 16 + lx, wz = cz * 16 + lz, col = cols[lz * 16 + lx]!;
      const kind = hash01(seed, wx, wz, 63) < BROWN_SHARE ? B.BROWN_MUSHROOM : B.RED_MUSHROOM;
      const shady = col.biome === BIOME.SWAMP || col.biome === BIOME.DARK_FOREST;
      if (shady && hash01(seed, wx, wz, 61) < SURFACE_CHANCE && col.height + 1 < CHUNK_HEIGHT && col.height >= col.waterTop) {
        const i = blockIndex(lx, col.height + 1, lz);
        if (data[i] === B.AIR && data[blockIndex(lx, col.height, lz)] === B.GRASS) data[i] = kind;
      }
      if (hash01(seed, wx, wz, 62) >= CAVE_CHANCE) continue;
      const top = Math.min(col.height - 4, CHUNK_HEIGHT - ROOF - 1);
      const y0 = CAVE_MIN_Y + Math.floor(hash01(seed, wx, wz, 64) * Math.max(1, top - CAVE_MIN_Y));
      const dark = deepDarkCeiling(sampler, wx, wz, col);
      for (let y = Math.max(y0, dark + 1); y < top; y++) {
        if (data[blockIndex(lx, y, lz)] !== B.AIR || !solid(data[blockIndex(lx, y - 1, lz)]!)) continue;
        let roofed = false;
        for (let k = 1; k <= ROOF && !roofed; k++) roofed = solid(data[blockIndex(lx, y + k, lz)]!);
        if (roofed) data[blockIndex(lx, y, lz)] = kind;
        break;
      }
    }
}
