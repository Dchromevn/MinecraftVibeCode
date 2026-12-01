// Bản đồ quản trị viên — Cõi Hư Không (tách từ worldMap.ts). Phóng gần (≤ 2 block / điểm ảnh): dò đúng mặt đá End từng cột. Thu nhỏ:
// chỉ dùng mật độ 2D "end/islands" (đảo khi > MAP_END.LAND, khớp ~92% với địa hình thật — lệch ở mép đảo do noise 3D), tính lại công
// thức EndTerrain.islands trên lưới ô đảo dựng sẵn cho cả ô bản đồ (nhanh hơn ~10 lần so với dò bảng băm từng điểm).
import { END, EB } from "../endConstants.js";
import type { EndTerrain } from "./endIslands.js";

const MAP_END = {
  LAND: -0.05, // ngưỡng mật độ 2D coi là đảo (đo trên 43.600 cột: khớp 92,2%)
  Y0: 31, YK: 11.8, // độ cao ước lượng ≈ Y0 + YK × mật độ (hồi quy trên cùng mẫu)
  REJECT: -0.4, // mật độ 2D dưới mức này: chắc chắn không có đá (noise 3D cộng tối đa ~0.39)
  FAST_SCALE: 4, // từ mức này (block / điểm ảnh) chỉ dùng mật độ 2D; gần hơn: dò đúng từng cột (~60–360 ms / ô)
};
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Lưới ô đảo ngoài phủ các cột từ xa → xb, za → zb: độ dốc g của ô (0 = không có đảo). */
function islandGrid(e: EndTerrain, xa: number, za: number, xb: number, zb: number) {
  const R = END.OUTER_REACH, [A, B, M, C] = END.OUTER_K, cell = (v: number): number => Math.trunc(Math.trunc(v / 8) / 2);
  const i0 = cell(xa) - R - 1, j0 = cell(za) - R - 1, w = cell(xb) + R + 2 - i0, d = cell(zb) + R + 2 - j0, g = new Float32Array(w * d);
  for (let a = 0; a < w; a++)
    for (let b = 0; b < d; b++) {
      const o = i0 + a, p = j0 + b;
      if (o * o + p * p > END.OUTER_MIN_SQ && e.noiseAt(o, p) < END.OUTER_NOISE) g[a * d + b] = (Math.abs(o) * A + Math.abs(p) * B) % M + C;
    }
  const memo = new Map<number, number>();
  /** = EndTerrain.islands(x, z). */
  return (x: number, z: number): number => {
    const X = Math.trunc(x / 8), Z = Math.trunc(z / 8), i = Math.trunc(X / 2), j = Math.trunc(Z / 2), k = X % 2, l = Z % 2;
    const main = (clamp(END.MAIN_R - Math.hypot(x, z), END.CLAMP[0], END.CLAMP[1]) - END.MAIN_OFFSET) / END.MAIN_DIV;
    const key = (X - i0 * 2) * 65536 + (Z - j0 * 2);
    let f = memo.get(key);
    if (f !== undefined) return Math.max(main, (f - END.MAIN_OFFSET) / END.MAIN_DIV);
    f = END.CLAMP[0];
    for (let dm = -R; dm <= R; dm++)
      for (let dn = -R; dn <= R; dn++) {
        const s = g[(i + dm - i0) * d + (j + dn - j0)]!;
        if (s === 0) continue;
        const h = k - dm * 2, q = l - dn * 2;
        f = Math.max(f, clamp(100 - Math.sqrt(h * h + q * q) * s, END.CLAMP[0], END.CLAMP[1]));
      }
    memo.set(key, f);
    return Math.max(main, (f - END.MAIN_OFFSET) / END.MAIN_DIV);
  };
}

/** Biome theo chunk (= EndTerrain.biomeAt) từ hàm mật độ. */
function biome(dens: (x: number, z: number) => number, x: number, z: number): number {
  const cx = x >> 4, cz = z >> 4;
  if (cx * cx + cz * cz <= END.BIOME_MAIN_SQ) return EB.THE_END;
  const e = dens((cx * 2 + 1) * 8, (cz * 2 + 1) * 8);
  return e > END.HIGHLANDS ? EB.HIGHLANDS : e >= END.MIDLANDS ? EB.MIDLANDS : e < END.SMALL_ISLANDS ? EB.SMALL_ISLANDS : EB.BARRENS;
}

/** Điền ô bản đồ: kind[i] = biome (≥ 0) hoặc −1 (khoảng không), h[i] = độ cao mặt. xs / zs: tọa độ mẫu theo cột / hàng. */
export function endMapTile(e: EndTerrain, scale: number, xs: number[], zs: number[], out: (i: number, biome: number, y: number) => void): void {
  const n = xs.length, C = END.CELL_XZ;
  const dens = islandGrid(e, xs[0]! - 16, zs[0]! - 16, xs[n - 1]! + 16, zs[n - 1]! + 16); // ±16: góc ô nội suy, tâm chunk (biome)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = xs[i]!, z = zs[j]!, v = dens(x, z);
      let y = -1;
      if (scale >= MAP_END.FAST_SCALE) y = v > MAP_END.LAND ? clamp(Math.round(MAP_END.Y0 + MAP_END.YK * v), 0, 127) : -1;
      else {
        const cx = Math.floor(x / C) * C, cz = Math.floor(z / C) * C;
        if (Math.max(dens(cx, cz), dens(cx + C, cz), dens(cx, cz + C), dens(cx + C, cz + C)) >= MAP_END.REJECT) y = e.surfaceY(x, z, 80);
      }
      out(j * n + i, y < 0 ? -1 : biome(dens, x, z), y);
    }
}
