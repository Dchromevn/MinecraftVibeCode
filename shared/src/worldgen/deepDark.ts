import { DEEP_DARK as D } from "../deepDarkConstants.js";
import { hash01, BIOME, type TerrainSampler } from "./terrainSampler.js";

export function deepDarkCeiling(s: TerrainSampler, x: number, z: number, col = s.column(x, z)): number {
  if (col.height < D.SURFACE_MIN || col.mountain < D.MOUNTAIN_MIN || col.river || col.lake ||
    col.biome === BIOME.OCEAN || col.biome === BIOME.SWAMP || col.waterTop > col.height) return 0;
  if (s.patch.noise(x * D.REGION_FREQ + 389, z * D.REGION_FREQ - 211) < D.REGION_MIN) return 0;
  return D.CEILING + Math.round(D.CEILING_JITTER * s.patch.noise(x / 91 - 53, z / 91 + 193));
}

export function deepDarkAt(s: TerrainSampler, x: number, y: number, z: number): boolean {
  return y >= D.MIN_Y && y <= D.CEILING + D.CEILING_JITTER && y <= deepDarkCeiling(s, Math.floor(x), Math.floor(z));
}

export function deepDarkStone(seed: number, x: number, z: number, ceiling: number): number {
  return ceiling - Math.floor(D.STONE_BLEND * hash01(seed, x, z, 0x8d));
}
