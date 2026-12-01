import * as THREE from "three";
import type { NetMob } from "../../../shared/src/index.js";
import { boxUV, type MobModel } from "./mobModels.js";

const normals = [
  new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
];
const up = new THREE.Vector3(0, 1, 0);
const toViewer = new THREE.Vector3(), inverse = new THREE.Quaternion();
function texturedBox(w: number, h: number, d: number, u: number, v: number): THREE.BoxGeometry {
  const box = new THREE.BoxGeometry(w / 16, h / 16, d / 16);
  boxUV(box, u, v, w, h, d, 64, 64, false);
  return box;
}
const lower = texturedBox(16, 8, 16, 0, 28);
const upper = texturedBox(16, 12, 16, 0, 0);
const core = texturedBox(6, 6, 6, 0, 52);

export function buildVoidShell(texture: THREE.Texture): MobModel {
  const root = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group();
  root.add(body);
  const mat = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
  const base = new THREE.Mesh(lower, mat), cap = new THREE.Mesh(upper, mat);
  base.position.y = -0.25;
  cap.position.y = 0.125;
  body.add(base);
  lid.add(cap);
  const inner = new THREE.Group();
  inner.add(new THREE.Mesh(core, mat));
  inner.visible = false;
  body.add(lid, inner);
  return { root, body, parts: new Map([["lid", lid], ["core", inner]]),
    materials: [mat], layers: [], overlayMat: null, overlay: new Map(), extra: new Map() };
}

export function poseVoidShell(model: MobModel, m: NetMob, t: number, dt: number, viewer?: THREE.Vector3): void {
  model.root.position.y += 0.5;
  model.root.quaternion.setFromUnitVectors(up, normals[m.variant] ?? up);
  const lid = model.parts.get("lid")!, core = model.parts.get("core")!;
  const open = m.extra === 2 ? 0.72 : m.extra === 1 ? 0.37 : 0;
  const blend = Math.min(1, dt * 10);
  lid.position.y += (open - lid.position.y) * blend;
  lid.rotation.y = open * Math.sin(t * 2) * 0.55;
  core.position.y = Math.max(0, lid.position.y - 0.46);
  core.visible = lid.position.y > 0.21;
  if (viewer && core.visible) {
    toViewer.copy(viewer).sub(model.root.position).applyQuaternion(inverse.copy(model.root.quaternion).invert());
    if (Math.hypot(toViewer.x, toViewer.z) > 0.01) {
      const delta = Math.atan2(toViewer.x, toViewer.z) - core.rotation.y;
      core.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * blend;
    }
  }
}
