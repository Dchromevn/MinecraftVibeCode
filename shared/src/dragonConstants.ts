// Rồng hư không + tinh thể ender (Giai đoạn 11c1). Số theo client.jar (đọc bytecode: EnderDragon, phases/*, EndCrystal, DragonFireball,
// EnderDragonModel, EndCrystalModel) + minecraft.wiki bản Java mức Thường. Đơn vị: block, tick (20 tick / giây) như Minecraft — phần bay
// tính theo tick cho khớp jar. Độ cao đã hạ 24 block (END.Y_SHIFT).
import { END } from "./endConstants.js";

export const DRAGON = {
  HEALTH: 200, WIDTH: 16, HEIGHT: 8,
  SPAWN: { X: 0, Y: 128 - END.Y_SHIFT, Z: 0 }, // MC (0, 128, 0)
  RANGE: 192, // thanh máu trùm + gửi rồng cho người trong 192 block
  FIRST_DELAY_TICKS: 20, // sinh 1 giây sau khi có người vào cõi lần đầu
  // --- bay (EnderDragon.aiStep) ---
  ACCEL: 0.06, TURN_CLAMP: 50, // tăng tốc theo hướng đầu; mỗi tick quay tối đa 50° (× hệ số quay)
  RISE: 0.6, CHARGE_RISE: 3, LANDING_RISE: 1.5, // giới hạn độ dốc lên / xuống theo trạng thái
  NEAR_SQ: 100, FAR_SQ: 22500, // tới đích (< 10 block) / quá xa (> 150 block): chọn đích mới
  NODE_UP: 20, // điểm bay = nút + 0–20 block
  NODES: { OUTER: 60, MID: 40, INNER: 20, OUTER_UP: 5, MID_UP: 15, INNER_UP: 5 }, // 12 / 8 / 4 nút trên 3 vòng (MC y ≥ 10)
  FLIP_CHANCE: 1 / 8, // đổi chiều bay vòng
  STRAFE_RANGE: 64, STRAFE_CHARGE: 5, STRAFE_AIM_DEG: 10, STRAFE_TIMEOUT: 400, // bắn cầu lửa: trong 64 block, nạp 5 tick, lệch < 10°
  // --- đậu (sitting) ---
  SCAN_R: 20, SCAN_DY: 10, SCAN_ATTACK: 25, SCAN_GIVE_UP: 100, CHARGE_R: 150, // thấy người trong 20 block sau 1.25 giây: gầm; 5 giây không ai: húc
  ROAR_TICKS: 40, FLAME_TICKS: 200, FLAME_START: 10, MAX_FLAMES: 4, SIT_TAKEOFF_FRAC: 0.25, // bị đánh dồn > 25% máu khi đậu: cất cánh
  TAKEOFF_R: 10, CHARGE_DONE: 10, CHARGE_TIMEOUT: 200,
  DEATH_FLY_TIMEOUT: 200, // bay về bệ tối đa 10 giây rồi mới tan
  // --- đánh người / bị đánh ---
  HEAD_DAMAGE: 10, WING_DAMAGE: 5, WING_PUSH: 4, WING_UP: 0.2, WING_PUSH_MAX: 2, // hất cánh: 4 / khoảng cách (block/tick), tối đa 2
  QUIET_AFTER_HURT_TICKS: 10, // vừa bị đánh 0.5 giây: không hất / húc
  // --- tinh thể hồi máu ---
  HEAL_EVERY: 10, HEAL: 1, CRYSTAL_SEARCH: 32, CRYSTAL_LOSS: 10,
  // --- chết (tickDeath) ---
  DEATH_TICKS: 200, DEATH_RISE: 0.1, XP_FIRST: 12000, XP_AGAIN: 500, XP_FROM: 150, XP_EVERY: 5, XP_PART: 0.08, XP_LAST: 0.2,
  // --- cầu lửa rồng + đám hơi (DragonFireball, DragonSittingFlamingPhase) ---
  FIREBALL_SPEED: 16, FIREBALL_LIFE_S: 10,
  FIRE_CLOUD: { R: 3, R_END: 7, TICKS: 600, DMG_LEVEL: 2 }, // Sát thương tức thời II (12 máu) mỗi giây, to dần 3 → 7
  BREATH_CLOUD: { R: 5, R_END: 5, TICKS: 200, DMG_LEVEL: 1 }, // Sát thương tức thời I (6 máu) mỗi giây
  CLOUD_HEIGHT: 0.5, CLOUD_EVERY: 20, CLOUD_SYNC: 10,
};

export const CRYSTAL = {
  POWER: 6, // nổ sức 6, không lửa
  PLACE_ON: ["obsidian", "bedrock"],
};

export const DRAGON_EGG = { HORIZONTAL: 15, VERTICAL: 7, ATTEMPTS: 1000 } as const;

/** Trạng thái rồng gửi qua mạng (byte riêng loài): đang đậu, đang phun, đang gầm, đang chết. */
export const DRAGON_EXTRA = { SITTING: 1, FLAMING: 2, ROARING: 4, DYING: 8, LANDING: 16 } as const;
/** Tinh thể: đang chiếu tia hồi máu cho rồng; biến thể 1 = có đế đá nền (tinh thể trên cột). */
export const CRYSTAL_EXTRA = { BEAM: 1 } as const;

/** Khối rồng bay xuyên không phá được (tag dragon_immune) / bay xuyên như không khí (dragon_transparent: lửa). */
export const DRAGON_IMMUNE_KEYS = ["bedrock", "end_portal", "end_gateway", "end_portal_frame", "obsidian", "crying_obsidian", "end_stone", "iron_bars", "respawn_anchor"];
export const DRAGON_TRANSPARENT_KEYS = ["fire", "soul_fire"];
