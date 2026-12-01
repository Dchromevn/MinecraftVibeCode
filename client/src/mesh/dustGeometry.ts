import { SIDES, dustLink, dustSides, rotXZ, type CellReader, type CircuitPos } from "../../../shared/src/index.js";
import type { Atlas } from "../atlas.js";
import type { GeomBuilder } from "./geomBuilder.js";

export const DUST_TEXTURES = ["redstone_dust_line0", "redstone_dust_line1", "redstone_dust_overlay"] as const;
const [LINE0, LINE1, OVERLAY] = DUST_TEXTURES;
const DOT = "redstone_dust_dot";
const OFFSET = 0.25 / 16;

/** Nhuộm theo mức điện, dùng hàm màu của dây trong Java. */
export function dustColor(power: number): [number, number, number] {
  const f = power / 15;
  return [power === 0 ? 0.3 : f * 0.6 + 0.4, Math.max(0, f * f * 0.7 - 0.5), Math.max(0, f * f * 0.6 - 0.7)];
}

export function addDust(b: GeomBuilder, atlas: Atlas, read: CellReader, p: CircuitPos, power: number, light: number, cx: number, cz: number): void {
  const [wx, y, wz] = p, x = wx - cx * 16, z = wz - cz * 16, mask = dustSides(read, p);
  const lit = [(light >> 4) / 15, (light & 15) / 15];
  const rgb = dustColor(power), color = [...rgb, ...rgb, ...rgb, ...rgb], lighting = [...lit, ...lit, ...lit, ...lit];
  const draw = (xyz: number[], name: string, vFrom = 0, vTo = 1, overlay = false): void => {
    const t = atlas.uv(name), a = t.v1 - (t.v1 - t.v0) * vFrom, d = t.v1 - (t.v1 - t.v0) * vTo;
    b.quad(xyz, [t.u0, a, t.u1, a, t.u1, d, t.u0, d], overlay ? new Array<number>(12).fill(1) : color, lighting);
  };
  const floor = (d: number, z0: number, z1: number, tex: string): void => {
    const at = (delta: number): number[] => [[0, z0], [1, z0], [1, z1], [0, z1]].flatMap(([a, c]) => {
      const [tx, tz] = rotXZ(a!, c!, d);
      return [x + tx, y + OFFSET + delta, z + tz];
    });
    draw(at(0), tex, z0, z1);
    draw(at(0.0002), OVERLAY, z0, z1, true);
  };
  if (!mask || (mask & 5) && (mask & 10)) floor(0, 0, 1, DOT);
  for (let d = 0; d < 4; d++) {
    if (!(mask & (1 << d))) continue;
    floor(d, 0.5, 1, (d & 1) ? LINE1 : LINE0);
    if (dustLink(read, p, d)?.[1] !== y + 1) continue;
    const [dx, , dz] = SIDES[d]!;
    const at = (delta: number): number[] => [[0, 1], [1, 1], [1, 0], [0, 0]].flatMap(([a, h]) => {
      const [tx, tz] = rotXZ(a!, 1, d);
      return [x + tx - dx * (OFFSET + delta), y + h!, z + tz - dz * (OFFSET + delta)];
    });
    draw(at(0), LINE1);
    draw(at(0.0002), OVERLAY, 0, 1, true);
  }
}
