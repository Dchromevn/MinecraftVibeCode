// Hiệu ứng trạng thái của người chơi (7b; 11p mở rộng cho thuốc — MECHANICS.md 15, PLAN 11p): bảng ánh xạ hiệu ứng → trường thời
// gian / cấp trong SurvivalState (trường số phẳng để gói trạng thái tự đồng bộ), đếm lùi, danh sách cho HUD, hệ số cho vật lý / chiến đấu.
import { EFFECTS, type EffectKey } from "./survivalConstants.js";

/** Các trường hiệu ứng thêm ở 11p (gộp vào SurvivalState). */
export interface PotionFxState {
  fxSpeedS: number; fxSpeedLvl: number;
  fxStrengthS: number; fxStrengthLvl: number;
  fxJumpS: number; fxJumpLvl: number;
  fxLevitS: number; fxLevitLvl: number;
  fxRegenS: number; fxRegenLvl: number; fxRegenT: number;
  fxNightS: number; fxInvisS: number; fxBreathS: number; fxSlowFallS: number;
  fxOozeS: number; fxWeaveS: number; fxInfestS: number;
  fxDarkS: number;
}

export function createPotionFx(): PotionFxState {
  return {
    fxSpeedS: 0, fxSpeedLvl: 0, fxStrengthS: 0, fxStrengthLvl: 0, fxJumpS: 0, fxJumpLvl: 0, fxLevitS: 0, fxLevitLvl: 0,
    fxRegenS: 0, fxRegenLvl: 0, fxRegenT: 0, fxNightS: 0, fxInvisS: 0, fxBreathS: 0, fxSlowFallS: 0, fxOozeS: 0, fxWeaveS: 0, fxInfestS: 0,
    fxDarkS: 0,
  };
}

/** Hiệu ứng có lưu thời gian (và cấp nếu có): tên trường trong SurvivalState. absorption / instant_* xử lý riêng. */
export const FX_FIELDS: Readonly<Partial<Record<EffectKey, { s: string; lvl?: string }>>> = {
  poison: { s: "fxPoisonS", lvl: "fxPoisonLvl" },
  slowness: { s: "fxSlowS", lvl: "fxSlowLvl" },
  weakness: { s: "fxWeakS", lvl: "fxWeakLvl" },
  hunger: { s: "hungerFxS" },
  nausea: { s: "fxNauseaS" },
  grace: { s: "fxGraceS" },
  regeneration: { s: "fxRegenS", lvl: "fxRegenLvl" },
  fire_resistance: { s: "fxFireResS" },
  wither: { s: "fxWitherS", lvl: "fxWitherLvl" },
  glowing: { s: "fxGlowS" },
  speed: { s: "fxSpeedS", lvl: "fxSpeedLvl" },
  strength: { s: "fxStrengthS", lvl: "fxStrengthLvl" },
  jump_boost: { s: "fxJumpS", lvl: "fxJumpLvl" },
  levitation: { s: "fxLevitS", lvl: "fxLevitLvl" },
  night_vision: { s: "fxNightS" },
  invisibility: { s: "fxInvisS" },
  water_breathing: { s: "fxBreathS" },
  slow_falling: { s: "fxSlowFallS" },
  oozing: { s: "fxOozeS" },
  weaving: { s: "fxWeaveS" },
  infested: { s: "fxInfestS" },
  darkness: { s: "fxDarkS" },
};

type Rec = Record<string, number>;

/** Đặt hiệu ứng có lưu thời gian: cấp cao hơn thì thay; cùng cấp thì lấy thời gian dài hơn. Trả về false nếu không thuộc bảng. */
export function setTimedFx(s: object, fx: EffectKey, seconds: number, lvl: number): boolean {
  const f = FX_FIELDS[fx], r = s as Rec;
  if (!f) return false;
  if (!f.lvl) r[f.s] = Math.max(r[f.s] ?? 0, seconds);
  else if ((r[f.s] ?? 0) <= 0 || lvl > (r[f.lvl] ?? 0)) Object.assign(r, { [f.s]: seconds, [f.lvl]: lvl });
  else if (lvl === r[f.lvl]) r[f.s] = Math.max(r[f.s] ?? 0, seconds);
  return true;
}

