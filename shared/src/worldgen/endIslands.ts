// Địa hình Cõi Hư Không (Giai đoạn 11b; dịch từ client.jar — noise_settings/end.json, density_function/end/islands.json,
// EndIslandFunction, TheEndBiomeSource, EndSpikeFeature.getSpikesForLevel). Mật độ = (đảo + noise 3D) trượt dần ở đỉnh / đáy, × 0.64;
// > 0 là đá End. Đảo chính quanh gốc: (clamp(100 − khoảng cách ngang, −100, 80) − 8) / 128. Đảo ngoài: lưới ô 16 block, ô (ox, oz)
// cách gốc > 64 ô và noise(ox, oz) < −0.9 thì có đảo, độ dốc (|ox|·3439 + |oz|·147) mod 13 + 9. Mật độ chỉ tính ở điểm lưới 8 × 4 × 8
// rồi nội suy (như interpolated) — cùng seed thì client / server / mọi chunk ra y hệt. Độ cao hạ END.Y_SHIFT (endConstants.ts).
import { CHUNK_HEIGHT } from "../chunk.js";
import { END, EB, type EndBiome } from "../endConstants.js";
import { SimplexNoise2D } from "../noise.js";
import { SimplexNoise3D } from "../noise3d.js";
import { hashInts, mulberry32 } from "../rng.js";

export const endSeed = (worldSeed: number): number => hashInts(worldSeed, END.SEED_SALT);

const CX = END.CELL_XZ, CY = END.CELL_Y;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (t: number, a: number, b: number): number => a + t * (b - a);

export class EndTerrain {
  readonly seed: number;
  private readonly islandNoise: SimplexNoise2D;
  private readonly base: SimplexNoise3D[];
  private readonly outer = new Map<number, number>(); // (x/8, z/8) → độ cao đảo ngoài
  private readonly cellNoise = new Map<number, number>(); // ô đảo (ox, oz) → noise
  private readonly lattice = new Map<number, number>();

  constructor(worldSeed: number) {
    this.seed = endSeed(worldSeed);
    this.islandNoise = new SimplexNoise2D(mulberry32(hashInts(this.seed, 17292)));
    this.base = Array.from({ length: END.NOISE.OCTAVES }, (_, i) => new SimplexNoise3D(mulberry32(hashInts(this.seed, 31 + i))));
  }

  /** Noise ô đảo ngoài (ox, oz), có nhớ đệm (bản đồ quản trị viên cũng dùng). */
  noiseAt(o: number, p: number): number {
    const k = (o + 32768) * 65536 + (p + 32768);
    let v = this.cellNoise.get(k);
    if (v === undefined) {
      if (this.cellNoise.size > 400000) this.cellNoise.clear();
      this.cellNoise.set(k, (v = this.islandNoise.noise(o, p)));
    }
    return v;
  }

  /** EndIslandFunction.getHeightValue (chỉ phần đảo ngoài — đảo chính ở islands()). x, z = tọa độ block / 8 (chia nguyên về 0). */
  private outerHeight(x: number, z: number): number {
    const key = (x + 32768) * 65536 + (z + 32768);
    const hit = this.outer.get(key);
    if (hit !== undefined) return hit;
    const i = Math.trunc(x / 2), j = Math.trunc(z / 2), k = x % 2, l = z % 2, R = END.OUTER_REACH, [a, b, m, c] = END.OUTER_K;
    let f: number = END.CLAMP[0];
    for (let dm = -R; dm <= R; dm++)
      for (let dn = -R; dn <= R; dn++) {
        const o = i + dm, p = j + dn;
        if (o * o + p * p <= END.OUTER_MIN_SQ || this.noiseAt(o, p) >= END.OUTER_NOISE) continue;
        const g = (Math.abs(o) * a + Math.abs(p) * b) % m + c, h = k - dm * 2, q = l - dn * 2;
        f = Math.max(f, clamp(100 - Math.sqrt(h * h + q * q) * g, END.CLAMP[0], END.CLAMP[1]));
      }
    if (this.outer.size > 200000) this.outer.clear();
    this.outer.set(key, f);
    return f;
  }

