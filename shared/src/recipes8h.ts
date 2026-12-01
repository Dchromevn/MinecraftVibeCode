import { ANCIENT_CITY_SHAPES, ANCIENT_CITY_STONES } from "./blockTable8h.js";
import type { Recipe } from "./recipes.js";

type Shaped = (out: string, count: number, shape: string[], key: Record<string, string>, station?: Recipe["station"]) => void;
type Shapeless = (out: string, count: number, inputs: string[]) => void;

export function addAncientCityRecipes(shaped: Shaped, shapeless: Shapeless): void {
  shaped("soul_lantern", 1, ["NNN", "NTN", "NNN"], { N: "iron_nugget", T: "soul_torch" });
  shaped("recovery_compass", 1, ["EEE", "ECE", "EEE"], { E: "echo_shard", C: "compass" });
  shaped("iron_trapdoor", 1, ["II", "II"], { I: "iron_ingot" }, "hand");
  shapeless("cobbled_deepslate", 1, ["deepslate"]);
  shaped("polished_deepslate", 4, ["DD", "DD"], { D: "cobbled_deepslate" }, "hand");
  shaped("deepslate_bricks", 4, ["DD", "DD"], { D: "polished_deepslate" }, "hand");
  shaped("deepslate_tiles", 4, ["DD", "DD"], { D: "deepslate_bricks" }, "hand");
  shaped("chiseled_deepslate", 1, ["D", "D"], { D: "cobbled_deepslate_slab" }, "hand");
  for (const [base, id] of ANCIENT_CITY_SHAPES) {
    const material = ANCIENT_CITY_STONES.find(([stone]) => stone === id)![1];
    shaped(base + "_stairs", 4, ["D  ", "DD ", "DDD"], { D: material });
    shaped(base + "_slab", 6, ["DDD"], { D: material });
    shaped(base + "_wall", 6, ["DDD", "DDD"], { D: material });
  }
  shaped("packed_ice", 1, ["III", "III", "III"], { I: "ice" });
  shaped("blue_ice", 1, ["III", "III", "III"], { I: "packed_ice" });
}
