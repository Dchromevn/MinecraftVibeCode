// Quy tắc chỗ bám, đặt và phá block (DESIGN.md 2.2 "Chỗ bám của block"). Thuần túy:
// đọc/ghi qua BlockAccess để client (Giai đoạn 3b) và server (Giai đoạn 5) dùng chung.
import { B, BLOCKS } from "./blocks.js";
import { HDX, HDZ, cellId, cellMeta, doorUpper, torchWall } from "./blockMeta.js";
import { collisionBoxes } from "./blockShapes.js";
import { chestPartner, linkedCell, pairDoors, updateRailsAround, type PlacedCell } from "./placement.js";
import { isShellBox } from "./endCityItems.js";
import { chestMeta, facingDir } from "./blockMeta.js";
import { isFarmPlant, stemDetach } from "./crops.js";
import { isFlower, isLeaves, isSapling } from "./woods.js";
import { SLAB_DOUBLE, isDoor, isFence, isSlab, isStairs, isWall, updateStairsAround } from "./building.js";
import { isPlate, isSwitch, lanternHanging, switchAnchor } from "./decor.js";
import { dustSupport, isDiode } from "./redstone/power.js";
import { PISTON, attachedPiston, isPiston, pistonFront } from "./redstone/piston.js";
import { chorusFlowerSurvives, chorusPlantSurvives } from "./chorus.js";
import { SCULK_FACES } from "./deepDarkConstants.js";

/**
 * Chuột phải vào block này (không ngồi) thì dùng block thay vì đặt / ăn: bàn chế tạo, rương, lò, cửa gỗ mọi loài (cửa sắt
 * chỉ mở bằng nút / cần gạt), nút, cần gạt, giường (7a: ngủ). Client và server dùng chung.
 */
/** (8b3) Đe (cả bản sứt). */
export const isAnvil = (id: number): boolean => id === B.ANVIL || id === B.CHIPPED_ANVIL || id === B.DAMAGED_ANVIL;

export const frameInteraction = (cell: number, sneaking: boolean, held: boolean): boolean => {
  const id = cellId(cell);
  return (id === B.WING_DISPLAY || id === B.ITEM_FRAME) && (!sneaking || !held || !!(cellMeta(cell) & 32));
};

export function isUsableBlock(id: number): boolean {
  if (isDiode(id) || id === B.COMPOSTER || id === B.HOPPER || id === B.DISPENSER || id === B.DROPPER) return true; // (12d)
  return isShellBox(id) || id === B.WING_DISPLAY || id === B.ITEM_FRAME || id === B.ENDER_CHEST || id === B.WORKBENCH || id === B.CHEST || id === B.FURNACE || id === B.BED || id === B.ENCHANTING_TABLE || isAnvil(id) || id === B.GRINDSTONE || id === B.SMITHING_TABLE || id === B.RESPAWN_ANCHOR || id === B.BREWING_STAND || id === B.CAULDRON || (isDoor(id) && id !== B.IRON_DOOR) || isSwitch(id) || id === B.OAK_TRAPDOOR || id === B.OAK_FENCE_GATE || id === B.REDSTONE_WIRE;
}

export interface BlockAccess {
  /** id | dữ liệu phụ << 16; âm = chunk chưa tải. */
  getCell(x: number, y: number, z: number): number;
  /** Ghi block (và báo cho mesh/ánh sáng). */
  setCell(x: number, y: number, z: number, id: number, meta: number): void;
}

/** Block rơi ra (Giai đoạn 4 tạo vật phẩm; 3b chỉ ghi lại). */
export interface Dropped {
  id: number;
  meta: number; // dữ liệu phụ lúc rơi (lúa chín hay chưa)
  forced: boolean; // rơi vì mất chỗ bám / bị đè: không cần công cụ
  x: number;
  y: number;
  z: number;
}

type IdAt = (x: number, y: number, z: number) => number;

/** Khối đầy, không trong suốt: chỗ bám hợp lệ (không tính lá, kính, rào, đất cày...). */
export function isFullSolid(id: number): boolean {
  const d = BLOCKS[id];
  return !!d && d.render === "cube" && d.opaque && d.solid && !d.liquid;
}

