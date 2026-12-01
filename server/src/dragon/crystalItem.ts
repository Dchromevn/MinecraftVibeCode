// Người chơi dùng tinh thể ender / trứng rồng (Giai đoạn 11c1):
//  · tinh thể ender (EndCrystalItem): chuột phải lên obsidian / đá nền, 2 ô trên trống và không ai đứng đó → đặt tinh thể (không đế).
//  · trứng rồng (DragonEggBlock; người dùng chọn cách lấy): bấm → dịch chuyển tới ô trống ngẫu nhiên gần đó (±15 ngang, ±7 dọc, 1000 lần
//    thử); Shift + bấm → nhặt vào túi (đầy thì rơi ra).
import { B, BLOCKS, CHUNK_HEIGHT, CRYSTAL, DRAGON_EGG, canFallInto, stack } from "../../../shared/src/index.js";
import type { Mobs } from "../mobs/mobs.js";
import type { ServerPlayer } from "../player.js";
import type { ServerItems } from "../serverItems.js";
import type { ServerWorld } from "../serverWorld.js";

export interface CrystalItemDeps {
  w: ServerWorld; setCell(x: number, y: number, z: number, id: number, meta: number): void;
  mobs(): Mobs; players(): ServerPlayer[]; items: ServerItems; rng: () => number;
  fx(x: number, y: number, z: number): void; // hạt dịch chuyển
}

const BASES = new Set(BLOCKS.filter((b) => b && CRYSTAL.PLACE_ON.includes(b.key)).map((b) => b!.id as number));

/** true = đã xử lý (đặt tinh thể / dùng trứng). */
export function useCrystalOrEgg(d: CrystalItemDeps, p: ServerPlayer, x: number, y: number, z: number, cell: number, sneaking = p.sneaking): boolean {
  const id = cell & 0xffff;
  if (id === B.DRAGON_EGG) return useEgg(d, p, x, y, z, sneaking), true;
  if (p.inv.held?.item !== "end_crystal" || !BASES.has(id)) return false;
  if (d.w.getCell(x, y + 1, z) !== B.AIR || d.w.getCell(x, y + 2, z) !== B.AIR) return true;
  const inBox = (ex: number, ey: number, ez: number, hw: number, h: number): boolean =>
    ex + hw > x && ex - hw < x + 1 && ez + hw > z && ez - hw < z + 1 && ey + h > y + 1 && ey < y + 3;
  if (d.players().some((o) => !o.dead && inBox(o.x, o.y, o.z, 0.3, 1.8)) || d.mobs().list.some((m) => !m.dead && inBox(m.x, m.y, m.z, m.width / 2, m.height))) return true;
  const c = d.mobs().spawn("end_crystal", x + 0.5, y + 1, z + 0.5, { variant: 0 });
  c.persistent = true;
  p.inv.takeHeld(1);
  p.invDirty = true;
  return true;
}

function useEgg(d: CrystalItemDeps, p: ServerPlayer, x: number, y: number, z: number, sneaking: boolean): void {
  if (sneaking) {
    d.setCell(x, y, z, B.AIR, 0);
    const left = p.inv.add(stack("dragon_egg"));
    if (left) d.items.pop(left, x, y, z);
    p.invDirty = true;
    return;
  }
  const r = (n: number): number => Math.floor(d.rng() * n) - Math.floor(d.rng() * n);
  for (let i = 0; i < DRAGON_EGG.ATTEMPTS; i++) {
    const tx = x + r(DRAGON_EGG.HORIZONTAL + 1), ty = y + r(DRAGON_EGG.VERTICAL + 1), tz = z + r(DRAGON_EGG.HORIZONTAL + 1);
    if (ty < 1 || ty >= CHUNK_HEIGHT - 1 || d.w.getCell(tx, ty, tz) !== B.AIR) continue;
    if (tx === x && tz === z && ty === y + 1) continue; // trứng ở chỗ cũ sắp được nhấc đi
    if (canFallInto(d.w.getCell(tx, ty - 1, tz) & 0xffff)) continue;
    d.setCell(x, y, z, B.AIR, 0);
    d.setCell(tx, ty, tz, B.DRAGON_EGG, 0);
    d.fx(x + 0.5, y + 0.5, z + 0.5);
    d.fx(tx + 0.5, ty + 0.5, tz + 0.5);
    p.send({ t: "chat", kind: "info", key: "dragonEggMoved", args: [tx, ty, tz].map(String) });
    return;
  }
}
