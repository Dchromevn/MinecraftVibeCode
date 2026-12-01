// Dựng pháo đài (Giai đoạn 11a) vào chunk: mỗi mảnh dựng theo đúng lệnh của Minecraft StrongholdPieces.*.postProcess (dịch từ bytecode
// trong client.jar — strongholdRooms.ts), tọa độ trong mảnh đổi ra thế giới theo hướng mảnh (fortWorld), khối có hướng lật / xoay như
// StructurePiece (turn). Chỉ ghi ô thuộc chunk nên mảnh vắt qua nhiều chunk vẫn liền. Số ngẫu nhiên lúc dựng (gạch rêu / nứt / nhiễm
// mọt, đuốc, mạng nhện, mắt trong khung) lấy theo seed pháo đài + tọa độ thế giới (Minecraft: theo chunk) để chunk nào tính cũng giống.
import { B, BLOCKS } from "../blocks.js";
import { chestMeta, doorMeta, opposite, torchMeta } from "../blockMeta.js";
import { stairsMeta } from "../building.js";
import { switchMeta } from "../decor.js";
import { blockIndex } from "../chunk.js";
import { SPAWNER_MOBS } from "../mobTypes.js";
import { STRONGHOLD_BRICKS as SB } from "../strongholdConstants.js";
import { hashInts } from "../rng.js";
import { fortWorld, turn } from "./fortressPaint.js";
import type { SPiece, Stronghold } from "./strongholdPlan.js";
import { buildPiece } from "./strongholdRooms.js";

/** Khối + dữ liệu phụ. */
export type St = readonly [number, number];
/** Hướng Minecraft trong mảnh. */
export type Face = "north" | "south" | "west" | "east";

/** Công cụ dựng một mảnh trong một chunk (tọa độ trong mảnh). */
export interface Painter {
  readonly p: SPiece;
  set(x: number, y: number, z: number, s: St): void;
  /** generateBox: viền / trong; excludeAir = chỉ thay ô không trống (hang đục ngang qua thì để trống). */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, edge: St, inner?: St, excludeAir?: boolean): void;
  /** generateBox với SmoothStoneSelector: viền gạch đá (thường / rêu / nứt / nhiễm mọt), trong rỗng. */
  bricks(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, excludeAir: boolean): void;
  maybe(chance: number, x: number, y: number, z: number, s: St): void;
  maybeBox(chance: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s: St): void;
  chest(x: number, y: number, z: number): void;
  /** Số ngẫu nhiên [0, 1) theo ô (trong mảnh) + muối — giống nhau ở mọi chunk. */
  rnd(x: number, y: number, z: number, salt: number): number;
  torch(f: Face | null): St;
  stairs(id: number, f: Face): St;
  ladder(f: Face): St;
  door(id: number, f: Face, upper: boolean): St;
  button(f: Face): St;
  frame(f: Face, eye: boolean): St;
}

export const AIR: St = [B.AIR, 0];
export const BRICKS: St = [B.STONE_BRICKS, 0];
const SILVERFISH_CAGE = Math.max(0, SPAWNER_MOBS.indexOf("silverfish"));
export const SPAWNER: St = [B.SPAWNER, SILVERFISH_CAGE];

/** Dựng các pháo đài chạm chunk (cx, cz) vào data / meta. */
export function paintStrongholds(data: Uint16Array, meta: Uint8Array, cx: number, cz: number, list: readonly Stronghold[]): void {
  const X0 = cx * 16, Z0 = cz * 16;
  const idx = (x: number, y: number, z: number): number => (x >= X0 && x < X0 + 16 && z >= Z0 && z < Z0 + 16 && y >= 1 && y <= 126 ? blockIndex(x - X0, y, z - Z0) : -1);
  for (const h of list)
    for (const p of h.pieces) {
      const b = p.box;
      if (b.x1 < X0 || b.x0 > X0 + 15 || b.z1 < Z0 || b.z0 > Z0 + 15) continue;
      buildPiece(painter(p, h.seed, data, meta, idx));
    }
}

