import { B, BLOCKS, PISTON, REPEATER_LOCKED, REPEATER_ON, COMPARATOR_ON, COMPARATOR_SUBTRACT, hopperFacing, isPiston, orientMachine, pistonFacing } from "../../../shared/src/index.js";
import type { TileUV } from "../atlas.js";
import type { GeomBuilder } from "./geomBuilder.js";
import { COMPARATORS, COMPOSTERS, PISTON_MODELS, REPEATERS } from "./nativeRedstoneModels.js";

type Vec = readonly [number, number, number];
type Uv = readonly [number, number, number, number];
type Face = readonly [dir: number, texture: string, uv: Uv | null, turns: number, cull: boolean, bright: boolean];
export type Model = readonly (readonly [min: Vec, max: Vec, faces: readonly Face[]])[];
const dirs = [[0, 1, 0], [0, -1, 0], [-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1]] as const;

function draw(b: GeomBuilder, model: Model, x: number, y: number, z: number, rotation: number, light: readonly number[],
  atlas: Readonly<Record<string, TileUV>>, at: (x: number, y: number, z: number) => number): void {
  for (const [[a, bottom, f], [c, top, g], faces] of model) {
    const corners: readonly (readonly Vec[])[] = [
      [[a, top, g], [c, top, g], [c, top, f], [a, top, f]],
      [[a, bottom, f], [c, bottom, f], [c, bottom, g], [a, bottom, g]],
      [[a, bottom, f], [a, bottom, g], [a, top, g], [a, top, f]],
      [[c, bottom, g], [c, bottom, f], [c, top, f], [c, top, g]],
      [[c, bottom, f], [a, bottom, f], [a, top, f], [c, top, f]],
      [[a, bottom, g], [c, bottom, g], [c, top, g], [a, top, g]],
    ];
    const defaultUvs: readonly Uv[] = [
      [a, f, c, g], [a, 16 - g, c, 16 - f], [f, 16 - top, g, 16 - bottom],
      [16 - g, 16 - top, 16 - f, 16 - bottom], [16 - c, 16 - top, 16 - a, 16 - bottom],
      [a, 16 - top, c, 16 - bottom],
    ];
    for (const [face, tex, area, turns, cull, bright] of faces) {
      const [dx, dy, dz] = dirs[face]!;
      const [nx, ny, nz] = orientMachine(dx + 0.5, dy + 0.5, dz + 0.5, rotation);
      if (cull) {
        const neighbor = BLOCKS[at(x + nx - 0.5, y + ny - 0.5, z + nz - 0.5)];
        if (neighbor?.opaque && neighbor.render === "cube") continue;
      }
      const tile = atlas[tex]!, [u0, v0, u1, v1] = area ?? defaultUvs[face]!;
      const points = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
      const pos: number[] = [], uv: number[] = [];
      corners[face]!.forEach(([px, py, pz], i) => {
        const [rx, ry, rz] = orientMachine(px / 16, py / 16, pz / 16, rotation);
        const [u, v] = points[(i + turns) & 3]!;
        pos.push(x + rx, y + ry, z + rz);
        uv.push(tile.u0 + (tile.u1 - tile.u0) * u! / 16, tile.v1 - (tile.v1 - tile.v0) * v! / 16);
      });
      const worldShade = ny > 0.5 ? 1 : ny < 0.5 ? 0.5 : nx !== 0.5 ? 0.6 : 0.8;
      b.quad(pos, uv, Array<number>(12).fill(bright ? 1 : worldShade), [...light, ...light, ...light, ...light]);
    }
  }
}

export function drawRedstoneModel(b: GeomBuilder, id: number, meta: number, x: number, y: number, z: number, light: readonly number[],
  atlas: Readonly<Record<string, TileUV>>, at: (x: number, y: number, z: number) => number): void {
  if (id === B.COMPOSTER) {
    draw(b, COMPOSTERS[0]!, x, y, z, 2, light, atlas, at);
    if (meta > 0) draw(b, COMPOSTERS[Math.min(meta, 8)]!, x, y, z, 2, light, atlas, at);
    return;
  }
  if (id === B.HOPPER) { // (12d) model jar: hopper (vòi xuống) / hopper_side (vòi về Bắc, xoay theo hướng)
    const f = hopperFacing(meta);
    draw(b, PISTON_MODELS[f === 5 ? 10 : 11]!, x, y, z, f === 5 ? 2 : f, light, atlas, at);
    return;
  }
  if (isPiston(id) || id === B.PISTON_HEAD || id === B.OBSERVER || id === B.SLIME_BLOCK) {
    const model = id === B.SLIME_BLOCK ? 9 : id === B.OBSERVER ? (meta & PISTON.OBSERVER_ON ? 8 : 7) :
      id === B.PISTON_HEAD ? 3 + (meta & PISTON.STICKY_HEAD ? 1 : 0) + (meta & PISTON.SHORT_HEAD ? 2 : 0) :
      meta & PISTON.EXTENDED ? 2 : id === B.STICKY_PISTON ? 1 : 0;
    draw(b, PISTON_MODELS[model]!, x, y, z, id === B.SLIME_BLOCK ? 2 : pistonFacing(meta), light, atlas, at);
    return;
  }
  const model = id === B.REPEATER ?
    REPEATERS[((meta >> 2) & 3) + (meta & REPEATER_ON ? 4 : 0) + (meta & REPEATER_LOCKED ? 8 : 0)]! :
    COMPARATORS[(meta & COMPARATOR_SUBTRACT ? 1 : 0) + (meta & COMPARATOR_ON ? 2 : 0)]!;
  draw(b, model, x, y, z, meta & 3, light, atlas, at);
}