/** Có thể đặt đè lên (không khí, chất lỏng, cỏ cao, tuyết phủ). */
export function isReplaceable(id: number): boolean {
  const d = BLOCKS[id];
  return !d || d.render === "none" || d.liquid || id === B.TALLGRASS || id === B.SNOW_LAYER || id === B.FIRE || NETHER_REPLACEABLE.has(id);
}

/** (10b) Cây nhỏ Vực Lửa và lửa linh hồn: đặt đè lên được như cỏ cao. */
const NETHER_REPLACEABLE = new Set<number>([B.SOUL_FIRE, B.CRIMSON_ROOTS, B.WARPED_ROOTS, B.NETHER_SPROUTS]);
/** (10b) Nấm nhỏ, rễ, mầm Vực Lửa mọc trên nylium, đất linh hồn, đất / cỏ / đất cày. */
const FUNGUS_SOIL = new Set<number>([B.CRIMSON_NYLIUM, B.WARPED_NYLIUM, B.SOUL_SOIL, B.GRASS, B.DIRT, B.FARMLAND]);

/** Xương rồng: 4 ô ngang bên cạnh không có block va chạm / dung nham (DESIGN.md 2.13). */
export function cactusSidesFree(idAt: IdAt, x: number, y: number, z: number): boolean {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const n = idAt(x + dx, y, z + dz);
    if (n === B.LAVA || BLOCKS[n]?.solid) return false;
  }
  return true;
}

