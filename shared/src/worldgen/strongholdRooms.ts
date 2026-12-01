// Các mảnh pháo đài (Giai đoạn 11a) — dịch từ bytecode StrongholdPieces.<mảnh>.postProcess trong client.jar (tọa độ trong mảnh:
// x ngang, y lên, z sâu — chưa xoay; số khối, vị trí, hướng giữ nguyên). Mỗi hàm chỉ gọi Painter nên chạy được cho từng chunk.
import { B } from "../blocks.js";
import { SLAB_DOUBLE } from "../building.js";
import { STRONGHOLD_DECOR as DC } from "../strongholdConstants.js";
import { AIR, BRICKS, SPAWNER, smallDoor, type Painter, type St } from "./strongholdPaint.js";

const SLAB: St = [B.SMOOTH_STONE_SLAB, 0], BRICK_SLAB: St = [B.STONE_BRICK_SLAB, 0], COBBLE: St = [B.COBBLE, 0], PLANKS: St = [B.PLANKS, 0];
const FENCE: St = [B.FENCE, 0], SHELF: St = [B.BOOKSHELF, 0], BARS: St = [B.IRON_BARS, 0], LAVA: St = [B.LAVA, 0];

export function buildPiece(P: Painter): void {
  switch (P.p.kind) {
    case "Start": case "StairsDown": return stairsDown(P);
    case "Straight": return straight(P);
    case "ChestCorridor": return chestCorridor(P);
    case "LeftTurn": case "RightTurn": return turn(P);
    case "StraightStairsDown": return straightStairs(P);
    case "FiveCrossing": return fiveCrossing(P);
    case "PrisonHall": return prisonHall(P);
    case "RoomCrossing": return roomCrossing(P);
    case "Library": return library(P);
    case "PortalRoom": return portalRoom(P);
    case "FillerCorridor": return filler(P);
  }
}

function straight(P: Painter): void {
  P.bricks(0, 0, 0, 4, 4, 6, true);
  smallDoor(P, P.p.door, 1, 1, 0);
  smallDoor(P, 0, 1, 1, 6);
  const e = P.torch("east"), w = P.torch("west");
  P.maybe(DC.TORCH, 1, 2, 1, e);
  P.maybe(DC.TORCH, 3, 2, 1, w);
  P.maybe(DC.TORCH, 1, 2, 5, e);
  P.maybe(DC.TORCH, 3, 2, 5, w);
  if (P.p.a & 1) P.box(0, 1, 2, 0, 3, 4, AIR);
  if (P.p.a & 2) P.box(4, 1, 2, 4, 3, 4, AIR);
}

function chestCorridor(P: Painter): void {
  P.bricks(0, 0, 0, 4, 4, 6, true);
  smallDoor(P, P.p.door, 1, 1, 0);
  smallDoor(P, 0, 1, 1, 6);
  P.box(3, 1, 2, 3, 1, 4, BRICKS); // bệ
  for (const [x, y, z] of [[3, 1, 1], [3, 1, 5], [3, 2, 2], [3, 2, 4], [2, 1, 2], [2, 1, 3], [2, 1, 4]] as const) P.set(x, y, z, BRICK_SLAB);
  P.chest(3, 2, 3);
}

/** Rẽ trái / phải: lối ra ở vách x = 0 hoặc x = 4 tùy loại và hướng (Bắc / Đông đổi phía). */
function turn(P: Painter): void {
  P.bricks(0, 0, 0, 4, 4, 4, true);
  smallDoor(P, P.p.door, 1, 1, 0);
  const ne = P.p.dir === 0 || P.p.dir === 3, leftWall = (P.p.kind === "LeftTurn") === ne;
  if (leftWall) P.box(0, 1, 1, 0, 3, 3, AIR);
  else P.box(4, 1, 1, 4, 3, 3, AIR);
}

/** Cầu thang xoắn (cả cầu thang khởi đầu): vào ở trên (y 7), ra ở dưới (y 1). */
function stairsDown(P: Painter): void {
  P.bricks(0, 0, 0, 4, 10, 4, true);
  smallDoor(P, P.p.door, 1, 7, 0);
  smallDoor(P, 0, 1, 1, 4);
  const steps: [number, number, number, boolean][] = [
    [2, 6, 1, false], [1, 5, 1, false], [1, 6, 1, true], [1, 5, 2, false], [1, 4, 3, false], [1, 5, 3, true], [2, 4, 3, false],
    [3, 3, 3, false], [3, 4, 3, true], [3, 3, 2, false], [3, 2, 1, false], [3, 3, 1, true], [2, 2, 1, false], [1, 1, 1, false],
    [1, 2, 1, true], [1, 1, 2, false], [1, 1, 3, true],
  ];
  for (const [x, y, z, slab] of steps) P.set(x, y, z, slab ? SLAB : BRICKS);
}

