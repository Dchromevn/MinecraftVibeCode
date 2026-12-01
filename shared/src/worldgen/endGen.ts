// Sinh chunk Cõi Hư Không (Giai đoạn 11b), độc lập từng chunk từ seed + (cx, cz): đá End theo mật độ (endIslands.ts, nội suy ô
// 8 × 4 × 8), rồi đặc điểm như Minecraft (biome/*.json): đảo nhỏ lơ lửng (small_end_islands, EndIslandFeature), 10 cột obsidian có đá
// nền + lửa trên đỉnh, 2 cột có lồng song sắt (EndSpikeFeature), cây chorus ở highlands (ChorusPlantFeature), bệ obsidian tới nơi
// (EndPlatformFeature) và bệ cổng thoát chưa mở ở gốc (EndPodiumFeature active = false). Đặc điểm vắt qua chunk: chunk nào cũng tự tính
// lại đặc điểm của các chunk kề rồi chỉ vẽ phần nằm trong mình — liền mạch qua ranh giới.
import { B } from "../blocks.js";
import { CHUNK_HEIGHT, blockIndex, emptyChunkData, type ChunkData } from "../chunk.js";
import { generateChorusPlant } from "../chorus.js";
import { END, EB } from "../endConstants.js";
import { HDX, HDZ } from "../blockMeta.js";
import { hashInts, mulberry32, randInt } from "../rng.js";
import { EndTerrain, endSpikes, type EndSpike } from "./endIslands.js";

import { EndCities } from "./endCity.js";
import { paintCity } from "./endCityPaint.js";
import { naturalGateway, paintGateway } from "./endGateways.js";

const NX = 16 / END.CELL_XZ + 1, NY = CHUNK_HEIGHT / END.CELL_Y + 1;
type Put = (x: number, y: number, z: number, id: number, meta?: number) => void;

export class EndGenerator {
  readonly terrain: EndTerrain;
  readonly spikes: EndSpike[];
  readonly cities: EndCities;
  private podiumY: number | null = null;

  constructor(worldSeed: number) {
    this.terrain = new EndTerrain(worldSeed);
    this.cities = new EndCities(this.terrain);
    this.spikes = endSpikes(worldSeed);
  }

  get seed(): number {
    return this.terrain.seed;
  }

  biomeAt(x: number, z: number): number {
    return this.terrain.biomeAt(x, z);
  }

  /** Độ cao lớp cổng của bệ cổng thoát (ô đá End cao nhất ở (0, 0)). */
  podiumLayer(): number {
    return (this.podiumY ??= this.terrain.surfaceY(0, 0, 63));
  }

