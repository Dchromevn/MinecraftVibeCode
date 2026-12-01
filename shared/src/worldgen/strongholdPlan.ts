// Pháo đài (stronghold, Giai đoạn 11a) — lập kế hoạch đúng theo Minecraft StrongholdPieces / StrongholdStructure (đọc bytecode
// trong client.jar): mảnh đầu là cầu thang xoắn ở y 64 (quay ngẫu nhiên) ép ra ngã năm; mỗi lối mở nối một mảnh chọn theo trọng số
// (giới hạn số lần, không lặp liền cùng loại, thư viện từ lớp 5, phòng cổng từ lớp 6), tối đa 50 lớp, cách mảnh đầu ≤ 112 block,
// không chồng mảnh khác, đáy > 10; hết mảnh thì đặt hành lang lấp; không có phòng cổng thì làm lại; cuối cùng dời cả pháo đài xuống
// dưới mực nước biển. Số ngẫu nhiên theo seed + chunk nên chunk nào tính cũng ra như nhau (nhớ đệm từng pháo đài).
import { WORLD } from "../constants.js";
import { STRONGHOLD, STRONGHOLD_WEIGHTS } from "../strongholdConstants.js";
import { hashInts, mulberry32, randInt, type Rng } from "../rng.js";
import type { FBox, FDir } from "./fortressPlan.js";
import { fortWorld } from "./fortressPaint.js";
import { biasedChunk, ringSpots, type RingSpot } from "./strongholdRings.js";
import type { TerrainSampler } from "./terrainSampler.js";

export type SKind =
  | "Start" | "Straight" | "PrisonHall" | "LeftTurn" | "RightTurn" | "RoomCrossing" | "StraightStairsDown" | "StairsDown"
  | "FiveCrossing" | "ChestCorridor" | "Library" | "PortalRoom" | "FillerCorridor";
/** Mảnh: door = cửa lối vào (0 lối trống, 1 cửa gỗ, 2 song sắt, 3 cửa sắt); a = tùy loại (hành lang thẳng: bit 0 lối trái, bit 1 lối
 *  phải; ngã năm: bit 0 trái thấp, 1 trái cao, 2 phải thấp, 3 phải cao; phòng lớn: kiểu 0–4; thư viện: 1 = 2 tầng; hành lang lấp: số bước). */
export interface SPiece { kind: SKind; box: FBox; dir: FDir; depth: number; door: number; a: number }
export interface Stronghold {
  i: number; cx: number; cz: number; // thứ tự trong 128 cái, chunk đặt (cầu thang khởi đầu ở ô (4, 4) của chunk)
  seed: number; pieces: SPiece[]; box: FBox;
  chests: [number, number, number, string][]; // ô rương + bảng đồ
  portal: [number, number, number]; // ô giữa 3 × 3 lòng cổng (thế giới)
}

/** [lệch x, lệch y, lệch z, rộng, cao, sâu] (BoundingBox.orientBox của createPiece). */
const SIZE: Partial<Record<SKind, readonly [number, number, number, number, number, number]>> = {
  Straight: [-1, -1, 0, 5, 5, 7], ChestCorridor: [-1, -1, 0, 5, 5, 7], PrisonHall: [-1, -1, 0, 9, 5, 11],
  LeftTurn: [-1, -1, 0, 5, 5, 5], RightTurn: [-1, -1, 0, 5, 5, 5], RoomCrossing: [-4, -1, 0, 11, 7, 11],
  StraightStairsDown: [-1, -7, 0, 5, 11, 8], StairsDown: [-1, -7, 0, 5, 11, 5], FiveCrossing: [-4, -3, 0, 10, 9, 11],
  Library: [-4, -1, 0, 14, 11, 15], PortalRoom: [-4, -1, 0, 11, 8, 16],
};
const LIB_SMALL = [-4, -1, 0, 14, 6, 15] as const;

/** Hướng Minecraft Direction: 0 Bắc, 1 Nam, 2 Tây, 3 Đông. */
function orient(x: number, y: number, z: number, s: readonly number[], d: FDir): FBox {
  const [ox, oy, oz, w, h, dd] = s as [number, number, number, number, number, number];
  if (d === 1) return { x0: x + ox, y0: y + oy, z0: z + oz, x1: x + w - 1 + ox, y1: y + h - 1 + oy, z1: z + dd - 1 + oz };
  if (d === 2) return { x0: x - dd + 1 + oz, y0: y + oy, z0: z + ox, x1: x + oz, y1: y + h - 1 + oy, z1: z + w - 1 + ox };
  if (d === 3) return { x0: x + oz, y0: y + oy, z0: z + ox, x1: x + dd - 1 + oz, y1: y + h - 1 + oy, z1: z + w - 1 + ox };
  return { x0: x + ox, y0: y + oy, z0: z - dd + 1 + oz, x1: x + w - 1 + ox, y1: y + h - 1 + oy, z1: z + oz };
}
const overlap = (a: FBox, b: FBox): boolean => a.x1 >= b.x0 && a.x0 <= b.x1 && a.y1 >= b.y0 && a.y0 <= b.y1 && a.z1 >= b.z0 && a.z0 <= b.z1;
/** randomSmallDoor: nextInt(5) → 0, 1 lối trống; 2 cửa gỗ; 3 song sắt; 4 cửa sắt. */
const smallDoor = (rng: Rng): number => [0, 0, 1, 2, 3][randInt(rng, 0, 4)]!;

