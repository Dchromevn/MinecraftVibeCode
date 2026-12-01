// (11p) Nhập công thức pha chế từ client.jar (data/minecraft/recipe/brewing/*.json) → shared/src/brewingData.ts (đầu vào, nguyên liệu,
// đầu ra — theo khóa vật phẩm của game). Bỏ thuốc Bậc thầy rùa và Gió (người dùng chọn 2026-11-23) và nguyên liệu của chúng.
// Chạy: npx tsx scripts/import-brewing.ts (cần client.jar trong assets-src/minecraft, như npm run import-textures).
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { potionDef, potionItemKey, type PotionForm } from "../shared/src/potions.js";
import { openJar } from "./jarZip.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const jar = openJar(join(root, "assets-src", "minecraft"));
if (!jar) {
  console.log("[import-brewing] Chưa thấy client.jar trong assets-src/minecraft.");
  process.exit(1);
}

const SKIP = /turtle_master|wind_charged|turtle_helmet|breeze_rod/;
const FORM: Record<string, PotionForm> = { potion: "drink", splash_potion: "splash", lingering_potion: "lingering" };
const strip = (s: string): string => s.replace(/^minecraft:/, "");

interface Recipe {
  input: { item: string; potion_contents?: { potions: string } };
  reagent: { item: string };
  output: { id: string; components?: { "minecraft:potion_contents"?: { potion: string } } };
}

const rows: [string, string, string][] = [];
let skipped = 0;
for (const path of jar.list("data/minecraft/recipe/brewing/")) {
  const r = JSON.parse(jar.read(path)!.toString("utf8")) as Recipe;
  const inForm = FORM[strip(r.input.item)], outForm = FORM[strip(r.output.id)];
  const inId = strip(r.input.potion_contents?.potions ?? ""), outId = strip(r.output.components?.["minecraft:potion_contents"]?.potion ?? "");
  const reagent = strip(r.reagent.item);
  if (SKIP.test(`${inId} ${outId} ${reagent}`) || !inForm || !outForm || !potionDef(inId) || !potionDef(outId)) {
    skipped++;
    continue;
  }
  rows.push([potionItemKey(inId, inForm), reagent, potionItemKey(outId, outForm)]);
}
rows.sort((a, b) => a.join().localeCompare(b.join()));

const PER_LINE = 3;
const lines: string[] = [];
for (let i = 0; i < rows.length; i += PER_LINE)
  lines.push("  " + rows.slice(i, i + PER_LINE).map((r) => `[${r.map((x) => JSON.stringify(x)).join(", ")}]`).join(", ") + ",");
const out = `// TẠO TỰ ĐỘNG bằng scripts/import-brewing.ts từ client.jar (data/minecraft/recipe/brewing) — đừng sửa tay.
// (11p) Công thức pha chế: [chai đầu vào, nguyên liệu, chai đầu ra] theo khóa vật phẩm của game. ${rows.length} công thức.
export const BREWING: readonly (readonly [string, string, string])[] = [
${lines.join("\n")}
];
`;
writeFileSync(join(root, "shared", "src", "brewingData.ts"), out);
console.log(`[import-brewing] ${rows.length} công thức → shared/src/brewingData.ts (bỏ ${skipped}).`);
