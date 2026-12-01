import { STR } from "./strings.js";
import { STR_NETHER } from "./stringsNether.js";

const stones = {
  cobbled_deepslate: "đá sâu cuội", polished_deepslate: "đá sâu mài",
  deepslate_brick: "gạch đá sâu", deepslate_tile: "gạch lát đá sâu",
};
for (const [key, name] of Object.entries(stones)) {
  STR.blocks[`${key}_stairs`] = `Bậc ${name}`;
  STR.blocks[`${key}_slab`] = `Tấm ${name}`;
  STR.blocks[`${key}_wall`] = `Tường ${name}`;
}
Object.assign(STR.blocks, {
  cobbled_deepslate: "Đá sâu cuội", polished_deepslate: "Đá sâu mài", deepslate_bricks: "Gạch đá sâu",
  deepslate_tiles: "Gạch lát đá sâu", chiseled_deepslate: "Đá sâu chạm", cracked_deepslate_bricks: "Gạch đá sâu nứt",
  cracked_deepslate_tiles: "Gạch lát đá sâu nứt", soul_lantern: "Lồng đèn linh hồn", skeleton_skull: "Sọ bộ xương",
  packed_ice: "Băng nén", blue_ice: "Băng xanh", iron_trapdoor: "Cửa sập sắt",
});
Object.assign(STR.items, { echo_shard: "Mảnh vang", recovery_compass: "La bàn hồi tưởng" });
STR_NETHER.places.ancient_city = "Thành phố cổ";
