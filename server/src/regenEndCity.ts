// Chuyển chunk Cõi Hư Không đã lưu sang bố cục Thành phố End mới (ghép theo EndCityPieces của jar, 2026-11-27) — cùng quy tắc với 8h1 /
// 8h4: trong vùng thành phố (hộp các mảnh mới + vùng thành phố cũ) lấy hết theo bộ sinh mới, chỉ giữ khối chứa còn đồ; ngoài vùng giữ
// nguyên ô người chơi đã sửa. Đồ rơi / sinh vật bị lấp được đẩy lên, sò canh của bố cục cũ bị gỡ (bố cục mới tự sinh sò của nó).
import {
  B, BLOCKS, CHUNK_HEIGHT, CITY, EndCities, EndTerrain, PLAYER, blockIndex, boxBlocked, cellId, chestPartner, chunkKey, insideCityBox,
  type CellReader,
} from "../../shared/src/index.js";
import type { SavedChunk, SavedEntities } from "./storage.js";
import type { ServerWorld } from "./serverWorld.js";

type Point = { x: number; y: number; z: number };
const key = (x: number, z: number) => chunkKey(x >> 4, z >> 4);
const index = (x: number, y: number, z: number) => blockIndex(x & 15, y, z & 15);
const PAD = 2;

/** Bản ghi thực thể Cõi Hư Không chưa đánh dấu bố cục mới thì cần chuyển. */
export const endNeedsCityRegen = (entities: SavedEntities): boolean => entities.endCityLayout !== CITY.LAYOUT_VERSION;

export class EndCityRegeneration {
  private readonly cities: EndCities;
  private readonly snapshots: Map<number, SavedChunk>;
  private readonly retained = new Map<number, Map<number, number>>();

  constructor(seed: number, chunks: readonly SavedChunk[], entities: SavedEntities) {
    this.cities = new EndCities(new EndTerrain(seed));
    this.snapshots = new Map(chunks.map(c => [chunkKey(c.cx, c.cz), c]));
    for (const e of entities.blocks) {
      if (!e.slots.some(Boolean) || !this.zone(e)) continue;
      const cell = this.saved(e.x, e.y, e.z) ?? (e.kind === "chest" ? B.CHEST : e.kind === "furnace" ? B.FURNACE : B.BREWING_STAND);
      this.retain(e, cell);
      const p = chestPartner(cell, e.x, e.y, e.z), other = p && this.saved(p.x, p.y, p.z);
      if (p && other != null && cellId(other) === B.CHEST) this.retain(p, other);
    }
  }

  /** Ô thuộc vùng thành phố cũ hoặc mới (sinh lại theo bộ sinh mới). */
  zone(p: Point): boolean {
    const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z);
    return this.cities.inside(x, y, z, PAD) || this.cities.legacyZones(x, z, x, z).some(b => insideCityBox(b, x, y, z));
  }

  private saved(x: number, y: number, z: number): number | undefined {
    const c = this.snapshots.get(key(x, z));
    if (!c || y < 0 || y >= CHUNK_HEIGHT) return undefined;
    const i = index(x, y, z);
    return c.data[i]! | (c.meta[i]! << 16);
  }

  private retain(p: Point, cell: number): void {
    const k = key(p.x, p.z);
    let cells = this.retained.get(k);
    if (!cells) this.retained.set(k, cells = new Map());
    cells.set(index(p.x, p.y, p.z), cell);
  }

  /** Ô sửa của chunk cũ: bỏ ô trong vùng thành phố, thêm khối chứa còn đồ. */
  merge(old: SavedChunk, edits: Map<number, number>): void {
    const x0 = old.cx * 16, z0 = old.cz * 16;
    const near = this.cities.near(x0 - PAD, z0 - PAD, x0 + 15 + PAD, z0 + 15 + PAD).flatMap(c => c.boxes);
    const legacy = this.cities.legacyZones(x0, z0, x0 + 15, z0 + 15);
    for (let i = 0; i + 1 < old.edits.length; i += 2) {
      const n = old.edits[i]!, x = x0 + (n & 15), y = n >> 8, z = z0 + ((n >> 4) & 15);
      if (near.some(b => insideCityBox(b, x, y, z, PAD)) || legacy.some(b => insideCityBox(b, x, y, z))) continue;
      edits.set(n, old.edits[i + 1]!);
    }
    for (const [i, cell] of this.retained.get(chunkKey(old.cx, old.cz)) ?? []) edits.set(i, cell);
  }

  finish(w: ServerWorld, entities: SavedEntities): void {
    for (const [k, list] of this.retained) {
      if (this.snapshots.has(k)) continue;
      const cx = Math.floor(k / 0x10000) - 0x8000, cz = k % 0x10000 - 0x8000;
      for (const [i, cell] of list) w.preserveFixture(cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15), cellId(cell), cell >> 16);
    }
    const cell: CellReader = (x, y, z) => w.cellLoading(x, y, z);
    const solid = (p: Point): boolean => !!BLOCKS[cellId(cell(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)))]?.solid;
    entities.blocks = entities.blocks.filter(e => !this.zone(e) || this.retained.get(key(e.x, e.z))?.has(index(e.x, e.y, e.z)));
    for (const item of entities.items) {
      if (!this.zone(item) || !solid(item)) continue;
      do { item.y = Math.floor(item.y) + 1; } while (solid(item) && item.y < CHUNK_HEIGHT - 1);
    }
    entities.mobs = entities.mobs?.filter(m => {
      if (!this.zone(m)) return true;
      if (m.key === "shulker") return false;
      if (!solid(m) && !solid({ ...m, y: m.y + 1 })) return true;
      do { m.y = Math.floor(m.y) + 1; } while ((solid(m) || solid({ ...m, y: m.y + 1 })) && m.y < CHUNK_HEIGHT - 2);
      return true;
    });
    entities.structMobs = entities.structMobs?.filter(s => {
      const m = /^end_city:(-?\d+),(-?\d+),(-?\d+)$/.exec(s);
      return !m || !this.zone({ x: +m[1]!, y: +m[2]!, z: +m[3]! });
    });
    entities.endCityLayout = CITY.LAYOUT_VERSION;
  }
}

/** Người chơi lưu ở Cõi Hư Không mà vị trí nằm trong khối của thành phố mới: đẩy lên ô trống gần nhất phía trên. */
export function unburyEndPlayer(w: ServerWorld, p: Point): void {
  const cell: CellReader = (x, y, z) => w.cellLoading(x, y, z), half = PLAYER.WIDTH / 2;
  const blocked = (y: number) => boxBlocked(cell, [p.x - half, y, p.z - half, p.x + half, y + PLAYER.HEIGHT, p.z + half]);
  if (!blocked(p.y)) return;
  for (let y = Math.floor(p.y) + 1; y < CHUNK_HEIGHT - 2; y++) if (!blocked(y)) { p.y = y; return; }
}
