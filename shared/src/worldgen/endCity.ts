import { EB } from "../endConstants.js";
import { CITY } from "../endCityConstants.js";
import { hashInts, mulberry32, randInt } from "../rng.js";
import type { EndTerrain } from "./endIslands.js";
import { cityLayout, type CityPlan } from "./endCityPaint.js";
import type { Box } from "./endCityPieces.js";

/** Độ dời góc dò độ cao theo hướng xoay (getLowestYIn5by5BoxOffset7Blocks của jar). */
const CORNER: [number, number][] = [[5, 5], [-5, 5], [-5, -5], [5, -5]];

export class EndCities {
  private readonly cache = new Map<string, CityPlan | null>();

  constructor(private readonly terrain: EndTerrain) {}

  /** Thành phố của ô lưới (rx, rz): random_spread 20/11 như jar, gốc ở khối 7,7 của chunk, nền thấp nhất 4 góc ≥ y 60 − 24. */
  private region(rx: number, rz: number): CityPlan | null {
    const key = rx + "," + rz;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const rng = mulberry32(hashInts(this.terrain.seed, rx, rz, CITY.SALT));
    const x = (rx * CITY.SPACING + randInt(rng, 0, CITY.OFFSET - 1)) * 16 + 7;
    const z = (rz * CITY.SPACING + randInt(rng, 0, CITY.OFFSET - 1)) * 16 + 7;
    const biome = this.terrain.biomeAt(x, z);
    let p: CityPlan | null = null;
    if (biome === EB.HIGHLANDS || biome === EB.MIDLANDS) {
      const rot = randInt(rng, 0, 3), [i, j] = CORNER[rot]!;
      const y = Math.min(...[[0, 0], [0, j], [i, 0], [i, j]].map(([a, b]) => this.terrain.surfaceY(x + a!, z + b!)));
      if (y >= CITY.MIN_Y) p = cityLayout(x, y, z, rot, rng, (a, b, c) => this.terrain.solidAt(a, b, c));
    }
    if (this.cache.size >= 512) this.cache.clear();
    this.cache.set(key, p);
    return p;
  }

  near(x0: number, z0: number, x1: number, z1: number): CityPlan[] {
    const r = CITY.REACH, step = CITY.SPACING * 16, out: CityPlan[] = [];
    for (let rx = Math.floor((x0 - r - 15) / step); rx <= Math.floor((x1 + r) / step); rx++)
      for (let rz = Math.floor((z0 - r - 15) / step); rz <= Math.floor((z1 + r) / step); rz++) {
        const p = this.region(rx, rz);
        if (p && p.box.x0 <= x1 && p.box.x1 >= x0 && p.box.z0 <= z1 && p.box.z1 >= z0) out.push(p);
      }
    return out;
  }

  /** Thành phố gần nhất (so theo chỗ đứng trong nhà đầu). */
  nearest(x: number, z: number): CityPlan | null {
    let best: CityPlan | null = null, distance = Infinity;
    const step = CITY.SPACING * 16, cx = Math.floor(x / step), cz = Math.floor(z / step);
    for (let i = 0; i <= CITY.SEARCH && distance > Math.max(0, i - 1) * step; i++)
      for (let dx = -i; dx <= i; dx++) for (let dz = -i; dz <= i; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== i) continue;
        const p = this.region(cx + dx, cz + dz);
        if (!p) continue;
        const d = Math.hypot(p.entry[0] - x, p.entry[2] - z);
        if (d < distance) { best = p; distance = d; }
      }
    return best;
  }

  fixtureAt(x: number, y: number, z: number, id: number): boolean {
    return this.near(x, z, x, z).some(p => p.fixtures.some(f => f[0] === x && f[1] === y && f[2] === z && f[3] === id));
  }

  guards(cx: number, cz: number): CityPlan["guards"] {
    return this.near(cx * 16, cz * 16, cx * 16 + 15, cz * 16 + 15)
      .flatMap(p => p.guards.filter(([x,,z]) => x >> 4 === cx && z >> 4 === cz));
  }

  /** Ô thuộc hộp một mảnh của thành phố (cộng pad block). */
  inside(x: number, y: number, z: number, pad = 0): boolean {
    return this.near(x - pad, z - pad, x + pad, z + pad).some(p => p.boxes.some(b => within(b, x, y, z, pad)));
  }

  /**
   * Vùng thành phố của bản sinh End trước 2026-11-27 (bố cục tự ghép, cùng lưới ô và cùng tâm): dùng để sinh lại phần thành phố cũ
   * trong chunk đã lưu. Tâm cũ ở khối 8,8 của chunk, cần nền chênh ≤ 8 và thấp nhất ≥ y 20; mọi phần nằm trong ±LEGACY_REACH.
   */
  legacyZones(x0: number, z0: number, x1: number, z1: number): Box[] {
    const r = CITY.LEGACY_REACH, step = CITY.SPACING * 16, out: Box[] = [];
    for (let rx = Math.floor((x0 - r) / step); rx <= Math.floor((x1 + r) / step); rx++)
      for (let rz = Math.floor((z0 - r) / step); rz <= Math.floor((z1 + r) / step); rz++) {
        const rng = mulberry32(hashInts(this.terrain.seed, rx, rz, CITY.SALT));
        const x = (rx * CITY.SPACING + randInt(rng, 0, CITY.OFFSET - 1)) * 16 + 8;
        const z = (rz * CITY.SPACING + randInt(rng, 0, CITY.OFFSET - 1)) * 16 + 8;
        const biome = this.terrain.biomeAt(x, z);
        if (biome !== EB.HIGHLANDS && biome !== EB.MIDLANDS) continue;
        const ys = [[0, 0], [-5, -5], [-5, 5], [5, -5], [5, 5]].map(([dx, dz]) => this.terrain.surfaceY(x + dx!, z + dz!, 64));
        const low = Math.min(...ys), high = Math.max(...ys);
        if (low < 20 || high - low > 8) continue;
        const b = { x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: low, y1: 127 };
        if (b.x0 <= x1 && b.x1 >= x0 && b.z0 <= z1 && b.z1 >= z0) out.push(b);
      }
    return out;
  }
}

export const within = (b: Box, x: number, y: number, z: number, pad = 0): boolean =>
  x >= b.x0 - pad && x <= b.x1 + pad && y >= b.y0 - pad && y <= b.y1 + pad && z >= b.z0 - pad && z <= b.z1 + pad;
