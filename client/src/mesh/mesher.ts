// Dựng mesh cho chunk giữa của một vùng 3x3 chunk (đã có ánh sáng), chia thành 8 đoạn
// 16 block. Chỉ vẽ mặt lộ; AO + ánh sáng mượt theo đỉnh; nước hạ 1/8, tối dần theo độ sâu.
// Đỉnh theo tọa độ trong chunk (0..16) để giữ chính xác ở xa gốc tọa độ.
import {
  BED_PARTS, B, BLOCKS, CHUNK_HEIGHT, COLORS, chestHalf, chestTrapped, facingDir, furnaceLit, liquidFalling, liquidLevel, withColor,
} from "../../../shared/src/index.js";
import type { TileUV } from "../atlas.js";
import { BLOCK_ID_LIMIT, regionIndex, type Region } from "../../../shared/src/index.js";
import { GeomBuilder, type MeshArrays } from "./geomBuilder.js";
import { addSpecial, type SpecialUv } from "./specialBlocks.js";
import { sectionConnectivity } from "./connectivity.js";
import { SCULK_TEX } from "./sculkMesh.js";
import { REDSTONE_MODEL_TEXTURES } from "./nativeRedstoneModels.js";

export const SECTION_H = 16;
export const SECTIONS = CHUNK_HEIGHT / SECTION_H;

type Vec3 = readonly [number, number, number];
interface FaceDef { n: Vec3; u: Vec3; v: Vec3; shade: number; slot: 0 | 1 | 2 | 3 }
// u × v = n để đỉnh xếp ngược chiều kim đồng hồ nhìn từ ngoài
const FACES: readonly FaceDef[] = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], shade: 0.6, slot: 2 },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], shade: 0.6, slot: 2 },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], shade: 1.0, slot: 0 },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], shade: 0.5, slot: 1 },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], shade: 0.8, slot: 3 },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], shade: 0.8, slot: 2 },
];
/** Mặt (chỉ số trong FACES) quay về hướng d: 0 Nam (+Z), 1 Tây (−X), 2 Bắc (−Z), 3 Đông (+X). */
const FACE_OF_DIR = [4, 1, 5, 0] as const;
const CORNERS: ReadonlyArray<readonly [number, number]> = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const AO_LEVELS = [0.5, 0.68, 0.84, 1.0] as const;
const LIQUID_TOP = 14 / 16;
const LAYER_TOP = 2 / 16;
// texture nước gốc ngả tím; nhuộm xanh cho giống nước hơn
const WATER_TINT = [0.55, 0.75, 1.0] as const;
const NO_TINT = [1, 1, 1] as const;
const UNDERWATER_FALLOFF = 0.35; // càng lớn đáy sâu càng tối nhanh

const OPAQUE = new Uint8Array(BLOCK_ID_LIMIT);
const CUBE_SOLID = new Uint8Array(BLOCK_ID_LIMIT); // khối đầy đủ, che mặt kề
for (const b of BLOCKS) {
  OPAQUE[b.id] = b.opaque ? 1 : 0;
  CUBE_SOLID[b.id] = b.render === "cube" && !b.transparent ? 1 : 0;
}

/** Texture theo giai đoạn 0..7 của cây trồng (4 ảnh cho 8 giai đoạn: chia như bản gốc). */
const STAGE4 = [0, 0, 1, 1, 2, 2, 2, 3];
export const CROP_TEX: Readonly<Record<number, readonly string[]>> = {
  [B.WHEAT]: Array.from({ length: 8 }, (_, i) => `wheat_${i}`),
  [B.CARROTS]: STAGE4.map((k) => `carrots_${k}`),
  [B.POTATOES]: STAGE4.map((k) => `potatoes_${k}`),
  [B.BEETROOTS]: [0, 1, 2, 3].map((k) => `beetroots_${k}`),
  [B.NETHER_WART]: [0, 1, 1, 2].map((k) => `nether_wart_stage${k}`), // (10b) tuổi 0..3
};
export const STEM_ATTACHED_TEX: Readonly<Record<number, string>> = {
  [B.MELON_STEM]: "melon_stem_attached",
  [B.PUMPKIN_STEM]: "pumpkin_stem_attached",
};

/** (10d2) Ảnh mỏ neo hồi sinh: mặt trên tắt / sáng, mặt bên nạp 0..4. */
export const ANCHOR_TEX = ["respawn_anchor_top_off", "respawn_anchor_top", ...[0, 1, 2, 3, 4].map((i) => `respawn_anchor_side${i}`)];

