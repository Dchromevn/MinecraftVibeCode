import type { Recipe } from "./recipes.js";

// data/minecraft/recipe trong client.jar 26.3.
type Shaped = (out: string, count: number, shape: string[], key: Record<string, string>, station?: Recipe["station"]) => void;
type Shapeless = (out: string, count: number, inputs: string[]) => void;

export function addRedstoneRecipes(shaped: Shaped, shapeless: Shapeless): void {
  shaped("redstone_torch", 1, ["R", "S"], { R: "redstone", S: "stick" }, "hand");
  shaped("redstone_block", 1, ["RRR", "RRR", "RRR"], { R: "redstone" });
  shapeless("redstone", 9, ["redstone_block"]);
  shaped("redstone_lamp", 1, [" R ", "RGR", " R "], { R: "redstone", G: "glowstone" });
  shaped("light_weighted_pressure_plate", 1, ["GG"], { G: "gold_ingot" }, "hand");
  shaped("heavy_weighted_pressure_plate", 1, ["II"], { I: "iron_ingot" }, "hand");
  shaped("oak_trapdoor", 2, ["PPP", "PPP"], { P: "planks" });
  shaped("oak_fence_gate", 1, ["SPS", "SPS"], { S: "stick", P: "planks" });
}

export function addDiodeRecipes(shaped: Shaped): void {
  shaped("repeater", 1, ["TRT", "SSS"], { T: "redstone_torch", R: "redstone", S: "stone" });
  shaped("comparator", 1, [" T ", "TQT", "SSS"], { T: "redstone_torch", Q: "quartz", S: "stone" });
  shaped("composter", 1, ["S S", "S S", "SSS"], { S: "#woodSlabs" });
}

export function addPistonRecipes(shaped: Shaped): void {
  shaped("piston", 1, ["PPP", "CIC", "CRC"], { P: "#planks", C: "cobble", I: "iron_ingot", R: "redstone" });
  shaped("sticky_piston", 1, ["S", "P"], { S: "slime_ball", P: "piston" }, "hand");
  shaped("observer", 1, ["CCC", "RRQ", "CCC"], { C: "cobble", R: "redstone", Q: "quartz" });
}

/** (12d) data/minecraft/recipe/{hopper,dispenser,dropper,trapped_chest}.json; móc bẫy dây (tripwire_hook.json) để chế rương bẫy. */
export function addMachineRecipes(shaped: Shaped, shapeless: Shapeless): void {
  shaped("hopper", 1, ["I I", "ICI", " I "], { I: "iron_ingot", C: "chest" });
  shaped("dispenser", 1, ["CCC", "CBC", "CRC"], { C: "cobble", B: "bow", R: "redstone" });
  shaped("dropper", 1, ["CCC", "C C", "CRC"], { C: "cobble", R: "redstone" });
  shapeless("trapped_chest", 1, ["chest", "tripwire_hook"]);
  shaped("tripwire_hook", 2, ["I", "S", "P"], { I: "iron_ingot", S: "stick", P: "#planks" });
}
