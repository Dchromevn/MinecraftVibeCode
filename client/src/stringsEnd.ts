// Văn bản tiếng Việt Giai đoạn 11a (mắt ender, pháo đài, cổng End) và 11b (Cõi Hư Không). Tự gộp vào STR / STR_NETHER khi nạp (strings.ts đã đủ 300 dòng);
// itemNames.ts nạp file này.
import { STR } from "./strings.js";
import { STR_NETHER } from "./stringsNether.js";

export const STR_END = {
  items: { ender_eye: "Mắt ender", chorus_fruit: "Quả chorus", popped_chorus_fruit: "Quả chorus nổ", end_crystal: "Tinh thể ender", dragon_egg: "Trứng rồng" } as Record<string, string>,
  mobs: { ender_dragon: "Rồng hư không", end_crystal: "Tinh thể ender" } as Record<string, string>, // (11c1)
  bossName: "Rồng hư không", // (11c1) thanh máu trùm
  blocks: {
    infested_stone_bricks: "Gạch đá nhiễm mọt", smooth_stone_slab: "Tấm đá nhẵn", end_portal_frame: "Khung cổng End", end_portal: "Cổng End",
    end_stone: "Đá End", end_stone_bricks: "Gạch đá End", chorus_plant: "Cây chorus", chorus_flower: "Hoa chorus", // 11b
    dragon_egg: "Trứng rồng", end_gateway: "Cổng dịch chuyển Hư Không",
  } as Record<string, string>,
  chat: {
    endPortalOpen: "Một cổng End vừa mở ở x {0}, y {1}, z {2}",
    dragonEggMoved: "Trứng rồng đã dịch chuyển đến X {0}, Y {1}, Z {2}. Giữ Shift rồi bấm vào trứng để nhặt.",
    dieVoid: "{0} rơi khỏi thế giới", // 11b
    locateEnd: "Dùng /locate end_city khi đang ở Cõi Hư Không",
  } as Record<string, string>,
  places: { stronghold: "Pháo đài (cổng End)" } as Record<string, string>,
  /** (11b) Biome Cõi Hư Không theo mã (END_BIOMES). */
  biomes: ["Cõi Hư Không", "Cao nguyên End", "Trung du End", "Đảo nhỏ End", "Vùng cằn End"],
};

Object.assign(STR.items, STR_END.items);
Object.assign(STR.mobs, STR_END.mobs);
Object.assign(STR.blocks, STR_END.blocks);
Object.assign(STR.chat, STR_END.chat);
Object.assign(STR_NETHER.places, STR_END.places);
