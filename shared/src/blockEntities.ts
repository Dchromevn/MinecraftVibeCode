// Dữ liệu riêng của rương và lò nung theo vị trí block (DESIGN.md 2.2, Giai đoạn 4b). Giữ trong
// bộ nhớ cả khi chunk bị gỡ; Giai đoạn 5 server lưu xuống đĩa. Rương sinh sẵn (hầm mỏ) chưa có dữ
// liệu thì lần đầu mở / phá sẽ sinh đồ theo seed + vị trí.
import { pickEnchantments, randomBookEnch } from "./enchantments.js";
import { CONTAINERS, FURNACE, INVENTORY, MINESHAFT_LOOT, type LootTable } from "./constants.js";
import { B, BLOCKS } from "./blocks.js";
import { isShellBox } from "./endCityItems.js";
import { END_CITY_LOOT } from "./endCityLoot.js";
import { potionItemKey } from "./potions.js";
import { hashInts, mulberry32, randInt } from "./rng.js";
import { itemDef, maxDurability } from "./items.js";
import type { ItemStack, Slot } from "./inventory.js";
import { fuelValue, smeltResult } from "./smelting.js";
import { newBrewEntity, stepBrewing, type BrewEntity } from "./brewing.js";
import { MACHINE } from "./redstoneConstants.js";

export interface ChestEntity {
  kind: "chest";
  x: number; y: number; z: number;
  slots: Slot[];
}

export interface FurnaceEntity {
  kind: "furnace";
  x: number; y: number; z: number;
  slots: Slot[]; // 0 nguyên liệu, 1 nhiên liệu, 2 thành phẩm
  burnLeft: number; // giây cháy còn lại
  burnMax: number;
  cook: number; // giây đã nung món hiện tại
}

/** (12d) Phễu: 5 ô, chờ chuyển (tick game). */
export interface HopperEntity {
  kind: "hopper";
  x: number; y: number; z: number;
  slots: Slot[];
  cooldown: number;
}

/** (12d) Máy phân phát / máy thả: 9 ô. */
export interface DispenserEntity {
  kind: "dispenser";
  x: number; y: number; z: number;
  slots: Slot[];
}

export type BlockEntity = ChestEntity | FurnaceEntity | BrewEntity | HopperEntity | DispenserEntity; // (11p) giá ủ thuốc; (12d)

/** Block có ô đồ riêng (phá / nổ thì rơi đồ bên trong, chuột phải thì mở). */
export const isContainerBlock = (id: number): boolean => id === B.CHEST || id === B.FURNACE || id === B.BREWING_STAND || isShellBox(id) || id === B.ENDER_CHEST || id === B.WING_DISPLAY || id === B.ITEM_FRAME ||
  id === B.HOPPER || id === B.DISPENSER || id === B.DROPPER;
const emptySlots = (n: number): Slot[] => new Array<Slot>(n).fill(null);

const maxOf = (item: string): number => itemDef(item)?.maxStack ?? INVENTORY.MAX_STACK;

/** Đồ rương sinh sẵn theo bảng (mặc định rương hầm mỏ), xác định theo seed + vị trí. */
export function mineshaftLoot(seed: number, x: number, y: number, z: number, table: LootTable = MINESHAFT_LOOT): Slot[] {
  const slots: Slot[] = new Array<Slot>(CONTAINERS.CHEST_SLOTS).fill(null);
  const rng = mulberry32(hashInts(seed, x, y, z, CONTAINERS.LOOT_SALT));
  for (const t of [table, ...(table.MORE ?? [])]) {
    const total = t.ENTRIES.reduce((n, e) => n + e.weight, 0);
    const rolls = randInt(rng, t.ROLLS_MIN, t.ROLLS_MAX);
    for (let r = 0; r < rolls; r++) {
      let pick = rng() * total;
      const e = t.ENTRIES.find((en) => (pick -= en.weight) < 0) ?? t.ENTRIES[0]!;
      if (!e.item) continue; // ô trống
      for (let remaining = randInt(rng, e.min, e.max); remaining > 0;) {
        const count = Math.min(remaining, maxOf(e.item));
        let i = randInt(rng, 0, slots.length - 1);
        for (let k = 0; k < slots.length && slots[i]; k++) i = (i + 1) % slots.length;
        if (slots[i]) break;
        const damage = e.wear ? Math.floor(maxDurability(e.item) * (e.wear[0] + rng() * (e.wear[1] - e.wear[0]))) : 0;
        const book = e.bookEnchant, power = e.enchantPower;
        const ench = book ? { [book[0]]: randInt(rng, book[1], book[2]) } : e.item === "enchanted_book" ? randomBookEnch(rng) :
          power ? pickEnchantments(rng, e.item, randInt(rng, ...power)) :
            table === END_CITY_LOOT && (itemDef(e.item)?.tool || itemDef(e.item)?.armor) ? pickEnchantments(rng, e.item, 24) : undefined;
        slots[i] = { item: e.item, count, damage, ...(ench ? { ench } : {}) };
        remaining -= count;
      }
    }
  }
  return slots;
}

