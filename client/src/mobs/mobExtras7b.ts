// Cử động riêng 7b (tách từ clientMobs.ts ở 11c1 để file dưới 300 dòng): cánh bóng ma đêm vỗ, thân đốt mọt uốn, kẻ hư không cầm khối
// giữa hai tay.
import * as THREE from "three";
import { BLOCKS, type MobKey, type NetMob } from "../../../shared/src/index.js";
import type { Atlas } from "../atlas.js";
import { blockTiles, setBoxTiles } from "../interact/boxMesh.js";
import type { MobModel } from "./mobModels.js";

interface Extra7b { key: MobKey; model: MobModel; phase: number; carry: number; carryMesh: THREE.Mesh | null }

export function extras7b(m: Extra7b, v: NetMob, dt: number, carrying: boolean, atlas: Atlas): void {
  const P = m.model.parts;
  if (m.key === "phantom") {
    m.phase += dt * 6;
    const a = Math.sin(m.phase) * 0.5;
    for (const [n, s] of [["lWing", 1], ["lWingTip", 1], ["rWing", -1], ["rWingTip", -1]] as const) {
      const g = P.get(n);
      if (g) g.rotation.z = (g.userData.rest as THREE.Euler).z + a * s;
    }
  }
  if (m.key === "silverfish" || m.key === "endermite") {
    for (let i = 0; i < 8; i++) {
      const g = P.get(`seg${i}`);
      if (g) g.rotation.y = Math.cos(m.phase * 0.9 + i * 0.15 * Math.PI) * 0.1 * (1 + Math.abs(i - 2));
    }
  }
  if (m.key !== "enderman" || v.variant === m.carry) return;
  // đổi khối đang cầm
  if (m.carryMesh) m.model.body.remove(m.carryMesh);
  m.carryMesh = null;
  m.carry = v.variant;
  if (!carrying || !BLOCKS[v.variant]) return;
  const geo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  setBoxTiles(geo, blockTiles(atlas, v.variant));
  m.carryMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: atlas.texture, alphaTest: 0.1 }));
  m.carryMesh.position.set(0, 2.05, 0.55);
  m.model.body.add(m.carryMesh);
  m.model.materials.push(m.carryMesh.material as THREE.MeshBasicMaterial);
}
