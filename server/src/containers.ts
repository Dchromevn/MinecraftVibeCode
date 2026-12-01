// Rương / lò đang mở trên server. Nhiều người mở cùng một rương thì dùng chung một mảng ô
// (rương đôi: mảng 54 ô ghép, tách lại về hai nửa khi người cuối cùng đóng); mọi thay đổi gửi
// lại cho tất cả người đang mở.
import {
  B, isShellBox, isShellBoxItem, BREWING_RULES, FURNACE_RULES, MACHINE, NET, chestHalf, chestPartner, chestRules, chestTrapped, joinChest, splitChest,
  type BlockEntities, type BrewEntity, type ChestEntity, type CircuitPos, type FurnaceEntity, type Slot,
} from "../../shared/src/index.js";
import type { ServerPlayer } from "./player.js";
import type { ServerWorld } from "./serverWorld.js";

export interface ContainerSession {
  key: string;
  kind: "chest" | "furnace" | "enchant" | "anvil" | "grindstone" | "smithing" | "brewing";
  slots: Slot[];
  positions: { x: number; y: number; z: number }[];
  viewers: Set<ServerPlayer>;
  furnace?: FurnaceEntity;
  brew?: BrewEntity; // (11p) giá ủ
  finish: () => void; // người cuối cùng đóng
  /** (12d) Phễu / máy phân phát / máy thả: không phát rung động mở / đóng. */
  quiet?: boolean;
  /** (7d) Rương trên lưng thú: vị trí hiện tại của thú (đi xa thì đóng). */
  follow?: () => { x: number; y: number; z: number } | null;
}

const keyOf = (x: number, y: number, z: number): string => `${x},${y},${z}`;

export class Containers {
  private readonly sessions = new Map<string, ContainerSession>();
  onVibration: (p: ServerPlayer, at: { x: number; y: number; z: number }, opened: boolean) => void = () => undefined;
  onContentsChanged: (p: CircuitPos) => void = () => undefined;

  constructor(private readonly w: ServerWorld, private readonly entities: BlockEntities) {}