export class BlockEntities {
  private readonly map = new Map<string, BlockEntity>();

  /** (7b) Bảng đồ cho rương sinh sẵn ở ô (nhà phù thủy, hầm quái); null = rương hầm mỏ. Server gắn. */
  lootAt: (x: number, y: number, z: number) => LootTable | null = () => null;

  stockedBrew: (x: number, y: number, z: number) => boolean = () => false;

  constructor(private readonly seed: number) {}

  private key(x: number, y: number, z: number): string {
    return `${x},${y},${z}`;
  }

  get(x: number, y: number, z: number): BlockEntity | undefined {
    return this.map.get(this.key(x, y, z));
  }

  /** Người chơi vừa đặt rương / lò: tạo dữ liệu trống (rương đặt tay không có đồ hầm mỏ). */
  frame(x: number, y: number, z: number, wing: ItemStack): void {
    this.map.set(this.key(x, y, z), { kind: "chest", x, y, z, slots: [wing] });
  }

  placed(x: number, y: number, z: number, id: number, contents?: Slot[]): void {
    if (isShellBox(id)) {
      this.map.set(this.key(x, y, z), { kind: "chest", x, y, z, slots: Array.from({ length: CONTAINERS.CHEST_SLOTS }, (_, i) => contents?.[i] ?? null) });
      return;
    }
    if (id === B.CHEST) this.map.set(this.key(x, y, z), { kind: "chest", x, y, z, slots: new Array<Slot>(CONTAINERS.CHEST_SLOTS).fill(null) });
    else if (id === B.FURNACE)
      this.map.set(this.key(x, y, z), { kind: "furnace", x, y, z, slots: [null, null, null], burnLeft: 0, burnMax: 0, cook: 0 });
    else if (id === B.BREWING_STAND) this.map.set(this.key(x, y, z), newBrewEntity(x, y, z));
    else if (id === B.HOPPER || id === B.DISPENSER || id === B.DROPPER) { // (12d)
      this.map.delete(this.key(x, y, z));
      this.obtain(x, y, z, id);
    }
  }

  /** (12d) Mọi phễu đã có dữ liệu (máy chạy phễu ở chunk đang tải). */
  hoppers(): HopperEntity[] {
    const out: HopperEntity[] = [];
    for (const e of this.map.values()) if (e.kind === "hopper") out.push(e);
    return out;
  }

  /** Dữ liệu của rương / lò tại ô (tạo nếu chưa có; rương sinh sẵn thì sinh đồ hầm mỏ). */
  obtain(x: number, y: number, z: number, id: number): BlockEntity | null {
    const k = this.key(x, y, z);
    let e = this.map.get(k);
    if (e) return e;
    if (id === B.CHEST) e = { kind: "chest", x, y, z, slots: mineshaftLoot(this.seed, x, y, z, this.lootAt(x, y, z) ?? undefined) };
    else if (id === B.FURNACE) e = { kind: "furnace", x, y, z, slots: [null, null, null], burnLeft: 0, burnMax: 0, cook: 0 };
    else if (isShellBox(id)) e = { kind: "chest", x, y, z, slots: new Array<Slot>(CONTAINERS.CHEST_SLOTS).fill(null) };
    else if (id === B.HOPPER) e = { kind: "hopper", x, y, z, slots: emptySlots(MACHINE.HOPPER_SLOTS), cooldown: 0 };
    else if (id === B.DISPENSER || id === B.DROPPER) e = { kind: "dispenser", x, y, z, slots: emptySlots(MACHINE.DISPENSER_SLOTS) };
    else if (id === B.BREWING_STAND) {
      e = newBrewEntity(x, y, z);
      if (this.stockedBrew(x, y, z)) for (const i of [0, 1]) e.slots[i] = { item: potionItemKey("strong_healing", "drink"), count: 1, damage: 0 };
    }
    else return null;
    this.map.set(k, e);
    return e;
  }

