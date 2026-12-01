// Hộp nhận đòn nhiều phần của rồng (EnderDragon.aiStep — tickPart; EnderDragonPart): đầu 1 × 1, cổ 3 × 3, thân 5 × 3, 2 cánh 4 × 2,
// 3 khúc đuôi 2 × 2; vị trí theo hướng đầu rồng. Sinh vật khác: một hộp như cũ. Dùng chung cho đánh tay (client + server) và tên bắn.
import { mobBox, type MobDef } from "./mobTypes.js";
import { WARDEN, wardenLow } from "./deepDarkConstants.js";
import { rayBox } from "./combat.js";

/** [tên, tiến về phía đầu, sang phải, lên, rộng, cao]. Đầu / cổ nâng 1.5 block cho khớp hình vẽ (Minecraft để hộp đầu thấp hơn đầu vẽ
 * ~1.5 block — chém đúng đầu nhìn thấy lại không tính trúng đầu). */
const PARTS: readonly [string, number, number, number, number, number][] = [
  ["head", 6.5, 0, 1.5, 1, 1], ["neck", 5.5, 0, 1.5, 3, 3], ["body", 0.5, 0, 0, 5, 3],
  ["wing", 0, 4.5, 2, 4, 2], ["wing", 0, -4.5, 2, 4, 2],
  ["tail", -3.5, 0, 1.5, 2, 2], ["tail", -5.5, 0, 1.5, 2, 2], ["tail", -7.5, 0, 1.5, 2, 2],
];

export interface MobPart { name: string; box: number[] }

/**
 * Các phần của rồng ở (x, y, z) chân, hướng yaw (hệ của game: yaw 0 nhìn về −Z). headDy: đầu / cổ lệch lên xuống (đang đậu −1; đang bay:
 * độ cao 5 tick trước − hiện tại). pad: nới hộp.
 */
export function dragonParts(x: number, y: number, z: number, yaw: number, headDy: number, pad = 0): MobPart[] {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
  return PARTS.map(([name, f, r, up, w, h]) => {
    const cx = x + fx * f + rx * r, cz = z + fz * f + rz * r, cy = y + up + (name === "head" || name === "neck" ? headDy : 0), hw = w / 2 + pad;
    return { name, box: [cx - hw, cy - pad, cz - hw, cx + hw, cy + h + pad, cz + hw] };
  });
}

/** Tia (o, d) trúng sinh vật: khoảng cách + có trúng đầu rồng không; null nếu trượt. */
export function mobRay(def: MobDef, x: number, y: number, z: number, scale: number, yaw: number, headDy: number, pad: number,
  o: readonly number[], d: readonly number[], pose = 0): { t: number; head: boolean } | null {
  if (def.key !== "ender_dragon") {
    const box = mobBox(def, x, y, z, scale, pad);
    if (def.key === "warden" && wardenLow(pose)) box[4] = y + WARDEN.LOW_HEIGHT + pad;
    const t = rayBox(o, d, box);
    return t === null ? null : { t, head: false };
  }
  let best: { t: number; head: boolean } | null = null;
  for (const p of dragonParts(x, y, z, yaw, headDy, pad)) {
    const t = rayBox(o, d, p.box);
    if (t !== null && (!best || t < best.t)) best = { t, head: p.name === "head" };
  }
  return best;
}
