// Rồng đánh và phá (Giai đoạn 11c1; EnderDragon.knockBack / hurt / checkWalls / checkCrystals trong client.jar):
//  · hất cánh: người chơi trong hộp 2 cánh (nới 4 × 2 × 4, hạ 2) bị đẩy ra xa thân (4 / khoảng cách block/tick, lên 0.2) và mất 5 máu
//    (không mất máu khi rồng đang đậu); húc đầu / cổ (hộp nới 1): 10 máu. Không làm gì trong 0.5 giây sau khi rồng bị đánh.
//  · bay xuyên block: phá mọi block trong hộp đầu / cổ / thân trừ khối miễn (đá End, obsidian, đá nền, song sắt...) — không rơi đồ, rương
//    thì rơi đồ bên trong; gặp khối miễn (hoặc tắt mobGriefing) thì bay chậm lại (× 0.8).
//  · hồi máu: tinh thể gần nhất trong hộp rồng nới 32 block (tìm lại ngẫu nhiên 1/10 tick), 1 máu mỗi 10 tick.
import { B, BLOCKS, DRAGON, DRAGON_IMMUNE_KEYS, DRAGON_TRANSPARENT_KEYS, isContainerBlock, playerHitBox, type BlockEntities, type MobPart } from "../../../shared/src/index.js";
import type { Combat } from "../combat.js";
import type { Containers } from "../containers.js";
import type { Mob } from "../mobs/mob.js";
import type { ServerPlayer } from "../player.js";
import type { ServerItems } from "../serverItems.js";
import type { ServerWorld } from "../serverWorld.js";
import type { DragonAI } from "./dragonAI.js";

const byKeys = (keys: readonly string[]): Set<number> => new Set(BLOCKS.filter((b) => b && keys.includes(b.key)).map((b) => b!.id as number));
const IMMUNE = byKeys(DRAGON_IMMUNE_KEYS), TRANSPARENT = byKeys(DRAGON_TRANSPARENT_KEYS);

const hits = (a: readonly number[], b: readonly number[]): boolean =>
  a[0]! < b[3]! && a[3]! > b[0]! && a[1]! < b[4]! && a[4]! > b[1]! && a[2]! < b[5]! && a[5]! > b[2]!;
const grow = (b: readonly number[], x: number, y: number, z: number, dy = 0): number[] =>
  [b[0]! - x, b[1]! - y + dy, b[2]! - z, b[3]! + x, b[4]! + y + dy, b[5]! + z];

/** Hất cánh + húc đầu một tick. */
export function strike(m: Mob, parts: MobPart[], sitting: boolean, players: readonly ServerPlayer[], combat: Combat): void {
  if (m.sinceHurtS < DRAGON.QUIET_AFTER_HURT_TICKS / 20) return;
  const body = parts.find((p) => p.name === "body")!.box, cx = (body[0]! + body[3]!) / 2, cz = (body[2]! + body[5]!) / 2;
  const wings = parts.filter((p) => p.name === "wing").map((p) => grow(p.box, 4, 2, 4, -2));
  const heads = parts.filter((p) => p.name === "head" || p.name === "neck").map((p) => grow(p.box, 1, 1, 1));
  for (const p of players) {
    if (p.dead || p.flying) continue;
    const box = playerHitBox(p.x, p.y, p.z, p.sneaking, 0, p.state.gliding);
    if (wings.some((w) => hits(w, box))) {
      const f = p.x - cx, g = p.z - cz, h = Math.max(f * f + g * g, 0.1), s = p.state;
      s.vx += (f / h) * DRAGON.WING_PUSH * 20;
      s.vz += (g / h) * DRAGON.WING_PUSH * 20;
      s.vy = Math.max(s.vy, DRAGON.WING_UP * 20);
      const hs = Math.hypot(s.vx, s.vz), max = DRAGON.WING_PUSH_MAX * 20;
      if (hs > max) (s.vx *= max / hs), (s.vz *= max / hs);
      p.stateDirty = true;
      if (!sitting) combat.mobHit(p, DRAGON.WING_DAMAGE, cx, cz, "mob:ender_dragon", "mob", true, 0);
    }
    if (heads.some((b) => hits(b, box))) combat.mobHit(p, DRAGON.HEAD_DAMAGE, m.x, m.z, "mob:ender_dragon", "mob");
  }
}

export interface WallDeps {
  w: ServerWorld; setCell(x: number, y: number, z: number, id: number, meta: number): void;
  containers: Containers; entities: BlockEntities; items: ServerItems; griefing: boolean;
}

/** Phá block trong hộp đầu / cổ / thân. true = đang kẹt trong khối miễn (bay chậm lại). */
export function breakWalls(parts: MobPart[], d: WallDeps): boolean {
  let wall = false;
  for (const p of parts) {
    if (p.name !== "head" && p.name !== "neck" && p.name !== "body") continue;
    const b = p.box;
    for (let x = Math.floor(b[0]!); x <= Math.floor(b[3]!); x++)
      for (let y = Math.floor(b[1]!); y <= Math.floor(b[4]!); y++)
        for (let z = Math.floor(b[2]!); z <= Math.floor(b[5]!); z++) {
          const c = d.w.getCell(x, y, z), id = c & 0xffff;
          if (c <= 0 || TRANSPARENT.has(id)) continue;
          if (!d.griefing || IMMUNE.has(id)) {
            wall = true;
            continue;
          }
          if (isContainerBlock(id)) {
            d.containers.closeAt(x, y, z);
            for (const s of d.entities.remove(x, y, z, id)) d.items.pop(s, x, y, z);
          }
          d.setCell(x, y, z, B.AIR, 0);
        }
  }
  return wall;
}

/** Hồi máu từ tinh thể; tinh thể đang hồi được ghi vào ai.crystal. */
export function heal(m: Mob, ai: DragonAI, crystals: readonly Mob[], tickNo: number, rng: () => number): void {
  if (ai.crystal && (ai.crystal.dead || !crystals.includes(ai.crystal))) ai.crystal = null;
  if (ai.crystal && tickNo % DRAGON.HEAL_EVERY === 0 && m.health < m.maxHealth) m.health = Math.min(m.maxHealth, m.health + DRAGON.HEAL);
  if (rng() >= 0.1) return;
  const R = DRAGON.CRYSTAL_SEARCH, hw = DRAGON.WIDTH / 2 + R;
  let best: Mob | null = null, bd = Infinity;
  for (const c of crystals) {
    if (c.dead || Math.abs(c.x - m.x) > hw || Math.abs(c.z - m.z) > hw || c.y < m.y - R || c.y > m.y + DRAGON.HEIGHT + R) continue;
    const d = (c.x - m.x) ** 2 + (c.y - m.y) ** 2 + (c.z - m.z) ** 2;
    if (d < bd) (bd = d), (best = c);
  }
  ai.crystal = best;
}