/** Block ở ô có còn chỗ bám không. */
export function hasSupport(cell: number, x: number, y: number, z: number, idAt: IdAt, cellAt: IdAt = idAt): boolean {
  const id = cellId(cell), m = cellMeta(cell);
  const below = idAt(x, y - 1, z);
  if (isSapling(id) || isFlower(id)) return below === B.GRASS || below === B.DIRT || below === B.FARMLAND;
  if (isSwitch(id)) return isFullSolid(idAt(...switchAnchor(m, x, y, z)));
  if (isPlate(id)) return isFullSolid(below) || isFence(below) || isWall(below);
  if (isDoor(id)) {
    if (doorUpper(m)) return below === id;
    return isFullSolid(below) && idAt(x, y + 1, z) === id;
  }
  switch (id) {
    case B.PISTON_HEAD:
      return !!attachedPiston(cellAt, [x, y, z], m);
    case B.REDSTONE_WIRE: case B.REPEATER: case B.COMPARATOR:
      return dustSupport(cellAt(x, y - 1, z));
    case B.ITEM_FRAME: case B.WING_DISPLAY:
      return isFullSolid(idAt(x - HDX[m & 3]!, y, z - HDZ[m & 3]!));
    case B.SCULK_VEIN:
      return SCULK_FACES.some(([dx, dy, dz], i) => (m & (1 << i)) !== 0 && isFullSolid(idAt(x + dx, y + dy, z + dz)));
    case B.SCULK_SENSOR:
    case B.SCULK_SHRIEKER:
      return isFullSolid(below) || BLOCKS[below]?.render === "slab";
    case B.FIRE:
      return isFullSolid(below);
    case B.SOUL_FIRE: // (10b) chỉ cháy trên cát / đất linh hồn
      return below === B.SOUL_SAND || below === B.SOUL_SOIL;
    case B.CRIMSON_FUNGUS: case B.WARPED_FUNGUS: case B.CRIMSON_ROOTS: case B.WARPED_ROOTS: case B.NETHER_SPROUTS:
      return FUNGUS_SOIL.has(below);
    case B.NETHER_WART:
      return below === B.SOUL_SAND;
    case B.BROWN_MUSHROOM: case B.RED_MUSHROOM: // (11p) nấm: trên khối đặc
      return isFullSolid(below);
    case B.WEEPING_VINES: { // rủ dưới khối đặc / dây khác; xoắn: mọc trên khối đặc / dây khác
      const up = idAt(x, y + 1, z);
      return up === B.WEEPING_VINES || isFullSolid(up);
    }
    case B.TWISTING_VINES:
      return below === B.TWISTING_VINES || isFullSolid(below);
    case B.CARPET:
      return below !== B.AIR && !BLOCKS[below]!.liquid;
    case B.SOUL_LANTERN:
    case B.LANTERN: {
      const n = lanternHanging(m) ? idAt(x, y + 1, z) : below;
      return isFullSolid(n) || isFence(n) || isWall(n);
    }
    case B.CACTUS:
      return (below === B.SAND || below === B.CACTUS) && cactusSidesFree(idAt, x, y, z);
    case B.CHORUS_PLANT: // (11b) phá khúc dưới thì cả cây đổ (settle lan dần lên trên)
      return chorusPlantSurvives(idAt, x, y, z);
    case B.CHORUS_FLOWER:
      return chorusFlowerSurvives(idAt, x, y, z);
    case B.TORCH: case B.SOUL_TORCH: case B.REDSTONE_TORCH: case B.REDSTONE_TORCH_OFF: {
      const wall = torchWall(m);
      // đuốc trên sàn: khối đầy, hoặc đầu cột rào (như đuốc trong hầm mỏ)
      if (wall === null) return isFullSolid(below) || isFence(below) || isWall(below);
      return isFullSolid(idAt(x + HDX[wall]!, y, z + HDZ[wall]!));
    }
    case B.LADDER:
      return isFullSolid(idAt(x + HDX[m & 3]!, y, z + HDZ[m & 3]!));
    case B.VINE: { // (7b) bám khối đặc / lá bên cạnh, hoặc treo dưới dây leo khác
      const side = idAt(x + HDX[m & 3]!, y, z + HDZ[m & 3]!);
      return isFullSolid(side) || isLeaves(side) || idAt(x, y + 1, z) === B.VINE;
    }
    case B.NETHER_PORTAL: { // (10a) hai bên (theo trục cổng) và trên dưới phải là cổng hoặc đá vỏ chai — khung vỡ thì cổng tắt dần
      const ok = (n: number): boolean => n === B.NETHER_PORTAL || n === B.OBSIDIAN;
      const [dx, dz] = (m & 1) === 0 ? [1, 0] : [0, 1];
      return ok(below) && ok(idAt(x, y + 1, z)) && ok(idAt(x + dx, y, z + dz)) && ok(idAt(x - dx, y, z - dz));
    }
    case B.LILY_PAD: // (7b) nằm trên mặt nước
      return below === B.WATER;
    case B.SUGAR_CANE: // (8b2) trên mía, hoặc trên đất / cát / cỏ có nước ngay cạnh ô đó
      return below === B.SUGAR_CANE || ((below === B.GRASS || below === B.DIRT || below === B.SAND) &&
        [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => idAt(x + dx!, y - 1, z + dz!) === B.WATER || idAt(x + dx!, y - 1, z + dz!) === B.ICE));
    case B.RAIL:
    case B.SNOW_LAYER:
      return isFullSolid(below);
    case B.TALLGRASS:
      return below === B.GRASS || below === B.DIRT || below === B.FARMLAND;
    case B.WHEAT:
    case B.CARROTS:
    case B.POTATOES:
    case B.BEETROOTS:
    case B.MELON_STEM:
    case B.PUMPKIN_STEM:
      return isFarmPlant(id) && below === B.FARMLAND;
    case B.BED: {
      const o = linkedCell(cell, x, y, z)!;
      return isFullSolid(below) && idAt(o.x, o.y, o.z) === B.BED;
    }
    default:
      return true;
  }
}

/**
 * Đặt được các ô này không: ô đích thay được, có chỗ bám (tính cả các ô cùng đặt),
 * và hộp va chạm của block mới không chồng lên hộp người chơi (nếu có).
 */
