// Cõi Hư Không phía server (Giai đoạn 11b): dựng lại bệ obsidian tới nơi (khối đang chiếm chỗ rơi thành vật phẩm — EndPlatformFeature
// dropBlocks), khoảng không dưới đáy thế giới (mất 4 máu mỗi tick, bỏ qua giáp và thời gian miễn sát thương), chỗ đứng khi /tp, và quả
// chorus dịch chuyển ngẫu nhiên (Consumable teleport_randomly: 16 lần thử trong khối 16 × 16 × 16, rơi xuống chỗ có sàn, không kẹt / không
// trong chất lỏng).
import { B, BLOCKS, CHORUS_FRUIT, DIM, END, PLAYER, VIBRATION, dismount, hurt, paintPlatform, randInt } from "../../shared/src/index.js";
import type { ServerPlayer } from "./player.js";
import type { Realm } from "./realm.js";

const id = (r: Realm, x: number, y: number, z: number): number => Math.max(0, r.w.cellLoading(x, y, z)) & 0xffff;

/** Chỗ đứng (tâm chân) khi vào Cõi Hư Không qua cổng End. */
export const endArrival = (): { x: number; y: number; z: number } => ({ x: END.PLATFORM.X + 0.5, y: END.PLATFORM.Y - END.Y_SHIFT, z: END.PLATFORM.Z + 0.5 });
/** Quay mặt về hướng tây (−X) — về phía đảo chính. */
export const END_ARRIVAL_YAW = Math.PI / 2;

/** Dựng lại bệ tới nơi (mỗi lần vào qua cổng End). */
export function buildPlatform(r: Realm): void {
  const a = endArrival();
  paintPlatform((x, y, z, want) => {
    const c = r.w.cellLoading(x, y, z), have = c & 0xffff;
    if (c < 0 || have === want) return;
    if (have !== B.AIR) r.ticker.spawnDrops([{ id: have, meta: c >> 16, forced: true, x, y, z }], null);
    r.ticker.acc.setCell(x, y, z, want, 0);
  }, Math.floor(a.x), a.y, Math.floor(a.z));
}

/** Mỗi tick: người chơi dưới END.VOID_Y mất máu tới chết. */
export function voidTick(players: readonly ServerPlayer[], died: (p: ServerPlayer) => void): void {
  for (const p of players) {
    if (p.dead || p.y >= END.VOID_Y) continue;
    p.state.invulnS = 0;
    hurt(p.state, END.VOID_DAMAGE, "void");
    p.stateDirty = true;
    if (p.state.dead && !p.deathHandled) {
      p.deathHandled = true;
      died(p);
    }
  }
}

/** /tp x z (không ghi y) ở Vực Lửa / Cõi Hư Không: chỗ đứng (2 ô trống trên khối đặc). */
export function standY(r: Realm, x: number, z: number): number {
  const fx = Math.floor(x), fz = Math.floor(z), at = (y: number): number => id(r, fx, y, fz);
  if (r.dim === DIM.END) { // trên mặt đảo cao nhất; không có đảo: lơ lửng ngang bệ tới nơi
    for (let y = 125; y > 0; y--) if (at(y - 1) !== B.AIR && at(y) === B.AIR && at(y + 1) === B.AIR) return y + 0.01;
    return endArrival().y;
  }
  for (let y = 33; y < 120; y++) if (at(y) === 0 && at(y + 1) === 0 && at(y - 1) !== 0 && at(y - 1) !== B.LAVA) return y + 0.01;
  return 100;
}

/** Ô chân của người chơi đặt được ở (x, y, z): không kẹt khối va chạm / chất lỏng. */
function fits(r: Realm, x: number, y: number, z: number): boolean {
  const h = PLAYER.WIDTH / 2;
  for (let bx = Math.floor(x - h); bx <= Math.floor(x + h); bx++)
    for (let bz = Math.floor(z - h); bz <= Math.floor(z + h); bz++)
      for (let by = Math.floor(y); by <= Math.floor(y + PLAYER.HEIGHT); by++) {
        const d = BLOCKS[id(r, bx, by, bz)];
        if (d && (d.solid || d.liquid)) return false;
      }
  return true;
}

/** Ăn quả chorus: dịch chuyển ngẫu nhiên ≤ 8 block. true nếu đã dịch chuyển. */
export function chorusTeleport(r: Realm, p: ServerPlayer, rng: () => number): boolean {
  const C = CHORUS_FRUIT, s = p.state;
  for (let i = 0; i < C.TRIES; i++) {
    const x = s.x + (rng() - 0.5) * C.RANGE * 2, z = s.z + (rng() - 0.5) * C.RANGE * 2;
    let y = Math.max(0, Math.min(127, Math.floor(s.y) + randInt(rng, 0, 15) - 8));
    if (r.w.cellLoading(Math.floor(x), y, Math.floor(z)) < 0) continue;
    while (y > 0 && !BLOCKS[id(r, Math.floor(x), y - 1, Math.floor(z))]?.solid) y--;
    if (y <= 0 || !fits(r, x, y, z)) continue;
    if (s.rideId) dismount(s, (a, b, c) => r.w.getCell(a, b, c), p.lookYaw);
    Object.assign(s, { x, y, z, vx: 0, vy: 0, vz: 0, fallDist: 0 });
    p.stateDirty = true;
    p.send({ t: "tp", x, y, z });
    r.sculk.emit(p, VIBRATION.TELEPORT, p);
    return true;
  }
  return false;
}
