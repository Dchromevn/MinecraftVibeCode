import { B, BLOCKS, CHUNK_HEIGHT, GATEWAY as G, type GatewayPos } from "../../../shared/src/index.js";
import type { ServerWorld } from "../serverWorld.js";

export function aroundGate(w: ServerWorld, p: GatewayPos, radius: number, done: () => void): void {
  w.preload((p.x - radius) >> 4, (p.z - radius) >> 4, (p.x + radius) >> 4, (p.z + radius) >> 4, done);
}

/** Mặt sàn cao nhất, hai ô đầu trống; nếu ngang độ cao thì lấy ô gần tâm hơn. */
function surface(w: ServerWorld, p: GatewayPos, radius: number, stone: boolean): GatewayPos | null {
  let best: GatewayPos | null = null, distance = Infinity;
  for (let x = p.x - radius; x <= p.x + radius; x++) for (let z = p.z - radius; z <= p.z + radius; z++) {
    const d = (x - p.x) ** 2 + (z - p.z) ** 2;
    for (let y = CHUNK_HEIGHT - 3; y >= (best?.y ?? 0); y--) {
      const id = w.getCell(x, y, z) & 0xffff;
      if (stone ? id !== B.END_STONE : id === B.BEDROCK || !BLOCKS[id]?.solid) continue;
      if (w.getCell(x, y + 1, z) !== B.AIR || w.getCell(x, y + 2, z) !== B.AIR) continue;
      if (!best || y > best.y || d < distance) { best = { x, y, z }; distance = d; }
      break;
    }
  }
  return best;
}

export function gatewayLanding(w: ServerWorld, p: GatewayPos): GatewayPos {
  const ground = surface(w, p, G.LAND_RADIUS, false);
  return ground ? { x: ground.x + 0.5, y: ground.y + 1, z: ground.z + 0.5 }
    : { x: p.x + 0.5, y: p.y + 3, z: p.z + 0.5 }; // đứng trên chóp đá nền trên cùng
}

/** Lần đầu tạo cổng đôi: dò từng chunk theo tia, tải bằng worker trước khi đọc cả địa hình lẫn các ô đã sửa. */
export function findOuterGate(w: ServerWorld, gate: GatewayPos, done: (p: GatewayPos) => void): void {
  const len = Math.hypot(gate.x, gate.z), ux = gate.x / len, uz = gate.z / len;
  const search = (dist: number, outward: boolean): void => {
    const cx = Math.floor(ux * dist) >> 4, cz = Math.floor(uz * dist) >> 4;
    w.preload(cx, cz, cx, cz, () => {
      const c = w.world.getChunk(cx, cz)!;
      const land = c.data.subarray((G.CHUNK_MIN_Y + 1) * 256).some(id => id !== B.AIR);
      if (!outward && land && dist > G.RAY_MIN) return search(dist - G.RAY_STEP, false);
      if (!land && dist < G.RAY_MAX) return search(dist + G.RAY_STEP, true);
      let at: GatewayPos | null = null, nearest = Infinity;
      for (let x = cx * 16; x < cx * 16 + 16; x++) for (let z = cz * 16; z < cz * 16 + 16; z++) {
        const d = x * x + z * z;
        if (d >= nearest) continue;
        for (let y = CHUNK_HEIGHT - 3; y >= G.STONE_MIN_Y; y--) {
          if (w.getCell(x, y, z) !== B.END_STONE || w.getCell(x, y + 1, z) !== B.AIR || w.getCell(x, y + 2, z) !== B.AIR) continue;
          at = { x, y, z }; nearest = d; break;
        }
      }
      const base = at ?? { x: cx * 16 + 8, y: G.Y, z: cz * 16 + 8 };
      aroundGate(w, base, G.SEARCH + 1, () => {
        if (!at) {
          for (let dy = 0; dy < G.ISLAND_RADIUS; dy++) for (let dx = -G.ISLAND_RADIUS; dx <= G.ISLAND_RADIUS; dx++)
            for (let dz = -G.ISLAND_RADIUS; dz <= G.ISLAND_RADIUS; dz++) {
              if (dx * dx + dz * dz <= (G.ISLAND_RADIUS - dy) ** 2 && w.getCell(base.x + dx, base.y - dy, base.z + dz) === B.AIR)
                w.setCell(base.x + dx, base.y - dy, base.z + dz, B.END_STONE, 0);
            }
        }
        const high = surface(w, base, G.SEARCH, false) ?? base;
        done({ x: high.x, y: Math.min(CHUNK_HEIGHT - 5, high.y + G.RAISE), z: high.z });
      });
    });
  };
  search(G.RAY_START, false);
}
