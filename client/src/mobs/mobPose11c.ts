// Cử động rồng hư không + tinh thể ender (Giai đoạn 11c1; theo EnderDragonModel.setupAnim / EnderDragonRenderer / EndCrystalRenderer):
// rồng ghi lịch sử (hướng, độ cao) mỗi tick → 5 khúc cổ + đầu và 12 khúc đuôi nối nhau uốn theo đường bay; cánh vỗ theo "animTime" (bay
// ngang nhanh thì vỗ chậm, lên cao vỗ nhanh, đậu vỗ đều); đậu thì cổ cúi xuống; hàm há khi gầm / phun; chết: tia sáng tỏa ra, rồng nháy.
// Tinh thể: nhấp nhô, 3 lớp kính / lõi xoay; đang hồi máu cho rồng thì có tia nối tới rồng.
import * as THREE from "three";
import { CRYSTAL_EXTRA, DRAGON, DRAGON_EXTRA, type NetMob } from "../../../shared/src/index.js";
import type { MobModel } from "./mobModels.js";

const DEG = Math.PI / 180, TAU = Math.PI * 2, PX = 1 / 16;
const wrap = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;

interface DragonAnim { hist: [number, number][]; acc: number; anim: number; px: number; py: number; pz: number; deathT: number; rays: THREE.Group | null }

/** Gán vị trí (hệ model Minecraft: y xuống, đầu về −Z) + góc cho phần name ở mọi lớp (cả lớp mắt phát sáng). */
function place(model: MobModel, name: string, pos: number[] | null, rx: number, ry: number, rz: number): void {
  for (const map of [model.parts, ...model.layers]) {
    const g = map.get(name);
    if (!g) continue;
    if (pos) g.position.set(-pos[0]! * PX, (24 - pos[1]!) * PX, -pos[2]! * PX);
    g.rotation.set(rx, ry, rz);
  }
}

function rest(model: MobModel, name: string, dx: number, dy = 0, dz = 0): void {
  for (const map of [model.parts, ...model.layers]) {
    const g = map.get(name);
    if (!g) continue;
    const r = g.userData.rest as THREE.Euler;
    g.rotation.set(r.x + dx, r.y + dy, r.z + dz);
  }
}

export function poseDragon(model: MobModel, v: NetMob, dt: number): void {
  const st = ((model.root.userData.dragon as DragonAnim | undefined) ??= model.root.userData.dragon =
    { hist: [], acc: 0, anim: 0, px: v.x, py: v.y, pz: v.z, deathT: 0, rays: null }) as DragonAnim;
  const sitting = (v.extra & DRAGON_EXTRA.SITTING) !== 0, yRot = -v.yaw / DEG;
  st.acc += dt;
  if (!st.hist.length) for (let i = 0; i < 32; i++) st.hist.push([yRot, v.y]);
  while (st.acc >= 0.05) { // mỗi tick: lịch sử + animTime (EnderDragon.aiStep)
    st.acc -= 0.05;
    const hs = Math.hypot(v.x - st.px, v.z - st.pz), vy = v.y - st.py;
    st.anim += sitting ? 0.1 : (0.2 / (hs * 10 + 1)) * Math.pow(2, vy);
    Object.assign(st, { px: v.x, py: v.y, pz: v.z });
    st.hist.push([yRot, v.y]);
    if (st.hist.length > 64) st.hist.shift();
  }
  const H = (i: number): [number, number] => st.hist[Math.max(0, st.hist.length - 1 - i)]!;
  const f6 = st.anim * TAU, f1 = ((Math.sin(f6 - 1) + 1) ** 2 + (Math.sin(f6 - 1) + 1) * 2) * 0.05;
  model.body.position.set(0, 2 - f1, 3); // translate(0, f1 − 2, −3) của model gốc
  model.body.rotation.set(-(H(5)[1] - H(10)[1]) * 10 * DEG, 0, 0); // ngóc đầu khi bay lên
  const base = H(6), f4 = wrap(H(5)[0] - H(10)[0]), f5 = wrap(H(5)[0] + f4 / 2);
  const yOff = (i: number, a: [number, number]): number => (sitting ? i : i === 6 ? 0 : a[1] - base[1]);
  let x = 0, y = 20, z = -12;
  for (let i = 0; i < 5; i++) {
    const a = H(5 - i), rx = Math.cos(i * 0.45 + f6) * 0.15 + yOff(i, a) * DEG * 1.5 * 5, ry = wrap(a[0] - base[0]) * DEG * 1.5;
    place(model, `neck${i}`, [x, y, z], rx, ry, -wrap(a[0] - f5) * DEG * 1.5);
    y += Math.sin(rx) * 10;
    z -= Math.cos(ry) * Math.cos(rx) * 10;
    x -= Math.sin(ry) * Math.cos(rx) * 10;
  }
  const h0 = H(0);
  place(model, "head", [x, y, z], wrap(yOff(6, h0)) * DEG * 1.5 * 5, wrap(h0[0] - base[0]) * DEG, -wrap(h0[0] - f5) * DEG);
  const open = v.extra & (DRAGON_EXTRA.ROARING | DRAGON_EXTRA.FLAMING) ? 0.6 : 0;
  rest(model, "jaw", (Math.sin(f6) + 1) * 0.2 + open);
  const wx = 0.125 - Math.cos(f6) * 0.2, wz = (Math.sin(f6) + 0.125) * 0.8, tz = -(Math.sin(f6 + 2) + 0.5) * 0.75;
  place(model, "right_wing", null, wx, 0.25, wz);
  place(model, "right_wing_tip", null, 0, 0, tz);
  place(model, "left_wing", null, wx, -0.25, -wz);
  place(model, "left_wing_tip", null, 0, 0, -tz);
  for (const s of ["left", "right"]) {
    for (const n of ["front_leg", "front_foot", "hind_leg", "hind_leg_tip", "hind_foot"]) rest(model, `${s}_${n}`, f1 * 0.1);
    rest(model, `${s}_front_leg_tip`, -f1 * 0.1);
  }
  const tb = H(11);
  let f10 = 0;
  x = 0; y = 10; z = 60;
  for (let k = 0; k < 12; k++) {
    const a = H(12 + k);
    f10 += Math.sin(k * 0.45 + f6) * 0.05;
    const ry = (wrap(a[0] - tb[0]) * 1.5 + 180) * DEG, rx = f10 + (a[1] - tb[1]) * DEG * 1.5 * 5;
    place(model, `tail${k}`, [x, y, z], rx, ry, wrap(a[0] - f5) * DEG * 1.5);
    y += Math.sin(rx) * 10;
    z -= Math.cos(ry) * Math.cos(rx) * 10;
    x -= Math.sin(ry) * Math.cos(rx) * 10;
  }
  deathRays(model, st, (v.extra & DRAGON_EXTRA.DYING) !== 0, dt);
}

