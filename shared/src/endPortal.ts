// Khung cổng End / cổng End (Giai đoạn 11a): đặt mắt ender vào khung (dữ liệu phụ bit 2); đủ 12 khung có mắt quanh một lòng 3 × 3 thì
// lòng thành cổng End (như Minecraft EndPortalFrameBlock — ở đây không đòi khung quay vào trong). Đứng vào cổng thì sang Cõi Hư Không
// (11a: chưa có — báo).
import { B } from "./blocks.js";

type Get = (x: number, y: number, z: number) => number;

export const isEmptyFrame = (cell: number): boolean => (cell & 0xffff) === B.END_PORTAL_FRAME && ((cell >> 16) & 4) === 0;
export const frameHasEye = (cell: number): boolean => (cell & 0xffff) === B.END_PORTAL_FRAME && ((cell >> 16) & 4) !== 0;

/** 12 ô khung quanh tâm lòng cổng: vuông 5 × 5 bỏ 4 góc và 3 × 3 giữa. */
export const FRAME_RING: readonly (readonly [number, number])[] = [
  [-1, -2], [0, -2], [1, -2], [-1, 2], [0, 2], [1, 2], [-2, -1], [-2, 0], [-2, 1], [2, -1], [2, 0], [2, 1],
];

/** Khung ở (x, y, z) vừa có mắt: tâm lòng cổng nếu đã đủ 12 khung có mắt, không thì null. */
export function completedPortal(get: Get, x: number, y: number, z: number): { x: number; y: number; z: number } | null {
  for (const [dx, dz] of FRAME_RING) {
    const cx = x - dx, cz = z - dz;
    if (FRAME_RING.every(([a, b]) => frameHasEye(get(cx + a, y, cz + b)))) return { x: cx, y, z: cz };
  }
  return null;
}

/** Hộp người chơi (chân ở y, rộng w) chạm khối cổng End. */
export function inEndPortal(get: Get, x: number, y: number, z: number, w: number): boolean {
  const h = w / 2;
  for (const yy of [Math.floor(y), Math.floor(y + 0.5)])
    for (const xx of [Math.floor(x - h), Math.floor(x + h)])
      for (const zz of [Math.floor(z - h), Math.floor(z + h)]) if ((get(xx, yy, zz) & 0xffff) === B.END_PORTAL) return true;
  return false;
}
