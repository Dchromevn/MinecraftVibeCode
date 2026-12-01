import { NET, WARDEN as W, WARDEN_POSE as P, type NetMob } from "../../../shared/src/index.js";
import { gen, layer } from "./mobGen.js";
import type { MobModel } from "./mobModels.js";

export const WARDEN_MODEL = gen("warden", { layers: {
  glow: layer("warden", "warden_bioluminescent_layer", 0.015),
  heart: layer("warden", "warden_heart", 0.025),
  spots1: layer("warden", "warden_pulsating_spots_1", 0.035),
  spots2: layer("warden", "warden_pulsating_spots_2", 0.045),
} });

const duration: Record<number, number> = {
  [P.EMERGE]: W.EMERGE_TICKS, [P.DIG]: W.DIG_TICKS, [P.ROAR]: W.ROAR_TICKS,
  [P.SNIFF]: W.SNIFF_TICKS, [P.ATTACK]: W.ATTACK_POSE_TICKS, [P.SONIC]: W.CHARGE_TICKS,
};

function emissive(model: MobModel, name: string, light: number): void {
  const mat = model.extra.get(name)!.mat;
  mat.depthWrite = false;
  mat.color.setScalar(1);
  mat.opacity = light;
}

export function poseWarden(model: MobModel, v: NetMob, time: number, phase: number, stride: number): void {
  const pose = v.extra, anger = v.variant & 255, bpm = anger >= W.ANGRY ? W.ANGRY_HEART_BPM : W.HEART_BPM;
  const cycle = time * bpm / 60 % 1;
  const beat = Math.exp(-36 * cycle) + 0.36 * Math.exp(-180 * (cycle - 0.17) ** 2);
  emissive(model, "glow", 1);
  emissive(model, "heart", 0.2 + beat * 0.77);
  emissive(model, "spots1", 0.25 + (1 + Math.sin(time * 2.3)) * 0.3);
  emissive(model, "spots2", 0.25 + (1 + Math.cos(time * 2.8)) * 0.3);

  const elapsed = duration[pose] ? 1 - (v.variant >>> 8) / duration[pose]! : 0;
  const k = Math.max(0, Math.min(1, elapsed)), envelope = Math.sin(Math.PI * k);
  const animate = (name: string, x: number, y = 0, z = 0) => {
    for (const parts of [model.parts, ...model.layers]) {
      const g = parts.get(name)!;
      const rest = g.userData.rest;
      g.rotation.set(rest.x + x, rest.y + y, rest.z + z);
    }
  };
  const dig = pose === P.DIG || pose === P.EMERGE, sink = pose === P.DIG ? k ** 1.3 : (1 - k) ** 2;
  const swing = pose === P.IDLE ? Math.sin(phase) * stride : 0;
  const grunt = pose === P.ROAR ? envelope : 0;
  const sniff = pose === P.SNIFF ? envelope * Math.sin(k * 6 * Math.PI) : 0;
  const charge = pose === P.SONIC ? Math.sin(k * Math.PI / 2) : 0;
  const hit = pose === P.ATTACK ? Math.sin(Math.PI * k ** 0.55) : 0;
  const claw = dig ? Math.sin(k * Math.PI * 5) * envelope : 0;
  const timeInPose = (duration[pose] ?? 0) * k / NET.SERVER_TICK_RATE;
  const feeler = Math.sin(time * 4) * 0.05 + (sniff + grunt + charge) * 0.24;
  model.body.position.y = dig ? -sink * W.HEIGHT : 0;
  animate("body", swing * 0.12 + (dig ? 0.34 * envelope : 0) - grunt * 0.18 - charge * 0.23);
  animate("head", sniff * 0.21 - grunt * 0.5 - charge * 0.24 + hit * 0.2 + (dig ? sink * 0.2 : 0));
  animate("right_arm", -swing * 0.75 - hit * 1.75 - grunt * 0.4 - charge * 0.9 - claw, 0, grunt * 0.46 - charge * 0.2);
  animate("left_arm", swing * 0.75 - hit * 1.75 - grunt * 0.4 - charge * 0.9 + claw, 0, -grunt * 0.46 + charge * 0.2);
  animate("right_leg", swing);
  animate("left_leg", -swing);
  animate("right_tendril", 0, feeler, feeler);
  animate("left_tendril", 0, -feeler, -feeler);
  animate("right_ribcage", 0, -charge * (0.3 + 0.08 * Math.sin(timeInPose * 20)));
  animate("left_ribcage", 0, charge * (0.3 + 0.08 * Math.sin(timeInPose * 20)));
}