/** Tia sáng khi rồng chết (EnderDragonRenderer: tia tam giác tỏa từ thân, nhiều dần, dài dần). */
function deathRays(model: MobModel, st: DragonAnim, dying: boolean, dt: number): void {
  if (!dying) return void (st.rays && (st.rays.visible = false));
  st.deathT += dt;
  if (!st.rays) {
    st.rays = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xff40ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 60; i++) {
      const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -0.866, 1, -0.5, 0.866, 1, -0.5, 0, 0, 0, 0.866, 1, -0.5, 0, 1, 1], 3));
      const ray = new THREE.Mesh(g, mat);
      ray.quaternion.setFromEuler(new THREE.Euler(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU));
      st.rays.add(ray);
    }
    st.rays.position.set(0, 2, 0);
    model.root.add(st.rays);
  }
  const f = Math.min(1, st.deathT / (DRAGON.DEATH_TICKS / 20 + 5));
  st.rays.visible = true;
  st.rays.children.forEach((r, i) => {
    r.visible = i < (f + f * f) * 30;
    r.scale.set(1 + f * 2, 4 + f * 16, 1 + f * 2);
  });
  st.rays.rotation.y += dt * 0.5;
}

/** Tinh thể: dragonAt = vị trí thân rồng để vẽ tia (null: không có rồng). */
export function poseCrystal(model: MobModel, v: NetMob, t: number, dragonAt: () => THREE.Vector3 | null): void {
  const bob = Math.sin(t * 20 * 0.2) / 2 + 0.5, y = (bob * bob + bob) * 0.4;
  const spin = t * 20 * 3 * DEG, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2), 60 * DEG);
  for (const map of [model.parts, ...model.layers]) {
    const outer = map.get("outer_glass");
    if (outer) outer.position.y = (10 / 16) + y * 0.5;
    for (const [n, s] of [["outer_glass", 1], ["inner_glass", 0.875], ["cube", 0.875]] as const) {
      const g = map.get(n);
      if (!g) continue;
      g.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin).multiply(q);
      g.scale.setScalar(s);
    }
    const b = map.get("base");
    if (b) b.visible = v.variant === 1;
  }
  model.root.rotation.set(0, 0, 0);
  let beam = model.root.userData.beam as THREE.Mesh | undefined;
  const to = v.extra >= CRYSTAL_EXTRA.BEAM ? dragonAt() : null;
  if (!to) return void (beam && (beam.visible = false));
  if (!beam) {
    const tex = new THREE.TextureLoader().load("/entities/mobs/end_crystal_beam.png");
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1, 8, 1, true).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    model.root.add((model.root.userData.beam = beam));
  }
  const from = new THREE.Vector3(0, 1.2 + y, 0), dir = to.clone().sub(model.root.position).sub(from), len = dir.length();
  beam.visible = true;
  beam.position.copy(from);
  beam.scale.set(1, len, 1);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const map = (beam.material as THREE.MeshBasicMaterial).map!;
  map.repeat.set(1, len / 4);
  map.offset.y = -t * 0.5;
}
