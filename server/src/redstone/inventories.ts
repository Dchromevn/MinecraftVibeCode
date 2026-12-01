// (12d) Ô đồ của khối chứa theo mặt — như WorldlyContainer của client.jar: lò (trên → nguyên liệu, cạnh → nhiên liệu, dưới lấy thành
// phẩm / xô rỗng), giá ủ (trên → nguyên liệu, cạnh → chai / bột quỷ lửa, dưới lấy chai), rương đơn / đôi, hộp sò (không nhận hộp sò),
// phễu, máy phân phát / thả. Rương đôi đang có người mở thì đọc / ghi mảng 54 ô của phiên mở để không mất đồ khi phiên đóng.
import {
  B, BREW, BREWING_RULES, FURNACE_RULES, canMerge, cellId, chestHalf, chestPartner, isShellBox, isShellBoxItem, itemDef,
  type BlockEntities, type CircuitPos, type ItemStack, type Slot,
} from "../../../shared/src/index.js";

/** Mặt của khối chứa đang chạm khối kia (chỉ số SIDES: 0 Nam, 1 Tây, 2 Bắc, 3 Đông, 4 trên, 5 dưới). */
export type Face = number;
export const UP = 4, DOWN = 5;

export interface Inv {
  size: number;
  get(i: number): Slot;
  set(i: number, s: Slot): void;
  canInsert(i: number, s: ItemStack, face: Face): boolean;
  canExtract(i: number, s: ItemStack, face: Face): boolean;
  /** Ô thuộc các vị trí này (báo người đang mở + bộ so sánh). */
  positions: CircuitPos[];
}

export interface InvHost {
  getCell(x: number, y: number, z: number): number;
  entities: BlockEntities;
  /** Mảng ô của phiên đang mở có chứa vị trí này (rương đôi: 54 ô), nếu có. */
  openSlots(p: CircuitPos): Slot[] | undefined;
}

const maxOf = (item: string): number => itemDef(item)?.maxStack ?? 64;
const over = (slots: Slot[], positions: CircuitPos[], insert: Inv["canInsert"] = () => true, extract: Inv["canExtract"] = () => true): Inv =>
  ({ size: slots.length, get: i => slots[i] ?? null, set: (i, s) => { slots[i] = s; }, canInsert: insert, canExtract: extract, positions });

/** Khối chứa ở p (null nếu không phải khối chứa máy đọc được). */
export function inventoryAt(h: InvHost, p: CircuitPos): Inv | null {
  const cell = h.getCell(...p), id = cellId(cell < 0 ? 0 : cell);
  if (id === B.FURNACE) {
    const e = h.entities.obtain(...p, id)!;
    return over(e.slots, [p], (i, s, f) => (f === UP ? i === 0 : i === 1) && FURNACE_RULES.accepts(i, s),
      (i, s, f) => f === DOWN && (i === 2 || i === 1 && s.item === "bucket"));
  }
  if (id === B.BREWING_STAND) {
    const e = h.entities.obtain(...p, id)!;
    return over(e.slots, [p], (i, s, f) => f === UP ? i === BREW.INGREDIENT && BREWING_RULES.accepts(i, s)
      : i === BREW.FUEL_SLOT ? BREWING_RULES.accepts(i, s) : i < BREW.INGREDIENT && !e.slots[i] && BREWING_RULES.accepts(i, { ...s, count: 1 }),
      (i, s, f) => f === DOWN && (i < BREW.INGREDIENT || i === BREW.INGREDIENT && s.item === "glass_bottle"));
  }
  if (id === B.HOPPER || id === B.DISPENSER || id === B.DROPPER) return over(h.entities.obtain(...p, id)!.slots, [p]);
  if (isShellBox(id)) return over(h.entities.obtain(...p, id)!.slots, [p], (_i, s) => !isShellBoxItem(s.item));
  if (id !== B.CHEST) return null;
  const part = chestPartner(cell, ...p);
  const other: CircuitPos | null = part && cellId(h.getCell(part.x, part.y, part.z)) === B.CHEST ? [part.x, part.y, part.z] : null;
  const open = h.openSlots(p);
  if (!other) return over(open ?? h.entities.obtain(...p, id)!.slots, [p]);
  if (open) return over(open, [p, other]);
  // rương đôi đang đóng: nửa A trước, nửa B sau (như joinChest)
  const [a, b] = chestHalf(cell >> 16) === 1 ? [p, other] : [other, p];
  const sa = h.entities.obtain(...a, id)!.slots, sb = h.entities.obtain(...b, id)!.slots, n = sa.length;
  return { size: n + sb.length, get: i => (i < n ? sa[i] : sb[i - n]) ?? null, set: (i, s) => { if (i < n) sa[i] = s; else sb[i - n] = s; },
    canInsert: () => true, canExtract: () => true, positions: [p, other] };
}

/** Thêm tối đa toàn bộ chồng s vào inv qua mặt face (theo thứ tự ô như jar); trả số món còn thừa. */
export function insertStack(inv: Inv, s: ItemStack, face: Face): number {
  let left = s.count;
  for (let i = 0; i < inv.size && left > 0; i++) {
    const cur = inv.get(i);
    if (!inv.canInsert(i, s, face)) continue;
    if (!cur) {
      const n = Math.min(left, maxOf(s.item));
      inv.set(i, { ...s, count: n });
      left -= n;
    } else if (canMerge(cur, s) && cur.count < maxOf(cur.item)) {
      const n = Math.min(left, maxOf(cur.item) - cur.count);
      cur.count += n;
      left -= n;
    }
  }
  return left;
}

export const isFull = (inv: Inv): boolean => {
  for (let i = 0; i < inv.size; i++) { const s = inv.get(i); if (!s || s.count < maxOf(s.item)) return false; }
  return true;
};

/** Bớt 1 món ở ô i (hết thì để trống). */
export function takeOne(inv: Inv, i: number): void {
  const s = inv.get(i)!;
  if (s.count > 1) s.count--;
  else inv.set(i, null);
}
