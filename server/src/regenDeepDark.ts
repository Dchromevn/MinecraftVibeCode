import {
  ANCIENT_CITY, B, BLOCKS, CHUNK_HEIGHT, ChunkGenerator, DEEP_DARK, PLAYER, TerrainSampler,
  ancientCitiesOf, blockIndex, boxBlocked, cellId, chestPartner, chunkKey, deepDarkAt, deepDarkCeiling, insideAncientBox, isContainerBlock, type CellReader, type ChunkData,
} from "../../shared/src/index.js";
import type { SavedChunk, SavedEntities } from "./storage.js";
import type { ServerWorld } from "./serverWorld.js";

type Point = { x: number; y: number; z: number };
const key = (x: number, z: number) => chunkKey(x >> 4, z >> 4);
const index = (x: number, y: number, z: number) => blockIndex(x & 15, y, z & 15);

/** Giữ nguyên mọi ô ngoài Vùng Tối Sâu trong bản lưu, và giữ kho có đồ ở bên trong. */
export class DeepDarkRegeneration {
  private readonly terrain: TerrainSampler;
  private readonly snapshots: Map<number, ChunkData>;
  private readonly saved: Set<number>;
  private readonly versions: Map<number, number>;
  private readonly retained = new Map<number, Map<number, number>>();
  private generator?: ChunkGenerator;

  constructor(private readonly seed: number, chunks: readonly SavedChunk[], entities: SavedEntities, private readonly previous?: number) {
    this.terrain = new TerrainSampler(seed);
    this.snapshots = new Map(chunks.map(c => [chunkKey(c.cx, c.cz), c]));
    this.saved = new Set(this.snapshots.keys());
    this.versions = new Map(chunks.map(c => [chunkKey(c.cx, c.cz), c.worldgen]));
    for (const e of entities.blocks) {
      if (!e.slots.some(Boolean) || !this.changedAt(e)) continue;
      const previous = this.read(e.x, e.y, e.z, false);
      const cell = previous ?? (e.kind === "chest" ? B.CHEST : e.kind === "furnace" ? B.FURNACE : B.BREWING_STAND);
      if (!isContainerBlock(cellId(cell))) continue;
      this.retain(e, cell);
      const p = chestPartner(cell, e.x, e.y, e.z);
      const other = p && this.read(p.x, p.y, p.z, false);
      if (p && other != null && cellId(other) === B.CHEST) this.retain(p, other);
    }
  }

