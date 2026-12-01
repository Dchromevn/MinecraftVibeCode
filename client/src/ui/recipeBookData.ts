// Dữ liệu cho sổ công thức: gộp biến thể (16 màu, loài gỗ, số thuốc súng của pháo hoa) thành một nút như nhóm công thức của bản gốc,
// lọc theo mục (từ client.jar), theo chữ tìm (không dấu, cả tên tiếng Việt lẫn khóa), theo cỡ lưới và "chỉ món chế được".
import { COLORS, RECIPES, RECIPE_CATEGORY, WOODS, canFill, fitsGrid, type Inventory, type Recipe } from "../../../shared/src/index.js";
import { itemName } from "./itemNames.js";

export type BookTab = "all" | "equipment" | "building" | "misc" | "redstone";
export const BOOK_TABS: readonly BookTab[] = ["all", "equipment", "building", "misc", "redstone"];
/** Icon tab như bản gốc: la bàn; rìu sắt + kiếm vàng; gạch; xô dung nham + táo; bụi đá đỏ. */
export const TAB_ICONS: Readonly<Record<BookTab, readonly string[]>> = {
  all: ["compass"], equipment: ["iron_axe", "gold_sword"], building: ["stone_bricks"], misc: ["lava_bucket", "apple"], redstone: ["redstone"],
};

export interface BookGroup { key: string; recipes: Recipe[] }

const variant = new RegExp(`^(${[...COLORS, ...WOODS.map((w) => w.kind), "crimson", "warped"].sort((a, b) => b.length - a.length).join("|")})_`);
const OAK: Readonly<Record<string, string>> = { planks: "*_planks", fence: "*_fence", door: "*_door" }; // gỗ sồi dùng khóa không tiền tố
const groupKey = (item: string): string => OAK[item] ?? item.replace(/^firework_rocket_\d$/, "firework_rocket").replace(variant, "*_");

let groups: BookGroup[] | null = null;
/** Các nhóm theo thứ tự công thức (nhóm có biến thể đứng ở vị trí món đầu tiên của nhóm). */
export function bookGroups(): BookGroup[] {
  if (groups) return groups;
  const by = new Map<string, BookGroup>();
  for (const r of RECIPES) {
    const k = groupKey(r.out.item);
    let g = by.get(k);
    if (!g) by.set(k, g = { key: k, recipes: [] });
    g.recipes.push(r);
  }
  return (groups = [...by.values()]);
}

export const plain = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

/** Nhóm hiện trong sổ với từng công thức còn lại, và công thức nào chế được ngay. */
export function visibleGroups(inv: Inventory, tab: BookTab, query: string, onlyCraftable: boolean): { group: BookGroup; ok: boolean[] }[] {
  const q = plain(query.trim());
  const out: { group: BookGroup; ok: boolean[] }[] = [];
  for (const g of bookGroups()) {
    const recipes = g.recipes.filter((r) => fitsGrid(r, inv.craftSize) && (tab === "all" || (RECIPE_CATEGORY[r.out.item] ?? "misc") === tab) &&
      (!q || plain(itemName(r.out.item)).includes(q) || r.out.item.includes(q.replace(/ /g, "_"))));
    if (!recipes.length) continue;
    // cùng thành phẩm nhiều cách chế (giường từ len / nhuộm giường trắng): một nút, ưu tiên cách chế được ngay
    const best = new Map<string, { r: Recipe; ok: boolean }>();
    for (const r of recipes) {
      const ok = canFill(inv, r), cur = best.get(r.out.item);
      if (!cur || (ok && !cur.ok)) best.set(r.out.item, { r, ok });
    }
    recipes.length = 0;
    const ok: boolean[] = [];
    for (const { r, ok: can } of best.values()) { recipes.push(r); ok.push(can); }
    if (onlyCraftable && !ok.some(Boolean)) continue;
    out.push({ group: { key: g.key, recipes }, ok });
  }
  // món chế được lên trước (giữ thứ tự gốc trong từng phần)
  return [...out.filter((e) => e.ok.some(Boolean)), ...out.filter((e) => !e.ok.some(Boolean))];
}
