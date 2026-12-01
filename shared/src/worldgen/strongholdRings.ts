// Chỗ đặt pháo đài (Giai đoạn 11a) — theo Minecraft ChunkGeneratorStructureState.generateRingPositions (structure_set strongholds:
// concentric_rings count 128, distance 32, spread 3): góc đầu ngẫu nhiên; vòng r cách gốc (4 + 6r) × 32 chunk ± 1.25 × 32; các pháo
// đài trong một vòng cách đều góc; hết vòng thì số pháo đài vòng sau += 2 × số cũ / (r + 1) và xoay thêm một góc ngẫu nhiên. Mỗi
// điểm dời tới chỗ biome hợp gần đó (stronghold_biased_to: đất liền, không biển / sông / đầm lầy) trong 112 block. Chỉ theo seed.
import { STRONGHOLD } from "../strongholdConstants.js";
import { hashInts, mulberry32, randInt } from "../rng.js";
import { BIOME, type TerrainSampler } from "./terrainSampler.js";

export interface RingSpot { cx: number; cz: number; fork: number } // chunk gốc (chưa dời) + seed riêng để chọn chỗ dời

/** 128 chỗ gốc (chunk) theo seed. */
export function ringSpots(seed: number): RingSpot[] {
  const S = STRONGHOLD, rng = mulberry32(hashInts(seed, S.SALT)), out: RingSpot[] = [];
  let angle = rng() * Math.PI * 2, placed = 0, ring = 0, spread: number = S.SPREAD;
  for (let i = 0; i < S.COUNT; i++) {
    const dist = 4 * S.DISTANCE + S.DISTANCE * ring * 6 + (rng() - 0.5) * S.DISTANCE * 2.5;
    out.push({ cx: Math.round(Math.cos(angle) * dist), cz: Math.round(Math.sin(angle) * dist), fork: (rng() * 4294967296) >>> 0 });
    angle += (Math.PI * 2) / spread;
    if (++placed === spread) {
      ring++;
      placed = 0;
      spread += Math.floor((2 * spread) / (ring + 1));
      spread = Math.min(spread, S.COUNT - i);
      angle += rng() * Math.PI * 2;
    }
  }
  return out;
}

/** Chunk đặt pháo đài sau khi dời tới biome hợp (chọn ngẫu nhiên trong các ô lưới hợp; không có thì giữ chỗ gốc). */
export function biasedChunk(s: TerrainSampler, spot: RingSpot): { cx: number; cz: number } {
  const S = STRONGHOLD, x0 = spot.cx * 16 + 8, z0 = spot.cz * 16 + 8, ok: [number, number][] = [];
  for (let dx = -S.BIAS_RADIUS; dx <= S.BIAS_RADIUS; dx += S.BIAS_STEP)
    for (let dz = -S.BIAS_RADIUS; dz <= S.BIAS_RADIUS; dz += S.BIAS_STEP) {
      const c = s.column(x0 + dx, z0 + dz);
      if (c.biome !== BIOME.OCEAN && c.biome !== BIOME.SWAMP && !c.river && !c.lake) ok.push([x0 + dx, z0 + dz]);
    }
  if (!ok.length) return { cx: spot.cx, cz: spot.cz };
  const [x, z] = ok[randInt(mulberry32(spot.fork), 0, ok.length - 1)]!;
  return { cx: Math.floor(x / 16), cz: Math.floor(z / 16) };
}
