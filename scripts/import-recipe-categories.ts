// Tạo shared/src/recipeCategories.ts: mục của sổ công thức (Trang bị / Khối xây dựng / Linh tinh / Đá đỏ) cho mỗi thành phẩm,
// lấy trường "category" của data/minecraft/recipe/*.json trong client.jar (thiếu = misc như bản gốc). Khóa vật phẩm của game khác id
// jar thì đổi tên; món không có công thức chế tạo trong jar thì đoán theo loại vật phẩm. Chạy: npm run import-recipe-categories.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BLOCKS, RECIPES, circuitPart, itemDef, isDispenser } from "../shared/src/index.js";
import { openJar } from "./jarZip.js";

type Cat = "equipment" | "building" | "misc" | "redstone";
const root = join(import.meta.dirname, "..");
const jar = openJar(join(root, "assets-src/minecraft"));
if (!jar) throw new Error("Chưa có client.jar trong assets-src/minecraft");
const cats = new Map<string, Cat>();
for (const name of jar.list("data/minecraft/recipe/")) {
  if (!name.endsWith(".json")) continue;
  const j = JSON.parse(jar.read(name)!.toString("utf8")) as { type: string; category?: string; result?: { id?: string; item?: string } };
  if (!j.type.includes("crafting")) continue;
  const id = (j.result?.id ?? j.result?.item ?? "").replace("minecraft:", "");
  if (id && !cats.has(id)) cats.set(id, (j.category ?? "misc") as Cat);
}

/** Khóa game → id jar (các tên khác nhau). */
function jarId(key: string): string {
  const k = key.replace(/^firework_rocket_\d$/, "firework_rocket").replace(/^(\w+)_shulker_box$/, "$1_shulker_box");
  const direct: Record<string, string> = {
    workbench: "crafting_table", planks: "oak_planks", log: "oak_log", cobble: "cobblestone", fence: "oak_fence", door: "oak_door",
    snow_layer: "snow", chest: "chest", torch: "torch",
  };
  return direct[k] ?? k.replace(/^wood_/, "wooden_").replace(/^gold_(pickaxe|axe|shovel|sword|hoe|helmet|chestplate|leggings|boots)$/, "golden_$1")
    .replace(/^cobble_/, "cobblestone_").replace(/^mossy_cobble_/, "mossy_cobblestone_").replace(/^deepslate_(stairs|slab|wall)$/, "cobbled_deepslate_$1")
    .replace(/^(spruce|birch|acacia|dark_oak|jungle|mangrove|cherry|crimson|warped)_fence$/, "$1_fence");
}

function guess(key: string): Cat {
  const d = itemDef(key);
  if (d?.tool || d?.armor || d?.equipment || key === "bow" || key === "crossbow" || key === "shield" || key.endsWith("_arrow") || key === "arrow") return "equipment";
  const id = d?.places;
  if (id !== undefined && (circuitPart(id) || isDispenser(id) || BLOCKS[id]?.key === "hopper")) return "redstone";
  if (id !== undefined && ["cube", "stairs", "slab", "wall", "fence", "pane"].includes(BLOCKS[id]?.render ?? "")) return "building";
  return "misc";
}

const out: Record<string, Cat> = {};
let fromJar = 0;
for (const key of [...new Set(RECIPES.map(r => r.out.item))].sort()) {
  const c = cats.get(jarId(key));
  if (c) fromJar++;
  out[key] = c ?? guess(key);
}
const file = join(root, "shared/src/recipeCategories.ts");
writeFileSync(file, "// Tạo tự động bởi npm run import-recipe-categories (client.jar data/minecraft/recipe/*.json → category).\n" +
  'export type RecipeCategory = "equipment" | "building" | "misc" | "redstone";\n' +
  `export const RECIPE_CATEGORY: Readonly<Record<string, RecipeCategory>> = ${JSON.stringify(out, null, 0).replace(/,"/g, ',\n  "').replace("{", "{\n  ").replace(/}$/, ",\n}")};\n`);
console.log(`[recipe-categories] ${Object.keys(out).length} thành phẩm, ${fromJar} lấy từ jar, còn lại đoán theo loại → ${file}`);
