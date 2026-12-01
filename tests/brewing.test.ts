// Kiểm tra 11p: công thức pha chế (nhập từ client.jar), giá ủ (nhiên liệu, 20 giây / mẻ, 3 chai), thuốc uống / ném (vật phẩm, đồ ăn,
// tên), hiệu ứng (bảng, áp dụng, đếm lùi, tức thì, vật lý: tốc độ / nhảy / rơi chậm / thở dưới nước), quặng đá đỏ, nấm, vạc, khối nhầy.
import {
  B, BLOCKS, BREW, BREWING, BREWING_RULES, CLEARED_FX, EFFECTS, POTIONS, RECIPES, activeEffects, applyEffect, blockDrops, brewResult, canBrew,
  cauldronLevel, createPlayer, eat, hasSupport, itemDef, jumpHeightMult, newBrewEntity, parsePotionItem, potionDef, potionItemKey, speedFactor,
  stepBrewing, stepPlayer, strengthBonus, type BrewEntity, type ItemStack, type PlayerInput,
} from "../shared/src/index.js";
import { check } from "./harness.js";

const st = (item: string, count = 1): ItemStack => ({ item, count, damage: 0 });

// ---- công thức ----
check("nhập đủ công thức pha chế (≥ 200, đã bỏ Bậc thầy rùa / Gió)", BREWING.length >= 200 && !BREWING.some((r) => /turtle|wind/.test(r.join())), `${BREWING.length}`);
const missing = [...new Set(BREWING.map((r) => r[1]))].filter((k) => k !== "dragon_breath" && !itemDef(k));
check("mọi nguyên liệu (trừ hơi thở rồng — 11e) đều có trong game", missing.length === 0, missing.join(","));
check("nước + mụn cóc → thuốc ngượng", brewResult("water_bottle", "nether_wart") === "awkward_potion");
check("ngượng + đường → Tốc độ", brewResult("awkward_potion", "sugar") === "swiftness_potion");
check("Tốc độ + đá đỏ → kéo dài; + bụi đá phát sáng → II", brewResult("swiftness_potion", "redstone") === "long_swiftness_potion" &&
  brewResult("swiftness_potion", "glowstone_dust") === "strong_swiftness_potion");
check("Tốc độ + mắt nhện lên men → Chậm; Nhìn đêm → Tàng hình", brewResult("swiftness_potion", "fermented_spider_eye") === "slowness_potion" &&
  brewResult("night_vision_potion", "fermented_spider_eye") === "invisibility_potion");
check("thuốc + thuốc súng → thuốc ném", brewResult("strength_potion", "gunpowder") === "strength_splash_potion");
check("thuốc đọng chưa có (trước 11e): không ủ ra", brewResult("strength_splash_potion", "dragon_breath") === null);
check("nước + mắt nhện lên men → Yếu (không cần mụn cóc)", brewResult("water_bottle", "fermented_spider_eye") === "weakness_potion");
check("công thức chế: giá ủ, vạc, đường, mắt nhện lên men, lát dưa vàng, cà rốt vàng, khối nhầy",
  ["brewing_stand", "cauldron", "sugar", "fermented_spider_eye", "glistering_melon_slice", "golden_carrot", "slime_block"].every((k) => RECIPES.some((r) => r.out.item === k)));

// ---- giá ủ ----
const e: BrewEntity = newBrewEntity(0, 0, 0);
e.slots[0] = st("water_bottle");
e.slots[2] = st("water_bottle");
e.slots[BREW.INGREDIENT] = st("nether_wart", 2);
check("chưa có bột quỷ lửa: không ủ", (stepBrewing(e, 1), e.brew === 0 && canBrew(e)));
e.slots[BREW.FUEL_SLOT] = st("blaze_powder");
for (let t = 0; t < BREW.TIME_S - 0.5; t += 0.05) stepBrewing(e, 0.05);
check("19.5 giây: chưa xong", e.slots[0]?.item === "water_bottle" && e.fuel === BREW.FUEL_BREWS - 1 && !e.slots[BREW.FUEL_SLOT], `${e.fuel}`);
for (let t = 0; t < 1; t += 0.05) stepBrewing(e, 0.05);
check("20 giây: 2 chai thành thuốc ngượng, mất 1 mụn cóc, ô giữa trống vẫn trống",
  e.slots[0]?.item === "awkward_potion" && e.slots[2]?.item === "awkward_potion" && !e.slots[1] && e.slots[BREW.INGREDIENT]?.count === 1);
e.slots[BREW.INGREDIENT] = st("dirt");
check("nguyên liệu không có công thức: không ủ", !canBrew(e));
check("luật ô: chai ở 0–2, nguyên liệu ở 3, bột quỷ lửa ô 4 trước", BREWING_RULES.accepts(0, st("water_bottle")) && !BREWING_RULES.accepts(0, st("dirt")) &&
  BREWING_RULES.accepts(BREW.INGREDIENT, st("sugar")) && BREWING_RULES.quickTargets(st("blaze_powder"))[0] === BREW.FUEL_SLOT);

