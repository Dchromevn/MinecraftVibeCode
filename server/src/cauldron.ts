// (11p) Vạc: mức nước 0–3 (dữ liệu phụ). Xô nước → đầy; xô rỗng múc vạc đầy; chai thủy tinh múc 1 mức → chai nước; chai nước đổ
// vào → +1 mức (trả chai). Như Minecraft (minecraft.wiki Cauldron), chỉ phần nước (không thuốc / tuyết / dung nham trong vạc).
import { B, cauldronLevel, type BlockAccess } from "../../shared/src/index.js";
import type { ServerPlayer } from "./player.js";

export interface CauldronCtx {
  acc: BlockAccess;
  swapHeld(p: ServerPlayer, key: string): void;
}

export function useCauldron(c: CauldronCtx, p: ServerPlayer, x: number, y: number, z: number, cell: number): void {
  const lvl = cauldronLevel(cell >> 16), item = p.inv.held?.item;
  const set = (n: number): void => c.acc.setCell(x, y, z, B.CAULDRON, n);
  if (item === "water_bucket" && lvl < 3) {
    set(3);
    c.swapHeld(p, "bucket");
  } else if (item === "bucket" && lvl === 3) {
    set(0);
    c.swapHeld(p, "water_bucket");
  } else if (item === "glass_bottle" && lvl > 0) {
    set(lvl - 1);
    c.swapHeld(p, "water_bottle");
  } else if (item === "water_bottle" && lvl < 3) {
    set(lvl + 1);
    c.swapHeld(p, "glass_bottle");
  }
}
