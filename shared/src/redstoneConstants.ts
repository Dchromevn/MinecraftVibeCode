export const REDSTONE_CIRCUIT = {
  MAX_POWER: 15, GAME_TICKS: 2, LAMP_OFF_TICKS: 4, TORCH_LIGHT: 7, LAMP_LIGHT: 15,
  BURN_WINDOW: 60, BURN_OFFS: 8, BURN_RETRY: 160, UPDATE_LIMIT: 20_000,
  HEAVY_PLATE_WEIGHT: 10, WEIGHTED_PLATE_REFRESH: 10,
  WIRE_DOT: 16, DOOR_POWERED: 32, HATCH_POWERED: 16, OPEN: 4,
  REPEATER_DELAYS: 4, REPEATER_ON: 16, REPEATER_LOCKED: 32, COMPARATOR_SUBTRACT: 4, COMPARATOR_ON: 8,
} as const;

/**
 * (12d) Phễu, máy phân phát / thả, rương bẫy — số từ client.jar 26.3 (javap): HopperBlockEntity.MOVE_ITEM_SPEED 8, HOPPER_CONTAINER_SIZE 5,
 * DispenserBlock.TRIGGER_DURATION 4; TrappedChestBlock: mức = số người đang mở (kẹp 0–15), cấp mạnh xuống khối bên dưới.
 * Rương bẫy là rương thường có bit TRAPPED; số người mở lưu ở 3 bit cao của dữ liệu phụ (tối đa 7 — game không quá 7 người mở cùng lúc).
 */
export const MACHINE = {
  HOPPER_SLOTS: 5, HOPPER_MOVE_TICKS: 8, HOPPER_LOCKED: 8, FACING: 7,
  DISPENSER_SLOTS: 9, DISPENSER_DELAY: 4, DISPENSER_TRIGGERED: 8,
  CHEST_TRAPPED: 16, VIEWERS_SHIFT: 5, VIEWERS_MAX: 7,
  /** DefaultDispenseItemBehavior: tốc ngang 0.2–0.3 block/tick, lên 0.2 block/tick (đổi ra block/giây). */
  ITEM_SPEED: [4, 6] as const, ITEM_LIFT: 4,
  /** ProjectileDispenseBehavior: tên / bóng tuyết / trứng 1.1 block/tick, thuốc ném 1.375 (đổi ra block/giây); độ lệch 6 / 3. */
  SHOT_SPEED: 22, POTION_SPEED: 27.5, SHOT_SPREAD: 6, POTION_SPREAD: 3,
} as const;