interface Weight { kind: SKind; w: number; max: number; min: number; placed: number }

/** Một lần dựng (StrongholdStructure.generatePieces); null nếu không có phòng cổng. */
function attempt(sx: number, sz: number, rng: Rng): SPiece[] | null {
  const pieces: SPiece[] = [], pending: SPiece[] = [];
  const list: Weight[] = STRONGHOLD_WEIGHTS.map(([kind, w, max, min]) => ({ kind: kind as SKind, w, max, min, placed: 0 }));
  let previous: Weight | null = null, imposed: SKind | null = null, portal = false;
  const dir = ([0, 3, 1, 2] as const)[randInt(rng, 0, 3)]!; // getRandomHorizontalDirection: Bắc, Đông, Nam, Tây
  const start: SPiece = { kind: "Start", dir, depth: 0, door: 0, a: 0,
    box: { x0: sx, y0: STRONGHOLD.START_Y, z0: sz, x1: sx + 4, y1: STRONGHOLD.START_Y + 10, z1: sz + 4 } };
  pieces.push(start);
  const hit = (b: FBox): SPiece | undefined => pieces.find((p) => overlap(p.box, b));

  const create = (k: SKind, x: number, y: number, z: number, d: FDir, depth: number): SPiece | null => {
    let box = orient(x, y, z, SIZE[k]!, d);
    if (k === "Library" && (box.y0 <= STRONGHOLD.MIN_Y || hit(box))) box = orient(x, y, z, LIB_SMALL, d); // không đủ chỗ: thư viện 1 tầng
    if (box.y0 <= STRONGHOLD.MIN_Y || hit(box)) return null;
    const p: SPiece = { kind: k, box, dir: d, depth, door: k === "PortalRoom" ? 2 : smallDoor(rng), a: 0 };
    if (k === "Straight") p.a = (randInt(rng, 0, 1) === 0 ? 1 : 0) | (randInt(rng, 0, 1) === 0 ? 2 : 0);
    else if (k === "RoomCrossing") p.a = randInt(rng, 0, 4);
    else if (k === "FiveCrossing") p.a = (rng() < 0.5 ? 1 : 0) | (rng() < 0.5 ? 2 : 0) | (rng() < 0.5 ? 4 : 0) | (randInt(rng, 0, 2) > 0 ? 8 : 0);
    else if (k === "Library") p.a = box.y1 - box.y0 + 1 > 6 ? 1 : 0;
    return p;
  };
  /** FillerCorridor.findPieceBox: lối mở sát mảnh khác cùng độ cao thì nối bằng hành lang lấp tới chạm mảnh đó. */
  const filler = (x: number, y: number, z: number, d: FDir, depth: number): SPiece | null => {
    const c = hit(orient(x, y, z, [-1, -1, 0, 5, 5, 4], d));
    if (!c || c.box.y0 !== y - 1) return null;
    for (let n = 2; n >= 1; n--) {
      if (overlap(c.box, orient(x, y, z, [-1, -1, 0, 5, 5, n], d))) continue;
      const box = orient(x, y, z, [-1, -1, 0, 5, 5, n + 1], d);
      return box.y0 > 1 ? { kind: "FillerCorridor", box, dir: d, depth, door: 0, a: d <= 1 ? box.z1 - box.z0 + 1 : box.x1 - box.x0 + 1 } : null;
    }
    return null;
  };
  /** generatePieceFromSmallDoor. */
  const pick = (x: number, y: number, z: number, d: FDir, depth: number): SPiece | null => {
    if (!list.some((w) => w.max > 0 && w.placed < w.max)) return null;
    const total = list.reduce((s, w) => s + w.w, 0);
    if (imposed) {
      const p = create(imposed, x, y, z, d, depth);
      imposed = null;
      if (p) return p;
    }
    for (let tries = 0; tries < 5; tries++) {
      let r = randInt(rng, 0, total - 1);
      for (const w of list) {
        if ((r -= w.w) >= 0) continue;
        if ((w.max > 0 && w.placed >= w.max) || depth < w.min || w === previous) break;
        const p = create(w.kind, x, y, z, d, depth);
        if (!p) continue; // Minecraft: thử tiếp các loại sau trong danh sách
        w.placed++;
        previous = w;
        if (w.max > 0 && w.placed >= w.max) list.splice(list.indexOf(w), 1);
        return p;
      }
    }
    return filler(x, y, z, d, depth);
  };
  const add = (x: number, y: number, z: number, d: FDir, depth: number): void => {
    if (depth > STRONGHOLD.MAX_DEPTH || Math.abs(x - sx) > STRONGHOLD.MAX_DIST || Math.abs(z - sz) > STRONGHOLD.MAX_DIST) return;
    const p = pick(x, y, z, d, depth + 1);
    if (p) pieces.push(p), pending.push(p);
  };
  const fwd = (p: SPiece, a: number, b: number): void => {
    const B = p.box;
    if (p.dir === 0) add(B.x0 + a, B.y0 + b, B.z0 - 1, 0, p.depth);
    else if (p.dir === 1) add(B.x0 + a, B.y0 + b, B.z1 + 1, 1, p.depth);
    else if (p.dir === 2) add(B.x0 - 1, B.y0 + b, B.z0 + a, 2, p.depth);
    else add(B.x1 + 1, B.y0 + b, B.z0 + a, 3, p.depth);
  };
  const left = (p: SPiece, b: number, a: number): void => {
    const B = p.box;
    if (p.dir <= 1) add(B.x0 - 1, B.y0 + b, B.z0 + a, 2, p.depth);
    else add(B.x0 + a, B.y0 + b, B.z0 - 1, 0, p.depth);
  };
  const right = (p: SPiece, b: number, a: number): void => {
    const B = p.box;
    if (p.dir <= 1) add(B.x1 + 1, B.y0 + b, B.z0 + a, 3, p.depth);
    else add(B.x0 + a, B.y0 + b, B.z1 + 1, 1, p.depth);
  };
  const children = (p: SPiece): void => {
    const ne = p.dir === 0 || p.dir === 3;
    switch (p.kind) {
      case "Start": imposed = "FiveCrossing"; return fwd(p, 1, 1);
      case "StairsDown": case "StraightStairsDown": case "ChestCorridor": case "PrisonHall": return fwd(p, 1, 1);
      case "Straight":
        fwd(p, 1, 1);
        if (p.a & 1) left(p, 1, 2);
        if (p.a & 2) right(p, 1, 2);
        return;
      case "LeftTurn": return ne ? left(p, 1, 1) : right(p, 1, 1);
      case "RightTurn": return ne ? right(p, 1, 1) : left(p, 1, 1);
      case "RoomCrossing": fwd(p, 4, 1); left(p, 1, 4); return right(p, 1, 4);
      case "FiveCrossing": {
        const wn = p.dir === 2 || p.dir === 0, i = wn ? 5 : 3, j = wn ? 3 : 5;
        fwd(p, 5, 1);
        if (p.a & 1) left(p, i, 1);
        if (p.a & 2) left(p, j, 7);
        if (p.a & 4) right(p, i, 1);
        if (p.a & 8) right(p, j, 7);
        return;
      }
      case "PortalRoom": portal = true; return;
      default: return;
    }
  };
  children(start);
  while (pending.length) children(pending.splice(randInt(rng, 0, pending.length - 1), 1)[0]!);
  return portal ? pieces : null;
}