  private changedAt(p: Point): boolean {
    const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z);
    const v = this.versions.get(key(x, z)) ?? this.previous ?? ANCIENT_CITY.WORLDGEN_VERSION;
    return v < DEEP_DARK.WORLDGEN_VERSION && deepDarkAt(this.terrain, x, y, z) || v < ANCIENT_CITY.WORLDGEN_VERSION && nearCity(this.terrain, x, y, z);
  }

  private retain(p: Point, cell: number): void {
    const k = key(p.x, p.z);
    let cells = this.retained.get(k);
    if (!cells) this.retained.set(k, cells = new Map());
    cells.set(index(p.x, p.y, p.z), cell);
  }

  private read(x: number, y: number, z: number, generate: boolean): number | undefined {
    if (y >= CHUNK_HEIGHT) return B.AIR;
    if (y < 0) return B.BEDROCK;
    const k = key(x, z);
    let chunk = this.snapshots.get(k);
    if (!chunk && generate) {
      chunk = (this.generator ??= new ChunkGenerator(this.seed)).generate(x >> 4, z >> 4);
      this.snapshots.set(k, chunk);
    }
    const i = index(x, y, z);
    return this.retained.get(k)?.get(i) ?? (chunk && (chunk.data[i]! | (chunk.meta[i]! << 16)));
  }

  merge(old: SavedChunk, base: ChunkData, edits: Map<number, number>): void {
    const k = chunkKey(old.cx, old.cz), kept = this.retained.get(k);
    const x0 = old.cx * 16, z0 = old.cz * 16;
    const ceiling = old.worldgen < DEEP_DARK.WORLDGEN_VERSION ? Array.from({ length: 256 }, (_, i) =>
      Math.min(DEEP_DARK.REGEN_MAX_Y, deepDarkCeiling(this.terrain, x0 + (i & 15), z0 + (i >> 4)))) : null;
    const pad = ANCIENT_CITY.MARGIN, cityCells = new Uint8Array(old.data.length);
    for (const city of ancientCitiesOf(this.terrain).near(x0, z0, x0 + 15, z0 + 15, pad)) for (const b of city.boxes) {
      for (let y = Math.max(1, b.y0 - pad); y <= Math.min(CHUNK_HEIGHT - 1, b.y1 + pad); y++)
        for (let z = Math.max(z0, b.z0 - pad); z <= Math.min(z0 + 15, b.z1 + pad); z++) {
          const from = Math.max(x0, b.x0 - pad), to = Math.min(x0 + 15, b.x1 + pad);
          if (from <= to) cityCells.fill(1, index(from, y, z), index(to, y, z) + 1);
        }
    }
    for (let i = 0; i < old.data.length; i++) {
      const y = i >> 8;
      if ((cityCells[i] || ceiling && y >= DEEP_DARK.MIN_Y && y <= ceiling[i & 255]!) && !kept?.has(i)) continue;
      const id = old.data[i]!, meta = old.meta[i]!;
      if (id === base.data[i] && meta === base.meta[i]) continue;
      edits.set(i, id | (meta << 16));
      base.data[i] = id;
      base.meta[i] = meta;
    }
    this.snapshots.set(k, base);
  }

  finish(w: ServerWorld, entities: SavedEntities): void {
    for (const [k, list] of this.retained) {
      if (this.saved.has(k)) continue;
      const cx = Math.floor(k / 0x10000) - 0x8000, cz = k % 0x10000 - 0x8000;
      for (const [i, cell] of list) w.preserveFixture(cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15), cellId(cell), cell >> 16);
    }
    const cell: CellReader = (x, y, z) => this.read(x, y, z, true)!;
    const solid = (p: Point): boolean => !!BLOCKS[cellId(cell(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)))]?.solid;
    entities.blocks = entities.blocks.filter(e => !this.changedAt(e) || this.retained.get(key(e.x, e.z))?.has(index(e.x, e.y, e.z)));
    for (const item of entities.items) {
      if (!this.changedAt(item) || !solid(item)) continue;
      do { item.y = Math.floor(item.y) + 1; } while (solid(item));
    }
    entities.mobs = entities.mobs?.filter(m => {
      if (!this.changedAt(m) || (!solid(m) && !solid({ ...m, y: m.y + 1 }))) return true;
      if (!m.owner && !m.saddled && !m.chest?.some(Boolean) && !m.held && !m.bag && !m.horseArmor) return false;
      do { m.y = Math.floor(m.y) + 1; } while (solid(m) || solid({ ...m, y: m.y + 1 }));
      return true;
    });
  }
}

export function worldNeedsDeepDark(previous: number | undefined, chunks: readonly SavedChunk[]): boolean {
  return (previous !== undefined && previous < ANCIENT_CITY.WORLDGEN_VERSION) || chunks.some(c => c.worldgen < ANCIENT_CITY.WORLDGEN_VERSION);
}

function nearCity(s: TerrainSampler, x: number, y: number, z: number): boolean {
  const pad = ANCIENT_CITY.MARGIN;
  return ancientCitiesOf(s).near(x, z, x, z, pad).some(a => a.boxes.some(b => insideAncientBox(b, x, y, z, pad)));
}

/** Nạp vị trí cũ đã nằm trong đá sau tái sinh: thử các ô phía trên, rồi về điểm hồi sinh. */
export function unburyPlayer(w: ServerWorld, s: TerrainSampler, p: Point, spawn: Point): void {
  if (!deepDarkAt(s, p.x, Math.floor(p.y), p.z) && !nearCity(s, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) return;
  const cell: CellReader = (x, y, z) => w.cellLoading(x, y, z);
  const half = PLAYER.WIDTH / 2;
  const blocked = (y: number) => boxBlocked(cell, [p.x - half, y, p.z - half, p.x + half, y + PLAYER.HEIGHT, p.z + half]);
  if (!blocked(p.y)) return;
  for (let y = Math.floor(p.y) + 1; y < CHUNK_HEIGHT - 2; y++) {
    if (!blocked(y) && !BLOCKS[cellId(cell(Math.floor(p.x), y, Math.floor(p.z)))]?.liquid) {
      p.y = y;
      return;
    }
  }
  Object.assign(p, spawn);
}
