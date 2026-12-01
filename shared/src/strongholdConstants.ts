// Thông số Giai đoạn 11a (Minecraft Java; số đọc từ client.jar — structure_set/strongholds.json, StrongholdPieces*, EyeOfEnder,
// loot_table/chests/stronghold_*.json; đối chiếu minecraft.wiki/w/Stronghold): pháo đài (stronghold), mắt ender, khung cổng End.

/** Chỗ đặt: 128 pháo đài trên các vòng quanh gốc (concentric_rings: count 128, distance 32 chunk, spread 3). */
export const STRONGHOLD = {
  COUNT: 128, DISTANCE: 32, SPREAD: 3, SALT: 0x5f1d0a,
  BIAS_RADIUS: 112, BIAS_STEP: 16, // dời điểm đầu tới biome hợp (không biển / đầm lầy) trong 112 block (dò lưới 16 block)
  START_Y: 64, // cầu thang xoắn khởi đầu dựng ở y 64 rồi cả pháo đài dời xuống dưới mực nước biển
  SEA_OFFSET: 10, // đỉnh pháo đài thấp hơn mực nước biển ít nhất 10 block (moveBelowSeaLevel)
  MIN_Y: 10, // mảnh có đáy ≤ 10 (trước khi dời) thì bỏ
  MAX_DEPTH: 50, MAX_DIST: 112, // tối đa 50 lớp mảnh nối tiếp, cách mảnh đầu ≤ 112 block (ngang)
  MAX_TRIES: 8, // không sinh được phòng cổng thì làm lại (Minecraft: lặp tới khi được)
  REACH: 140, // pháo đài không vượt quá ngần này block quanh điểm đầu (dò chunk)
  LOCATE_RINGS: 8,
} as const;

/** Trọng số mảnh [loại, trọng số, tối đa (0 = không giới hạn), lớp tối thiểu (thư viện > 4, phòng cổng > 5)]. */
export const STRONGHOLD_WEIGHTS: readonly (readonly [string, number, number, number])[] = [
  ["Straight", 40, 0, 0], ["PrisonHall", 5, 5, 0], ["LeftTurn", 20, 0, 0], ["RightTurn", 20, 0, 0], ["RoomCrossing", 10, 6, 0],
  ["StraightStairsDown", 5, 5, 0], ["StairsDown", 5, 5, 0], ["FiveCrossing", 5, 4, 0], ["ChestCorridor", 5, 4, 0],
  ["Library", 10, 2, 5], ["PortalRoom", 20, 1, 6],
];

/** Gạch đá của vách (SmoothStoneSelector): nứt 20%, rêu 30%, nhiễm mọt 5%, thường 45%. */
export const STRONGHOLD_BRICKS = { CRACKED: 0.2, MOSSY: 0.5, INFESTED: 0.55 } as const;
export const STRONGHOLD_DECOR = {
  TORCH: 0.1, // đuốc cạnh lối rẽ hành lang thẳng
  COBWEB: 0.07, // mạng nhện trong thư viện (mỗi ô ≤ 4 block trên sàn)
  FRAME_EYE: 0.1, // khung cổng có sẵn mắt
} as const;

/** Khung cổng End: 12 khung, đặt đủ mắt thì 3 × 3 giữa thành cổng. */
export const END_PORTAL = {
  FRAMES: 12,
} as const;

/** Mắt ender (EyeOfEnder): bay về góc chunk của pháo đài gần nhất; số theo tick (20 tick / giây). */
export const ENDER_EYE = {
  FAR: 12, // còn xa hơn 12 block: nhắm điểm cách 12 block về hướng pháo đài, cao hơn chỗ ném 8 block
  RISE: 8,
  ACCEL: 0.0025, // tốc độ ngang tiến dần tới khoảng cách còn lại (lerp 0.0025 mỗi tick)
  VY_PULL: 0.015, // vận tốc dọc kéo dần về ±1 block / tick
  NEAR_DAMP: 0.8, // còn < 1 block: hãm 0.8 mỗi tick
  LIFE_TICKS: 80, // 4 giây rồi rơi xuống
  SURVIVE: 0.8, // 80% rơi thành vật phẩm, 20% vỡ
} as const;
