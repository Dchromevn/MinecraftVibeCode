import * as THREE from "three";
import { CHUNK_HEIGHT, NET, type GatewayPos } from "../../../shared/src/index.js";

export class GatewayBeams {
  private readonly geometry = new THREE.CylinderGeometry(0.19, 0.19, CHUNK_HEIGHT * 2, 8, 1, true);
  private readonly material: THREE.MeshBasicMaterial;
  private readonly active = new Map<string, { mesh: THREE.Mesh; until: number }>();

  constructor(private readonly scene: THREE.Scene) {
    const map = new THREE.TextureLoader().load("/environment/end_gateway_beam.png");
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, CHUNK_HEIGHT / 2);
    this.material = new THREE.MeshBasicMaterial({ color: 0xd49aff, map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  }

  flash(p: GatewayPos, ticks: number): void {
    const key = [p.x, p.y, p.z].join(",");
    let beam = this.active.get(key);
    if (!beam) {
      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.position.set(p.x + 0.5, p.y + 0.5, p.z + 0.5);
      this.scene.add(mesh);
      beam = { mesh, until: 0 };
      this.active.set(key, beam);
    }
    beam.until = Math.max(beam.until, performance.now() + ticks * 1000 / NET.SERVER_TICK_RATE);
  }

  update(now: number): void {
    for (const [key, b] of this.active) if (now >= b.until) { this.scene.remove(b.mesh); this.active.delete(key); }
    this.material.map!.offset.y = -now / 1000;
  }

  clear(): void {
    for (const b of this.active.values()) this.scene.remove(b.mesh);
    this.active.clear();
  }
}
