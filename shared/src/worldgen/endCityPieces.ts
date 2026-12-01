// Bộ ghép Thành phố End — chép theo EndCityPieces trong client.jar (đọc bằng javap 2026-11-27): nhà → tháp → cầu → nhà / tháp lớn / tàu,
// đệ quy tới độ sâu 8, kiểm va chạm theo nhóm (genDepth) như bản gốc. Chỉ khác: số ngẫu nhiên lấy từ seed của dự án, và mảnh vượt
// trần thế giới (CITY.MAX_Y) hoặc ra ngoài tầm 8 chunk quanh gốc thì coi như va chạm (thế giới game cao 128).
import { CITY } from "../endCityConstants.js";
import { randInt, type Rng } from "../rng.js";
import { template, type StructTemplate } from "../structures.js";

type V3 = [number, number, number];
/** Mảnh theo kiểu Minecraft: gốc mẫu P, xoay theo chiều kim đồng hồ quanh P (0 NONE, 1 CW90, 2 CW180, 3 CCW90). */
export interface CityPiece { name: string; t: StructTemplate; rot: number; P: V3; overwrite: boolean; depth: number; box: Box }
export interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }

/** Xoay (x, z) quanh gốc như Rotation của Minecraft. */
export function rotateMC(x: number, z: number, rot: number): [number, number] {
  switch (rot & 3) {
    case 1: return [-z, x];
    case 2: return [-x, -z];
    case 3: return [z, -x];
    default: return [x, z];
  }
}

function boxOf(t: StructTemplate, rot: number, P: V3): Box {
  const [ax, az] = rotateMC(t.size[0] - 1, t.size[2] - 1, rot);
  return { x0: P[0] + Math.min(0, ax), x1: P[0] + Math.max(0, ax), y0: P[1], y1: P[1] + t.size[1] - 1, z0: P[2] + Math.min(0, az), z1: P[2] + Math.max(0, az) };
}
const hits = (a: Box, b: Box): boolean => a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0 && a.z0 <= b.z1 && a.z1 >= b.z0;

// TOWER_BRIDGES / FAT_TOWER_BRIDGES của jar: [xoay thêm, độ dời]
const TOWER_BRIDGES: [number, V3][] = [[0, [1, -1, 0]], [1, [6, -1, 1]], [3, [0, -1, 5]], [2, [5, -1, 6]]];
const FAT_TOWER_BRIDGES: [number, V3][] = [[0, [4, -1, 0]], [1, [12, -1, 4]], [3, [0, -1, 8]], [2, [8, -1, 12]]];

type Gen = (depth: number, parent: CityPiece, offset: V3 | null, out: CityPiece[]) => boolean;

