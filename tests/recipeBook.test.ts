// Sổ công thức kiểu Minecraft (2026-11-28): mục theo client.jar, gộp biến thể, tìm không dấu, gợi ý xếp lưới có / thiếu.
import { Inventory, RECIPES, RECIPE_CATEGORY, ghostLayout, stack } from "../shared/src/index.js";
import { bookGroups, plain, visibleGroups } from "../client/src/ui/recipeBookData.js";
import { check } from "./harness.js";

check("mục công thức lấy từ client.jar: pít-tông → Đá đỏ, cúp gỗ → Trang bị, gạch đá → Khối xây dựng, bánh mì → Linh tinh",
  RECIPE_CATEGORY.piston === "redstone" && RECIPE_CATEGORY.wood_pickaxe === "equipment" && RECIPE_CATEGORY.stone_bricks === "building" &&
  RECIPE_CATEGORY.bread === "misc" && RECIPES.every(r => RECIPE_CATEGORY[r.out.item]));
const all = visibleGroups(Object.assign(new Inventory(), {}), "all", "", false);
check("16 màu giường gộp thành một nút (mỗi màu một ô dù có 2 cách chế), ván các loài gỗ gộp một nút",
  bookGroups().some(g => g.key === "*_bed") && all.find(e => e.group.key === "*_bed")?.group.recipes.length === 16 &&
  (all.find(e => e.group.key === "*_planks")?.group.recipes.length ?? 0) >= 6);
check("tìm không dấu: \"ruong\" ra Rương, \"pit tong\" ra Pít-tông", plain("Rương Đỏ") === "ruong do");

const inv = new Inventory();
inv.setCraftSize(3);
inv.add(stack("planks", 3));
const pick = RECIPES.find(r => r.out.item === "wood_pickaxe")!;
const ghost = ghostLayout(inv, pick);
check("gợi ý cúp gỗ khi chỉ có 3 ván: 3 ô ván trắng (có), 2 ô que đỏ (thiếu), đúng vị trí hình chữ T",
  ghost.length === 5 && ghost.filter(c => c.have).every(c => c.item === "planks" && c.i < 3) && ghost.filter(c => !c.have).length === 2 &&
  ghost.filter(c => !c.have).every(c => c.item === "stick" && (c.i === 4 || c.i === 7)));
inv.add(stack("planks", 1));
const book = visibleGroups(inv, "all", "", false), only = visibleGroups(inv, "all", "", true);
check("lọc chỉ món chế được: có 4 ván thì có que / bàn chế tạo, không có cúp gỗ; món chế được xếp lên trước",
  only.every(e => e.ok.some(Boolean)) && only.some(e => e.group.recipes.some(r => r.out.item === "stick")) &&
  !only.some(e => e.group.recipes.some(r => r.out.item === "wood_pickaxe")) && book.length > only.length && book[0]!.ok.some(Boolean));
inv.setCraftSize(2);
check("lưới 2 × 2 không hiện công thức cần bàn chế tạo, tab Đá đỏ chỉ có món đá đỏ",
  !visibleGroups(inv, "all", "", false).some(e => e.group.recipes.some(r => r.out.item === "wood_pickaxe")) &&
  visibleGroups(inv, "redstone", "", false).every(e => e.group.recipes.every(r => RECIPE_CATEGORY[r.out.item] === "redstone")));
check("tìm \"ruong\" trong bàn chế tạo ra rương và rương bẫy", (() => {
  inv.setCraftSize(3);
  const keys = visibleGroups(inv, "all", "ruong", false).flatMap(e => e.group.recipes.map(r => r.out.item));
  return keys.includes("chest") && keys.includes("trapped_chest");
})());
