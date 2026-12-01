// Chế tạo bằng lưới (DESIGN.md 2.4): ô kết quả theo công thức khớp lưới; lấy thành phẩm (mỗi ô
// lưới mất 1); Shift làm liên tục vào túi; sổ công thức tự xếp nguyên liệu từ túi vào lưới.
import { INVENTORY } from "./survivalConstants.js";
import { canMerge, type Inventory, type ItemStack } from "./inventory.js";
import { isShellBoxItem } from "./endCityItems.js";
import { itemDef } from "./items.js";
import { ITEM_TAGS, fitsGrid, layout, matchGrid, type Recipe } from "./recipes.js";

const maxOf = (item: string): number => itemDef(item)?.maxStack ?? INVENTORY.MAX_STACK;

/** Công thức khớp với lưới chế tạo đang mở. */
export function gridResult(inv: Inventory): Recipe | null {
  return matchGrid(inv.craft.map((s) => s?.item ?? null), inv.craftSize);
}

function output(inv: Inventory, r: Recipe): ItemStack {
  const source = isShellBoxItem(r.out.item) ? inv.craft.find(s => s && isShellBoxItem(s.item)) : null;
  return source ? { ...source, ...r.out } : { ...r.out, damage: 0 };
}

function consumeGrid(inv: Inventory): void {
  for (let i = 0; i < inv.craft.length; i++) {
    const s = inv.craft[i];
    if (!s) continue;
    s.count--;
    if (s.count === 0) inv.craft[i] = null;
  }
}

/**
 * Bấm ô kết quả. Thường: thành phẩm lên con trỏ (gộp nếu cùng loại và còn chỗ).
 * Shift: làm liên tục vào túi tới khi hết nguyên liệu / hết chỗ. Trả về phần thừa (vứt ra).
 */
export function takeResult(inv: Inventory, shift: boolean): ItemStack[] {
  const over: ItemStack[] = [];
  let r = gridResult(inv);
  if (!r) return over;
  if (!shift) {
    const out = output(inv, r);
    const c = inv.cursor;
    if (!c) inv.cursor = out;
    else if (canMerge(c, out) && c.count + out.count <= maxOf(c.item)) c.count += out.count;
    else return over;
    consumeGrid(inv);
    return over;
  }
  const first = r;
  for (let n = 0; n < INVENTORY.MAX_STACK && r === first; n++) {
    const out = output(inv, r);
    consumeGrid(inv);
    const left = inv.add(out);
    if (left) {
      over.push(left);
      break;
    }
    r = gridResult(inv);
  }
  return over;
}

/** Tổng số vật phẩm trong túi + lưới. */
function available(inv: Inventory, item: string): number {
  return inv.count(item) + inv.craft.reduce((n, s) => n + (s && s.item === item ? s.count : 0), 0);
}

/**
 * Vật phẩm cụ thể dùng cho nguyên liệu (nhóm "#planks": loại có nhiều nhất), hoặc null nếu không
 * loại nào đủ count. Sổ công thức xếp một loại cho cả nhóm (không trộn), chia lưới vẫn trộn được.
 */
function pick(count: (item: string) => number, want: string, need: number): string | null {
  const opts = ITEM_TAGS[want] ?? [want];
  let best: string | null = null;
  for (const o of opts) if (count(o) >= need && (!best || count(o) > count(best))) best = o;
  return best;
}

/** Sổ công thức: đủ nguyên liệu (túi + lưới) và vừa lưới đang mở. */
export function canFill(inv: Inventory, r: Recipe): boolean {
  return fitsGrid(r, inv.craftSize) && !r.inputs.some(i => isShellBoxItem(i.item)) && r.inputs.every((i) => pick((it) => available(inv, it), i.item, i.count) !== null);
}

/**
 * Sổ công thức: trả lưới về túi rồi xếp nguyên liệu đúng hình. many = xếp nhiều bộ nhất có thể
 * (mỗi ô tối đa một chồng). Trả về false nếu không xếp được (không đổi gì).
 */
export function fillFromBook(inv: Inventory, r: Recipe, many: boolean): boolean {
  if (!canFill(inv, r)) return false;
  const over = inv.returnCraft();
  if (over.length) {
    // túi đầy: đặt lại vào lưới như cũ
    over.forEach((s, i) => (inv.craft[i] = s));
    return false;
  }
  const use = new Map<string, string>(); // nguyên liệu (có thể là nhóm) → vật phẩm cụ thể trong túi
  for (const i of r.inputs) use.set(i.item, pick((it) => inv.count(it), i.item, i.count)!);
  const cells = layout(r, inv.craftSize).map((c) => ({ i: c.i, item: use.get(c.item)! }));
  let sets = 1;
  if (many) {
    sets = Math.min(...r.inputs.map((i) => Math.floor(inv.count(use.get(i.item)!) / i.count)), ...cells.map((c) => maxOf(c.item)));
    sets = Math.max(1, sets);
  }
  for (const c of cells) {
    inv.remove(c.item, sets);
    inv.craft[c.i] = { item: c.item, count: sets, damage: 0 };
  }
  return true;
}

/** Một ô gợi ý của sổ công thức trên lưới chế tạo. */
export interface GhostCell { i: number; item: string; have: boolean }

/**
 * Sổ công thức (bấm món chưa đủ nguyên liệu): vị trí từng nguyên liệu trên lưới đang mở, với vật phẩm cụ thể (nhóm "#planks":
 * loại đang có, không thì loại đầu) và còn đủ cho ô đó không (đếm túi + lưới, mỗi ô dùng 1). Công thức không vừa lưới → [].
 */
export function ghostLayout(inv: Inventory, r: Recipe): GhostCell[] {
  if (!fitsGrid(r, inv.craftSize)) return [];
  const left = new Map<string, number>();
  const count = (item: string): number => left.get(item) ?? available(inv, item);
  return layout(r, inv.craftSize).map((c) => {
    const opts = ITEM_TAGS[c.item] ?? [c.item];
    const item = opts.find((o) => count(o) > 0) ?? opts[0]!;
    const n = count(item);
    if (n > 0) left.set(item, n - 1);
    return { i: c.i, item, have: n > 0 };
  });
}
