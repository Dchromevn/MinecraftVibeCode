import * as THREE from "three";
import { B, HDX, HDZ, cellMeta, chunkKey, circuitId, circuitKey, type NetFrame, type World } from "../../../shared/src/index.js";
import { iconUrl } from "../ui/itemIcons.js";

interface Frame { data: NetFrame; mesh?: THREE.Mesh }

export class FrameItems {
  private readonly geometry = new THREE.PlaneGeometry(0.55, 0.55);
  private readonly loader = new THREE.TextureLoader();
  private readonly materials = new Map<string, THREE.MeshBasicMaterial>();
  private readonly chunks = new Map<number, Map<string, Frame>>();

  constructor(private readonly scene: THREE.Scene, private readonly world: World) {}

  apply([x, y, z, item]: NetFrame): void {
    if (this.world.getChunk(x >> 4, z >> 4) && !this.occupied(x, y, z)) {
      this.changed(x, y, z);
      return;
    }
    const ck = chunkKey(x >> 4, z >> 4), key = circuitKey([x, y, z]);
    let chunk = this.chunks.get(ck);
    if (!chunk) this.chunks.set(ck, chunk = new Map());
    let frame = chunk.get(key);
    if (!frame || frame.data[3] !== item) {
      if (frame?.mesh) this.scene.remove(frame.mesh);
      chunk.set(key, frame = { data: [x, y, z, item] });
    }
    this.pose(frame);
  }

  changed(x: number, y: number, z: number): void {
    const ck = chunkKey(x >> 4, z >> 4), chunk = this.chunks.get(ck);
    if (!chunk) return;
    const key = circuitKey([x, y, z]), frame = chunk.get(key);
    if (!frame) return;
    if (this.occupied(x, y, z)) this.pose(frame);
    else {
      if (frame.mesh) this.scene.remove(frame.mesh);
      chunk.delete(key);
      if (!chunk.size) this.chunks.delete(ck);
    }
  }

  added(cx: number, cz: number): void {
    for (const frame of this.chunks.get(chunkKey(cx, cz))?.values() ?? []) this.pose(frame);
  }

  remove(cx: number, cz: number): void {
    const key = chunkKey(cx, cz);
    for (const { mesh } of this.chunks.get(key)?.values() ?? []) if (mesh) this.scene.remove(mesh);
    this.chunks.delete(key);
  }

  clear(): void {
    for (const chunk of this.chunks.values()) for (const { mesh } of chunk.values()) if (mesh) this.scene.remove(mesh);
    this.chunks.clear();
  }

  private occupied(x: number, y: number, z: number): boolean {
    const cell = this.world.getCell(x, y, z), id = circuitId(cell), meta = cellMeta(cell);
    return id === B.ITEM_FRAME && !!(meta & 32) || id === B.WING_DISPLAY && !!(meta & 28);
  }

  private pose(frame: Frame): void {
    const [x, y, z, key] = frame.data;
    if (!this.occupied(x, y, z)) return;
    const m = cellMeta(this.world.getCell(x, y, z)), d = m & 3;
    if (!frame.mesh) {
      let mat = this.materials.get(key);
      if (!mat) {
        const url = iconUrl(key);
        if (!url) return;
        const map = this.loader.load(url);
        map.magFilter = THREE.NearestFilter;
        map.minFilter = THREE.NearestFilter;
        map.colorSpace = THREE.SRGBColorSpace;
        this.materials.set(key, mat = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, color: 0xcfcfcf }));
      }
      frame.mesh = new THREE.Mesh(this.geometry, mat);
      this.scene.add(frame.mesh);
    }
    frame.mesh.rotation.set(0, -d * Math.PI / 2, -(m >> 2 & 7) * Math.PI / 4, "YXZ");
    frame.mesh.position.set(x + 0.5 - HDX[d]! * 0.378, y + 0.5, z + 0.5 - HDZ[d]! * 0.378);
  }
}