/** Đếm lùi các hiệu ứng chỉ hết hạn (độc / héo / hồi phục có nhịp riêng trong survival.ts). */
export function decayFx(s: object, dt: number): void {
  const r = s as Rec;
  for (const [fx, f] of Object.entries(FX_FIELDS)) {
    if (fx === "poison" || fx === "wither" || fx === "regeneration" || fx === "hunger") continue;
    if (r[f.s]! > 0) r[f.s] = Math.max(0, r[f.s]! - dt);
  }
}

/** Mọi trường hiệu ứng về 0 (xô sữa, vật tổ): dùng với Object.assign. */
export const CLEARED_FX: Readonly<Rec> = Object.fromEntries(
  [...Object.values(FX_FIELDS).map((f) => f.s), "absorb", "absorbS"].map((k) => [k, 0]),
);

/** Đang có hiệu ứng fx (có lưu thời gian) không. */
export const fxActive = (s: object, fx: EffectKey): boolean => ((s as Rec)[FX_FIELDS[fx]?.s ?? ""] ?? 0) > 0;

const lvlOf = (r: Rec, f: { s: string; lvl?: string }): number => (f.lvl ? r[f.lvl] ?? 1 : 1);

/** Hiệu ứng đang có (HUD): khóa, cấp, giây còn lại — thứ tự như bảng. */
export function listFx(s: object): { fx: EffectKey; lvl: number; s: number }[] {
  const r = s as Rec, out: { fx: EffectKey; lvl: number; s: number }[] = [];
  for (const [fx, f] of Object.entries(FX_FIELDS) as [EffectKey, { s: string; lvl?: string }][])
    if (r[f.s]! > 0) out.push({ fx, lvl: lvlOf(r, f), s: r[f.s]! });
  if (r.absorbS! > 0) out.push({ fx: "absorption", lvl: 1, s: r.absorbS! });
  if (r.fxRegenS! <= 0 && r.healLeft! > 0 && r.healRate! > 0) out.push({ fx: "regeneration", lvl: 2, s: r.healLeft! / r.healRate! }); // táo vàng / vật tổ
  return out;
}

// ---- hệ số dùng ở vật lý (client đoán trước + server) và chiến đấu ----
type FxView = Pick<PotionFxState, "fxSpeedS" | "fxSpeedLvl" | "fxJumpS" | "fxJumpLvl" | "fxStrengthS" | "fxStrengthLvl">;

/** Tốc độ đi do hiệu ứng Tốc độ (nhân thêm với hệ số Chậm). */
export const speedFactor = (s: FxView): number => (s.fxSpeedS > 0 ? 1 + EFFECTS.SPEED_PER_LEVEL * s.fxSpeedLvl : 1);
/** Hệ số độ cao nhảy (Nhảy cao). */
export const jumpHeightMult = (s: FxView): number => (s.fxJumpS > 0 ? EFFECTS.JUMP_HEIGHT_MULT[Math.min(2, s.fxJumpLvl)] ?? 2.5 : 1);
/** Sát thương cận chiến cộng thêm (Sức mạnh). */
export const strengthBonus = (s: FxView): number => (s.fxStrengthS > 0 ? EFFECTS.STRENGTH_PER_LEVEL * s.fxStrengthLvl : 0);

/** (11p) Ánh sáng tối thiểu do Nhìn đêm (client vẽ): sáng hẳn; 10 giây cuối nhấp nháy như Minecraft. t: giây (đồng hồ client). */
export function nightVisionLight(s: Pick<PotionFxState, "fxNightS">, t: number): number {
  if (s.fxNightS <= 0) return 0;
  return s.fxNightS > EFFECTS.NIGHT_VISION_FLICKER_S || Math.floor(t * 4) % 2 === 0 ? EFFECTS.NIGHT_VISION_LIGHT : 0;
}