  /** Mọi rương / lò đã có dữ liệu (để lưu, Giai đoạn 5b). */
  all(): BlockEntity[] {
    return [...this.map.values()];
  }

  /** Nạp lại rương / lò đã lưu. */
  load(list: readonly BlockEntity[]): void {
    for (const e of list) this.map.set(this.key(e.x, e.y, e.z), e);
  }

  /** Block bị phá: lấy hết đồ bên trong ra (để rơi) và xóa dữ liệu. */
  remove(x: number, y: number, z: number, id: number): ItemStack[] {
    const e = this.obtain(x, y, z, id);
    this.map.delete(this.key(x, y, z));
    if (id === B.WING_DISPLAY) return [e?.slots[0] ?? { item: "elytra", count: 1, damage: 0 }];
    if (isShellBox(id)) return [{ item: BLOCKS[id]!.key, count: 1, damage: 0, contents: e?.slots }];
    return e ? (e.slots.filter(Boolean) as ItemStack[]) : [];
  }

  /** Chạy mọi lò nung dt giây; báo khi trạng thái cháy đổi (để đổi dữ liệu phụ / ánh sáng). */
  tickFurnaces(dt: number, onLit: (e: FurnaceEntity, lit: boolean) => void, onChange?: (e: FurnaceEntity) => void): void {
    for (const e of this.map.values()) {
      if (e.kind !== "furnace") continue;
      const was = e.burnLeft > 0;
      const changed = stepFurnace(e, dt);
      const lit = e.burnLeft > 0;
      if (lit !== was) onLit(e, lit);
      if (changed) onChange?.(e);
    }
  }

  /** (11p) Chạy mọi giá ủ dt giây; báo giá nào vừa đổi ô đồ (để gửi lại cho người đang mở). */
  tickBrewing(dt: number, onChange: (e: BrewEntity) => void): void {
    for (const e of this.map.values()) if (e.kind === "brewing" && stepBrewing(e, dt)) onChange(e);
  }
}

/** Một bước lò nung: đốt nhiên liệu khi cần, tiến độ nung, ra thành phẩm. */
export function stepFurnace(e: FurnaceEntity, dt: number): boolean {
  const [input, fuel] = e.slots;
  const out = e.slots[2];
  const res = input ? smeltResult(input.item) : null;
  const canSmelt = !!res && (!out || (out.item === res && out.count < maxOf(res)));
  let changed = false;
  if (e.burnLeft <= 0 && canSmelt && fuel && fuelValue(fuel.item) > 0) {
    e.burnMax = e.burnLeft = fuelValue(fuel.item) * FURNACE.SMELT_TIME_S;
    fuel.count--;
    if (fuel.count === 0) e.slots[1] = null;
    changed = true;
  }
  const lit = e.burnLeft > 0;
  if (lit) e.burnLeft = Math.max(0, e.burnLeft - dt);
  if (lit && canSmelt) {
    e.cook += dt;
    if (e.cook >= FURNACE.SMELT_TIME_S) {
      e.cook -= FURNACE.SMELT_TIME_S;
      input!.count--;
      if (input!.count === 0) e.slots[0] = null;
      if (out) out.count++;
      else e.slots[2] = { item: res!, count: 1, damage: 0 };
      changed = true;
    }
  } else if (!canSmelt) e.cook = 0;
  else e.cook = Math.max(0, e.cook - 2 * dt); // tắt lửa giữa chừng: tiến độ lùi dần
  return changed;
}
