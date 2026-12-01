// Công thức Giai đoạn 11p (pha chế thuốc — như Minecraft Java): giá ủ, vạc, đường, mắt nhện lên men, lát dưa vàng, cà rốt vàng, khối
// nhầy. recipes.ts gọi addPotionRecipes (tránh vòng import).
type Shaped = (out: string, n: number, shape: string[], key: Record<string, string>) => void;
type Shapeless = (out: string, n: number, items: string[]) => void;

export function addPotionRecipes(shaped: Shaped, shapeless: Shapeless): void {
  shaped("brewing_stand", 1, [" B ", "CCC"], { B: "blaze_rod", C: "cobble" });
  shaped("cauldron", 1, ["I I", "I I", "III"], { I: "iron_ingot" });
  shapeless("sugar", 1, ["sugar_cane"]);
  shapeless("fermented_spider_eye", 1, ["spider_eye", "brown_mushroom", "sugar"]);
  shaped("glistering_melon_slice", 1, ["NNN", "NMN", "NNN"], { N: "gold_nugget", M: "melon_slice" });
  shaped("golden_carrot", 1, ["NNN", "NCN", "NNN"], { N: "gold_nugget", C: "carrot" });
  shaped("slime_block", 1, ["SSS", "SSS", "SSS"], { S: "slime_ball" });
  shapeless("slime_ball", 9, ["slime_block"]);
}
