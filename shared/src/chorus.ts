// Cây / hoa chorus (Giai đoạn 11b; dịch từ client.jar ChorusPlantBlock, ChorusFlowerBlock). Cây nối 6 hướng như ống: nối với cây / hoa
// chorus, mặt dưới nối cả đá End. Luật đỡ của cây: có cây khác cạnh ngang thì cần ít nhất một ô trên / dưới trống; đứng được khi ô dưới
// là cây / đá End, hoặc một cây cạnh ngang đứng trên cây / đá End. Hoa mọc dần (random tick) thành cây; dựng cả cây khi sinh thế giới.
import { B } from "./blocks.js";
import { HDX, HDZ } from "./blockMeta.js";
import type { BlockBox } from "./blocks.js";
import type { Rng } from "./rng.js";

export const CHORUS_DEAD = 5; // tuổi hoa tàn
type IdAt = (x: number, y: number, z: number) => number;
const DIRS6 = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as const;

export const isChorus = (id: number): boolean => id === B.CHORUS_PLANT || id === B.CHORUS_FLOWER;
const supports = (id: number): boolean => id === B.END_STONE; // thẻ supports_chorus_plant / supports_chorus_flower

/** Cây chorus nối về hướng d (chỉ số DIRS6: 0 lên, 1 xuống, 2 +X, 3 −X, 4 +Z, 5 −Z) không. */
export function chorusJoins(n: number, d: number): boolean {
  return isChorus(n) || (d === 1 && supports(n));
}

/** Hộp của cây chorus: lõi cạnh 1 − 2a + tay nối ra mép ô (a = 3/16 va chạm, 4/16 hình vẽ). */
export function chorusBoxes(x: number, y: number, z: number, idAt: IdAt, a: number): BlockBox[] {
  const b = 1 - a, out: BlockBox[] = [[a, a, a, b, b, b]];
  const arms: BlockBox[] = [[a, b, a, b, 1, b], [a, 0, a, b, a, b], [b, a, a, 1, b, b], [0, a, a, a, b, b], [a, a, b, b, b, 1], [a, a, 0, b, b, a]];
  DIRS6.forEach(([dx, dy, dz], d) => { if (chorusJoins(idAt(x + dx, y + dy, z + dz), d)) out.push(arms[d]!); });
  return out;
}

/** ChorusPlantBlock.canSurvive. */
export function chorusPlantSurvives(idAt: IdAt, x: number, y: number, z: number): boolean {
  const below = idAt(x, y - 1, z), blocked = idAt(x, y + 1, z) !== B.AIR && below !== B.AIR;
  for (let d = 0; d < 4; d++) {
    const nx = x + HDX[d]!, nz = z + HDZ[d]!;
    if (idAt(nx, y, nz) !== B.CHORUS_PLANT) continue;
    if (blocked) return false;
    const under = idAt(nx, y - 1, nz);
    if (under === B.CHORUS_PLANT || supports(under)) return true;
  }
  return below === B.CHORUS_PLANT || supports(below);
}

/** ChorusFlowerBlock.canSurvive: trên cây / đá End, hoặc lơ lửng cạnh đúng một cây chorus (ba cạnh còn lại trống). */
export function chorusFlowerSurvives(idAt: IdAt, x: number, y: number, z: number): boolean {
  const below = idAt(x, y - 1, z);
  if (below === B.CHORUS_PLANT || supports(below)) return true;
  if (below !== B.AIR) return false;
  let found = false;
  for (let d = 0; d < 4; d++) {
    const n = idAt(x + HDX[d]!, y, z + HDZ[d]!);
    if (n === B.CHORUS_PLANT) {
      if (found) return false;
      found = true;
    } else if (n !== B.AIR) return false;
  }
  return found;
}

/** Bốn ô ngang quanh (x, y, z) trống (trừ hướng except). */
function sidesEmpty(idAt: IdAt, x: number, y: number, z: number, except: number): boolean {
  for (let d = 0; d < 4; d++) if (d !== except && idAt(x + HDX[d]!, y, z + HDZ[d]!) !== B.AIR) return false;
  return true;
}
const opposite = (d: number): number => (d + 2) & 3;