// ---- vật phẩm thuốc ----
check("khóa cũ giữ nguyên (thế giới đã lưu)", potionItemKey("water", "drink") === "water_bottle" && potionItemKey("fire_resistance", "drink") === "fire_resistance_potion" &&
  potionItemKey("fire_resistance", "splash") === "fire_resistance_splash_potion");
check("đọc khóa thuốc", parsePotionItem("long_swiftness_splash_potion")?.def.id === "long_swiftness" && parsePotionItem("long_swiftness_splash_potion")?.form === "splash" &&
  parsePotionItem("strong_healing_potion")?.def.id === "strong_healing" && parsePotionItem("golden_carrot") === null);
check("mọi thuốc có dạng uống (đồ ăn, trả chai) và dạng ném", POTIONS.every((p) => itemDef(potionItemKey(p.id, "drink"))?.food?.returns === "glass_bottle" &&
  itemDef(potionItemKey(p.id, "splash"))?.use === "throw"));
check("thời lượng theo wiki: Tốc độ 3:00 / 8:00 / II 1:30, Chậm IV 0:20, Độc II 0:21.6", potionDef("swiftness")!.effects[0]!.s === 180 &&
  potionDef("long_swiftness")!.effects[0]!.s === 480 && potionDef("strong_swiftness")!.effects[0]!.lvl === 2 && potionDef("strong_slowness")!.effects[0]!.lvl === 4 &&
  potionDef("strong_poison")!.effects[0]!.s === 21.6);

// ---- hiệu ứng ----
const p = createPlayer(0.5, 10, 0.5);
eat(p, itemDef("strong_swiftness_potion")!.food!);
for (const ef of itemDef("strong_swiftness_potion")!.food!.effects ?? []) applyEffect(p, ef.fx, ef.s, ef.lvl);
check("uống Tốc độ II: hệ số 1.4, HUD có Tốc độ II", Math.abs(speedFactor(p) - 1.4) < 1e-9 && activeEffects(p).some((x) => x.fx === "speed" && x.lvl === 2));
applyEffect(p, "strength", 90, 2);
applyEffect(p, "jump_boost", 90, 1);
check("Sức mạnh II +6, Nhảy cao I ×1.5", strengthBonus(p) === 6 && jumpHeightMult(p) === 1.5);
p.health = 10;
applyEffect(p, "instant_health", 0, 2);
check("Hồi máu tức thì II: +8", p.health === 18);
applyEffect(p, "instant_damage", 0, 1);
check("Sát thương tức thì I: −6 (bỏ qua giáp)", p.health === 12);
Object.assign(p, CLEARED_FX);
check("xô sữa / vật tổ: hết mọi hiệu ứng", activeEffects(p).length === 0 && p.fxSpeedS === 0);

const idle: PlayerInput = { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false, yaw: 0 };
const air = (): number => 0; // không khí ở mọi nơi: rơi tự do
const f = createPlayer(0.5, 100, 0.5);
applyEffect(f, "slow_falling", 90, 1);
for (let i = 0; i < 120; i++) stepPlayer(f, idle, (x, y, z) => (y < 0 ? B.STONE : air()) as number);
check("Rơi chậm: rơi không quá 2 block/giây, không tính quãng rơi", f.vy >= -EFFECTS.SLOW_FALL_TERMINAL - 1e-6 && f.fallDist === 0, `${f.vy}`);
const l = createPlayer(0.5, 50, 0.5);
applyEffect(l, "levitation", 10, 1);
for (let i = 0; i < 120; i++) stepPlayer(l, idle, () => 0);
check("Bay lên: bay lên dần", l.y > 50.5 && l.vy > 0, `${l.y}`);

// ---- block mới ----
check("quặng đá đỏ cần cuốc sắt, rơi 4–5 bụi", BLOCKS[B.ORE_REDSTONE]!.minTier === "iron" &&
  [4, 5].includes(blockDrops(B.ORE_REDSTONE, 0, { kind: "pickaxe", tier: "iron" }, Math.random).reduce((n, s) => n + s.count, 0)));
check("nấm đứng trên khối đặc, không đứng trên không khí", hasSupport(B.BROWN_MUSHROOM, 0, 10, 0, (_x, y) => (y === 9 ? B.STONE : B.AIR)) &&
  !hasSupport(B.BROWN_MUSHROOM, 0, 10, 0, () => B.AIR));
check("vạc: mức nước = dữ liệu phụ 0–3", cauldronLevel(3) === 3 && cauldronLevel(0) === 0 && BLOCKS[B.CAULDRON]!.render === "cauldron");
const s = createPlayer(0.5, 13, 0.5);
s.vy = -10;
const slime = (x: number, y: number, z: number): number => (y === 10 ? B.SLIME_BLOCK : 0);
let bounced = false;
for (let i = 0; i < 30 && !bounced; i++) {
  stepPlayer(s, idle, slime);
  bounced = s.vy > 5;
}
check("khối nhầy: rơi xuống thì nảy lên, không mất máu", bounced && s.health === 20, `${s.vy} ${s.health}`);
