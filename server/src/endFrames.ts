// Giai đoạn 11a phía server: đặt mắt ender vào khung cổng End (đủ 12 thì lòng 3 × 3 thành cổng End, báo cả server — Minecraft phát
// tiếng vang khắp thế giới), mắt ender bay xong thì rơi thành vật phẩm (80%) hoặc vỡ. (11b) Bước vào cổng End: Portals.toEnd.
import { B, completedPortal, stack } from "../../shared/src/index.js";
import type { ServerPlayer } from "./player.js";
import type { ServerItems } from "./serverItems.js";
import type { ServerWorld } from "./serverWorld.js";
import type { Arrow } from "./archery.js";

interface Acc { setCell(x: number, y: number, z: number, id: number, meta: number): void }

/** Chuột phải cầm mắt ender vào khung chưa có mắt (actions đã kiểm). */
export function fillFrame(w: ServerWorld, acc: Acc, everyone: () => ServerPlayer[], p: ServerPlayer, x: number, y: number, z: number, cell: number): void {
  acc.setCell(x, y, z, B.END_PORTAL_FRAME, ((cell >> 16) & 255) | 4);
  p.inv.takeHeld(1);
  p.invDirty = true;
  const c = completedPortal((a, b, d) => w.getCell(a, b, d), x, y, z);
  if (!c) return;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) acc.setCell(c.x + dx, c.y, c.z + dz, B.END_PORTAL, 0); // phá mọi khối ở đó
  for (const o of everyone()) o.send({ t: "chat", kind: "info", key: "endPortalOpen", args: [c.x, c.y, c.z].map(String) });
}

/** Mắt ender hết thời gian bay. */
export function eyeLanded(items: ServerItems, near: () => ServerPlayer[], a: Arrow): void {
  if (a.eye?.survive) return items.pop(stack("ender_eye"), Math.floor(a.x), Math.floor(a.y), Math.floor(a.z));
  for (const o of near()) if (Math.hypot(o.x - a.x, o.z - a.z) <= 64) o.send({ t: "fx", kind: "portal", x: a.x, y: a.y, z: a.z });
}