  generate(cx: number, cz: number): ChunkData {
    const out = emptyChunkData(), data = out.data, meta = out.meta, x0 = cx * 16, z0 = cz * 16, t = this.terrain;
    const lat = new Float32Array(NX * NY * NX), C = END.CELL_XZ;
    for (let i = 0; i < NX; i++)
      for (let j = 0; j < NY; j++)
        for (let k = 0; k < NX; k++) lat[(i * NY + j) * NX + k] = t.latticeAt(cx * 2 + i, j, cz * 2 + k);
    const L = (i: number, j: number, k: number): number => lat[(i * NY + j) * NX + k]!;
    for (let lx = 0; lx < 16; lx++)
      for (let lz = 0; lz < 16; lz++) {
        const i = (lx / C) | 0, k = (lz / C) | 0, tx = (lx % C) / C, tz = (lz % C) / C;
        for (let y = 0; y < CHUNK_HEIGHT - 1; y++) {
          const j = y >> 2, ty = (y & 3) / END.CELL_Y;
          const v =
            (L(i, j, k) * (1 - tx) + L(i + 1, j, k) * tx) * (1 - tz) * (1 - ty) + (L(i, j, k + 1) * (1 - tx) + L(i + 1, j, k + 1) * tx) * tz * (1 - ty) +
            (L(i, j + 1, k) * (1 - tx) + L(i + 1, j + 1, k) * tx) * (1 - tz) * ty + (L(i, j + 1, k + 1) * (1 - tx) + L(i + 1, j + 1, k + 1) * tx) * tz * ty;
          if (v > 0) data[blockIndex(lx, y, lz)] = B.END_STONE;
        }
      }
    const put: Put = (x, y, z, id, m = 0) => {
      if (x < x0 || x >= x0 + 16 || z < z0 || z >= z0 + 16 || y < 0 || y >= CHUNK_HEIGHT) return;
      const n = blockIndex(x - x0, y, z - z0);
      data[n] = id;
      meta[n] = m;
    };
    const air = (x: number, y: number, z: number): boolean =>
      x < x0 || x >= x0 + 16 || z < z0 || z >= z0 + 16 || y < 0 || y >= CHUNK_HEIGHT || data[blockIndex(x - x0, y, z - z0)] === B.AIR;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) this.smallIslands(cx + dx, cz + dz, put);
    for (const s of this.spikes) if (s.x + s.r + 2 >= x0 && s.x - s.r - 2 < x0 + 16 && s.z + s.r + 2 >= z0 && s.z - s.r - 2 < z0 + 16) paintSpike(s, put);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) this.chorus(cx + dx, cz + dz, put, air);
    if (Math.abs(x0 + 8) <= 16 && Math.abs(z0 + 8) <= 16) paintPodium(this.podiumLayer(), put);
    const P = END.PLATFORM, py = P.Y - END.Y_SHIFT;
    if (P.X + P.R >= x0 && P.X - P.R < x0 + 16 && P.Z + P.R >= z0 && P.Z - P.R < z0 + 16) paintPlatform(put, P.X, py, P.Z);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const gate = naturalGateway(t, cx + dx, cz + dz);
      if (gate) paintGateway(gate, put);
    }
    for (const city of this.cities.near(x0, z0, x0 + 15, z0 + 15)) paintCity(city, put, x0, z0);
    return out;
  }

  /** Đảo nhỏ lơ lửng của chunk (sx, sz): 1/14 chunk, 1–2 đảo, mỗi đảo là chồng đĩa nhỏ dần (EndIslandFeature). */
  private smallIslands(sx: number, sz: number, put: Put): void {
    const S = END.SMALL_ISLAND, rng = mulberry32(hashInts(this.seed, sx, sz, 0x15));
    if (rng() >= 1 / S.RARITY) return;
    for (let n = rng() < 0.75 ? 1 : 2; n > 0; n--) {
      const x = sx * 16 + randInt(rng, 0, 15), z = sz * 16 + randInt(rng, 0, 15), y = randInt(rng, S.Y[0], S.Y[1]) - END.Y_SHIFT;
      if (this.terrain.biomeAt(x, z) !== EB.SMALL_ISLANDS) continue;
      let r = randInt(rng, S.R0[0], S.R0[1]);
      for (let dy = 0; r > 0.5; dy--) {
        for (let dx = Math.floor(-r); dx <= Math.ceil(r); dx++)
          for (let dz = Math.floor(-r); dz <= Math.ceil(r); dz++) if (dx * dx + dz * dz <= (r + 1) * (r + 1)) put(x + dx, y + dy, z + dz, B.END_STONE);
        r -= randInt(rng, 0, 1) + 0.5;
      }
    }
  }

  /** Cây chorus của chunk (sx, sz) ở highlands: dựng trong thế giới ảo (địa hình + chính cây) rồi vẽ ô còn trống. */
  private chorus(sx: number, sz: number, put: Put, air: (x: number, y: number, z: number) => boolean): void {
    const C = END.CHORUS, rng = mulberry32(hashInts(this.seed, sx, sz, 0xc0));
    for (let n = randInt(rng, C.COUNT[0], C.COUNT[1]); n > 0; n--) {
      const x = sx * 16 + randInt(rng, 0, 15), z = sz * 16 + randInt(rng, 0, 15), tr = mulberry32(hashInts(this.seed, x, z, 0xc1));
      if (this.terrain.biomeAt(x, z) !== EB.HIGHLANDS) continue;
      const top = this.terrain.surfaceY(x, z, 63);
      if (top < 0 || top + 1 >= CHUNK_HEIGHT) continue;
      const cells = new Map<string, [number, number, number, number, number]>(), key = (a: number, b: number, c: number): string => `${a},${b},${c}`;
      const idAt = (a: number, b: number, c: number): number => cells.get(key(a, b, c))?.[3] ?? (this.terrain.solidAt(a, b, c) ? B.END_STONE : B.AIR);
      generateChorusPlant({ idAt, set: (a, b, c, id, m) => void cells.set(key(a, b, c), [a, b, c, id, m]), maxY: CHUNK_HEIGHT }, x, top + 1, z, tr, C.SPREAD);
      for (const [a, b, c, id, m] of cells.values()) if (air(a, b, c)) put(a, b, c, id, m);
    }
  }
}

