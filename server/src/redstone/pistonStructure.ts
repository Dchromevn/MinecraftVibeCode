import {
  B, BLOCKS, CHUNK_HEIGHT, PISTON, SIDES, addSide, cellMeta, circuitId, circuitKey, isContainerBlock, isDoor, isLeaves,
  isPiston, oppositeFace, pistonFacing, type CellReader, type CircuitPos,
} from "../../../shared/src/index.js";

export interface PistonBlock { p: CircuitPos; cell: number }
interface Structure { moved: PistonBlock[]; broken: PistonBlock[] }

const fixed = new Set<number>([
  B.BEDROCK, B.OBSIDIAN, B.CRYING_OBSIDIAN, B.ENCHANTING_TABLE, B.GRINDSTONE, B.LODESTONE, B.RESPAWN_ANCHOR,
  B.SPAWNER, B.NETHER_PORTAL, B.END_PORTAL, B.END_PORTAL_FRAME, B.END_GATEWAY, B.REINFORCED_DEEPSLATE,
  B.SCULK_SENSOR, B.SCULK_SHRIEKER, B.SCULK_CATALYST, B.PISTON_HEAD, B.DRAGON_EGG,
]);
const fragile = new Set<number>([
  B.CACTUS, B.SUGAR_CANE, B.CHORUS_PLANT, B.CHORUS_FLOWER, B.BED, B.SNOW_LAYER, B.LILY_PAD,
]);

function reaction(cell: number): "air" | "fixed" | "break" | "push" | "move" {
  if (cell < 0) return "fixed";
  const id = circuitId(cell), kind = BLOCKS[id]?.render;
  if (id === B.AIR) return "air";
  if (fixed.has(id) || isContainerBlock(id) || isPiston(id) && (cellMeta(cell) & PISTON.EXTENDED)) return "fixed";
  if (kind === "liquid" || kind === "cross" || kind === "crop" || kind === "torch" || kind === "wire" || kind === "rail" ||
    kind === "button" || kind === "lever" || kind === "plate" || kind === "diode" || kind === "fire" || kind === "carpet" ||
    kind === "ladder" || kind === "vein" || isLeaves(id) || isDoor(id) || fragile.has(id)) return "break";
  return id === B.GLAZED_TERRACOTTA ? "push" : "move";
}

/** Resolve the movement before touching the world. The base never joins its own load. */
export function planPiston(read: CellReader, piston: CircuitPos, meta: number, extending: boolean): Structure | null {
  const face = pistonFacing(meta), front = addSide(piston, SIDES[face]!);
  const step = SIDES[extending ? face : oppositeFace(face)]!;
  const origin = circuitKey(piston), head = circuitKey(front), carry = new Map<string, PistonBlock>(), broken = new Map<string, PistonBlock>();
  const cellAt = (p: CircuitPos): number => p[1] < 1 || p[1] >= CHUNK_HEIGHT ? -1 :
    !extending && circuitKey(p) === head ? B.AIR : read(...p);
  const first = extending ? front : addSide(front, SIDES[face]!);
  if (!extending && reaction(cellAt(first)) !== "move") return null;

  const visit = (p: CircuitPos): boolean => {
    const key = circuitKey(p);
    if (key === origin) return false;
    if (carry.has(key) || broken.has(key)) return true;
    const cell = cellAt(p), move = reaction(cell);
    if (move === "air") return true;
    if (move === "fixed") return false;
    if (move === "break") { broken.set(key, { p, cell }); return true; }
    if (carry.size >= PISTON.MAX_BLOCKS) return false;
    carry.set(key, { p, cell });
    if (!visit(addSide(p, step))) return false;
    if (circuitId(cell) === B.SLIME_BLOCK)
      for (const side of SIDES) {
        const q = addSide(p, side);
        if (circuitKey(q) !== origin && reaction(cellAt(q)) === "move" && !visit(q)) return false;
      }
    return true;
  };
  return visit(first) ? { moved: [...carry.values()], broken: [...broken.values()] } : null;
}
