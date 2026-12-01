// Gửi dữ liệu cho người chơi (tách từ game.ts, Giai đoạn 6a): đăng ký chunk, mỗi tick phát thay đổi block,
// trạng thái của chính mình, vị trí / đồ cầm / giáp của người khác, vật phẩm rơi, túi đồ.
import { ARCHERY, B, NET, cellMeta, chunkKey, circuitId, encodePlayers, movingHead, pistonStep,
  type BlockEntities, type NetArrow, type NetFrame, type NetPiston } from "../../shared/src/index.js";
import type { Arrow, Projectile } from "./archery.js";
import type { Movement } from "./movement.js";
import type { ServerPlayer } from "./player.js";
import type { ServerItems } from "./serverItems.js";
import type { ServerWorld } from "./serverWorld.js";
import { totemTick } from "./totem.js";

const KIND_FLAG: Record<Projectile, number> = {
  arrow: 0, egg: 4, pearl: 8, potion: 16, fireball: 32, small_fireball: 64, snowball: 128,
  eye: 256, dragon_fireball: 512, shell_bolt: 1024, rocket: 2048,
};

export function syncProjectiles(arrows: readonly Arrow[], p: ServerPlayer): void {
  const up: NetArrow[] = [], seen = new Set<number>();
  for (const a of arrows) {
    if (Math.hypot(a.x - p.x, a.z - p.z) > ARCHERY.VIEW) continue;
    seen.add(a.id);
    const sig = a.stuck ? "s" : "f";
    if (a.stuck && p.knownArrows.get(a.id) === sig) continue;
    p.knownArrows.set(a.id, sig);
    up.push([a.id, a.x, a.y, a.z, a.vx, a.vy, a.vz, (a.stuck ? 1 : 0) | (a.crit ? 2 : 0) | KIND_FLAG[a.kind]]);
  }
  const gone: number[] = [];
  for (const id of p.knownArrows.keys()) if (!seen.has(id)) {
    gone.push(id);
    p.knownArrows.delete(id);
  }
  if (up.length || gone.length) p.send({ t: "arrows", up, gone });
}

const num = (v: unknown): boolean => typeof v === "number" && Number.isFinite(v);

function frameAt(entities: BlockEntities, x: number, y: number, z: number, cell: number): NetFrame | undefined {
  const id = circuitId(cell), m = cellMeta(cell);
  if (id === B.WING_DISPLAY && (m & 28)) return [x, y, z, "elytra"];
  const item = id === B.ITEM_FRAME && (m & 32) ? entities.get(x, y, z)?.slots[0]?.item : undefined;
  return item ? [x, y, z, item] : undefined;
}

/** Gói "sub": chunk client cần / bỏ. Luôn trả lời (kể cả rỗng): client chờ gói này rồi mới dựng mesh. */
export function subscribe(w: ServerWorld, p: ServerPlayer, add: unknown, remove: unknown, entities?: BlockEntities): void {
  const pairs = (v: unknown): number[] => (Array.isArray(v) ? v.filter(num).slice(0, 4000) : []);
  const rem = pairs(remove);
  for (let i = 0; i + 1 < rem.length; i += 2) p.subs.delete(chunkKey(rem[i]!, rem[i + 1]!));
  const a = pairs(add);
  for (let i = 0; i + 1 < a.length; i += 2) {
    const cx = a[i]!, cz = a[i + 1]!;
    p.subs.add(chunkKey(cx, cz));
    const cells = w.editsOf(cx, cz), frames: NetFrame[] = [];
    if (entities) for (let j = 0; j < cells.length; j += 2) {
      const i = cells[j]!;
      const frame = frameAt(entities, cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15), cells[j + 1]!);
      if (frame) frames.push(frame);
    }
    p.send({ t: "chunk", cx, cz, cells, ...(frames.length ? { frames } : {}) });
  }
}

/** Cuối mỗi tick: thay đổi block (ch = [x, y, z, cell, ...]) cho người giữ chunk đó, rồi phần riêng từng người. */
export function sendTick(all: ServerPlayer[], ch: number[], movement: Movement, items: ServerItems, extra?: (p: ServerPlayer) => void,
  entities?: BlockEntities, motions: readonly NetPiston[] = []): void {
  const moving = motions.map(m => {
    const [dx, , dz] = pistonStep(m);
    const keys = new Set<number>();
    for (const [x, , z] of [...m.blocks, movingHead(m)]) {
      keys.add(chunkKey(x >> 4, z >> 4));
      keys.add(chunkKey((x + dx) >> 4, (z + dz) >> 4));
    }
    return { m, keys: [...keys] };
  });
  if (ch.length || moving.length)
    for (const p of all) {
      const list: number[] = [];
      const frames: NetFrame[] = [];
      for (let i = 0; i < ch.length; i += 4)
        if (p.subs.has(chunkKey(ch[i]! >> 4, ch[i + 2]! >> 4))) {
          const x = ch[i]!, y = ch[i + 1]!, z = ch[i + 2]!, cell = ch[i + 3]!;
          list.push(x, y, z, cell);
          const frame = entities && frameAt(entities, x, y, z, cell);
          if (frame) frames.push(frame);
        }
      const pistons = moving.filter(s => s.keys.some(k => p.subs.has(k))).map(s => s.m);
      if (list.length || pistons.length) p.send({ t: "blocks", list, ...(frames.length ? { frames } : {}), ...(pistons.length ? { pistons } : {}) });
    }
  for (const p of all) {
    totemTick(p, all); // (8c) vật tổ bất tử: cờ đang cầm, tiêu vật tổ vừa cứu mạng
    movement.tick(p); // trạng thái do server tính → chủ nhân
    const near = all.filter((o) => o !== p && Math.hypot(o.x - p.x, o.z - p.z) <= NET.PLAYER_VIEW);
    if (near.length) p.conn.send(encodePlayers(near.map((o) => o.pos())));
    for (const o of near) {
      const look = o.look(), key = JSON.stringify(look);
      if (p.knownLooks.get(o.id) === key) continue;
      p.knownLooks.set(o.id, key);
      p.send({ t: "look", id: o.id, ...look });
    }
    items.sync(p);
    extra?.(p); // mũi tên (6b)
    p.flushInv();
  }
}