/** Cột obsidian: hình trụ từ y 0 tới đỉnh, dọn không khí phía trên y 41 trong hộp cột; lồng song sắt; đá nền + lửa trên đỉnh. */
export function paintSpike(s: EndSpike, put: Put, clearTerrain = true): void {
  const clear = END.SPIKE.CLEAR_ABOVE - END.Y_SHIFT;
  for (let x = s.x - s.r; x <= s.x + s.r; x++)
    for (let z = s.z - s.r; z <= s.z + s.r; z++)
      for (let y = 0; y <= Math.min(CHUNK_HEIGHT - 1, s.top + 10); y++) {
        if ((x - s.x) ** 2 + (z - s.z) ** 2 <= s.r * s.r + 1 && y < s.top) put(x, y, z, B.OBSIDIAN);
        else if (clearTerrain && y > clear) put(x, y, z, B.AIR);
      }
  if (s.guarded) {
    const c = END.SPIKE.CAGE;
    for (let dx = -c; dx <= c; dx++)
      for (let dz = -c; dz <= c; dz++)
        for (let dy = 0; dy <= 3; dy++) if (Math.abs(dx) === c || Math.abs(dz) === c || dy === 3) put(s.x + dx, s.top + dy, s.z + dz, B.IRON_BARS);
  }
  put(s.x, s.top, s.z, B.BEDROCK);
  put(s.x, s.top + 1, s.z, B.FIRE);
}

/** Bệ cổng thoát, lớp cổng ở y: đáy đá nền / vành đá End, vành đá nền, lòng trống (active — đã hạ rồng: lòng là cổng End), cột đá nền
 * cao 4 có 4 đuốc tường (EndPodiumFeature). */
export function paintPodium(y: number, put: Put, active = false): void {
  const P = END.PODIUM, in2 = P.INNER * P.INNER, out2 = P.OUTER * P.OUTER;
  for (let dx = -4; dx <= 4; dx++)
    for (let dz = -4; dz <= 4; dz++)
      for (let dy = -1; dy <= 32; dy++) {
        const d = dx * dx + dy * dy + dz * dz, inside = d < in2;
        if (!inside && d >= out2) continue;
        put(dx, y + dy, dz, dy < 0 ? (inside ? B.BEDROCK : B.END_STONE) : dy > 0 ? B.AIR : inside ? (active ? B.END_PORTAL : B.AIR) : B.BEDROCK);
      }
  for (let i = 0; i < P.PILLAR; i++) put(0, y + i, 0, B.BEDROCK);
  for (let d = 0; d < 4; d++) put(HDX[d]!, y + P.TORCH_Y, HDZ[d]!, B.TORCH, 1 + ((d + 2) & 3)); // đuốc gắn vào cột (tường ở hướng ngược lại)
}

/** Bệ tới nơi: obsidian 5 × 5 ở y − 1, dọn 3 lớp phía trên (tâm (x, y, z) là chỗ đứng). */
export function paintPlatform(put: Put, x: number, y: number, z: number): void {
  const P = END.PLATFORM;
  for (let dx = -P.R; dx <= P.R; dx++)
    for (let dz = -P.R; dz <= P.R; dz++)
      for (let dy = -1; dy < P.CLEAR; dy++) put(x + dx, y + dy, z + dz, dy < 0 ? B.OBSIDIAN : B.AIR);
}
