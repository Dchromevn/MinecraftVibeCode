// Thành phố End: lưới random_spread của jar (spacing 20, separation 11 → độ lệch 0–8 chunk, salt 10387313). Nền tối thiểu y 60 của
// jar − 24 (Y_SHIFT). Mảnh vượt MAX_Y (thế giới cao 128) hoặc ra ngoài REACH (8 chunk quanh gốc, như tầm tham chiếu công trình)
// thì nhánh đó bỏ như va chạm. LEGACY_REACH: nửa cạnh vùng thành phố của bản sinh cũ (trước 2026-11-27) để chuyển dữ liệu.
export const CITY = {
  SPACING: 20, OFFSET: 9, SALT: 10387313, MIN_Y: 60 - 24, REACH: 128, MAX_Y: 125, SEARCH: 12, LEGACY_REACH: 64,
  /** Ghi vào thực thể đã lưu của Cõi Hư Không: 2 = bố cục ghép theo EndCityPieces (2026-11-27). */
  LAYOUT_VERSION: 2,
};

export const SHELL_FACES = [[0,-1,0], [0,1,0], [-1,0,0], [1,0,0], [0,0,-1], [0,0,1]] as const;

export const SHELL = {
  HEALTH: 30, RANGE: 16, ARMOR: 20, DAMAGE: 4, LEVITATION: 10, SPEED: 6, LIFE: 10,
  PEEK_EVERY: 8, PEEK_MIN: 1, PEEK_MAX: 3, SHOT_MIN: 1, SHOT_MAX: 5.5,
  TELEPORT_ODDS: 0.2, TELEPORT_RANGE: 8, TELEPORT_ATTEMPTS: 5, REPRODUCE_RANGE: 8,
};

export const WINGS = {
  DURABILITY: 432, HEIGHT: 0.6, EYE: 0.45, BOOST: 33.5, CRASH_MULT: 0.5, CRASH_BASE: 3,
  TICK: 1 / 20, DRAG: 0.99, FALL_ACCEL: 0.08, LIFT: 0.06, STEER: 0.1,
};