/** (12d) Rương bẫy (trên, dưới, bên, trước, trước nửa B, trước nửa A) và mặt trước đứng của máy phân phát / thả. */
export const MACHINE_TEX = ["trapped_chest_top", "trapped_chest_side", "trapped_chest_front", "trapped_chest_front_b", "trapped_chest_front_a",
  "dispenser_front_vertical", "dropper_front_vertical"];

export interface UvTable extends SpecialUv {
  snowSide: TileUV;
  furnaceOn: TileUV;
  chestFront: [TileUV, TileUV]; // mặt trước rương đôi theo nửa A, nửa B (khóa ở giữa)
  trapped: TileUV[]; // (12d) rương bẫy: [trên, dưới, bên, trước, trước nửa A, trước nửa B] theo chỉ số ô như blocks
  verticalFront: Partial<Record<number, TileUV>>; // (12d) máy phân phát / thả quay lên / xuống
  anchor: TileUV[]; // (10d2) mỏ neo hồi sinh: mặt trên tắt / sáng, mặt bên theo số lần nạp 0..4
}

export function buildUvTable(uv: (name: string) => TileUV, dragonHead?: TileUV): UvTable {
  return {
    blocks: BLOCKS.map((b) => [uv(b.tex.top), uv(b.tex.bottom), uv(b.tex.side), uv(b.tex.front ?? b.tex.side)]),
    snowSide: uv("snow_side"),
    railCurved: uv("rail_curved"),
    railT: uv("rail_t"),
    railCross: uv("rail_cross"),
    bedFootSide: uv("bed_foot_side"),
    bedHeadEnd: uv("bed_head_end"),
    bedFootEnd: uv("bed_foot_end"),
    furnaceOn: uv("furnace_front_on"),
    chestFront: [uv("chest_front_b"), uv("chest_front_a")], // nửa A nằm bên phải khi nhìn mặt trước
    trapped: ["trapped_chest_top", "trapped_chest_top", "trapped_chest_side", "trapped_chest_front", "trapped_chest_front_b", "trapped_chest_front_a"].map(uv),
    verticalFront: { [B.DISPENSER]: uv("dispenser_front_vertical"), [B.DROPPER]: uv("dropper_front_vertical") },
    anchor: ANCHOR_TEX.map(uv),
    farmlandWet: uv("farmland_wet"),
    cauldronWater: uv("water_cauldron"), // (11p)
    dragonHead,
    sculk: Object.fromEntries(SCULK_TEX.map(name => [name, uv(name)])),
    redstone: Object.fromEntries(REDSTONE_MODEL_TEXTURES.map(name => [name, uv(name)])),
    crops: BLOCKS.map((b) => CROP_TEX[b.id]?.map(uv)),
    // block có màu (Giai đoạn 4f): [id][màu][trên, dưới, bên, trước]
    colored: BLOCKS.map((b) => b.colorTex && COLORS.map((_, c) => {
      const t = b.colorTex!;
      return [uv(withColor(t.top, c)), uv(withColor(t.bottom, c)), uv(withColor(t.side, c)), uv(withColor(t.side, c))];
    })),
    beds: COLORS.map((c) => Object.fromEntries(BED_PARTS.map((p) => [p, uv(`${c}_bed_${p}`)])) as Record<(typeof BED_PARTS)[number], TileUV>),
    stemAttached: BLOCKS.map((b) => (STEM_ATTACHED_TEX[b.id] ? uv(STEM_ATTACHED_TEX[b.id]!) : undefined)),
  };
}

export interface SectionMesh {
  solid: MeshArrays | null; // khối + cắt alpha (lá, cỏ, kính, ray...) + dung nham
  water: MeshArrays | null; // nước bán trong suốt
  glass: MeshArrays | null; // kính màu, tấm kính màu (bán trong suốt, pha trộn) — Giai đoạn 4f
  conn: Uint8Array; // độ thông giữa 6 mặt của đoạn (ẩn hang khuất)
}

function waterDepth(at: (x: number, y: number, z: number) => number, x: number, y: number, z: number): number {
  let d = 0;
  while (d < 32 && at(x, y + d, z) === B.WATER) d++;
  return d;
}

function underwaterTint(depth: number): readonly [number, number, number] {
  const k = Math.exp(-UNDERWATER_FALLOFF * depth);
  return [0.18 + 0.82 * k, 0.28 + 0.72 * k, 0.5 + 0.5 * k];
}

/** Mặt trên chất lỏng theo mức trong dữ liệu phụ (nguồn 14/16, mức càng cao càng thấp). */
function liquidTop(meta: number): number {
  if (liquidFalling(meta)) return LIQUID_TOP;
  return (LIQUID_TOP * (8 - liquidLevel(meta))) / 8;
}

