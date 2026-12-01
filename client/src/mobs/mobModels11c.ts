// Model rồng hư không + tinh thể ender (Giai đoạn 11c1), khai báo tay theo EnderDragonModel / EndCrystalModel trong client.jar (đọc
// bytecode: hộp, UV, điểm xoay; công cụ dump sẵn có đọc sai UV kiểu addBox có tên). Ảnh dragon.png 256 × 256, mắt dragon_eyes.png (phát
// sáng). Cổ 5 khúc + đuôi 12 khúc cùng hình (hộp 10 × 10 × 10 + vảy), vị trí / góc tính lại mỗi khung (mobPose11c.ts).
import type { ModelDef, PartDef } from "./mobModelDefs.js";
import { DRAGON_HEAD_CUBES, DRAGON_JAW, DRAGON_JAW_PIVOT } from "../../../shared/src/dragonHead.js";

type Cube = { uv: [number, number]; box: number[]; inflate: number; mirror: boolean };
const cube = (uv: [number, number], box: number[], mirror = false): Cube => ({ uv, box, inflate: 0, mirror });
const SPINE = [cube([192, 104], [-5, -5, -5, 10, 10, 10]), cube([48, 0], [-1, -9, -3, 2, 4, 6])];

/** Chân: [tên, điểm xoay (so với phần cha), góc X, hộp, UV]. */
const LEG: [string, number[], number, number[], [number, number]][] = [
  ["front_leg", [12, 0, -6], 1.3, [-4, -4, -4, 8, 24, 8], [112, 104]],
  ["front_leg_tip", [0, 20, -1], -0.5, [-3, -1, -3, 6, 24, 6], [226, 138]],
  ["front_foot", [0, 23, 0], 0.75, [-4, 0, -12, 8, 4, 16], [144, 104]],
  ["hind_leg", [16, -4, 34], 1, [-8, -4, -8, 16, 32, 16], [0, 0]],
  ["hind_leg_tip", [0, 32, -4], 0.5, [-6, -2, 0, 12, 32, 12], [196, 0]],
  ["hind_foot", [0, 31, 4], 0.75, [-9, 0, -20, 18, 6, 24], [112, 0]],
];
const PARENT: Record<string, string> = { front_leg: "body", front_leg_tip: "front_leg", front_foot: "front_leg_tip", hind_leg: "body", hind_leg_tip: "hind_leg", hind_foot: "hind_leg_tip" };

function side(s: "left" | "right"): PartDef[] {
  const k = s === "left" ? 1 : -1, m = s === "left";
  const wing: PartDef[] = [
    { name: `${s}_wing`, parent: "body", uv: [0, 0], box: [0, 0, 0, 0, 0, 0], pivot: [12 * k, -15, -6], zyx: true,
      cubes: [cube([112, 88], m ? [0, -4, -4, 56, 8, 8] : [-56, -4, -4, 56, 8, 8], m), cube([-56, 88], m ? [0, 0, 2, 56, 0, 56] : [-56, 0, 2, 56, 0, 56], m)] },
    { name: `${s}_wing_tip`, parent: `${s}_wing`, uv: [0, 0], box: [0, 0, 0, 0, 0, 0], pivot: [56 * k, 0, 0], zyx: true,
      cubes: [cube([112, 136], m ? [0, -2, -2, 56, 4, 4] : [-56, -2, -2, 56, 4, 4], m), cube([-56, 144], m ? [0, 0, 2, 56, 0, 56] : [-56, 0, 2, 56, 0, 56], m)] },
  ];
  const legs = LEG.map(([n, p, rx, box, uv]): PartDef => ({
    name: `${s}_${n}`, parent: PARENT[n] === "body" ? "body" : `${s}_${PARENT[n]}`, uv, box: box as PartDef["box"],
    pivot: [p[0]! * (PARENT[n] === "body" ? k : 1), p[1]!, p[2]!], rot: [rx, 0, 0], mirror: m, zyx: true,
  }));
  return [...wing, ...legs];
}

const dragonParts: PartDef[] = [
  { name: "body", uv: [0, 0], box: [0, 0, 0, 0, 0, 0], pivot: [0, 20, 8], zyx: true,
    cubes: [cube([0, 0], [-12, -16, -16, 24, 24, 64]), ...[-10, 10, 30].map((z) => cube([220, 53], [-1, -22, z, 2, 6, 12]))] },
  { name: "head", uv: [0, 0], box: [0, 0, 0, 0, 0, 0], pivot: [0, 20, -62], zyx: true,
    cubes: DRAGON_HEAD_CUBES.map((c) => ({ ...c, inflate: 0 })) },
  { name: "jaw", parent: "head", uv: DRAGON_JAW.uv, box: DRAGON_JAW.box, pivot: [...DRAGON_JAW_PIVOT], zyx: true },
  ...Array.from({ length: 5 }, (_, i): PartDef => ({ name: `neck${i}`, uv: [0, 0], box: [0, 0, 0, 0, 0, 0], pivot: [0, 20, -12 - i * 10], zyx: true, cubes: SPINE })),
  ...Array.from({ length: 12 }, (_, i): PartDef => ({ name: `tail${i}`, uv: [0, 0], box: [0, 0, 0, 0, 0, 0], pivot: [0, 10, 60 + i * 10], zyx: true, cubes: SPINE })),
  ...side("left"), ...side("right"),
];

/** Tinh thể: đế 12 × 4 × 12 (chỉ tinh thể trên cột), vỏ kính ngoài 8³ → vỏ trong (× 0.875) → lõi (× 0.875); phóng 2 lần như renderer. */
const crystalParts: PartDef[] = [
  { name: "base", uv: [0, 16], box: [-6, -4, -6, 12, 4, 12], pivot: [0, 24, 0] },
  { name: "outer_glass", uv: [0, 0], box: [-4, -4, -4, 8, 8, 8], pivot: [0, 14, 0] },
  { name: "inner_glass", parent: "outer_glass", uv: [0, 0], box: [-4, -4, -4, 8, 8, 8], pivot: [0, 0, 0] },
  { name: "cube", parent: "inner_glass", uv: [32, 0], box: [-4, -4, -4, 8, 8, 8], pivot: [0, 0, 0] },
];

export const MODELS_11C: Record<string, ModelDef> = {
  ender_dragon: { tex: [256, 256], scale: 1, parts: dragonParts, glow: "ender_dragon_eyes" },
  end_crystal: { tex: [64, 32], scale: 2, parts: crystalParts },
};