const unionBox = (pieces: readonly SPiece[]): FBox => {
  const b = { ...pieces[0]!.box };
  for (const p of pieces) {
    b.x0 = Math.min(b.x0, p.box.x0); b.y0 = Math.min(b.y0, p.box.y0); b.z0 = Math.min(b.z0, p.box.z0);
    b.x1 = Math.max(b.x1, p.box.x1); b.y1 = Math.max(b.y1, p.box.y1); b.z1 = Math.max(b.z1, p.box.z1);
  }
  return b;
};

/** Dựng pháo đài thứ i ở chunk (cx, cz): thử lại tới khi có phòng cổng, rồi dời xuống dưới mực nước biển (moveBelowSeaLevel). */
export function planStronghold(seed: number, i: number, cx: number, cz: number): Stronghold | null {
  for (let t = 0; t < STRONGHOLD.MAX_TRIES; t++) {
    const sseed = hashInts(seed, cx, cz, t, STRONGHOLD.SALT), rng = mulberry32(sseed), pieces = attempt(cx * 16 + 2, cz * 16 + 2, rng);
    if (!pieces) continue;
    let box = unionBox(pieces);
    const top = WORLD.SEA_LEVEL - STRONGHOLD.SEA_OFFSET, span = box.y1 - box.y0 + 1;
    let y = span + 1;
    if (y < top) y += randInt(rng, 0, top - y - 1);
    const dy = y - box.y1;
    for (const p of pieces) p.box = { ...p.box, y0: p.box.y0 + dy, y1: p.box.y1 + dy };
    box = unionBox(pieces);
    const chests: Stronghold["chests"] = [];
    const chest = (p: SPiece, x: number, yy: number, z: number, key: string): void => void chests.push([...fortWorld(p, x, yy, z), key]);
    let portal: [number, number, number] = [0, 0, 0];
    for (const p of pieces) {
      if (p.kind === "ChestCorridor") chest(p, 3, 2, 3, "stronghold_corridor");
      else if (p.kind === "RoomCrossing" && p.a === 2) chest(p, 3, 4, 8, "stronghold_crossing");
      else if (p.kind === "Library") {
        chest(p, 3, 3, 5, "stronghold_library");
        if (p.a & 1) chest(p, 12, 8, 1, "stronghold_library");
      } else if (p.kind === "PortalRoom") portal = fortWorld(p, 5, 3, 10);
    }
    return { i, cx, cz, seed: sseed, pieces, box, chests, portal };
  }
  return null;
}

