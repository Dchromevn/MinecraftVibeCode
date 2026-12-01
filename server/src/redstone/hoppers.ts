// (12d) Phễu — theo HopperBlockEntity của client.jar: mỗi tick giảm thời gian chờ; hết chờ và không bị khóa (có điện) thì đẩy 1 món
// sang khối chứa ở miệng ra rồi hút 1 món từ khối chứa phía trên (không có khối chứa thì hút vật phẩm rơi trong vùng 0–1 block trên miệng
// phễu). Có chuyển thì chờ MOVE_ITEM_SPEED = 8 tick game (2,5 món / giây). Đẩy vào phễu đang trống thì phễu đó cũng chờ 8 tick.
import {
  B, MACHINE, SIDES, addSide, cellId, cellMeta, hopperFacing, oppositeFace, type CircuitPos, type HopperEntity, type ItemEntity,
} from "../../../shared/src/index.js";
import { DOWN, UP, insertStack, inventoryAt, isFull, takeOne, type Inv, type InvHost } from "./inventories.js";

export interface HopperHost extends InvHost {
  loaded(x: number, z: number): boolean;
  items: ItemEntity[];
  /** Ô đồ ở các vị trí vừa đổi (báo người đang mở, bộ so sánh). */
  changed(positions: readonly CircuitPos[]): void;
}

const SUCK_TOP = 2; // jar: Block.box(0, 11, 0, 16, 32, 16) — tới hết ô phía trên

export class Hoppers {
  constructor(private readonly h: HopperHost) {}

  tick(): void {
    for (const e of this.h.entities.hoppers()) {
      if (!this.h.loaded(e.x, e.z)) continue;
      const cell = this.h.getCell(e.x, e.y, e.z);
      if (cellId(cell) !== B.HOPPER) continue;
      if (--e.cooldown > 0) continue;
      e.cooldown = 0;
      const m = cellMeta(cell);
      if (m & MACHINE.HOPPER_LOCKED) continue;
      const p: CircuitPos = [e.x, e.y, e.z], self = inventoryAt(this.h, p)!;
      let moved = false;
      if (e.slots.some(Boolean)) moved = this.push(e, self, p, hopperFacing(m));
      if (!isFull(self)) moved = this.pull(e, self, p) || moved;
      if (moved) {
        e.cooldown = MACHINE.HOPPER_MOVE_TICKS;
        this.h.changed([p]);
      }
    }
  }

  /** ejectItems: món đầu tiên chèn được vào khối chứa ở miệng ra. */
  private push(e: HopperEntity, self: Inv, p: CircuitPos, facing: number): boolean {
    const to = addSide(p, SIDES[facing]!), target = inventoryAt(this.h, to);
    if (!target || isFull(target)) return false;
    const emptyHopper = cellId(this.h.getCell(...to)) === B.HOPPER && !this.h.entities.obtain(...to, B.HOPPER)!.slots.some(Boolean);
    for (let i = 0; i < self.size; i++) {
      const s = self.get(i);
      if (!s || insertStack(target, { ...s, count: 1 }, oppositeFace(facing)) > 0) continue;
      takeOne(self, i);
      if (emptyHopper) (this.h.entities.obtain(...to, B.HOPPER) as HopperEntity).cooldown = MACHINE.HOPPER_MOVE_TICKS;
      this.h.changed(target.positions);
      return true;
    }
    return false;
  }

  /** suckInItems: từ khối chứa phía trên (qua mặt dưới của nó), hoặc vật phẩm rơi ngay trên phễu. */
  private pull(e: HopperEntity, self: Inv, p: CircuitPos): boolean {
    const above = addSide(p, SIDES[UP]!), source = inventoryAt(this.h, above);
    if (source) {
      for (let i = 0; i < source.size; i++) {
        const s = source.get(i);
        if (!s || !source.canExtract(i, s, DOWN) || insertStack(self, { ...s, count: 1 }, UP) > 0) continue;
        takeOne(source, i);
        this.h.changed(source.positions);
        return true;
      }
      return false;
    }
    let moved = false;
    const list = this.h.items;
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i]!;
      if (it.x < e.x || it.x > e.x + 1 || it.z < e.z || it.z > e.z + 1 || it.y < e.y + 11 / 16 || it.y > e.y + SUCK_TOP) continue;
      if (it.stack.item === "xp_orb") continue;
      const left = insertStack(self, it.stack, UP);
      if (left === it.stack.count) continue;
      moved = true;
      if (left > 0) it.stack.count = left;
      else list.splice(i, 1);
    }
    return moved;
  }
}