  /** Mở rương / lò ở ô (x, y, z) cho người chơi p. */
  open(p: ServerPlayer, x: number, y: number, z: number): void {
    this.close(p);
    const cell = this.w.getCell(x, y, z), id = cell & 0xffff;
    let s: ContainerSession | undefined;
    if (id === B.ENDER_CHEST) {
      s = { key: `${keyOf(x, y, z)}:ender:${p.id}`, kind: "chest", slots: p.enderChest, positions: [{ x, y, z }], viewers: new Set(), finish: () => undefined };
    } else if (isShellBox(id)) {
      const k = keyOf(x, y, z);
      s = this.sessions.get(k);
      if (!s) {
        const e = this.entities.obtain(x, y, z, id) as ChestEntity;
        s = { key: k, kind: "chest", slots: e.slots, positions: [{ x, y, z }], viewers: new Set(), finish: () => undefined };
      }
    } else if (id === B.FURNACE) {
      const k = keyOf(x, y, z);
      s = this.sessions.get(k);
      if (!s) {
        const e = this.entities.obtain(x, y, z, B.FURNACE) as FurnaceEntity;
        s = { key: k, kind: "furnace", slots: e.slots, positions: [{ x, y, z }], viewers: new Set(), furnace: e, finish: () => undefined };
      }
    } else if (id === B.BREWING_STAND) { // (11p)
      const k = keyOf(x, y, z);
      s = this.sessions.get(k);
      if (!s) {
        const e = this.entities.obtain(x, y, z, B.BREWING_STAND) as BrewEntity;
        s = { key: k, kind: "brewing", slots: e.slots, positions: [{ x, y, z }], viewers: new Set(), brew: e, finish: () => undefined };
      }
    } else if (id === B.HOPPER || id === B.DISPENSER || id === B.DROPPER) { // (12d)
      const k = keyOf(x, y, z);
      s = this.sessions.get(k);
      if (!s) s = { key: k, kind: "chest", slots: this.entities.obtain(x, y, z, id)!.slots, positions: [{ x, y, z }], viewers: new Set(), finish: () => undefined, quiet: true };
    } else if (id === B.CHEST) {
      const part = chestPartner(cell, x, y, z);
      const double = part && (this.w.getCell(part.x, part.y, part.z) & 0xffff) === B.CHEST ? part : null;
      // khóa phiên theo nửa A (để hai người bấm hai nửa khác nhau vẫn dùng chung)
      const a = double && chestHalf(cell >> 16) !== 1 ? double : { x, y, z };
      const k = keyOf(a.x, a.y, a.z);
      s = this.sessions.get(k);
      if (!s) {
        const e = this.entities.obtain(x, y, z, B.CHEST) as ChestEntity;
        if (double) {
          const pe = this.entities.obtain(double.x, double.y, double.z, B.CHEST) as ChestEntity;
          const [ea, eb] = chestHalf(cell >> 16) === 1 ? [e, pe] : [pe, e];
          const all = joinChest(ea.slots, eb.slots);
          s = { key: k, kind: "chest", slots: all, positions: [{ x, y, z }, double], viewers: new Set(), finish: () => splitChest(all, ea.slots, eb.slots) };
        } else s = { key: k, kind: "chest", slots: e.slots, positions: [{ x, y, z }], viewers: new Set(), finish: () => undefined };
      }
    } else return;
    this.sessions.set(s.key, s);
    s.viewers.add(p);
    p.container = s;
    p.inv.ext = s.slots;
    p.inv.extRules = s.kind === "furnace" ? FURNACE_RULES : s.kind === "brewing" ? BREWING_RULES : chestRules(s.slots.length);
    if (isShellBox(id)) {
      const rules = chestRules(s.slots.length);
      p.inv.extRules = { accepts: (i, st) => !isShellBoxItem(st.item) && rules.accepts(i, st), quickTargets: st => isShellBoxItem(st.item) ? [] : rules.quickTargets(st) };
    }
    p.invDirty = true;
    const named = id === B.ENDER_CHEST || isShellBox(id) || id === B.HOPPER || id === B.DISPENSER || id === B.DROPPER || id === B.CHEST && chestTrapped(cell >> 16);
    p.send({ t: "open", kind: s.kind, size: s.slots.length, ...(named ? { block: id } : {}) });
    if (s.furnace || s.brew) this.sendFurnace(s);
    if (s.kind === "chest" && !s.quiet) this.onVibration(p, { x, y, z }, true);
    this.trap(s);
  }

  /** (7d) Mở rương trên lưng thú (lừa, la, lạc đà) cho p; key riêng theo con thú. */
  openMob(p: ServerPlayer, key: string, slots: Slot[], where: () => { x: number; y: number; z: number } | null): void {
    this.close(p);
    let s = this.sessions.get(key);
    if (!s) s = { key, kind: "chest", slots, positions: [], viewers: new Set(), finish: () => undefined, follow: where };
    this.sessions.set(key, s);
    s.viewers.add(p);
    p.container = s;
    p.inv.ext = s.slots;
    p.inv.extRules = chestRules(s.slots.length);
    p.invDirty = true;
    p.send({ t: "open", kind: "chest", size: s.slots.length });
  }

  /** (8b2) Gắn phiên dựng sẵn (bàn phù phép) cho p. */
  adopt(p: ServerPlayer, s: ContainerSession, rules: NonNullable<ServerPlayer["inv"]["extRules"]>): void {
    this.sessions.set(s.key, s);
    p.container = s;
    p.inv.ext = s.slots;
    p.inv.extRules = rules;
    p.invDirty = true;
  }

  /** p đóng giao diện (hoặc rời game / chết). */
  close(p: ServerPlayer): void {
    const s = p.container;
    if (!s) return;
    p.container = null;
    p.inv.ext = [];
    p.inv.extRules = null;
    p.invDirty = true;
    s.viewers.delete(p);
    if (s.viewers.size === 0) {
      s.finish();
      this.sessions.delete(s.key);
    }
    this.trap(s);
    const at = s.positions[0];
    if (at && !p.dead && s.kind === "chest" && !s.quiet) this.onVibration(p, at, false);
  }