function straightStairs(P: Painter): void {
  P.bricks(0, 0, 0, 4, 10, 7, true);
  smallDoor(P, P.p.door, 1, 7, 0);
  smallDoor(P, 0, 1, 1, 7);
  const st = P.stairs(B.COBBLE_STAIRS, "south");
  for (let i = 0; i < 6; i++)
    for (let x = 1; x <= 3; x++) {
      P.set(x, 6 - i, 1 + i, st);
      if (i < 5) P.set(x, 5 - i, 1 + i, BRICKS);
    }
}

/** Ngã năm: lối vào trên bậc cao, lối thẳng ở dưới, 4 lối bên (trái / phải × thấp / cao). */
function fiveCrossing(P: Painter): void {
  const a = P.p.a;
  P.bricks(0, 0, 0, 9, 8, 10, true);
  smallDoor(P, P.p.door, 4, 3, 0);
  if (a & 1) P.box(0, 3, 1, 0, 5, 3, AIR);
  if (a & 4) P.box(9, 3, 1, 9, 5, 3, AIR);
  if (a & 2) P.box(0, 5, 7, 0, 7, 9, AIR);
  if (a & 8) P.box(9, 5, 7, 9, 7, 9, AIR);
  P.box(5, 1, 10, 7, 3, 10, AIR);
  P.bricks(1, 2, 1, 8, 2, 6, false);
  P.bricks(4, 1, 5, 4, 4, 9, false);
  P.bricks(8, 1, 5, 8, 4, 9, false);
  P.bricks(1, 4, 7, 3, 4, 9, false);
  P.bricks(1, 3, 5, 3, 3, 6, false);
  P.box(1, 3, 4, 3, 3, 4, SLAB);
  P.box(1, 4, 6, 3, 4, 6, SLAB);
  P.bricks(5, 1, 7, 7, 1, 8, false);
  P.box(5, 1, 9, 7, 1, 9, SLAB);
  P.box(5, 2, 7, 7, 2, 7, SLAB);
  P.box(4, 5, 7, 4, 5, 9, SLAB);
  P.box(8, 5, 7, 8, 5, 9, SLAB);
  P.box(5, 5, 7, 7, 5, 9, [B.SMOOTH_STONE_SLAB, SLAB_DOUBLE]);
  P.set(6, 5, 6, P.torch("south"));
}

/** Nhà tù: hành lang + 2 buồng song sắt, cửa sắt quay về phía tây. */
function prisonHall(P: Painter): void {
  P.bricks(0, 0, 0, 8, 4, 10, true);
  smallDoor(P, P.p.door, 1, 1, 0);
  P.box(1, 1, 10, 3, 3, 10, AIR);
  P.bricks(4, 1, 1, 4, 3, 1, false);
  P.bricks(4, 1, 3, 4, 3, 3, false);
  P.bricks(4, 1, 7, 4, 3, 7, false);
  P.bricks(4, 1, 9, 4, 3, 9, false);
  for (let y = 1; y <= 3; y++) {
    for (const [x, z] of [[4, 4], [4, 5], [4, 6], [5, 5], [6, 5], [7, 5]] as const) P.set(x, y, z, BARS);
  }
  P.set(4, 3, 2, BARS);
  P.set(4, 3, 8, BARS);
  for (const z of [2, 8]) {
    P.set(4, 1, z, P.door(B.IRON_DOOR, "west", false));
    P.set(4, 2, z, P.door(B.IRON_DOOR, "west", true));
  }
}

