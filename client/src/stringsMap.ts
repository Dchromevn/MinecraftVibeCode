// Văn bản tiếng Việt cho bản đồ thế giới của quản trị viên (phím M, thêm 2026-11-24).
import { STR } from "./strings.js";
import { STR_NETHER } from "./stringsNether.js";
import { STR_END } from "./stringsEnd.js";

export const STR_MAP = {
  title: "Bản đồ thế giới",
  dims: ["Thế giới chính", "Vực Lửa", "Cõi Hư Không"],
  scale: "1 điểm ảnh = {0} block",
  scaleIn: "1 block = {0} điểm ảnh",
  hint: "Kéo: di chuyển · Lăn chuột: phóng to / thu nhỏ · Nhấp đúp: dịch chuyển tới · Tab: đổi cõi · C: về chỗ mình · M / Esc: đóng",
  note: "Tính theo seed: chỗ người chơi đã xây / đào không hiện; Cõi Hư Không khi thu nhỏ chỉ ước lượng mép đảo",
  loading: "Đang vẽ {0} ô…",
  water: { ocean: "Biển", river: "Sông", lake: "Hồ" },
  void: "Khoảng không",
  height: "độ cao {0}",
  depth: "sâu {0}",
  otherDim: "Muốn dịch chuyển tới cõi này: sang cõi đó trước (/nether, /end)",
  you: "Bạn",
  spawn: "Điểm hồi sinh",
  places: {
    ...STR_NETHER.places,
    ancient_city: "Thành phố cổ",
    fortress: "Pháo đài Vực Lửa", bastion: "Tàn tích pháo đài lợn", podium: "Bệ cổng thoát", platform: "Bệ tới nơi", spike: "Cột obsidian",
    end_city: "Thành phố End", end_ship: "Tàu End", end_gateway: "Cổng dịch chuyển", end_return: "Cổng về đảo chính",
  } as Record<string, string>,
  villages: { plains: "đồng cỏ", desert: "sa mạc", savanna: "xavan", snowy: "tuyết", taiga: "rừng thông" } as Record<string, string>,
};

/** Tên biome theo mã điểm của bản đồ (MAP trong shared/worldgen/worldMap.ts). */
export function mapBiomeName(kind: number): string {
  if (kind === 255) return STR_MAP.void;
  if (kind >= 32) return STR_END.biomes[kind - 32] ?? "";
  if (kind >= 16) return STR_NETHER.biomes[kind - 16] ?? "";
  if (kind === 8) return STR_MAP.water.ocean;
  if (kind === 9) return STR_MAP.water.river;
  if (kind === 10) return STR_MAP.water.lake;
  return STR.biomes[kind] ?? "";
}
