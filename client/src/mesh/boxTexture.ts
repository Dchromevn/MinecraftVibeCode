/** Các vùng ảnh theo thứ tự +X, -X, +Y, -Y, +Z, -Z. */
export function boxTextureRects(u: number, v: number, w: number, h: number, d: number, mirror: boolean): number[][] {
  const rect = (x0: number, y0: number, x1: number, y1: number) => mirror ? [x1, y0, x0, y1] : [x0, y0, x1, y1];
  const sides = [rect(u + d + w, v + d, u + 2 * d + w, v + d + h), rect(u, v + d, u + d, v + d + h)];
  if (mirror) sides.reverse();
  return [
    ...sides,
    rect(u + d, v, u + d + w, v + d), rect(u + d + w, v, u + d + 2 * w, v + d),
    rect(u + d, v + d, u + d + w, v + d + h), rect(u + 2 * d + w, v + d, u + 2 * d + 2 * w, v + d + h),
  ];
}