export function canPlace(cells: readonly PlacedCell[], getCell: (x: number, y: number, z: number) => number, player: number[] | null): boolean {
  const planned = new Map(cells.map((c) => [`${c.x},${c.y},${c.z}`, c.id | (c.meta << 16)]));
  const cellAt = (x: number, y: number, z: number): number => planned.get(`${x},${y},${z}`) ?? getCell(x, y, z);
  const idAt: IdAt = (x, y, z) => Math.max(0, cellAt(x, y, z)) & 0xffff;
  for (const c of cells) {
    const cur = getCell(c.x, c.y, c.z);
    const slabMerge = isSlab(c.id) && c.meta === SLAB_DOUBLE && (cur & 0xffff) === c.id && cur >> 16 !== SLAB_DOUBLE;
    if (cur < 0 || c.y < 1 || c.y > 127 || (!isReplaceable(cur & 0xffff) && !slabMerge)) return false;
    const cell = c.id | (c.meta << 16);
    if (!hasSupport(cell, c.x, c.y, c.z, idAt, cellAt) ||
      (c.id === B.REDSTONE_WIRE || isDiode(c.id)) && BLOCKS[cur & 0xffff]?.liquid) return false;
    if (!player) continue;
    for (const b of collisionBoxes(cell, c.x, c.y, c.z, idAt)) {
      if (c.x + b[0] < player[3]! && c.x + b[3] > player[0]! && c.y + b[1] < player[4]! && c.y + b[4] > player[1]!
        && c.z + b[2] < player[5]! && c.z + b[5] > player[2]!) return false;
    }
  }
  return true;
}

const NEIGHBORS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;

/** Có đường rơi xuống (ô dưới không có hộp va chạm): cát, sỏi rơi. */
export function canFallInto(id: number): boolean {
  const d = BLOCKS[id];
  return !d || !d.solid || d.liquid;
}

/**
 * Xử lý dây chuyền sau khi các ô `changed` thay đổi: block mất chỗ bám thì rơi ra
 * (cửa/giường mất cả hai nửa, chỉ tính 1), cát/sỏi hết đỡ thì gọi startFalling (đã gỡ
 * khỏi thế giới). Trả về các block rơi ra.
 */
export function settle(
  acc: BlockAccess, changed: readonly { x: number; y: number; z: number }[],
  startFalling: (x: number, y: number, z: number, id: number, meta: number) => void,
): Dropped[] {
  const drops: Dropped[] = [];
  const idAt: IdAt = (x, y, z) => Math.max(0, acc.getCell(x, y, z)) & 0xffff;
  const queue: [number, number, number][] = [];
  const push = (x: number, y: number, z: number): void => {
    queue.push([x, y, z]);
    for (const [dx, dy, dz] of NEIGHBORS) queue.push([x + dx, y + dy, z + dz]);
  };
  for (const c of changed) push(c.x, c.y, c.z);
  for (let guard = 0; queue.length > 0 && guard < 100000; guard++) {
    const [x, y, z] = queue.shift()!;
    if (y < 1 || y > 127) continue;
    const cell = acc.getCell(x, y, z);
    if (cell <= 0) continue;
    const id = cell & 0xffff;
    if (!hasSupport(cell, x, y, z, idAt, (a, b, c) => acc.getCell(a, b, c))) {
      const other = linkedCell(cell, x, y, z);
      acc.setCell(x, y, z, B.AIR, 0);
      if (other && idAt(other.x, other.y, other.z) === id) {
        acc.setCell(other.x, other.y, other.z, B.AIR, 0);
        push(other.x, other.y, other.z);
      }
      drops.push({ id, meta: cell >> 16, forced: true, x, y, z });
      if (id === B.RAIL) updateRailsAround(x, y, z, idAt, (px, py, pz, m) => acc.setCell(px, py, pz, B.RAIL, m));
      push(x, y, z);
    } else if (stemDetach(id, cell >> 16, x, y, z, idAt) !== null) {
      acc.setCell(x, y, z, id, stemDetach(id, cell >> 16, x, y, z, idAt)!); // quả bị phá: thân về tuổi 7
    } else if (BLOCKS[id]!.falls && canFallInto(idAt(x, y - 1, z))) {
      acc.setCell(x, y, z, B.AIR, 0);
      startFalling(x, y, z, id, cell >> 16);
      push(x, y, z);
    }
  }
  return drops;
}