/** region: block + dữ liệu phụ của vùng 3x3 chunk; light: ánh sáng cùng chỉ số. Trả về 8 đoạn của chunk giữa. */
export function meshRegion(region: Region, light: Uint8Array, uvt: UvTable): SectionMesh[] {
  const blocks = region.blocks, metas = region.meta;
  const at = (x: number, y: number, z: number): number => {
    if (y >= CHUNK_HEIGHT) return B.AIR;
    if (y < 0) return B.BEDROCK;
    return blocks[regionIndex(x + 16, y, z + 16)]!;
  };
  const mt = (x: number, y: number, z: number): number =>
    y >= CHUNK_HEIGHT || y < 0 ? 0 : metas[regionIndex(x + 16, y, z + 16)]!;
  // chiều cao mặt chất lỏng tại góc ô (cx, cz): trung bình 4 ô chung góc (nguồn nặng gấp 10, ô trống
  // tính 0, block đặc bỏ qua); có chất lỏng cùng loại phía trên thì đầy ô → mặt nước dốc liền mạch
  const liquidCorner = (id: number, cx: number, y: number, cz: number): number => {
    let sum = 0, n = 0;
    for (let k = 0; k < 4; k++) {
      const a = cx - (k & 1), b = cz - (k >> 1);
      if (at(a, y + 1, b) === id) return 1;
      const nid = at(a, y, b);
      if (nid === id) {
        const h = liquidTop(mt(a, y, b)), w = h >= LIQUID_TOP ? 10 : 1;
        sum += h * w;
        n += w;
      } else if (!CUBE_SOLID[nid]) n++;
    }
    return n > 0 ? sum / n : LIQUID_TOP;
  };
  const sky = (x: number, y: number, z: number): number =>
    y >= CHUNK_HEIGHT ? 15 : y < 0 ? 0 : light[regionIndex(x + 16, y, z + 16)]! >> 4;
  const blk = (x: number, y: number, z: number): number =>
    y >= CHUNK_HEIGHT || y < 0 ? 0 : light[regionIndex(x + 16, y, z + 16)]! & 15;
  const pos = new Float32Array(12), uvArr = new Float32Array(8), rgb = new Float32Array(12), lit = new Float32Array(8);
  const out: SectionMesh[] = [];

  for (let sy = 0; sy < SECTIONS; sy++) {
    const solid = new GeomBuilder();
    const water = new GeomBuilder();
    const glass = new GeomBuilder();
    for (let y = sy * SECTION_H; y < (sy + 1) * SECTION_H; y++) {
      for (let z = 0; z < 16; z++) {
        for (let x = 0; x < 16; x++) {
          const id = at(x, y, z);
          if (id === B.AIR || id === B.REDSTONE_WIRE) continue;
          const def = BLOCKS[id]!;
          if (def.render === "none") continue;
          const cellLight = [sky(x, y, z) / 15, blk(x, y, z) / 15];
          const meta = mt(x, y, z);
          if (addSpecial(def.translucent ? glass : solid, id, meta, x, y, z, at, uvt, cellLight)) continue;

          const isWater = id === B.WATER;
          const isLiquid = def.render === "liquid";
          const isLayer = def.render === "layer";
          const builder = isWater ? water : def.translucent ? glass : solid;
          const top = isLiquid ? (at(x, y + 1, z) === id ? 1 : liquidTop(meta)) : isLayer ? LAYER_TOP : 1;
          // block có hướng (lò, rương): mặt trước quay theo dữ liệu phụ
          const machine = def.meta === "dispenser" ? meta & 7 : -1; // (12d) mặt trước 6 hướng; quay lên / xuống dùng mặt trước đứng
          const frontFace: number = def.meta === "facing" || def.meta === "chest" ? FACE_OF_DIR[facingDir(meta)]!
            : machine >= 0 ? (machine < 4 ? FACE_OF_DIR[machine]! : machine === 4 ? 2 : 3) : -1;
          const trapped = id === B.CHEST && chestTrapped(meta);
          const snowAbove = id === B.GRASS && at(x, y + 1, z) === B.SNOW_LAYER;

          for (let fi = 0; fi < 6; fi++) {
            const f = FACES[fi]!;
            const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
            if (ny < 0) continue;
            const nid = at(nx, ny, nz);
            if (CUBE_SOLID[nid]) continue;
            if (nid === id && def.transparent) continue; // lá–lá, nước–nước, kính–kính
            if (isLiquid && nid === id) continue;
            if (isLayer && f.n[1] === -1) continue;
            if (isLiquid && f.n[1] === 1 && top === 1) continue;

            const depth = !isWater && nid === B.WATER ? waterDepth(at, nx, ny, nz) : 0;
            const tint = isWater ? WATER_TINT : depth > 0 ? underwaterTint(depth) : NO_TINT;
            const slot = frontFace < 0 || f.n[1] !== 0 ? f.slot : fi === frontFace ? 3 : 2;
            let uv = def.colorTex ? uvt.colored[id]![meta & 15]![slot]! : uvt.blocks[id]![slot]!;
            if (fi === frontFace && id === B.FURNACE && furnaceLit(meta)) uv = uvt.furnaceOn;
            if (trapped) uv = uvt.trapped[slot]!;
            if (fi === frontFace && id === B.CHEST && chestHalf(meta) > 0) uv = trapped ? uvt.trapped[3 + chestHalf(meta)]! : uvt.chestFront[chestHalf(meta) - 1]!;
            if (machine >= 4) uv = fi === frontFace ? uvt.verticalFront[id]! : uvt.blocks[id]![0]!;
            if (id === B.RESPAWN_ANCHOR && f.n[1] >= 0) uv = uvt.anchor[f.n[1] === 1 ? (meta & 7 ? 1 : 0) : 2 + Math.min(4, meta & 7)]!; // (10d2)
            if (snowAbove && f.n[1] === 0) uv = uvt.snowSide;
            const vTop = f.n[1] === 0 ? uv.v0 + (uv.v1 - uv.v0) * top : uv.v1;
            const nSky = sky(nx, ny, nz), nBlk = blk(nx, ny, nz);

            for (let k = 0; k < 4; k++) {
              const [us, vs] = CORNERS[k]!;
              let cy = 0.5 + f.n[1] * 0.5 + (f.u[1] * us + f.v[1] * vs) * 0.5;
              pos[k * 3] = x + 0.5 + f.n[0] * 0.5 + (f.u[0] * us + f.v[0] * vs) * 0.5;
              pos[k * 3 + 2] = z + 0.5 + f.n[2] * 0.5 + (f.u[2] * us + f.v[2] * vs) * 0.5;
              if (cy > 0.99) cy = isLiquid && top < 1 ? liquidCorner(id, Math.round(pos[k * 3]!), y, Math.round(pos[k * 3 + 2]!)) : top;
              pos[k * 3 + 1] = y + cy;
              if (isWater) {
                // nước dùng texture riêng lặp lại theo tọa độ block (để trôi được)
                uvArr[k * 2] = f.n[0] !== 0 ? pos[k * 3 + 2]! : pos[k * 3]!;
                uvArr[k * 2 + 1] = f.n[1] !== 0 ? pos[k * 3 + 2]! : pos[k * 3 + 1]!;
              } else {
                uvArr[k * 2] = us < 0 ? uv.u0 : uv.u1;
                uvArr[k * 2 + 1] = vs < 0 ? uv.v0 : vTop;
              }

              let shade = f.shade, s = nSky, bl = nBlk, cnt = 1;
              if (!isLiquid) {
                const ax = nx + f.u[0] * us, ay = ny + f.u[1] * us, az = nz + f.u[2] * us;
                const bx = nx + f.v[0] * vs, by = ny + f.v[1] * vs, bz = nz + f.v[2] * vs;
                const qx = ax + f.v[0] * vs, qy = ay + f.v[1] * vs, qz = az + f.v[2] * vs;
                const s1 = OPAQUE[at(ax, ay, az)]!, s2 = OPAQUE[at(bx, by, bz)]!;
                const c = s1 && s2 ? 1 : OPAQUE[at(qx, qy, qz)]!;
                shade *= AO_LEVELS[s1 && s2 ? 0 : 3 - (s1 + s2 + c)]!;
                // ánh sáng mượt: trung bình các ô không đặc quanh đỉnh
                if (!s1) { s += sky(ax, ay, az); bl += blk(ax, ay, az); cnt++; }
                if (!s2) { s += sky(bx, by, bz); bl += blk(bx, by, bz); cnt++; }
                if (!c) { s += sky(qx, qy, qz); bl += blk(qx, qy, qz); cnt++; }
              }
              rgb[k * 3] = shade * tint[0];
              rgb[k * 3 + 1] = shade * tint[1];
              rgb[k * 3 + 2] = shade * tint[2];
              lit[k * 2] = s / cnt / 15;
              lit[k * 2 + 1] = def.lightEmit > 0 ? def.lightEmit / 15 : bl / cnt / 15;
            }
            builder.quad(pos, uvArr, rgb, lit);
          }
        }
      }
    }
    out.push({ solid: solid.build(), water: water.build(), glass: glass.build(), conn: sectionConnectivity(blocks, sy, SECTION_H) });
  }
  return out;
}
