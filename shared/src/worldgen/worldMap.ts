// Bản đồ tổng quát cho quản trị viên (thêm 2026-11-24, người dùng chọn mức "nhẹ"): tính theo seed — chỗ người chơi đã xây / đào không
// hiện. Ô bản đồ MAP.TILE × MAP.TILE điểm ảnh, mỗi điểm lấy mẫu một cột ở giữa ô scale × scale block. Mỗi điểm 2 byte: loại (biome /
// nước / khoảng không) + độ cao mặt đất (nước: độ sâu). Kèm ghi chú: làng, công trình, pháo đài, cột obsidian... nằm trong ô.
import { DIM } from "../netherConstants.js";
import { END } from "../endConstants.js";
import { BIOME, TerrainSampler } from "./terrainSampler.js";
import { villagesIn } from "./villagePlan.js";
import { outpostsIn } from "./outpostPlan.js";
import { hutsIn } from "./witchHuts.js";
import { structuresIn, uniquePlacements, type Placement } from "./structPlan.js";
import { strongholdsOf } from "./locate.js";
import { ancientCitiesOf } from "./ancientCityPlan.js";
import { NetherBiomes, netherSeed } from "./netherBiomes.js";
import { FortressLocator } from "./fortressPlan.js";
import { BastionLocator } from "./bastionPlan.js";
import { EndTerrain, endSpikes } from "./endIslands.js";
import { EndCities } from "./endCity.js";
import { B } from "../blocks.js";
import type { CityPlan } from "./endCityPaint.js";
import { naturalGateway } from "./endGateways.js";
import { endMapTile } from "./worldMapEnd.js";

export const MAP = {
  TILE: 128, // điểm ảnh mỗi cạnh ô
  SCALES: [1, 2, 4, 8, 16, 32] as const, // block mỗi điểm ảnh
  // mã loại điểm: 0–7 biome thế giới chính (BIOME), 8 biển, 9 sông, 10 hồ / nước khác,
  // 16 + biome Vực Lửa (NB), 32 + biome Cõi Hư Không (EB), 255 khoảng không
  OCEAN: 8, RIVER: 9, LAKE: 10, NETHER: 16, END: 32, VOID: 255,
};

/** Ghi chú trên bản đồ. k: loại (village, outpost, witch_hut, mansion, desert_pyramid, igloo, camp, shipwreck, ocean_ruin, ruined_portal,
 * stronghold, fortress, bastion, podium, spike, platform); t: kiểu phụ (loại làng). */
export interface MapMark { k: string; x: number; z: number; y?: number; t?: string }
export interface MapTile { kind: Uint8Array; h: Uint8Array; marks: MapMark[] }

const UNIQUE = ["mansion", "desert_pyramid", "igloo", "camp", "shipwreck", "ocean_ruin"] as const;
function cityShipMark(city: CityPlan): MapMark | null {
  if (city.shipEntry) {
    const [x, y, z] = city.shipEntry;
    return { k: "end_ship", x, y, z };
  }
  const display = city.fixtures.find((c) => c[3] === B.WING_DISPLAY);
  return display ? { k: "end_ship", x: display[0], z: display[2] } : null;
}
const center = (p: Placement): { x: number; z: number } => {
  const b = p.box, a = p.pieces[0]!;
  return b ? { x: (b.x0 + b.x1) >> 1, z: (b.z0 + b.z1) >> 1 } : { x: a.x, z: a.z };
};

/** Bộ vẽ bản đồ của một thế giới (giữ bộ lấy mẫu để dùng lại cache). */
export class WorldMapper {
  private readonly ow: TerrainSampler;
  private nether: { biomes: NetherBiomes; forts: FortressLocator; bastions: BastionLocator } | null = null;
  private end: EndTerrain | null = null;
  private cities: EndCities | null = null;
  private uniques: MapMark[] | null = null;

  constructor(private readonly seed: number) {
    this.ow = new TerrainSampler(seed);
  }