function painter(p: SPiece, seed: number, data: Uint16Array, meta: Uint8Array, idx: (x: number, y: number, z: number) => number): Painter {
  const d = p.dir, w = (x: number, y: number, z: number): [number, number, number] => fortWorld(p, x, y, z);
  const put = (i: number, s: St): void => {
    if (i < 0) return;
    data[i] = s[0];
    meta[i] = s[1];
  };
  const set = (x: number, y: number, z: number, s: St): void => put(idx(...w(x, y, z)), s);
  const rnd = (x: number, y: number, z: number, salt: number): number => hashInts(seed, ...w(x, y, z), salt) / 4294967296;
  const brick = (x: number, y: number, z: number): St => {
    const f = rnd(x, y, z, 1);
    return [f < SB.CRACKED ? B.CRACKED_STONE_BRICKS : f < SB.MOSSY ? B.MOSSY_STONE_BRICKS : f < SB.INFESTED ? B.INFESTED_STONE_BRICKS : B.STONE_BRICKS, 0];
  };
  const each = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, fn: (x: number, y: number, z: number, i: number, edge: boolean) => void): void => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const i = idx(...w(x, y, z));
          if (i >= 0) fn(x, y, z, i, y === y0 || y === y1 || x === x0 || x === x1 || z === z0 || z === z1);
        }
  };
  return {
    p, set, rnd,
    box: (x0, y0, z0, x1, y1, z1, edge, inner = edge, excludeAir = false) =>
      each(x0, y0, z0, x1, y1, z1, (_x, _y, _z, i, e) => (excludeAir && data[i] === B.AIR ? undefined : put(i, e ? edge : inner))),
    bricks: (x0, y0, z0, x1, y1, z1, excludeAir) =>
      each(x0, y0, z0, x1, y1, z1, (x, y, z, i, e) => (excludeAir && data[i] === B.AIR ? undefined : put(i, e ? brick(x, y, z) : AIR))),
    maybe: (ch, x, y, z, s) => void (rnd(x, y, z, 2) < ch && set(x, y, z, s)),
    maybeBox: (ch, x0, y0, z0, x1, y1, z1, s) => each(x0, y0, z0, x1, y1, z1, (x, y, z, i) => void (rnd(x, y, z, 3) <= ch && put(i, s))),
    chest: (x, y, z) => {
      const [wx, wy, wz] = w(x, y, z), i = idx(wx, wy, wz);
      if (i < 0) return;
      // reorient: quay lưng vào đúng một khối đặc bên cạnh; không thì hướng mặc định (Bắc), bị chắn thì quay ngược
      const solid = (k: number): boolean => {
        const j = idx(wx + [0, -1, 0, 1][k]!, wy, wz + [1, 0, -1, 0][k]!);
        return j >= 0 && !!BLOCKS[data[j]!]?.opaque;
      };
      const walls = [0, 1, 2, 3].filter(solid);
      let f = walls.length === 1 ? opposite(walls[0]!) : turn("north", d);
      if (walls.length !== 1 && solid(f)) f = opposite(f);
      put(i, [B.CHEST, chestMeta(f, 0)]);
    },
    torch: (f) => [B.TORCH, f ? torchMeta(opposite(turn(f, d))) : 0],
    stairs: (id, f) => [id, stairsMeta(turn(f, d), false)],
    ladder: (f) => [B.LADDER, opposite(turn(f, d))],
    door: (id, f, upper) => [id, doorMeta(opposite(turn(f, d)), false, upper)],
    button: (f) => [B.STONE_BUTTON, switchMeta(2 + opposite(turn(f, d)), false)],
    frame: (f, eye) => [B.END_PORTAL_FRAME, turn(f, d) | (eye ? 4 : 0)],
  };
}

/** generateSmallDoor: cửa lối vào 3 × 3 (0 lối trống, 1 cửa gỗ, 2 song sắt, 3 cửa sắt + 2 nút đá). */
export function smallDoor(P: Painter, type: number, x: number, y: number, z: number): void {
  if (type === 0) return P.box(x, y, z, x + 2, y + 2, z, AIR);
  const frame = (s: St): void => {
    for (const [a, b] of [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0]] as const) P.set(x + a, y + b, z, s);
  };
  if (type === 2) {
    P.set(x + 1, y, z, AIR);
    P.set(x + 1, y + 1, z, AIR);
    return frame([B.IRON_BARS, 0]);
  }
  frame(BRICKS);
  const id = type === 1 ? B.DOOR : B.IRON_DOOR;
  P.set(x + 1, y, z, P.door(id, "north", false));
  P.set(x + 1, y + 1, z, P.door(id, "north", true));
  if (type === 3) {
    P.set(x + 2, y + 1, z + 1, P.button("north"));
    P.set(x + 2, y + 1, z - 1, P.button("south"));
  }
}
