// Thông số Cõi Hư Không — Giai đoạn 11b (Minecraft Java; số đọc từ client.jar: dimension_type/the_end.json, noise_settings/end.json,
// density_function/end/*, EndIslandFunction, TheEndBiomeSource, EndSpikeFeature, EndPodiumFeature, EndPlatformFeature, EndIslandFeature,
// ChorusFlowerBlock / ChorusPlantBlock, EndFlashState; đối chiếu minecraft.wiki). Thế giới game cao 128 → cả cõi hạ Y_SHIFT block
// (người dùng chốt 2026-11-23): mọi độ cao "MC" dưới đây trừ Y_SHIFT khi dùng.

export const END = {
  SEED_SALT: 0x454e4421, // seed cõi = băm(seed thế giới, muối) — như Vực Lửa
  Y_SHIFT: 24, // y game = y Minecraft − 24
  // --- địa hình (noise_settings/end.json; mật độ > 0 là đá End) ---
  MAIN_R: 100, MAIN_OFFSET: 8, MAIN_DIV: 128, CLAMP: [-100, 80] as const, // đảo chính: (clamp(100 − khoảng cách) − 8) / 128
  OUTER_MIN_SQ: 4096, OUTER_NOISE: -0.9, OUTER_REACH: 12, // đảo ngoài: ô lưới 16 block có (ô x² + ô z² > 4096) và noise < −0.9
  OUTER_K: [3439, 147, 13, 9] as const, // độ dốc đảo ngoài = (|ox| × 3439 + |oz| × 147) mod 13 + 9
  CELL_XZ: 8, CELL_Y: 4, // nội suy mật độ theo ô 8 × 4 × 8 (interpolated)
  SCALE: 0.64,
  TOP_SLIDE: [56, 312, -23.4375] as const, // (MC y) trên y 56: mật độ giảm dần về −23.4 ở y 312
  // (MC y 4 → 32, −0.234) — hạ 24 block thì đáy đảo chính xuống dưới y 0: dồn dải trượt đáy vào y game 1 → 20 (đáy vẫn thon như thiên thạch, không chạm y 0)
  BOTTOM_SLIDE: [1, 20, -0.234375] as const,
  NOISE: { XZ: 1 / 85, Y: 1 / 42, AMP: 0.22, OCTAVES: 3 }, // thay old_blended_noise (xz 80 / y 160, tỉ lệ 0.25) bằng simplex 3 lớp
  // --- biome (TheEndBiomeSource): chunk cx² + cz² ≤ 4096 → the_end; ngoài: theo mật độ đảo ở giữa chunk ---
  BIOME_MAIN_SQ: 4096, HIGHLANDS: 0.25, MIDLANDS: -0.0625, SMALL_ISLANDS: -0.21875,
  // --- đảo nhỏ lơ lửng (end_island_decorated): 1/14 chunk, 1 (3/4) hoặc 2 (1/4) đảo, y MC 55–70 ---
  SMALL_ISLAND: { RARITY: 14, Y: [55, 70] as const, R0: [4, 6] as const },
  // --- cây chorus (chorus_plant): 0–4 cây mỗi chunk highlands, lan ngang < 8 block ---
  CHORUS: { COUNT: [0, 4] as const, SPREAD: 8 },
  // --- 10 cột obsidian (EndSpikeFeature): vòng bán kính 42; kiểu l (0..9, xáo theo seed): bán kính 2 + l/3, đỉnh MC 76 + 3l, lồng khi l = 1, 2 ---
  SPIKE: { RING: 42, COUNT: 10, R0: 2, TOP0: 76, TOP_STEP: 3, CLEAR_ABOVE: 65, CAGE: 2 },
  // --- bệ cổng thoát chưa mở (EndPodiumFeature active = false) ở (0, mặt đảo, 0) ---
  PODIUM: { INNER: 2.5, OUTER: 3.5, PILLAR: 4, TORCH_Y: 2 },
  // --- bệ tới nơi (EndPlatformFeature): obsidian 5 × 5 dưới chân, dọn 3 lớp trên; người đứng ở (100.5, MC 49, 0.5) quay về tây ---
  PLATFORM: { X: 100, Y: 49, Z: 0, R: 2, CLEAR: 3 },
  // --- luật cõi (the_end.json) ---
  BED_POWER: 5, // giường nổ (sức 5, có lửa) — như Vực Lửa
  VOID_Y: -64, VOID_DAMAGE: 4, // dưới đáy thế giới 64 block: mất 4 máu mỗi tick (bỏ qua giáp); vật phẩm / sinh vật biến mất
  NO_SKY_DARKEN: 15, // (sửa 2026-11-24) không có trời / ngày đêm (MC: has_skylight false, isDay luôn sai) — AI sinh vật trừ hết ánh sáng trời: kẻ hư không không "trốn nắng" dịch chuyển, xác sống không cháy
};

/** Quái sinh ở Cõi Hư Không (mọi biome: chỉ kẻ hư không, weight 10, nhóm 4); sinh ở mọi độ sáng (monster_spawn_light_level 15). */
export const END_SPAWNS: readonly { key: string; w: number; min: number; max: number }[] = [{ key: "enderman", w: 10, min: 4, max: 4 }];

/** Bầu trời / ánh sáng phía client (the_end.json, SkyRenderer, EndFlashState). */
export const END_SKY = {
  FOG: 0x181318, SKY: 0x000000, BOX_TINT: 0x282828, // ảnh end_sky.png lặp 16 lần mỗi mặt hộp trời, nhân màu 0x282828
  SKY_LIGHT: 0xac60cd, // màu ánh sáng trời lúc lóe
  AMBIENT_LIGHT: 0.42, // ánh sáng nền đều khắp nơi (jar: ambient_light 0.25 trên thang sáng của Minecraft)
  FLASH: { PERIOD: 600, OFFSET: [0, 200] as const, DURATION: [100, 380] as const, X_ANGLE: [-60, 10] as const, Y_ANGLE: [-180, 180] as const, LIGHT: 0.55 },
};

/** Quả chorus (Consumables.CHORUS_FRUIT): ăn xong dịch chuyển ngẫu nhiên ≤ 8 block, chờ 1 giây mới ăn tiếp. */
export const CHORUS_FRUIT = { RANGE: 8, TRIES: 16, COOLDOWN_S: 1 } as const;

/** Biome Cõi Hư Không (mã biome): the_end, end_highlands, end_midlands, small_end_islands, end_barrens. */
export const EB = { THE_END: 0, HIGHLANDS: 1, MIDLANDS: 2, SMALL_ISLANDS: 3, BARRENS: 4 } as const;
export type EndBiome = (typeof EB)[keyof typeof EB];
