import * as THREE from "three";
import {
  B, BLOCKS, NET, PISTON, addSide, cellMeta, chunkKey, circuitId, circuitKey, isDiode, makeCell, movingHead, pistonStep,
  type CircuitPos, type NetPiston, type NetPistonBlock, type World,
} from "../../../shared/src/index.js";
import type { Atlas } from "../atlas.js";
import { GeomBuilder } from "../mesh/geomBuilder.js";
import { drawRedstoneModel } from "../mesh/redstoneModels.js";
import { addBox } from "../mesh/shapes.js";
import { addSpecial, type SpecialUv } from "../mesh/specialBlocks.js";
import { toGeometry, type ChunkMeshes } from "./chunkMeshes.js";
import { applyChunkShader } from "./chunkShader.js";
import { PISTON_MASK_LIMIT } from "./pistonMask.js";

const MOVE_MS = 1000 * PISTON.MOVE_TICKS / NET.SERVER_TICK_RATE;
const MAX_MESH_WAIT_MS = 500;
interface Slide {
  root: THREE.Group;
  parts: THREE.Group;
  head: THREE.Group;
  headLong: THREE.Group;
  opened: THREE.Group;
  closed: THREE.Group | undefined;
  step: CircuitPos;
  start: number;
  extends: boolean;
  masks: Map<string, CircuitPos>;
  pending: Set<number>;
}

export class PistonMeshes {
  private readonly slides = new Set<Slide>();
  private readonly active = new Map<string, CircuitPos>();
  private readonly solid: THREE.MeshBasicMaterial;
  private readonly glass: THREE.MeshBasicMaterial;

  constructor(private readonly scene: THREE.Scene, private readonly world: World,
    private readonly chunks: ChunkMeshes, private readonly uv: SpecialUv, atlas: Atlas) {
    this.solid = new THREE.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, alphaTest: 0.5 });
    this.glass = new THREE.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    applyChunkShader(this.solid, chunks.uniforms, false, false);
    applyChunkShader(this.glass, chunks.uniforms, false, false);
  }

  has(x: number, y: number, z: number): boolean {
    return this.active.size > 0 && this.active.has(circuitKey([x, y, z]));
  }

  begin(motions: readonly NetPiston[]): void {
    for (const m of motions) this.start(m);
    if (motions.length) this.syncMask();
  }

  private start(m: NetPiston): void {
    const [x, y, z, cell] = m.base, base: CircuitPos = [x, y, z], step = pistonStep(m), head = movingHead(m);
    const masks = new Map<string, CircuitPos>([[circuitKey(base), base]]);
    for (const [bx, by, bz] of [...m.blocks, head]) {
      const p: CircuitPos = [bx, by, bz], dest = addSide(p, step);
      masks.set(circuitKey(p), p); masks.set(circuitKey(dest), dest);
    }
    for (const old of this.slides) if ([...masks.keys()].some(key => old.masks.has(key))) this.remove(old);
    const count = [...this.slides].reduce((sum, s) => sum + s.masks.size, 0);
    if (count + masks.size > PISTON_MASK_LIMIT) return;
    const pending = new Set<number>();
    for (const [bx, , bz] of masks.values()) {
      const k = chunkKey(bx >> 4, bz >> 4);
      if (this.chunks.has(k)) pending.add(k);
    }
    const headShort = [...head] as NetPistonBlock;
    headShort[3] |= PISTON.SHORT_HEAD << 16;
    const parts = this.geometry(base, m.blocks), animatedHead = this.geometry(base, [headShort]), headLong = this.geometry(base, [head]);
    const opened = this.geometry(base, [[x, y, z, makeCell(circuitId(cell), cellMeta(cell) | PISTON.EXTENDED)]]);
    const closed = !m.extending ? this.geometry(base, [m.base]) : undefined;
    const root = new THREE.Group();
    root.position.set(...base);
    root.add(parts, animatedHead, headLong, opened);
    headLong.visible = false;
    if (closed) { closed.visible = false; root.add(closed); }
    this.scene.add(root);
    this.slides.add({ root, parts, head: animatedHead, headLong, opened, closed, step, start: performance.now(), extends: m.extending, masks, pending });
  }

  meshed(cx: number, cz: number): void {
    const key = chunkKey(cx, cz);
    for (const s of this.slides) s.pending.delete(key);
  }

  update(now: number): void {
    let removed = false;
    for (const s of this.slides) {
      const elapsed = now - s.start, t = Math.min(1, Math.max(0, elapsed / MOVE_MS));
      if (t >= 1 && (!s.pending.size || elapsed > MAX_MESH_WAIT_MS)) { this.remove(s); removed = true; continue; }
      for (const mesh of [s.parts, s.head, s.headLong]) mesh.position.set(s.step[0] * t, s.step[1] * t, s.step[2] * t);
      const short = s.extends ? t < 0.5 : t >= 0.5, visible = s.extends || t < 1;
      s.head.visible = short && visible;
      s.headLong.visible = !short && visible;
      if (s.closed) { s.closed.visible = t >= 1; s.opened.visible = t < 1; }
    }
    if (removed) this.syncMask();
  }

  clear(): void {
    for (const s of this.slides) this.remove(s);
    this.syncMask();
  }

  private remove(slide: Slide): void {
    this.slides.delete(slide);
    this.scene.remove(slide.root);
    slide.root.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.dispose(); });
  }

  private syncMask(): void {
    this.active.clear();
    for (const s of this.slides) for (const [key, p] of s.masks) this.active.set(key, p);
    this.chunks.pistonMask.update([...this.active.values()]);
  }

  private geometry(base: CircuitPos, moving: readonly NetPistonBlock[]): THREE.Group {
    const solid = new GeomBuilder(), glass = new GeomBuilder();
    const at = (): number => B.AIR;
    for (const [x, y, z, cell] of moving) {
      const id = circuitId(cell), def = BLOCKS[id], m = cellMeta(cell);
      if (!def || id === B.AIR) continue;
      const b = def.translucent ? glass : solid;
      const a = x - base[0], d = y - base[1], c = z - base[2], raw = this.world.lightRaw(x, y, z);
      const light = [(raw >> 4) / 15, (raw & 15) / 15];
      if (isDiode(id) || id === B.OBSERVER) drawRedstoneModel(b, id, m, a, d, c, light, this.uv.redstone, at);
      else if (!addSpecial(b, id, m, a, d, c, at, this.uv, light)) {
        const t = this.uv.colored[id]?.[m & 15] ?? this.uv.blocks[id]!;
        const tex = { top: t[0]!, bottom: t[1]!, side: t[2]! };
        const front = def.tex.front && def.meta === "facing" ? [16, 8, 32, 4][m & 3]! : 0;
        addBox(b, a, d, c, 0, 16, 0, 16, 0, 16, tex, light, 63 ^ front);
        if (front) addBox(b, a, d, c, 0, 16, 0, 16, 0, 16, { ...tex, side: t[3]! }, light, front);
      }
    }
    const group = new THREE.Group();
    for (const [b, mat] of [[solid, this.solid], [glass, this.glass]] as const) {
      const geometry = b.build();
      if (geometry) group.add(new THREE.Mesh(toGeometry(geometry), mat));
    }
    return group;
  }
}
