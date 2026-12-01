import { B } from "../blocks.js";
import { isFullSolid } from "../blockRules.js";
import { CHUNK_HEIGHT } from "../chunk.js";
import { ANCIENT_CITY as C } from "../deepDarkConstants.js";
import { hashInts, mulberry32, randInt, type Rng } from "../rng.js";
import { structureData, type StructTemplate } from "../structures.js";
import { assembleRigid, boxOf, unionBoxes, type Box } from "./bastionPlan.js";
import { deepDarkAt } from "./deepDark.js";
import { worldOf, rotXZ, type Piece } from "./structPaint.js";
import type { TerrainSampler } from "./terrainSampler.js";
import { shuffled } from "./villagePlan.js";

type Point = { x: number; y: number; z: number };
export interface AncientCity {
  entry: Point;
  pieces: Piece[];
  boxes: Box[];
  box: Box;
  patches: Point[];
  loot: Map<string, string>;
}

const KEY = "ancient_city/city_center", STEP = C.SPACING * 16;
const region = (a: number, b: number) => `${a},${b}`;
const cellKey = (x: number, y: number, z: number) => `${x},${y},${z}`;
const random = (seed: number, x: number, y: number, z: number, salt: number) => hashInts(seed, x, y, z, salt) / 4294967296;
export const insideAncientBox = (b: Box, x: number, y: number, z: number, pad = 0): boolean =>
  x >= b.x0 - pad && x <= b.x1 + pad && y >= b.y0 - pad && y <= b.y1 + pad && z >= b.z0 - pad && z <= b.z1 + pad;

function processor(t: StructTemplate, seed: number): Piece["proc"] {
  const d = structureData(), rules = d?.procs?.[t.proc ?? ""], rot = d?.blockRot?.[t.proc ?? ""];
  if (!rules?.length && !rot) return undefined;
  return (cell, x, y, z) => {
    const id = cell & 0xffff;
    if (rot?.cells.some(c => id === B.WOOL ? cell === c : (c & 0xffff) === id) && random(seed, x, y, z, 0x8c40) > rot.integrity) return B.AIR;
    for (const [i, [from, p, to]] of (rules ?? []).entries())
      if ((from === -1 || id === from) && random(seed, x, y, z, 0x8c50 + i) < p) return to;
    return cell;
  };
}

/** Chọn chỗ đứng trên lối chính phía trước khung, phía trên tầng hầm. */
function entryOf(p: Piece): Point | null {
  const cells = new Map<string, number>();
  for (let i = 0; i < p.t.cells.length; i += 4) {
    const x = p.t.cells[i]!, y = p.t.cells[i + 1]!, z = p.t.cells[i + 2]!;
    cells.set(cellKey(x, y, z), p.t.pal[p.t.cells[i + 3]!]!);
  }
  const centerZ = p.t.size[2] >> 1;
  const get = (x: number, y: number, z: number) => (cells.get(cellKey(x, y, z)) ?? B.AIR) & 0xffff;
  let best: Point | null = null, score = Infinity;
  for (let y = C.ENTRY_OFFSET_Y; y + 2 < p.t.size[1]; y++) for (let x = 0; x < p.t.size[0] / 2; x++) for (let z = 1; z + 1 < p.t.size[2]; z++) {
    if (!isFullSolid(get(x, y - 1, z)) || get(x, y, z) !== B.AIR || get(x, y + 1, z) !== B.AIR) continue;
    const s = Math.hypot(x, 2 * (y - C.ENTRY_OFFSET_Y), centerZ - z);
    if (s >= score) continue;
    const [wx, wy, wz] = worldOf(p, x, y, z);
    score = s;
    best = { x: wx, y: wy, z: wz };
  }
  return best;
}

export class AncientCities {
  private readonly cache = new Map<string, AncientCity | null>();

  constructor(private readonly terrain: TerrainSampler) {}