/** Phá block người chơi nhắm (cửa/giường mất cả hai nửa), rồi xử lý dây chuyền. */
export function breakAt(
  acc: BlockAccess, x: number, y: number, z: number,
  startFalling: (x: number, y: number, z: number, id: number, meta: number) => void,
): Dropped[] {
  const cell = acc.getCell(x, y, z);
  if (cell <= 0) return [];
  const id = cell & 0xffff;
  if (id === B.PISTON_HEAD) {
    const base = attachedPiston((a, b, c) => acc.getCell(a, b, c), [x, y, z], cellMeta(cell));
    if (base) return breakAt(acc, ...base, startFalling);
  }
  const changed = [{ x, y, z }];
  const other = linkedCell(cell, x, y, z);
  if (isPiston(id) && (cellMeta(cell) & PISTON.EXTENDED)) {
    const head = pistonFront([x, y, z], cellMeta(cell)), h = acc.getCell(...head);
    if (cellId(h) === B.PISTON_HEAD && attachedPiston((a, b, c) => acc.getCell(a, b, c), head, cellMeta(h))) {
      acc.setCell(...head, B.AIR, 0);
      changed.push({ x: head[0], y: head[1], z: head[2] });
    }
  }
  acc.setCell(x, y, z, B.AIR, 0);
  if (other && (Math.max(0, acc.getCell(other.x, other.y, other.z)) & 0xffff) === id) {
    acc.setCell(other.x, other.y, other.z, B.AIR, 0);
    changed.push(other);
  }
  const idAt: IdAt = (a, b, c) => Math.max(0, acc.getCell(a, b, c)) & 0xffff;
  if (id === B.RAIL) updateRailsAround(x, y, z, idAt, (px, py, pz, m) => acc.setCell(px, py, pz, B.RAIL, m));
  updateStairsAround(x, y, z, (a, b, c) => acc.getCell(a, b, c), (a, b, c, i, m) => acc.setCell(a, b, c, i, m));
  // phá một nửa rương đôi: nửa kia trở lại rương đơn (giữ đồ của nó)
  const p = chestPartner(cell, x, y, z);
  if (p && idAt(p.x, p.y, p.z) === B.CHEST) // giữ bit rương bẫy (12d) và số người đang mở của nửa còn lại
    acc.setCell(p.x, p.y, p.z, B.CHEST, chestMeta(facingDir(cell >> 16), 0) | ((acc.getCell(p.x, p.y, p.z) >> 16) & ~15));
  return [{ id, meta: cell >> 16, forced: false, x, y, z }, ...settle(acc, changed, startFalling)];
}

/** Đặt các ô (đã kiểm canPlace), cập nhật ray, xử lý dây chuyền (cát đặt lơ lửng thì rơi). */
export function placeCells(
  acc: BlockAccess, cells: readonly PlacedCell[],
  startFalling: (x: number, y: number, z: number, id: number, meta: number) => void,
): Dropped[] {
  for (const c of cells) acc.setCell(c.x, c.y, c.z, c.id, c.meta);
  const idAt: IdAt = (a, b, c) => Math.max(0, acc.getCell(a, b, c)) & 0xffff;
  for (const c of cells) if (c.id === B.RAIL) updateRailsAround(c.x, c.y, c.z, idAt, (px, py, pz, m) => acc.setCell(px, py, pz, B.RAIL, m));
  for (const c of cells)
    if (isDoor(c.id)) pairDoors(c.x, c.y, c.z, (a, b, d) => acc.getCell(a, b, d), (a, b, d, i, m) => acc.setCell(a, b, d, i, m));
  for (const c of cells)
    if (isStairs(c.id)) updateStairsAround(c.x, c.y, c.z, (a, b, d) => acc.getCell(a, b, d), (a, b, d, i, m) => acc.setCell(a, b, d, i, m));
  return settle(acc, cells, startFalling);
}
