import { STR } from "./strings.js";

Object.assign(STR.blocks, {
  redstone_wire: "Dây đá đỏ", redstone_torch: "Đuốc đá đỏ", redstone_block: "Khối đá đỏ", redstone_lamp: "Đèn đá đỏ",
  light_weighted_pressure_plate: "Tấm áp lực vàng", heavy_weighted_pressure_plate: "Tấm áp lực sắt",
  oak_trapdoor: "Cửa sập sồi", oak_fence_gate: "Cổng rào sồi",
  repeater: "Bộ lặp đá đỏ", comparator: "Bộ so sánh đá đỏ",
  piston: "Pít-tông", sticky_piston: "Pít-tông dính", observer: "Quan sát viên",
  hopper: "Phễu", dispenser: "Máy phân phát", dropper: "Máy thả", trapped_chest: "Rương bẫy", // (12d)
});
Object.assign(STR.items, { trapped_chest: "Rương bẫy", tripwire_hook: "Móc bẫy dây" }); // (12d)
export const STR_REDSTONE = {
  level: "Đá đỏ", strong: "cấp mạnh", weak: "cấp yếu", received: "điện tới",
  delay: (n: number) => `trễ ${n} tick đá đỏ`, locked: "đang khóa", compare: "so sánh", subtract: "trừ",
};
