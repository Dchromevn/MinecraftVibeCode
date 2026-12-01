import * as THREE from "three";
import type { CircuitPos } from "../../../shared/src/index.js";

export const PISTON_MASK_LIMIT = 96;
export class PistonMask {
  readonly count = { value: 0 };
  readonly cells = { value: Array.from({ length: PISTON_MASK_LIMIT }, () => new THREE.Vector3()) };
  readonly min = { value: new THREE.Vector3() };
  readonly max = { value: new THREE.Vector3() };

  update(active: readonly CircuitPos[]): void {
    this.count.value = Math.min(active.length, PISTON_MASK_LIMIT);
    if (!this.count.value) return;
    const min = this.min.value.set(Infinity, Infinity, Infinity), max = this.max.value.set(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < this.count.value; i++) {
      const v = this.cells.value[i]!.set(...active[i]!);
      min.min(v);
      max.max(v);
    }
    min.addScalar(-0.01);
    max.addScalar(1.01);
  }
}

export const PISTON_MASK_GLSL = `
varying vec3 vPistonPos;
uniform int uPistonCount;
uniform vec3 uPistonCells[${PISTON_MASK_LIMIT}];
uniform vec3 uPistonMin;
uniform vec3 uPistonMax;
bool movingPistonCell(vec3 p, vec3 normal) {
  if (uPistonCount == 0 || any(lessThan(p, uPistonMin)) || any(greaterThan(p, uPistonMax))) return false;
  vec3 ownCell = floor(p - normal * 0.002);
  for (int i = 0; i < ${PISTON_MASK_LIMIT}; ++i) {
    if (i >= uPistonCount) break;
    if (all(equal(ownCell, uPistonCells[i]))) return true;
  }
  return false;
}
`;
