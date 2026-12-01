import type { BlockBox } from "./blocks.js";

export interface DragonHeadCube {
  uv: [number, number];
  box: [number, number, number, number, number, number];
  mirror: boolean;
}

const cube = (uv: DragonHeadCube["uv"], box: DragonHeadCube["box"], mirror = false): DragonHeadCube =>
  ({ uv, box, mirror });

/** Cùng các phần đầu và ô ảnh với model rồng 11c1. */
export const DRAGON_HEAD_CUBES: DragonHeadCube[] = [
  cube([176, 44], [-6, -1, -24, 12, 5, 16]),
  cube([112, 30], [-8, -8, -10, 16, 16, 16]),
  cube([0, 0], [-5, -12, -4, 2, 4, 6], true),
  cube([112, 0], [-5, -3, -22, 2, 2, 4], true),
  cube([0, 0], [3, -12, -4, 2, 4, 6]),
  cube([112, 0], [3, -3, -22, 2, 2, 4]),
];
export const DRAGON_JAW = cube([176, 65], [-6, 0, -16, 12, 4, 16]);
export const DRAGON_JAW_PIVOT = [0, 4, -8] as const;

/** Hộp hiển thị và nhắm của đầu rồng đặt trong ô, nhìn về +Z trước khi xoay. */
function blockBox({ box: [x, y, z, w, h, d] }: DragonHeadCube, pivot: readonly number[] = [0, 0, 0]): BlockBox {
  const a = x + pivot[0]!, b = y + pivot[1]!, c = z + pivot[2]!;
  return [(16 - a - w) / 32, (8 - b - h) / 32, (6 - c - d) / 32,
    (16 - a) / 32, (8 - b) / 32, (6 - c) / 32];
}
export const DRAGON_HEAD_BOXES = [
  ...DRAGON_HEAD_CUBES.map((c) => blockBox(c)),
  blockBox(DRAGON_JAW, DRAGON_JAW_PIVOT),
];
