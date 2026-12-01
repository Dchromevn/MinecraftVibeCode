import { B, DEEP_DARK as D, SCULK_FACES, VEIN_PLANES, isFullSolid } from "../../../shared/src/index.js";
import type { TileUV } from "../atlas.js";
import type { GeomBuilder } from "./geomBuilder.js";
import { addBox } from "./shapes.js";

export const SCULK_TEX = ["sculk_shrieker_natural", "sculk_sensor_tendril_active", "sculk_sensor_tendril_inactive", "sculk_catalyst_top_bloom", "sculk_catalyst_side_bloom"];
const INWARD = [1, 2, 32, 4, 16, 8];

export function addSculk(b: GeomBuilder, id: number, m: number, x: number, y: number, z: number,
  at: (x: number, y: number, z: number) => number, t: TileUV[], extra: Record<string, TileUV>, light: readonly number[]): void {
  const tex = { top: t[0]!, bottom: t[1]!, side: t[2]! };
  if (id === B.SCULK_VEIN) {
    for (const [i, bb] of VEIN_PLANES.entries()) {
      const [dx, dy, dz] = SCULK_FACES[i]!;
      if (!(m & (1 << i)) || !isFullSolid(at(x + dx, y + dy, z + dz))) continue;
      addBox(b, x, y, z, bb[0] * 16, bb[3] * 16, bb[1] * 16, bb[4] * 16, bb[2] * 16, bb[5] * 16, tex, light, INWARD[i]);
    }
    return;
  }
  if (id === B.SCULK_CATALYST) {
    addBox(b, x, y, z, 0, 16, 0, 16, 0, 16, { ...tex, top: extra.sculk_catalyst_top_bloom!, side: extra.sculk_catalyst_side_bloom! }, light);
    return;
  }
  if (id === B.SCULK_SHRIEKER && (m & D.CAN_SUMMON)) tex.top = extra.sculk_shrieker_natural!;
  addBox(b, x, y, z, 0, 16, 0, 8, 0, 16, tex, light);
  if (id !== B.SCULK_SENSOR) return;
  const tip = extra[m === D.ACTIVATED ? "sculk_sensor_tendril_active" : "sculk_sensor_tendril_inactive"]!;
  const tipLight = [light[0]!, Math.max(light[1]!, m === D.ACTIVATED ? 0.78 : 0)];
  const rgb = Array<number>(12).fill(0.9), lit = [...tipLight, ...tipLight, ...tipLight, ...tipLight];
  const front = [tip.u0, tip.v0, tip.u1, tip.v0, tip.u1, tip.v1, tip.u0, tip.v1];
  const back = [tip.u1, tip.v0, tip.u0, tip.v0, tip.u0, tip.v1, tip.u1, tip.v1];
  for (const dx of [0.12, 0.59]) for (const dz of [0.12, 0.59]) {
    const a = x + dx, c = z + dz, h = y + 0.94, l = y + 0.5, w = 0.29;
    b.quad([a,l,c, a+w,l,c+w, a+w,h,c+w, a,h,c], front, rgb, lit);
    b.quad([a+w,l,c+w, a,l,c, a,h,c, a+w,h,c+w], back, rgb, lit);
  }
}