  /** Mật độ "end/islands" ở cột (x, z) — cũng là "erosion" chọn biome. */
  islands(x: number, z: number): number {
    const main = (clamp(END.MAIN_R - Math.hypot(x, z), END.CLAMP[0], END.CLAMP[1]) - END.MAIN_OFFSET) / END.MAIN_DIV;
    const outer = (this.outerHeight(Math.trunc(x / 8), Math.trunc(z / 8)) - END.MAIN_OFFSET) / END.MAIN_DIV;
    return Math.max(main, outer);
  }

  /** Mật độ ở điểm (x, y game, z) chưa nội suy. */
  density(x: number, y: number, z: number): number {
    const N = END.NOISE, my = y + END.Y_SHIFT;
    let n = 0, amp = N.AMP, f = 1;
    for (const s of this.base) {
      n += s.noise(x * N.XZ * f, my * N.Y * f, z * N.XZ * f) * amp;
      amp *= 0.5;
      f *= 2;
    }
    const [t0, t1, tv] = END.TOP_SLIDE, [b0, b1, bv] = END.BOTTOM_SLIDE;
    let v = lerp(clamp((t1 - my) / (t1 - t0), 0, 1), tv, this.islands(x, z) + n);
    v = lerp(clamp((y - b0) / (b1 - b0), 0, 1), bv, v);
    return v * END.SCALE;
  }

  /** Mật độ ở điểm lưới (ix, iy, iz) có nhớ đệm. */
  latticeAt(ix: number, iy: number, iz: number): number {
    const k = ((ix + 32768) * 65536 + (iz + 32768)) * 64 + iy;
    let v = this.lattice.get(k);
    if (v === undefined) {
      if (this.lattice.size > 300000) this.lattice.clear();
      this.lattice.set(k, (v = this.density(ix * CX, iy * CY, iz * CX)));
    }
    return v;
  }

  /** Đá End ở ô bất kỳ (nội suy — khớp với EndGenerator.generate). */
  solidAt(x: number, y: number, z: number): boolean {
    if (y < 0 || y >= CHUNK_HEIGHT) return false;
    const ix = Math.floor(x / CX), iy = Math.floor(y / CY), iz = Math.floor(z / CX);
    const tx = (x - ix * CX) / CX, ty = (y - iy * CY) / CY, tz = (z - iz * CX) / CX;
    let v = 0;
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 2; b++)
        for (let c = 0; c < 2; c++) v += this.latticeAt(ix + a, iy + b, iz + c) * (a ? tx : 1 - tx) * (b ? ty : 1 - ty) * (c ? tz : 1 - tz);
    return v > 0;
  }

  /** Ô đá End cao nhất của cột (−1 nếu không có). */
  surfaceY(x: number, z: number, from = CHUNK_HEIGHT - 1): number {
    for (let y = from; y >= 0; y--) if (this.solidAt(x, y, z)) return y;
    return -1;
  }

  /** Biome ở cột (x, z) — TheEndBiomeSource: theo chunk, mật độ đảo ở giữa chunk. */
  biomeAt(x: number, z: number): EndBiome {
    const cx = x >> 4, cz = z >> 4;
    if (cx * cx + cz * cz <= END.BIOME_MAIN_SQ) return EB.THE_END;
    const e = this.islands((cx * 2 + 1) * 8, (cz * 2 + 1) * 8);
    return e > END.HIGHLANDS ? EB.HIGHLANDS : e >= END.MIDLANDS ? EB.MIDLANDS : e < END.SMALL_ISLANDS ? EB.SMALL_ISLANDS : EB.BARRENS;
  }
}

export interface EndSpike { x: number; z: number; r: number; top: number; guarded: boolean }

/** 10 cột obsidian (vị trí cố định trên vòng bán kính 42, kiểu xáo theo seed). top = y game của khối đá nền trên đỉnh. */
export function endSpikes(worldSeed: number): EndSpike[] {
  const S = END.SPIKE, rng = mulberry32(hashInts(endSeed(worldSeed), 0x5b1e));
  const kinds = Array.from({ length: S.COUNT }, (_, i) => i);
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
  }
  return kinds.map((l, i) => {
    const a = 2 * (-Math.PI + (Math.PI / 10) * i);
    return { x: Math.floor(S.RING * Math.cos(a)), z: Math.floor(S.RING * Math.sin(a)), r: S.R0 + Math.floor(l / 3), top: S.TOP0 + S.TOP_STEP * l - END.Y_SHIFT, guarded: l === 1 || l === 2 };
  });
}