  /** Rương / lò ở ô này sắp bị phá: đóng giao diện của mọi người đang mở (gộp đồ về chỗ cũ trước). */
  closeAt(x: number, y: number, z: number): void {
    for (const s of [...this.sessions.values()])
      if (s.positions.some((q) => q.x === x && q.y === y && q.z === z))
        for (const v of [...s.viewers]) {
          this.close(v);
          v.send({ t: "close" });
        }
  }

  /** Túi đồ của p vừa đổi: người khác đang mở cùng rương / lò cũng cần trạng thái mới. */
  changed(p: ServerPlayer): void {
    const s = p.container;
    if (!s) return;
    for (const v of s.viewers) v.invDirty = true;
    if (s.kind === "chest" || s.kind === "furnace" || s.kind === "brewing")
      for (const { x, y, z } of s.positions) this.onContentsChanged([x, y, z]);
  }

  /** (12d) Rương bẫy: ghi số người đang mở (mức điện phát ra) vào bit cao của dữ liệu phụ ở mọi nửa của phiên. */
  private trap(s: ContainerSession): void {
    const n = Math.min(MACHINE.VIEWERS_MAX, s.viewers.size);
    for (const { x, y, z } of s.positions) {
      const cell = this.w.getCell(x, y, z), m = (cell >> 16) & 255;
      if ((cell & 0xffff) !== B.CHEST || !chestTrapped(m) || m >> MACHINE.VIEWERS_SHIFT === n) continue;
      this.w.setCell(x, y, z, B.CHEST, (m & 31) | (n << MACHINE.VIEWERS_SHIFT));
    }
  }

  /** (12d) Mảng ô của phiên đang mở có chứa vị trí p (rương đôi: 54 ô ghép). */
  openSlots(p: CircuitPos): Slot[] | undefined {
    for (const s of this.sessions.values()) if (s.positions.some(q => q.x === p[0] && q.y === p[1] && q.z === p[2])) return s.slots;
    return undefined;
  }

  /** (12d) Máy vừa đổi ô đồ ở các vị trí: người đang mở nhận trạng thái mới, bộ so sánh đọc lại. */
  touched(positions: readonly CircuitPos[]): void {
    for (const s of this.sessions.values())
      if (s.positions.some(q => positions.some(p => q.x === p[0] && q.y === p[1] && q.z === p[2]))) for (const v of s.viewers) v.invDirty = true;
    for (const p of positions) this.onContentsChanged(p);
  }

  chestSignalSlots(p: CircuitPos, partner: CircuitPos | undefined, meta: number): readonly Slot[] | undefined {
    const key = keyOf(...(partner && chestHalf(meta) !== 1 ? partner : p));
    const s = this.sessions.get(key);
    return s?.kind === "chest" && s.positions.length === (partner ? 2 : 1) ? s.slots : undefined;
  }

  /** Mỗi tick: đóng khi đi quá xa; định kỳ gửi tiến độ lò. */
  tick(tickNo: number): void {
    for (const s of [...this.sessions.values()]) {
      for (const v of [...s.viewers]) {
        const at = s.follow?.();
        const far = s.follow ? !at || v.distTo(at.x, at.y, at.z) > NET.CONTAINER_RANGE : s.positions.every((q) => v.distTo(q.x, q.y, q.z) > NET.CONTAINER_RANGE);
        if (far || v.dead) {
          this.close(v);
          v.send({ t: "close" });
        }
      }
      if ((s.furnace || s.brew) && tickNo % NET.FURNACE_SYNC_TICKS === 0 && this.sessions.has(s.key)) {
        this.sendFurnace(s);
        for (const v of s.viewers) v.invDirty = true;
      }
    }
  }

  /** Tiến độ lò nung / giá ủ (11p) cho người đang mở. */
  private sendFurnace(s: ContainerSession): void {
    const f = s.furnace, b = s.brew;
    for (const v of s.viewers)
      if (f) v.send({ t: "furnace", burnLeft: f.burnLeft, burnMax: f.burnMax, cook: f.cook });
      else if (b) v.send({ t: "brewing", fuel: b.fuel, brew: b.brew });
  }
}
