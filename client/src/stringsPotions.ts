// Văn bản tiếng Việt Giai đoạn 11p (pha chế thuốc): tên thuốc ghép theo dạng / loại / cấp / thời gian (như ô mô tả của Minecraft),
// nguyên liệu, block mới, tên hiệu ứng. Tự gộp vào STR khi nạp (strings.ts đã đủ 300 dòng); itemNames.ts nạp file này.
import { parsePotionItem, roman, type PotionForm } from "../../shared/src/index.js";
import { STR } from "./strings.js";

export const STR_POTIONS = {
  /** Tên loại thuốc (phần sau "Thuốc"); thuốc không hiệu ứng có tên riêng. */
  kinds: {
    night_vision: "Nhìn đêm", invisibility: "Tàng hình", leaping: "Nhảy cao", fire_resistance: "Kháng lửa", swiftness: "Tốc độ",
    slowness: "Chậm", water_breathing: "Thở dưới nước", healing: "Hồi máu", harming: "Sát thương", poison: "Độc", regeneration: "Hồi phục",
    strength: "Sức mạnh", weakness: "Yếu", slow_falling: "Rơi chậm", weaving: "Dệt", oozing: "Nhầy", infested: "Nhiễm mọt",
  } as Record<string, string>,
  base: { water: "Chai nước", mundane: "Thuốc nhạt", thick: "Thuốc đặc", awkward: "Thuốc ngượng" } as Record<string, string>,
  forms: { drink: "Thuốc", splash: "Thuốc ném", lingering: "Thuốc đọng" } as Record<PotionForm, string>,
  formSuffix: { drink: "", splash: " (ném)", lingering: " (đọng)" } as Record<PotionForm, string>,
  items: {
    redstone: "Bụi đá đỏ", sugar: "Đường", fermented_spider_eye: "Mắt nhện lên men", glistering_melon_slice: "Lát dưa vàng",
    golden_carrot: "Cà rốt vàng", brown_mushroom: "Nấm nâu", red_mushroom: "Nấm đỏ", slime_block: "Khối nhầy",
  } as Record<string, string>,
  blocks: {
    ore_redstone: "Quặng đá đỏ", ore_redstone_deep: "Quặng đá đỏ đá sâu", brown_mushroom: "Nấm nâu", red_mushroom: "Nấm đỏ", slime_block: "Khối nhầy",
  } as Record<string, string>,
  effects: {
    speed: "Tốc độ", strength: "Sức mạnh", jump_boost: "Nhảy cao", levitation: "Bay lên", night_vision: "Nhìn đêm", invisibility: "Tàng hình", darkness: "Bóng tối",
    water_breathing: "Thở dưới nước", slow_falling: "Rơi chậm", oozing: "Nhầy", weaving: "Dệt", infested: "Nhiễm mọt",
    instant_health: "Hồi máu tức thì", instant_damage: "Sát thương tức thì",
  } as Record<string, string>,
};

Object.assign(STR.items, STR_POTIONS.items);
Object.assign(STR.blocks, STR_POTIONS.blocks);
Object.assign(STR.effects, STR_POTIONS.effects);

const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Tên tiếng Việt của vật phẩm thuốc ("Thuốc ném Tốc độ II (1:30)"); null nếu không phải thuốc. */
export function potionName(key: string): string | null {
  const p = parsePotionItem(key);
  if (!p) return null;
  const { def, form } = p, kind = def.id.replace(/^(long|strong)_/, "");
  const base = STR_POTIONS.base[def.id];
  if (base) return base + STR_POTIONS.formSuffix[form];
  const e = def.effects[0];
  const lvl = e && e.lvl > 1 ? ` ${roman(e.lvl)}` : "";
  const dur = e && e.s > 0 ? ` (${mmss(form === "lingering" ? e.s / 4 : e.s)})` : "";
  return `${STR_POTIONS.forms[form]} ${STR_POTIONS.kinds[kind] ?? kind}${lvl}${dur}`;
}
