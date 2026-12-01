import { B } from "../blocks.js";
import { isFullSolid } from "../blockRules.js";
import { blockIndex, CHUNK_HEIGHT } from "../chunk.js";
import { ANCIENT_CITY as C, DEEP_DARK as D, SCULK_FACES } from "../deepDarkConstants.js";
import { hashInts } from "../rng.js";
import { insideAncientBox, type AncientCity } from "./ancientCityPlan.js";
import { paintPiece } from "./structPaint.js";

const replaceable = new Set<number>([B.STONE, B.DEEPSLATE, B.COBBLED_DEEPSLATE, B.SCULK]);
const rand = (seed: number, x: number, y: number, z: number, salt: number) => hashInts(seed, x, y, z, salt) / 4294967296;

export function paintAncientCities(seed: number, data: Uint16Array, meta: Uint8Array, cx: number, cz: number, plans: readonly AncientCity[]): void {
  const wx = cx * 16, wz = cz * 16, set = (i: number, id: number, m = 0) => { data[i] = id; meta[i] = m; };
  for (const plan of plans) {
    for (const b of plan.boxes) {
      for (let z = Math.max(0, b.z0 - wz); z <= Math.min(15, b.z1 - wz); z++) for (let x = Math.max(0, b.x0 - wx); x <= Math.min(15, b.x1 - wx); x++) {
        for (let y = b.y0; y <= b.y1; y++) set(blockIndex(x, y, z), B.AIR);
        for (let y = Math.max(1, b.y0 - C.MARGIN); y < b.y0; y++) {
          const i = blockIndex(x, y, z);
          if (!isFullSolid(data[i]!)) set(i, B.DEEPSLATE);
        }
      }
    }
    for (const p of plan.pieces) paintPiece(p, data, meta, cx, cz);
    for (const p of plan.patches) {
      const r = C.SCULK_SPREAD;
      for (let z = Math.max(0, p.z - wz - r); z <= Math.min(15, p.z - wz + r); z++) for (let x = Math.max(0, p.x - wx - r); x <= Math.min(15, p.x - wx + r); x++) {
        if (Math.hypot(x + wx - p.x, z + wz - p.z) > r) continue;
        for (let y = Math.max(2, p.y - C.SCULK_VERTICAL); y <= Math.min(CHUNK_HEIGHT - 2, p.y + C.SCULK_VERTICAL); y++) {
          const i = blockIndex(x, y, z), f = blockIndex(x, y - 1, z);
          if (data[i] !== B.AIR || plan.entry.x === x + wx && plan.entry.z === z + wz && Math.abs(y - plan.entry.y) < 2) continue;
          if (!plan.boxes.some(b => insideAncientBox(b, x + wx, y, z + wz, C.MARGIN - 1))) continue;
          if (replaceable.has(data[f]!) && rand(seed, x + wx, y, z + wz, 0x84a) < C.SCULK_FLOOR) {
            set(f, B.SCULK);
            if (data[blockIndex(x, y + 1, z)] !== B.AIR) continue;
            const n = rand(seed, x + wx, y, z + wz, 0x84b);
            if (n < C.SHRIEKER) set(i, B.SCULK_SHRIEKER, D.CAN_SUMMON);
            else if (n < C.SHRIEKER + C.CATALYST) set(i, B.SCULK_CATALYST);
            else if (n < C.SHRIEKER + C.CATALYST + C.SENSOR) set(i, B.SCULK_SENSOR);
          } else if (rand(seed, x + wx, y, z + wz, 0x84c) < C.SCULK_VEIN) {
            let mask = 0;
            for (const [side, [dx, dy, dz]] of SCULK_FACES.entries()) {
              const tx = x + dx, tz = z + dz;
              if (tx < 0 || tx > 15 || tz < 0 || tz > 15) continue;
              if (replaceable.has(data[blockIndex(tx, y + dy, tz)]!)) mask |= 1 << side;
            }
            if (mask) set(i, B.SCULK_VEIN, mask);
          }
        }
      }
    }
  }
}