/** Phòng lớn: kiểu 0 cột đá gạch có đuốc, 1 đài phun nước, 2 kho 2 tầng (thang + rương), 3–4 trống. */
function roomCrossing(P: Painter): void {
  P.bricks(0, 0, 0, 10, 6, 10, true);
  smallDoor(P, P.p.door, 4, 1, 0);
  P.box(4, 1, 10, 6, 3, 10, AIR);
  P.box(0, 1, 4, 0, 3, 6, AIR);
  P.box(10, 1, 4, 10, 3, 6, AIR);
  const t = P.p.a;
  if (t === 0) {
    for (let y = 1; y <= 3; y++) P.set(5, y, 5, BRICKS);
    P.set(4, 3, 5, P.torch("west"));
    P.set(6, 3, 5, P.torch("east"));
    P.set(5, 3, 4, P.torch("south"));
    P.set(5, 3, 6, P.torch("north"));
    for (const [x, z] of [[4, 4], [4, 5], [4, 6], [6, 4], [6, 5], [6, 6], [5, 4], [5, 6]] as const) P.set(x, 1, z, SLAB);
  } else if (t === 1) {
    for (let i = 0; i < 5; i++) {
      P.set(3, 1, 3 + i, BRICKS);
      P.set(7, 1, 3 + i, BRICKS);
      P.set(3 + i, 1, 3, BRICKS);
      P.set(3 + i, 1, 7, BRICKS);
    }
    for (let y = 1; y <= 3; y++) P.set(5, y, 5, BRICKS);
    P.set(5, 4, 5, [B.WATER, 0]);
  } else if (t === 2) {
    for (let i = 1; i <= 9; i++) {
      P.set(1, 3, i, COBBLE);
      P.set(9, 3, i, COBBLE);
    }
    for (let i = 1; i <= 9; i++) {
      P.set(i, 3, 1, COBBLE);
      P.set(i, 3, 9, COBBLE);
    }
    for (const [x, y, z] of [[5, 1, 4], [5, 1, 6], [5, 3, 4], [5, 3, 6], [4, 1, 5], [6, 1, 5], [4, 3, 5], [6, 3, 5]] as const) P.set(x, y, z, COBBLE);
    for (let y = 1; y <= 3; y++) for (const [x, z] of [[4, 4], [6, 4], [4, 6], [6, 6]] as const) P.set(x, y, z, COBBLE);
    P.set(5, 3, 5, P.torch("north"));
    for (let z = 2; z <= 8; z++) {
      P.set(2, 3, z, PLANKS);
      P.set(3, 3, z, PLANKS);
      if (z <= 3 || z >= 7) for (const x of [4, 5, 6]) P.set(x, 3, z, PLANKS);
      P.set(7, 3, z, PLANKS);
      P.set(8, 3, z, PLANKS);
    }
    const ladder = P.ladder("west");
    for (let y = 1; y <= 3; y++) P.set(9, y, 3, ladder);
    P.chest(3, 4, 8);
  }
}

/** Thư viện: giá sách 2 bên + 3 dãy giữa, mạng nhện; bản 2 tầng có sàn ván, lan can hàng rào, thang, đèn chùm, rương thứ 2. */
function library(P: Painter): void {
  const tall = (P.p.a & 1) === 1, h = tall ? 11 : 6;
  P.bricks(0, 0, 0, 13, h - 1, 14, true);
  smallDoor(P, P.p.door, 4, 1, 0);
  P.maybeBox(DC.COBWEB, 2, 1, 1, 11, 4, 13, [B.COBWEB, 0]);
  for (let z = 1; z <= 13; z++) {
    const pillar = (z - 1) % 4 === 0, s = pillar ? PLANKS : SHELF;
    P.box(1, 1, z, 1, 4, z, s);
    P.box(12, 1, z, 12, 4, z, s);
    if (pillar) {
      P.set(2, 3, z, P.torch("east"));
      P.set(11, 3, z, P.torch("west"));
    }
    if (tall) {
      P.box(1, 6, z, 1, 9, z, s);
      P.box(12, 6, z, 12, 9, z, s);
    }
  }
  for (let z = 3; z < 12; z += 2) {
    P.box(3, 1, z, 4, 3, z, SHELF);
    P.box(6, 1, z, 7, 3, z, SHELF);
    P.box(9, 1, z, 10, 3, z, SHELF);
  }
  if (tall) {
    P.box(1, 5, 1, 3, 5, 13, PLANKS);
    P.box(10, 5, 1, 12, 5, 13, PLANKS);
    P.box(4, 5, 1, 9, 5, 2, PLANKS);
    P.box(4, 5, 12, 9, 5, 13, PLANKS);
    for (const [x, z] of [[9, 11], [8, 11], [9, 10]] as const) P.set(x, 5, z, PLANKS);
    P.box(3, 6, 3, 3, 6, 11, FENCE);
    P.box(10, 6, 3, 10, 6, 9, FENCE);
    P.box(4, 6, 2, 9, 6, 2, FENCE);
    P.box(4, 6, 12, 7, 6, 12, FENCE);
    for (const [x, z] of [[3, 2], [3, 12], [10, 2]] as const) P.set(x, 6, z, FENCE);
    for (let i = 0; i <= 2; i++) {
      P.set(8 + i, 6, 12 - i, FENCE);
      if (i !== 2) P.set(8 + i, 6, 11 - i, FENCE);
    }
    const ladder = P.ladder("south");
    for (let y = 1; y <= 7; y++) P.set(10, y, 13, ladder);
    // đèn chùm treo giữa trần: hàng rào + 6 đuốc
    for (const [x, y, z] of [[6, 9, 7], [7, 9, 7], [6, 8, 7], [7, 8, 7], [6, 7, 7], [7, 7, 7], [5, 7, 7], [8, 7, 7], [6, 7, 6], [6, 7, 8], [7, 7, 6], [7, 7, 8]] as const)
      P.set(x, y, z, FENCE);
    for (const [x, z] of [[5, 7], [8, 7], [6, 6], [6, 8], [7, 6], [7, 8]] as const) P.set(x, 8, z, P.torch(null));
  }
  P.chest(3, 3, 5);
  if (tall) {
    P.set(12, 9, 1, AIR);
    P.chest(12, 8, 1);
  }
}

