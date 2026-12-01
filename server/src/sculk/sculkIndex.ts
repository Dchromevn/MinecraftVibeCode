import { B, cellId, chunkKey, type Chunk } from "../../../shared/src/index.js";

export interface SculkPoint { x: number; y: number; z: number }
export interface SculkBlock extends SculkPoint { id: number; key: string }
export const sculkKey = ({ x, y, z }: SculkPoint): string => `${x},${y},${z}`;
export const distance = (a: SculkPoint, b: SculkPoint): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const center = (p: SculkPoint): SculkPoint => ({ x: p.x + 0.5, y: p.y + 0.5, z: p.z + 0.5 });
export const tuple = (p: SculkPoint): [number, number, number] => [p.x, p.y, p.z];
const watched = (id: number): boolean => id === B.SCULK_SENSOR || id === B.SCULK_SHRIEKER || id === B.SCULK_CATALYST;

export class SculkIndex {
  private readonly chunks = new Map<number, Map<string, SculkBlock>>();

  change(p: SculkPoint, before: number, after: number): void {
    const old = cellId(before), id = cellId(after);
    if (old === id || (!watched(old) && !watched(id))) return;
    const k = chunkKey(p.x >> 4, p.z >> 4), tag = sculkKey(p);
    let list = this.chunks.get(k);
    if (watched(id)) {
      if (!list) this.chunks.set(k, list = new Map());
      list.set(tag, { ...p, id, key: tag });
    } else if (list) {
      list.delete(tag);
      if (!list.size) this.chunks.delete(k);
    }
  }

  load(chunk: Chunk): SculkBlock[] {
    this.unload(chunk.cx, chunk.cz);
    for (let i = 0; i < chunk.data.length; i++) {
      const id = chunk.data[i]!;
      if (!watched(id)) continue;
      this.change({ x: (chunk.cx << 4) + (i & 15), y: i >> 8, z: (chunk.cz << 4) + ((i >> 4) & 15) }, B.AIR, id);
    }
    return [...(this.chunks.get(chunkKey(chunk.cx, chunk.cz))?.values() ?? [])];
  }

  unload(cx: number, cz: number): void {
    this.chunks.delete(chunkKey(cx, cz));
  }

  *near(p: SculkPoint, radius: number, id?: number): Iterable<SculkBlock> {
    for (let cx = Math.floor((p.x - radius) / 16); cx <= Math.floor((p.x + radius) / 16); cx++)
      for (let cz = Math.floor((p.z - radius) / 16); cz <= Math.floor((p.z + radius) / 16); cz++)
        for (const block of this.chunks.get(chunkKey(cx, cz))?.values() ?? [])
          if ((id === undefined || block.id === id) && distance(p, center(block)) <= radius) yield block;
  }
}
