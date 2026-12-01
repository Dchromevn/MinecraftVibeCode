import * as THREE from "three";
import { B, World, blockIndex, cellMeta, chunkKey, circuitId, circuitPart, conductsRedstone, dustSupport, isDiode, type Chunk } from "../../../shared/src/index.js";
import type { Atlas } from "../atlas.js";
import { GeomBuilder } from "../mesh/geomBuilder.js";
import { addDust, dustColor } from "../mesh/dustGeometry.js";
import { REDSTONE_MODEL_TEXTURES } from "../mesh/nativeRedstoneModels.js";
import { drawRedstoneModel } from "../mesh/redstoneModels.js";
import { toGeometry } from "./chunkMeshes.js";
import { applyChunkShader, type ChunkUniforms } from "./chunkShader.js";
import type { Particles } from "../fx/particles.js";

interface Entry { cx: number; cz: number; dust: Set<number>; diodes: Set<number>; mesh?: THREE.Mesh }
const hasModel = (id: number): boolean => isDiode(id) || id === B.OBSERVER;
const dynamic = (id: number): boolean => id === B.REDSTONE_WIRE || hasModel(id);

/** Mesh dây, bộ lặp và bộ so sánh cập nhật riêng khi đổi trạng thái. */
export class WireMeshes {
  private readonly entries = new Map<number, Entry>();
  private readonly dirty = new Set<number>();
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly modelUvs: ReturnType<typeof makeModelUvs>;
  private sparkAt = 0;
  private readonly read = (x: number, y: number, z: number): number => this.world.getCell(x, y, z);

  constructor(private readonly scene: THREE.Scene, private readonly world: World, private readonly atlas: Atlas, uniforms: ChunkUniforms) {
    this.modelUvs = makeModelUvs(atlas);
    this.mat = new THREE.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, alphaTest: 0.2, side: THREE.DoubleSide });
    applyChunkShader(this.mat, uniforms, false);
  }

  scan(c: Chunk): void {
    const key = chunkKey(c.cx, c.cz), dust = new Set<number>(), diodes = new Set<number>();
    for (let i = 0; i < c.data.length; i++) {
      const id = c.data[i]!;
      if (id === B.REDSTONE_WIRE) dust.add(i);
      else if (hasModel(id)) diodes.add(i);
    }
    if (dust.size || diodes.size || this.entries.has(key))
      this.entries.set(key, { cx: c.cx, cz: c.cz, dust, diodes, mesh: this.entries.get(key)?.mesh });
    this.near(c.cx, c.cz);
  }

  private near(cx: number, cz: number): void {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.changedLight(cx + dx, cz + dz);
  }

  private dispose(e: Entry): void {
    if (!e.mesh) return;
    this.scene.remove(e.mesh);
    e.mesh.geometry.dispose();
    e.mesh = undefined;
  }

  remove(cx: number, cz: number): void {
    const key = chunkKey(cx, cz), e = this.entries.get(key);
    if (e) this.dispose(e);
    this.entries.delete(key);
    this.dirty.delete(key);
    this.near(cx, cz);
  }

  clear(): void {
    for (const e of this.entries.values()) this.dispose(e);
    this.entries.clear();
    this.dirty.clear();
  }

  changedLight(cx: number, cz: number): void {
    const key = chunkKey(cx, cz);
    if (this.entries.has(key)) this.dirty.add(key);
  }

  changed(x: number, y: number, z: number, before: number, after: number): void {
    const a = circuitId(before), b = circuitId(after), cx = x >> 4, cz = z >> 4, key = chunkKey(cx, cz);
    if (dynamic(a) || dynamic(b)) {
      let e = this.entries.get(key);
      if (!e) this.entries.set(key, e = { cx, cz, dust: new Set(), diodes: new Set() });
      const i = blockIndex(x & 15, y, z & 15);
      if (b === B.REDSTONE_WIRE) e.dust.add(i);
      else e.dust.delete(i);
      if (hasModel(b)) e.diodes.add(i);
      else e.diodes.delete(i);
      if (a === b && (!hasModel(b) || (cellMeta(before) & 7) === (cellMeta(after) & 7))) {
        if (b !== B.COMPARATOR || (cellMeta(before) & 15) !== (cellMeta(after) & 15)) this.dirty.add(key);
        return;
      }
    } else if (!(circuitPart(a) || circuitPart(b) || conductsRedstone(a) !== conductsRedstone(b) || dustSupport(before) !== dustSupport(after))) return;
    for (const c of World.affectedChunks(x, z)) this.changedLight(c.cx, c.cz);
  }

  localChanged(x: number, y: number, z: number): void {
    const e = this.entries.get(chunkKey(x >> 4, z >> 4));
    const i = blockIndex(x & 15, y, z & 15);
    const original = e?.dust.has(i) ? B.REDSTONE_WIRE : e?.diodes.has(i) ? B.REPEATER : B.AIR;
    this.changed(x, y, z, original, this.read(x, y, z));
    for (const c of World.affectedChunks(x, z)) this.changedLight(c.cx, c.cz);
  }

  update(): void {
    let left = 8;
    for (const key of this.dirty) {
      if (left-- <= 0) break;
      this.dirty.delete(key);
      const e = this.entries.get(key);
      if (!e) continue;
      this.dispose(e);
      if (!e.dust.size && !e.diodes.size) { this.entries.delete(key); continue; }
      const b = new GeomBuilder();
      const bx = e.cx * 16, bz = e.cz * 16;
      for (const i of e.dust) {
        const x = e.cx * 16 + (i & 15), y = i >> 8, z = e.cz * 16 + ((i >> 4) & 15);
        addDust(b, this.atlas, this.read, [x, y, z], cellMeta(this.read(x, y, z)) & 15, this.world.lightRaw(x, y, z), e.cx, e.cz);
      }
      const at = (x: number, y: number, z: number): number => circuitId(this.read(bx + x, y, bz + z));
      for (const i of e.diodes) {
        const x = i & 15, y = i >> 8, z = (i >> 4) & 15, cell = this.read(bx + x, y, bz + z);
        const packed = this.world.lightRaw(bx + x, y, bz + z);
        drawRedstoneModel(b, circuitId(cell), cellMeta(cell), x, y, z,
          [(packed >> 4) / 15, (packed & 15) / 15], this.modelUvs, at);
      }
      const arrays = b.build();
      if (!arrays) continue;
      e.mesh = new THREE.Mesh(toGeometry(arrays), this.mat);
      e.mesh.position.set(e.cx * 16, 0, e.cz * 16);
      this.scene.add(e.mesh);
    }
  }

  sparks(now: number, camera: THREE.Vector3, particles: Particles): void {
    if (now < this.sparkAt) return;
    this.sparkAt = now + 180;
    const cx = Math.floor(camera.x) >> 4, cz = Math.floor(camera.z) >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const e = this.entries.get(chunkKey(cx + dx, cz + dz));
      if (!e?.dust.size) continue;
      let used = 0;
      for (const i of e.dust) {
        const x = e.cx * 16 + (i & 15), y = i >> 8, z = e.cz * 16 + ((i >> 4) & 15);
        if (Math.abs(y - camera.y) > 8 || Math.random() > 0.16) continue;
        const level = cellMeta(this.read(x, y, z)) & 15;
        if (!level) continue;
        particles.redstone(x + Math.random(), y + 0.08, z + Math.random(), new THREE.Color(...dustColor(level)).getHex());
        if (++used >= 3) break;
      }
    }
  }
}

function makeModelUvs(atlas: Atlas) {
  return Object.fromEntries(REDSTONE_MODEL_TEXTURES.map(name => [name, atlas.uv(name)]));
}
