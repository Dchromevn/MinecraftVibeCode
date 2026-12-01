import { B } from "../blocks.js";
import { END, EB } from "../endConstants.js";
import { hashInts, mulberry32, randInt } from "../rng.js";
import { endSeed, type EndTerrain } from "./endIslands.js";

export interface GatewayPos { x: number; y: number; z: number }

export const GATEWAY = {
  COUNT: 20, RADIUS: 96, Y: 75 - END.Y_SHIFT, RAY_START: 1024, RAY_MIN: 768, RAY_MAX: 1280, RAY_STEP: 16,
  CHUNK_MIN_Y: Math.max(1, 15 - END.Y_SHIFT), STONE_MIN_Y: 30 - END.Y_SHIFT, SEARCH: 16, RAISE: 10, LAND_RADIUS: 5,
  ISLAND_RADIUS: 5, RARITY: 700, HEIGHT_OFFSET: [3, 9] as const, CREATE_TICKS: 200, TRAVEL_TICKS: 40, FLASH_PERIOD: 2400,
};
export const RESUMMON = { EDGE: 3, PREPARE: 101, PER_SPIKE: 40, TOTAL: 604, CLEAR: 10, BLAST: 5, SKY_BEAM: 2, SPIKE_BEAM: 3 };

export function gatewayRing(seed: number): GatewayPos[] {
  const rng = mulberry32(hashInts(endSeed(seed), 0x6a7e));
  const ring = Array.from({ length: GATEWAY.COUNT }, (_, i) => {
    const a = (i + 1) * Math.PI * 2 / GATEWAY.COUNT;
    return { x: Math.floor(GATEWAY.RADIUS * Math.cos(a)), y: GATEWAY.Y, z: Math.floor(GATEWAY.RADIUS * Math.sin(a)) };
  });
  for (let i = ring.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    [ring[i], ring[j]] = [ring[j]!, ring[i]!];
  }
  return ring;
}

/** Hai dấu cộng, hai chóp đá nền và một khe xuyên ngang giữa khung. */
export function paintGateway(p: GatewayPos, put: (x: number, y: number, z: number, id: number) => void): void {
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = -2; dy <= 2; dy++) {
    const center = !dx && !dz, bedrock = Math.abs(dy) === 2 ? center : dy !== 0 && (!dx || !dz);
    put(p.x + dx, p.y + dy, p.z + dz, center && !dy ? B.END_GATEWAY : bedrock ? B.BEDROCK : B.AIR);
  }
}

export function naturalGateway(t: EndTerrain, cx: number, cz: number): GatewayPos | null {
  const rng = mulberry32(hashInts(t.seed, cx, cz, 0x6a7f));
  if (randInt(rng, 1, GATEWAY.RARITY) !== 1) return null;
  const x = cx * 16 + randInt(rng, 0, 15), z = cz * 16 + randInt(rng, 0, 15);
  if (t.biomeAt(x, z) !== EB.HIGHLANDS) return null;
  const ground = t.surfaceY(x, z);
  return ground < 0 ? null : { x, y: ground + 1 + randInt(rng, ...GATEWAY.HEIGHT_OFFSET), z };
}
