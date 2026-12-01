// Thành phố End (11d, ghép lại theo EndCityPieces của client.jar 2026-11-27): từ danh sách mảnh → khối có dữ liệu riêng (rương, khung
// cánh, giá ủ, đầu rồng), chỗ sò canh (dấu Sentry), điểm đứng cho /locate và bản đồ, và vẽ phần thuộc chunk.
import { B } from "../blocks.js";
import { cellId, cellMeta } from "../blockMeta.js";
import { isFullSolid } from "../blockRules.js";
import { CITY, SHELL_FACES } from "../endCityConstants.js";
import type { Rng } from "../rng.js";
import { endCityPieces, type Box } from "./endCityPieces.js";
import { rotateCell, worldOf, type Piece } from "./structPaint.js";

type Point = [number, number, number];
type Cell = [number, number, number, number, number?];
export type Put = (x: number, y: number, z: number, id: number, meta?: number) => void;
export interface CityPlan {
  /** Gốc mẫu base_floor của nhà đầu (y = mặt đá thấp nhất trong 4 góc như jar). */
  x: number; y: number; z: number;
  rot: number;
  /** Chỗ đứng trong nhà đầu: tọa độ /locate end_city và nhãn bản đồ. */
  entry: Point;
  parts: Piece[];
  boxes: Box[];
  box: Box;
  fixtures: Cell[];
  guards: [number, number, number, number][];
  hasShip: boolean;
  shipEntry?: Point;
}

const FIXTURES = new Set<number>([B.CHEST, B.ENDER_CHEST, B.WING_DISPLAY, B.BREWING_STAND, B.DRAGON_MASK]);

/** Dựng kế hoạch thành phố có gốc (x, y, z), xoay rot; ground: ô đá End của địa hình. null nếu thiếu mẫu jar. */
export function cityLayout(x: number, y: number, z: number, rot: number, rng: Rng,
  ground: (x: number, y: number, z: number) => boolean = () => false): CityPlan | null {
  const pieces = endCityPieces([x, y, z], rot, rng);
  if (!pieces) return null;
  const parts: Piece[] = pieces.map(p => ({ t: p.t, rot: p.rot, x: p.box.x0, y: p.box.y0, z: p.box.z0, air: p.overwrite }));
  const boxes = pieces.map(p => p.box);
  const box: Box = boxes.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), z0: Math.min(a.z0, b.z0),
    x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), z1: Math.max(a.z1, b.z1) }));

  // Ô cuối cùng của công trình (mảnh sau đè mảnh trước; mảnh không ghi đè bỏ qua ô không khí của mẫu).
  const key = (wx: number, wy: number, wz: number): number => ((wx - x + 1024) * 2048 + (wz - z + 1024)) * 256 + wy;
  const final = new Map<number, number>();
  for (const p of parts) eachCell(p, (wx, wy, wz, cell) => { if (cell || p.air) final.set(key(wx, wy, wz), rotateCell(cell, p.rot)); });
  const at = (wx: number, wy: number, wz: number): number => {
    const c = final.get(key(wx, wy, wz));
    return c !== undefined ? cellId(c) : ground(wx, wy, wz) ? B.END_STONE : B.AIR;
  };

  const fixtures: Cell[] = [], seen = new Set<number>();
  for (const p of parts) eachCell(p, (wx, wy, wz, cell) => {
    const id = cellId(cell), k = key(wx, wy, wz);
    if (!FIXTURES.has(id) || seen.has(k) || at(wx, wy, wz) !== id) return;
    seen.add(k);
    fixtures.push([wx, wy, wz, id, cellMeta(final.get(k)!)]);
  });

  const guards: CityPlan["guards"] = [];
  for (const p of parts) for (const [mx, my, mz, kind] of p.t.mobs ?? []) {
    if (kind !== "shulker") continue;
    const [wx, wy, wz] = worldOf(p, mx, my, mz);
    for (const [a, b, c] of [[0, 0, 0], ...SHELL_FACES]) {
      const gx = wx + a!, gy = wy + b!, gz = wz + c!;
      if (at(gx, gy, gz) !== B.AIR || guards.some(([i, j, k]) => i === gx && j === gy && k === gz)) continue;
      const face = SHELL_FACES.findIndex(([dx, dy, dz]) => isFullSolid(at(gx + dx, gy + dy, gz + dz)) && at(gx - dx, gy - dy, gz - dz) === B.AIR);
      if (face < 0) continue;
      guards.push([gx, gy, gz, face]);
      break;
    }
  }

  /** Ô đứng được (nền đặc, hai ô trống) trong hộp b, gần điểm muốn nhất. */
  const standIn = (b: Box, want: Point): Point | undefined => {
    let best: Point | undefined, score = Infinity;
    for (let wy = b.y0 + 1; wy < b.y1; wy++) for (let wx = b.x0; wx <= b.x1; wx++) for (let wz = b.z0; wz <= b.z1; wz++) {
      if (!final.has(key(wx, wy, wz)) || at(wx, wy, wz) !== B.AIR || at(wx, wy + 1, wz) !== B.AIR || !isFullSolid(at(wx, wy - 1, wz))) continue;
      const s = Math.hypot(wx - want[0], 2 * (wy - want[1]), wz - want[2]);
      if (s < score) { score = s; best = [wx, wy, wz]; }
    }
    return best;
  };
  const home = boxes[0]!;
  const entry = standIn(home, [(home.x0 + home.x1) >> 1, y + 1, (home.z0 + home.z1) >> 1]) ?? [x, y + 1, z];
  const shipAt = pieces.findIndex(p => p.name === "ship");
  const ship = shipAt >= 0 ? parts[shipAt]! : undefined;
  const shipEntry = ship ? standIn(boxes[shipAt]!, worldOf(ship, 6, 10, 24)) : undefined;
  return { x, y, z, rot, entry, parts, boxes, box, fixtures, guards, hasShip: !!ship, ...(shipEntry ? { shipEntry } : {}) };
}

function eachCell(p: Piece, f: (x: number, y: number, z: number, cell: number) => void): void {
  const c = p.t.cells;
  for (let i = 0; i < c.length; i += 4) {
    const [wx, wy, wz] = worldOf(p, c[i]!, c[i + 1]!, c[i + 2]!);
    f(wx, wy, wz, p.t.pal[c[i + 3]!]!);
  }
}

/** Vẽ phần thành phố thuộc chunk có góc (x0, z0). */
export function paintCity(city: CityPlan, put: Put, x0: number, z0: number): void {
  for (const [i, p] of city.parts.entries()) {
    const b = city.boxes[i]!;
    if (b.x1 < x0 || b.x0 > x0 + 15 || b.z1 < z0 || b.z0 > z0 + 15) continue;
    eachCell(p, (wx, wy, wz, cell) => {
      if ((!cell && !p.air) || wy > CITY.MAX_Y) return;
      const o = rotateCell(cell, p.rot);
      put(wx, wy, wz, cellId(o), cellMeta(o));
    });
  }
}