export interface ChorusWorld {
  idAt: IdAt;
  set(x: number, y: number, z: number, id: number, meta: number): void;
  maxY: number;
}

/** Random tick của hoa chorus (ChorusFlowerBlock.randomTick): mọc lên, tỏa ngang hoặc tàn. */
export function chorusFlowerTick(w: ChorusWorld, x: number, y: number, z: number, age: number, rng: Rng): void {
  const at = w.idAt;
  if (age >= CHORUS_DEAD || at(x, y + 1, z) !== B.AIR || y + 1 >= w.maxY) return;
  let grow = false, onStone = false;
  const below = at(x, y - 1, z);
  if (supports(below)) grow = true;
  else if (below === B.CHORUS_PLANT) {
    let j = 1;
    for (let k = 0; k < 4; k++) {
      const s = at(x, y - (j + 1), z);
      if (s !== B.CHORUS_PLANT) {
        if (supports(s)) onStone = true;
        break;
      }
      j++;
    }
    if (j < 2 || j <= Math.floor(rng() * (onStone ? 5 : 4))) grow = true;
  } else if (below === B.AIR) grow = true;
  if (grow && sidesEmpty(at, x, y + 1, z, -1) && at(x, y + 2, z) === B.AIR) {
    w.set(x, y, z, B.CHORUS_PLANT, 0);
    w.set(x, y + 1, z, B.CHORUS_FLOWER, age);
  } else if (age < 4) {
    let n = Math.floor(rng() * 4) + (onStone ? 1 : 0), spread = false;
    for (; n > 0; n--) {
      const d = Math.floor(rng() * 4), nx = x + HDX[d]!, nz = z + HDZ[d]!;
      if (at(nx, y, nz) === B.AIR && at(nx, y - 1, nz) === B.AIR && sidesEmpty(at, nx, y, nz, opposite(d))) {
        w.set(nx, y, nz, B.CHORUS_FLOWER, age + 1);
        spread = true;
      }
    }
    w.set(x, y, z, spread ? B.CHORUS_PLANT : B.CHORUS_FLOWER, spread ? 0 : CHORUS_DEAD);
  } else w.set(x, y, z, B.CHORUS_FLOWER, CHORUS_DEAD);
}

/** Dựng cả cây khi sinh thế giới (ChorusFlowerBlock.generatePlant + growTreeRecursive), gốc ở (x, y, z). */
export function generateChorusPlant(w: ChorusWorld, x: number, y: number, z: number, rng: Rng, maxDist: number): void {
  w.set(x, y, z, B.CHORUS_PLANT, 0);
  grow(w, x, y, z, rng, x, z, maxDist, 0);
}

function grow(w: ChorusWorld, bx: number, by: number, bz: number, rng: Rng, rx: number, rz: number, maxDist: number, iter: number): void {
  const at = w.idAt;
  let h = Math.floor(rng() * 4) + 1;
  if (iter === 0) h++;
  for (let j = 0; j < h; j++) {
    if (by + j + 1 >= w.maxY || !sidesEmpty(at, bx, by + j + 1, bz, -1)) return;
    w.set(bx, by + j + 1, bz, B.CHORUS_PLANT, 0);
    w.set(bx, by + j, bz, B.CHORUS_PLANT, 0);
  }
  let branched = false;
  if (iter < 4) {
    let k = Math.floor(rng() * 4);
    if (iter === 0) k++;
    for (let l = 0; l < k; l++) {
      const d = Math.floor(rng() * 4), px = bx + HDX[d]!, py = by + h, pz = bz + HDZ[d]!;
      if (Math.abs(px - rx) < maxDist && Math.abs(pz - rz) < maxDist && at(px, py, pz) === B.AIR && at(px, py - 1, pz) === B.AIR &&
        sidesEmpty(at, px, py, pz, opposite(d))) {
        branched = true;
        w.set(px, py, pz, B.CHORUS_PLANT, 0);
        w.set(px - HDX[d]!, py, pz - HDZ[d]!, B.CHORUS_PLANT, 0);
        grow(w, px, py, pz, rng, rx, rz, maxDist, iter + 1);
      }
    }
  }
  if (!branched && by + h < w.maxY) w.set(bx, by + h, bz, B.CHORUS_FLOWER, CHORUS_DEAD);
}
