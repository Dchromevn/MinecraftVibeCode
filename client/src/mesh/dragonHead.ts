import { rotXZ } from "../../../shared/src/blockMeta.js";
import { DRAGON_HEAD_BOXES, DRAGON_HEAD_CUBES, DRAGON_JAW } from "../../../shared/src/dragonHead.js";
import type { TileUV } from "../atlas.js";
import { boxTextureRects } from "./boxTexture.js";
import type { GeomBuilder } from "./geomBuilder.js";

export const DRAGON_HEAD_TEXTURE = { name: "dragon_head_model", path: "/entities/mobs/ender_dragon.png" };

const shades = [0.6, 0.6, 1, 0.5, 0.8, 0.8].map(shade => Array<number>(12).fill(shade));
const textureRects = [...DRAGON_HEAD_CUBES, DRAGON_JAW].map(({ uv, box: [,,, w, h, d], mirror }) =>
  boxTextureRects(...uv, w, h, d, mirror));

/** Các mặt mô hình được xoay cùng họa tiết, theo hướng đặt của khối. */
export function addDragonHead(b: GeomBuilder, x: number, y: number, z: number, dir: number, t: TileUV, light: readonly number[]): void {
  const du = (t.u1 - t.u0) / 256, dv = (t.v1 - t.v0) / 256;
  const lights = Array.from({ length: 4 }, () => [light[0]!, light[1]!]).flat();
  for (const [i, [a, l, c, d, h, f]] of DRAGON_HEAD_BOXES.entries()) {
    const faces = [
      [d,l,f, d,l,c, d,h,c, d,h,f], [a,l,c, a,l,f, a,h,f, a,h,c],
      [a,h,f, d,h,f, d,h,c, a,h,c], [a,l,c, d,l,c, d,l,f, a,l,f],
      [a,l,f, d,l,f, d,h,f, a,h,f], [d,l,c, a,l,c, a,h,c, d,h,c],
    ];
    for (const [k, points] of faces.entries()) {
      for (let j = 0; j < points.length; j += 3) {
        const [rx, rz] = rotXZ(points[j]!, points[j + 2]!, dir);
        points[j] = x + rx;
        points[j + 1] = y + points[j + 1]!;
        points[j + 2] = z + rz;
      }
      const [u0, v0, u1, v1] = textureRects[i]![k]!;
      const left = t.u0 + du * u0!, right = t.u0 + du * u1!, top = t.v1 - dv * v0!, bottom = t.v1 - dv * v1!;
      b.quad(points, [left, bottom, right, bottom, right, top, left, top], shades[k]!, lights);
    }
  }
}
