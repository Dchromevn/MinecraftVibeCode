// Ô bản đồ quản trị viên phía client: xin ô từ luồng phụ (mapWorker), tô màu (biome + bóng đồi, nước theo độ sâu), giữ đệm ~600 ô.
import { MAP, TERRAIN, type CustomStructure, type MapMark, type StructureData } from "../../../shared/src/index.js";
import type { FromMapWorker, ToMapWorker } from "../workers/mapWorker.js";

/** Màu nền theo mã điểm (0xRRGGBB). */
const COLORS: Record<number, number> = {
  0: 0x8db360, 1: 0x3f7f2c, 2: 0xdccf8e, 3: 0xe6eef2, 4: 0x8c8c84, 5: 0xcdbd7c, 6: 0x56703c, 7: 0x2c4a1e, // biome thế giới chính
  8: 0x2b4fa6, 9: 0x3f76e4, 10: 0x3a6cd2, // biển, sông, hồ
  16: 0x6f2a25, 17: 0x54412f, 18: 0x8e1f1f, 19: 0x1a7d84, 20: 0x4b4b54, // Vực Lửa
  32: 0xdedf9f, 33: 0xe4e6aa, 34: 0xd2d496, 35: 0xc6c88c, 36: 0xbabc82, // Cõi Hư Không
  255: 0x0b0810, // khoảng không
};
const SNOW = 0xf4f8fa;
const MAX_TILES = 600;

export interface Tile { canvas: HTMLCanvasElement; kind: Uint8Array; h: Uint8Array; marks: MapMark[] }

/** Tô ô bản đồ thành ảnh 128 × 128. */
function paint(kind: Uint8Array, h: Uint8Array, scale: number): HTMLCanvasElement {
  const N = MAP.TILE, c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d")!, img = g.createImageData(N, N), px = img.data, relief = 0.07 / Math.sqrt(scale);
  for (let i = 0; i < N * N; i++) {
    const k = kind[i]!, y = h[i]!;
    let rgb = COLORS[k] ?? 0xff00ff, f = 1;
    if (k === MAP.OCEAN || k === MAP.RIVER || k === MAP.LAKE) f = 1 - Math.min(y, 30) / 50; // nước: càng sâu càng tối
    else if (k !== MAP.VOID && k < MAP.NETHER || k >= MAP.END && k !== MAP.VOID) {
      if (k === 4 && y >= TERRAIN.SNOW_LINE_Y) rgb = SNOW; // đỉnh núi tuyết
      const base = k >= MAP.END ? 30 : 64;
      f = 0.85 + Math.max(-0.2, Math.min(0.25, (y - base) / 160));
      const n = i % N ? i - 1 : i, w = i >= N ? i - N : i; // bóng đồi: sáng sườn tây bắc
      if (kind[n] !== MAP.VOID && kind[w] !== MAP.VOID) f *= 1 + Math.max(-0.25, Math.min(0.25, (y * 2 - h[n]! - h[w]!) * relief));
    }
    px[i * 4] = Math.min(255, ((rgb >> 16) & 255) * f);
    px[i * 4 + 1] = Math.min(255, ((rgb >> 8) & 255) * f);
    px[i * 4 + 2] = Math.min(255, (rgb & 255) * f);
    px[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export class MapTiles {
  private readonly workers: { w: Worker; busy: boolean }[] = [];
  private readonly cache = new Map<string, Tile>();
  private readonly flying = new Map<number, string>();
  private nextId = 1;
  /** Số ô đang chờ vẽ (để báo trên màn hình). */
  waiting = 0;

  constructor(private readonly init: { seed: number; structures: StructureData | null; customs: { list: CustomStructure[]; cuts: number[] } }) {}

  private start(): void {
    const n = Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) - 2));
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL("../workers/mapWorker.ts", import.meta.url), { type: "module" }), slot = { w, busy: false };
      w.postMessage({ type: "init", ...this.init } satisfies ToMapWorker);
      w.onmessage = (e: MessageEvent<FromMapWorker>) => {
        slot.busy = false;
        const key = this.flying.get(e.data.id);
        this.flying.delete(e.data.id);
        if (!key || !e.data.kind.length) return;
        const scale = Number(key.split(",")[1]);
        this.cache.set(key, { canvas: paint(e.data.kind, e.data.h, scale), kind: e.data.kind, h: e.data.h, marks: e.data.marks });
        if (this.cache.size > MAX_TILES) this.cache.delete(this.cache.keys().next().value!);
      };
      w.onerror = (e) => console.error("[mapWorker]", e.message);
      this.workers.push(slot);
    }
  }

  /** Ô đã có (dùng lại thì đẩy lên cuối hàng đợi bỏ). */
  get(dim: number, scale: number, tx: number, tz: number): Tile | null {
    const key = `${dim},${scale},${tx},${tz}`, t = this.cache.get(key);
    if (t) {
      this.cache.delete(key);
      this.cache.set(key, t);
    }
    return t ?? null;
  }

  /** Các ô cần vẽ (đã xếp gần giữa màn hình trước): giao cho luồng phụ đang rảnh. */
  want(dim: number, scale: number, list: readonly [number, number][]): void {
    if (!this.workers.length) this.start();
    const busy = new Set(this.flying.values()), todo = list.filter(([tx, tz]) => !this.cache.has(`${dim},${scale},${tx},${tz}`) && !busy.has(`${dim},${scale},${tx},${tz}`));
    this.waiting = todo.length + this.flying.size;
    for (const slot of this.workers) {
      if (slot.busy) continue;
      const next = todo.shift();
      if (!next) return;
      const id = this.nextId++;
      this.flying.set(id, `${dim},${scale},${next[0]},${next[1]}`);
      slot.busy = true;
      slot.w.postMessage({ type: "tile", id, dim, scale, tx: next[0], tz: next[1] } satisfies ToMapWorker);
    }
  }
}