/** 128 pháo đài của một thế giới (theo seed thế giới chính): tìm theo vùng, rương, gần nhất. Nhớ đệm chỗ đặt + kế hoạch. */
export class StrongholdLocator {
  private readonly spots: RingSpot[];
  private readonly chunks = new Map<number, { cx: number; cz: number }>();
  private readonly plans = new Map<number, Stronghold | null>();
  constructor(private readonly seed: number, private readonly sampler: TerrainSampler) {
    this.spots = ringSpots(seed);
  }

  /** Chunk đặt pháo đài thứ i (đã dời theo biome). */
  chunkOf(i: number): { cx: number; cz: number } {
    let c = this.chunks.get(i);
    if (!c) this.chunks.set(i, (c = biasedChunk(this.sampler, this.spots[i]!)));
    return c;
  }

  at(i: number): Stronghold | null {
    if (!this.plans.has(i)) {
      const c = this.chunkOf(i);
      this.plans.set(i, planStronghold(this.seed, i, c.cx, c.cz));
    }
    return this.plans.get(i)!;
  }

  /** Mọi pháo đài có thể chạm vùng [x0..x1] × [z0..z1]. */
  near(x0: number, z0: number, x1: number, z1: number): Stronghold[] {
    const out: Stronghold[] = [], R = STRONGHOLD.REACH, far = R + STRONGHOLD.BIAS_RADIUS + 32;
    const gap = (x: number, z: number): number => Math.max(x0 - x, 0, x - x1) + Math.max(z0 - z, 0, z - z1);
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]!;
      if (Math.max(Math.abs(Math.max(x0, Math.min(x1, s.cx * 16)) - s.cx * 16), Math.abs(Math.max(z0, Math.min(z1, s.cz * 16)) - s.cz * 16)) > far) continue;
      const c = this.chunkOf(i);
      if (gap(c.cx * 16, c.cz * 16) > 2 * R) continue;
      const h = this.at(i);
      if (h && h.box.x1 >= x0 && h.box.x0 <= x1 && h.box.z1 >= z0 && h.box.z0 <= z1) out.push(h);
    }
    return out;
  }

  /** Bảng đồ của rương pháo đài ở đúng ô này (null nếu không phải). */
  chestAt(x: number, y: number, z: number): string | null {
    for (const h of this.near(x, z, x, z)) for (const c of h.chests) if (c[0] === x && c[1] === y && c[2] === z) return c[3];
    return null;
  }

  /** Mảnh pháo đài chứa ô (x, y, z), nếu có. */
  pieceAt(x: number, y: number, z: number): SPiece | null {
    for (const h of this.near(x, z, x, z))
      for (const p of h.pieces) if (x >= p.box.x0 && x <= p.box.x1 && y >= p.box.y0 && y <= p.box.y1 && z >= p.box.z0 && z <= p.box.z1) return p;
    return null;
  }

  /** Pháo đài gần (x, z) nhất: góc (0, 0) của chunk chứa cầu thang khởi đầu (mắt ender, /locate nhắm chỗ này). */
  nearest(x: number, z: number): { x: number; z: number; i: number } | null {
    let best: { x: number; z: number; i: number } | null = null, bd = Infinity;
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]!;
      if (Math.hypot(s.cx * 16 - x, s.cz * 16 - z) - STRONGHOLD.BIAS_RADIUS - 16 > bd) continue; // dời ≤ 112 block: không thể gần hơn
      const c = this.chunkOf(i), d = Math.hypot(c.cx * 16 - x, c.cz * 16 - z);
      if (d < bd) [bd, best] = [d, { x: c.cx * 16, z: c.cz * 16, i }];
    }
    return best;
  }
}