  tile(dim: number, scale: number, tx: number, tz: number): MapTile {
    const N = MAP.TILE, x0 = tx * N * scale, z0 = tz * N * scale, x1 = x0 + N * scale - 1, z1 = z0 + N * scale - 1;
    const kind = new Uint8Array(N * N), h = new Uint8Array(N * N), half = scale >> 1;
    const inside = (m: MapMark): boolean => m.x >= x0 && m.x <= x1 && m.z >= z0 && m.z <= z1;
    const each = (f: (x: number, z: number, i: number) => void): void => {
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) f(x0 + i * scale + half, z0 + j * scale + half, j * N + i);
    };
    let marks: MapMark[];
    if (dim === DIM.NETHER) {
      const n = (this.nether ??= (() => {
        const ns = netherSeed(this.seed), biomes = new NetherBiomes(ns);
        return { biomes, forts: new FortressLocator(ns), bastions: new BastionLocator(ns, (x, z) => biomes.at(x, z)) };
      })());
      each((x, z, i) => void (kind[i] = MAP.NETHER + n.biomes.at(x, z)));
      marks = [
        ...n.forts.near(x0, z0, x1, z1).map((f) => ({ k: "fortress", x: (f.box.x0 + f.box.x1) >> 1, z: (f.box.z0 + f.box.z1) >> 1 })),
        ...n.bastions.near(x0, z0, x1, z1).map((b) => ({ k: "bastion", x: b.x, z: b.z })),
      ];
    } else if (dim === DIM.END) {
      const xs = Array.from({ length: N }, (_, i) => x0 + i * scale + half), zs = Array.from({ length: N }, (_, j) => z0 + j * scale + half);
      const end = (this.end ??= new EndTerrain(this.seed));
      endMapTile(end, scale, xs, zs, (i, b, y) => {
        if (b < 0) kind[i] = MAP.VOID;
        else [kind[i], h[i]] = [MAP.END + b, y];
      });
      marks = [{ k: "podium", x: 0, z: 0 }, { k: "platform", x: END.PLATFORM.X, z: END.PLATFORM.Z },
        ...endSpikes(this.seed).map((s) => ({ k: "spike", x: s.x, z: s.z }))];
      for (const city of (this.cities ??= new EndCities(end)).near(x0, z0, x1, z1)) {
        const ship = cityShipMark(city);
        marks.push({ k: "end_city", x: city.entry[0], y: city.entry[1], z: city.entry[2], t: ship ? "ship" : undefined });
        if (ship) marks.push(ship);
      }
      for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) {
        const gate = naturalGateway(end, cx, cz);
        if (gate) marks.push({ k: "end_return", ...gate, y: gate.y + 3 });
      }
    } else {
      const s = this.ow;
      each((x, z, i) => {
        const c = s.column(x, z);
        if (c.waterTop > c.height) [kind[i], h[i]] = [c.river ? MAP.RIVER : c.lake ? MAP.LAKE : c.biome === BIOME.OCEAN ? MAP.OCEAN : MAP.LAKE, c.waterTop - c.height];
        else [kind[i], h[i]] = [c.biome, Math.max(0, Math.min(255, c.height))];
      });
      this.uniques ??= UNIQUE.flatMap((k) => uniquePlacements(s, k).map((p) => ({ k, ...center(p) })));
      const holds = strongholdsOf(s), sh: MapMark[] = [];
      for (let i = 0; i < 128; i++) {
        const c = holds.chunkOf(i);
        if (c.cx * 16 + 8 < x0 - 64 || c.cx * 16 + 8 > x1 + 64 || c.cz * 16 + 8 < z0 - 64 || c.cz * 16 + 8 > z1 + 64) continue;
        const p = holds.at(i)?.portal;
        if (p) sh.push({ k: "stronghold", x: p[0], z: p[2] });
      }
      const portals = structuresIn(s, x0, z0, x1, z1).filter((p) => p.kind === "ruined_portal").map((p) => ({ k: "ruined_portal", x: p.pieces[0]!.x, z: p.pieces[0]!.z }));
      marks = [
        ...villagesIn(s, x0, z0, x1, z1).map((v) => ({ k: "village", x: v.x, z: v.z, t: v.type as string })),
        ...outpostsIn(s, x0, z0, x1, z1).map((v) => ({ k: "outpost", x: v.x, z: v.z })),
        ...hutsIn(s, x0, z0, x1, z1).map((v) => ({ k: "witch_hut", x: v.x + 3, z: v.z + 3 })),
        ...this.uniques, ...sh, ...portals,
        ...ancientCitiesOf(s).near(x0, z0, x1, z1).map(a => ({ k: "ancient_city", ...a.entry })),
      ];
    }
    const seen = new Set<string>();
    marks = marks.filter((m) => inside(m) && !seen.has(`${m.k},${m.x},${m.z}`) && !!seen.add(`${m.k},${m.x},${m.z}`));
    return { kind, h, marks };
  }
}
