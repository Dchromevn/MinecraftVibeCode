import { COLORS } from "../../shared/src/index.js";
import { STR } from "./strings.js";
import { STR_NETHER } from "./stringsNether.js";

const colors = ["trắng", "cam", "hồng tím", "lam nhạt", "vàng", "lục nhạt", "hồng", "xám",
  "xám nhạt", "lục lam", "tím", "lam", "nâu", "lục", "đỏ", "đen"];
Object.assign(STR.blocks, {
  purpur_block: "Khối purpur", purpur_pillar: "Cột purpur", purpur_stairs: "Bậc purpur", purpur_slab: "Tấm purpur",
  end_rod: "Que End", wing_display: "Khung cánh bay", item_frame: "Khung vật phẩm", dragon_head: "Mặt nạ đầu rồng",
  ender_chest: "Rương Ender", shulker_box: "Hộp sò",
  ...Object.fromEntries(COLORS.map((color, i) => [color + "_shulker_box", "Hộp sò " + colors[i]])),
});
Object.assign(STR.items, {
  elytra: "Cánh bay", shulker_shell: "Vỏ sò hư không",
  firework_rocket: "Pháo hoa (bay 1)", firework_rocket_2: "Pháo hoa (bay 2)", firework_rocket_3: "Pháo hoa (bay 3)",
});
STR.mobs.shulker = "Sò hư không";
STR_NETHER.places.end_city = "Thành phố End";
Object.assign(STR.chat, { dieGlide: "{0} va vào tường khi lượn" });
Object.assign(STR.ench, { binding_curse: "Lời nguyền Ràng buộc", vanishing_curse: "Lời nguyền Biến mất" });