/** Phòng cổng: vách luôn đủ (không bị hang đục), hồ dung nham, cầu thang lên bệ, 12 khung cổng (mỗi khung 10% có sẵn mắt), lồng mọt đá. */
function portalRoom(P: Painter): void {
  P.bricks(0, 0, 0, 10, 7, 15, false);
  smallDoor(P, 2, 4, 1, 0);
  P.bricks(1, 6, 1, 1, 6, 14, false);
  P.bricks(9, 6, 1, 9, 6, 14, false);
  P.bricks(2, 6, 1, 8, 6, 2, false);
  P.bricks(2, 6, 14, 8, 6, 14, false);
  P.bricks(1, 1, 1, 2, 1, 4, false);
  P.bricks(8, 1, 1, 9, 1, 4, false);
  P.box(1, 1, 1, 1, 1, 3, LAVA);
  P.box(9, 1, 1, 9, 1, 3, LAVA);
  P.bricks(3, 1, 8, 7, 1, 12, false);
  P.box(4, 1, 9, 6, 1, 11, LAVA);
  for (let z = 3; z < 14; z += 2) {
    P.box(0, 3, z, 0, 4, z, BARS);
    P.box(10, 3, z, 10, 4, z, BARS);
  }
  for (let x = 2; x < 9; x += 2) P.box(x, 3, 15, x, 4, 15, BARS);
  P.bricks(4, 1, 5, 6, 1, 7, false);
  P.bricks(4, 2, 6, 6, 2, 7, false);
  P.bricks(4, 3, 7, 6, 3, 7, false);
  const st = P.stairs(B.STONE_BRICK_STAIRS, "north");
  for (let x = 4; x <= 6; x++) {
    P.set(x, 1, 4, st);
    P.set(x, 2, 5, st);
    P.set(x, 3, 6, st);
  }
  const frames: [number, number, "north" | "south" | "east" | "west"][] = [
    [4, 8, "north"], [5, 8, "north"], [6, 8, "north"], [4, 12, "south"], [5, 12, "south"], [6, 12, "south"],
    [3, 9, "east"], [3, 10, "east"], [3, 11, "east"], [7, 9, "west"], [7, 10, "west"], [7, 11, "west"],
  ];
  let all = true;
  for (const [x, z, f] of frames) {
    const eye = P.rnd(x, 3, z, 4) < DC.FRAME_EYE;
    all &&= eye;
    P.set(x, 3, z, P.frame(f, eye));
  }
  if (all) for (let x = 4; x <= 6; x++) for (let z = 9; z <= 11; z++) P.set(x, 3, z, [B.END_PORTAL, 0]);
  P.set(5, 3, 6, SPAWNER);
}

/** Hành lang lấp: vòng gạch đá thường (không rêu / nứt), luôn đủ. */
function filler(P: Painter): void {
  for (let z = 0; z < P.p.a; z++) {
    P.box(0, 0, z, 4, 0, z, BRICKS);
    for (let y = 1; y <= 3; y++) {
      P.set(0, y, z, BRICKS);
      P.box(1, y, z, 3, y, z, AIR);
      P.set(4, y, z, BRICKS);
    }
    P.box(0, 4, z, 4, 4, z, BRICKS);
  }
}