/** Ghép cả thành phố từ nhà gốc tại P (góc mẫu base_floor), xoay rot. null nếu thiếu mẫu jar. */
export function endCityPieces(P: V3, rot: number, rng: Rng): CityPiece[] | null {
  const names = ["base_floor", "base_roof", "second_floor_1", "second_floor_2", "second_roof", "third_floor_1", "third_floor_2", "third_roof",
    "tower_base", "tower_piece", "tower_top", "fat_tower_base", "fat_tower_middle", "fat_tower_top", "bridge_end", "bridge_piece",
    "bridge_steep_stairs", "bridge_gentle_stairs", "ship"];
  if (!names.every(n => template("end_city/" + n))) return null;
  const origin = P;
  let shipCreated = false, group = 0;
  const nextBool = (): boolean => rng() < 0.5;
  const nextInt = (n: number): number => randInt(rng, 0, n - 1);

  const make = (name: string, P: V3, rot: number, overwrite: boolean): CityPiece => {
    const t = template("end_city/" + name)!;
    return { name, t, rot: rot & 3, P, overwrite, depth: 0, box: boxOf(t, rot, P) };
  };
  /** addPiece: gốc mới = gốc cha + độ dời xoay theo cha. */
  const add = (parent: CityPiece, off: V3, name: string, rot: number, overwrite: boolean): CityPiece => {
    const [dx, dz] = rotateMC(off[0], off[2], parent.rot);
    return make(name, [parent.P[0] + dx, parent.P[1] + off[1], parent.P[2] + dz], rot, overwrite);
  };
  const helper = (list: CityPiece[], p: CityPiece): CityPiece => (list.push(p), p);
  const outside = (b: Box): boolean => b.y1 > CITY.MAX_Y || b.y0 < 1 ||
    Math.max(Math.abs(b.x0 - origin[0]), Math.abs(b.x1 - origin[0]), Math.abs(b.z0 - origin[2]), Math.abs(b.z1 - origin[2])) > CITY.REACH;

  /** recursiveChildren của jar. */
  const recurse = (gen: Gen, depth: number, parent: CityPiece, offset: V3 | null, pieces: CityPiece[]): boolean => {
    if (depth > 8) return false;
    const list: CityPiece[] = [];
    if (!gen(depth, parent, offset, list)) return false;
    const id = ++group;
    for (const p of list) {
      p.depth = id;
      if (outside(p.box)) return false;
      const hit = pieces.find(o => hits(o.box, p.box));
      if (hit && hit.depth !== parent.depth) return false;
    }
    pieces.push(...list);
    return true;
  };

  const house: Gen = (depth, parent, offset, out) => {
    if (depth > 8) return false;
    const rot = parent.rot;
    let p = helper(out, add(parent, offset!, "base_floor", rot, true));
    const i = nextInt(3);
    if (i === 0) helper(out, add(p, [-1, 4, -1], "base_roof", rot, true));
    else if (i === 1) {
      p = helper(out, add(p, [-1, 0, -1], "second_floor_2", rot, false));
      p = helper(out, add(p, [-1, 8, -1], "second_roof", rot, false));
      recurse(tower, depth + 1, p, null, out);
    } else {
      p = helper(out, add(p, [-1, 0, -1], "second_floor_2", rot, false));
      p = helper(out, add(p, [-1, 4, -1], "third_floor_2", rot, false));
      p = helper(out, add(p, [-1, 8, -1], "third_roof", rot, true));
      recurse(tower, depth + 1, p, null, out);
    }
    return true;
  };

  const tower: Gen = (depth, parent, _offset, out) => {
    const rot = parent.rot;
    let p = helper(out, add(parent, [3 + nextInt(2), -3, 3 + nextInt(2)], "tower_base", rot, true));
    p = helper(out, add(p, [0, 7, 0], "tower_piece", rot, true));
    let from: CityPiece | null = nextInt(3) === 0 ? p : null;
    const n = 1 + nextInt(3);
    for (let k = 0; k < n; k++) {
      p = helper(out, add(p, [0, 4, 0], "tower_piece", rot, true));
      if (k < n - 1 && nextBool()) from = p;
    }
    if (from) {
      for (const [turn, off] of TOWER_BRIDGES) if (nextBool()) {
        const b = helper(out, add(from, off, "bridge_end", rot + turn, true));
        recurse(bridge, depth + 1, b, null, out);
      }
      helper(out, add(p, [-1, 4, -1], "tower_top", rot, true));
    } else {
      if (depth !== 7) return recurse(fatTower, depth + 1, p, null, out);
      helper(out, add(p, [-1, 4, -1], "tower_top", rot, true));
    }
    return true;
  };

  const bridge: Gen = (depth, parent, _offset, out) => {
    const rot = parent.rot, n = nextInt(4) + 1;
    let p = helper(out, add(parent, [0, 0, -4], "bridge_piece", rot, true));
    p.depth = -1;
    let j = 0;
    for (let k = 0; k < n; k++) {
      if (nextBool()) { p = helper(out, add(p, [0, j, -4], "bridge_piece", rot, true)); j = 0; continue; }
      p = nextBool() ? helper(out, add(p, [0, j, -4], "bridge_steep_stairs", rot, true))
        : helper(out, add(p, [0, j, -8], "bridge_gentle_stairs", rot, true));
      j = 4;
    }
    if (!shipCreated && nextInt(10 - depth) === 0) {
      helper(out, add(p, [-8 + nextInt(8), j, -70 + nextInt(10)], "ship", rot, true));
      shipCreated = true;
    } else if (!recurse(house, depth + 1, p, [-3, j + 1, -11], out)) return false;
    p = helper(out, add(p, [4, j, 0], "bridge_end", rot + 2, true));
    p.depth = -1;
    return true;
  };

  const fatTower: Gen = (depth, parent, _offset, out) => {
    const rot = parent.rot;
    let p = helper(out, add(parent, [-3, 4, -3], "fat_tower_base", rot, true));
    p = helper(out, add(p, [0, 4, 0], "fat_tower_middle", rot, true));
    for (let i = 0; i < 2 && nextInt(3) !== 0; i++) {
      p = helper(out, add(p, [0, 8, 0], "fat_tower_middle", rot, true));
      for (const [turn, off] of FAT_TOWER_BRIDGES) if (nextBool()) {
        const b = helper(out, add(p, off, "bridge_end", rot + turn, true));
        recurse(bridge, depth + 1, b, null, out);
      }
    }
    helper(out, add(p, [-2, 8, -2], "fat_tower_top", rot, true));
    return true;
  };

  // startHouseTower
  const pieces: CityPiece[] = [];
  let p = helper(pieces, make("base_floor", P, rot, true));
  p = helper(pieces, add(p, [-1, 0, -1], "second_floor_1", rot, false));
  p = helper(pieces, add(p, [-1, 4, -1], "third_floor_1", rot, false));
  p = helper(pieces, add(p, [-1, 8, -1], "third_roof", rot, true));
  recurse(tower, 1, p, null, pieces);
  return pieces;
}