  at(rx: number, rz: number): AncientCity | null {
    const data = structureData();
    if (!data?.pools[KEY]) return null;
    const key = region(rx, rz);
    if (this.cache.has(key)) return this.cache.get(key)!;
    const rng = mulberry32(hashInts(this.terrain.seed, rx, rz, C.SALT));
    const off = () => randInt(rng, 0, C.SPACING - C.SEPARATION - 1);
    const x = (rx * C.SPACING + off()) * 16 + C.CHUNK_CENTER, z = (rz * C.SPACING + off()) * 16 + C.CHUNK_CENTER;
    const plan = deepDarkAt(this.terrain, x, C.FLOOR, z) ? this.plan(x, z, rng) : null;
    if (this.cache.size >= 512) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, plan);
    return plan;
  }

  private plan(x: number, z: number, rng: Rng): AncientCity | null {
    const data = structureData()!, seed = this.terrain.seed, checked = new Map<string, boolean>();
    const allowed = (b: Box): boolean => {
      const k = [b.x0, b.x1, b.y1, b.z0, b.z1].join(","), prior = checked.get(k);
      if (prior !== undefined) return prior;
      let valid = true;
      outer: for (let wx = b.x0 - C.MARGIN; wx <= b.x1 + C.MARGIN; wx++) for (let wz = b.z0 - C.MARGIN; wz <= b.z1 + C.MARGIN; wz++) {
        const col = this.terrain.column(wx, wz);
        if (col.waterTop > col.height || b.y1 + C.MARGIN + C.COVER > col.height) { valid = false; break outer; }
      }
      checked.set(k, valid);
      return valid;
    };
    const prepare = (t: StructTemplate) => processor(t, seed);
    for (const name of shuffled(data.pools[KEY], rng)) {
      const t = data.templates[name], anchor = t?.jig.find(j => j[4] === "city_anchor");
      if (!t || !anchor) continue;
      const rot = randInt(rng, 0, 3), [ox, oz] = rotXZ(t, rot, anchor[0], anchor[2]);
      const start: Piece = { t, rot, x: x - ox, y: C.START_Y - anchor[1], z: z - oz, air: true, proc: prepare(t) };
      if (!allowed(boxOf(start))) continue;
      const entry = entryOf(start);
      if (!entry) continue;
      const patches: Point[] = [];
      const R = C.RADIUS, { pieces, boxes } = assembleRigid(start, rng,
        { x0: x - R, y0: 1, z0: z - R, x1: x + R, y1: CHUNK_HEIGHT - 2, z1: z + R }, C.MAX_DEPTH,
        { processor: prepare, allowed, feature: (f, x, y, z) => f === "sculk_patch_ancient_city" && !!patches.push({ x, y, z }) });
      const loot = new Map<string, string>();
      for (const p of pieces) for (const [lx, ly, lz, table] of p.t.loot) loot.set(cellKey(...worldOf(p, lx, ly, lz)), table);
      return { entry, pieces, boxes, box: unionBoxes(boxes), patches, loot };
    }
    return null;
  }

  near(x0: number, z0: number, x1: number, z1: number, pad = 0): AncientCity[] {
    const out: AncientCity[] = [], r = C.RADIUS + pad;
    for (let rx = Math.floor((x0 - r) / STEP); rx <= Math.floor((x1 + r) / STEP); rx++)
      for (let rz = Math.floor((z0 - r) / STEP); rz <= Math.floor((z1 + r) / STEP); rz++) {
        const a = this.at(rx, rz);
        if (a && a.box.x0 - pad <= x1 && a.box.x1 + pad >= x0 && a.box.z0 - pad <= z1 && a.box.z1 + pad >= z0) out.push(a);
      }
    return out;
  }

  nearest(x: number, z: number): Point | null {
    let best: Point | null = null, distance: number = C.LOCATE_RADIUS;
    for (let r = STEP; r <= C.LOCATE_RADIUS + STEP; r += STEP) {
      const s = Math.min(r, C.LOCATE_RADIUS);
      for (const { entry } of this.near(x - s, z - s, x + s, z + s)) {
        const d = Math.hypot(entry.x - x, entry.z - z);
        if (d < distance) { best = entry; distance = d; }
      }
      if (best && distance <= s) break;
    }
    return best;
  }

  contains(x: number, y: number, z: number): boolean {
    return y >= 1 && y < CHUNK_HEIGHT && this.near(x, z, x, z).some(a => insideAncientBox(a.box, x, y, z));
  }

  chestAt(x: number, y: number, z: number): string | undefined {
    for (const plan of this.near(x, z, x, z)) {
      const table = plan.loot.get(cellKey(x, y, z));
      if (table) return table;
    }
    return undefined;
  }
}

const byTerrain = new WeakMap<TerrainSampler, AncientCities>();
export function ancientCitiesOf(terrain: TerrainSampler): AncientCities {
  let cities = byTerrain.get(terrain);
  if (!cities) byTerrain.set(terrain, cities = new AncientCities(terrain));
  return cities;
}
