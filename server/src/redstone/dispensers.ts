// (12d) Máy phân phát / máy thả — theo DispenserBlock / DropperBlock / DispenseItemBehavior của client.jar 26.3, chỉ các món game có.
// Chọn ngẫu nhiên một ô có đồ (lấy mẫu kiểu hồ chứa như DispenserBlockEntity.getRandomSlot). Máy thả: có khối chứa phía trước thì
// chèn 1 món vào đó (đầy thì thôi), không có thì nhả món. Máy phân phát: tên / bóng tuyết / trứng / thuốc ném / cầu lửa nhỏ bay ra,
// xô nước / dung nham đổ, xô rỗng / chai múc, TNT cháy ngòi, bật lửa châm, bột xương bón, kéo xén cừu, giáp mặc cho người đứng
// trước, đá phát sáng nạp mỏ neo, hộp sò đặt xuống; món khác nhả ra như máy thả.
import {
  ARMOR_PIECES, B, BLAZE, BLOCKS, DIM, MACHINE, SIDES, addSide, cellId, cellMeta, isFullSolid, isLiquidId, isReplaceable, isShellBoxItem,
  itemDef, maxDurability, oppositeFace, parsePotionItem, stack, createItemEntity, type CircuitPos, type ItemEntity, type ItemStack, type Rng,
} from "../../../shared/src/index.js";
import type { Arrow } from "../archery.js";
import type { Mob } from "../mobs/mob.js";
import type { ServerPlayer } from "../player.js";
import { insertStack, inventoryAt, takeOne, type Inv, type InvHost } from "./inventories.js";

export interface DispenserHost extends InvHost {
  rng: Rng;
  dim: number;
  setCell(x: number, y: number, z: number, id: number, meta: number): void;
  items: ItemEntity[];
  shoot(a: Omit<Arrow, "id" | "age" | "stuck">): void;
  primeTnt(x: number, y: number, z: number): void;
  boneMeal(x: number, y: number, z: number): boolean;
  scheduleFire(x: number, y: number, z: number): void;
  players(): readonly ServerPlayer[];
  mobs(): readonly Mob[];
  /** Khối chứa vừa đặt (hộp sò giữ đồ). */
  placed(x: number, y: number, z: number, id: number, contents?: ItemStack["contents"]): void;
  changed(positions: readonly CircuitPos[]): void;
  /** Xén cừu: rơi len. */
  shear(m: Mob): boolean;
}

type Result = "used" | "fail";
const ARROWS = new Set(["arrow"]);
const SHOTS: Record<string, "snowball" | "egg"> = { snowball: "snowball", egg: "egg" };

export class Dispensers {
  constructor(private readonly h: DispenserHost) {}

  /** Lượt bắn sau 4 tick game của máy ở p (id máy phân phát / máy thả, meta hướng). */
  fire(p: CircuitPos, id: number, m: number): void {
    const inv = inventoryAt(this.h, p);
    if (!inv) return;
    let pick = -1, seen = 0;
    for (let i = 0; i < inv.size; i++) if (inv.get(i) && Math.floor(this.h.rng() * ++seen) === 0) pick = i;
    if (pick < 0) return;
    const facing = m & MACHINE.FACING, front = addSide(p, SIDES[facing]!), s = inv.get(pick)!;
    if (id === B.DROPPER) {
      const target = inventoryAt(this.h, front);
      if (target) {
        if (insertStack(target, { ...s, count: 1 }, oppositeFace(facing)) > 0) return;
        takeOne(inv, pick);
        this.h.changed([...target.positions, p]);
        return;
      }
      this.spit({ ...s, count: 1 }, p, facing);
      takeOne(inv, pick);
    } else if (this.behave(inv, pick, s, p, facing, front) === "fail") return;
    this.h.changed([p]);
  }

  private behave(inv: Inv, i: number, s: ItemStack, p: CircuitPos, facing: number, front: CircuitPos): Result {
    const [fx, fy, fz] = front, cell = this.h.getCell(fx, fy, fz), fid = cellId(Math.max(0, cell)), item = s.item;
    const potion = parsePotionItem(item);
    if (ARROWS.has(item) || SHOTS[item] || potion?.form === "splash") {
      const arrow = ARROWS.has(item), kind = arrow ? "arrow" : SHOTS[item] ?? "potion";
      this.launch(p, facing, kind === "potion" ? MACHINE.POTION_SPEED : MACHINE.SHOT_SPEED, kind === "potion" ? MACHINE.POTION_SPREAD : MACHINE.SHOT_SPREAD,
        { kind, pickup: arrow, ...(potion ? { potion: potion.def.id } : {}) });
      takeOne(inv, i);
      return "used";
    }
    if (item === "fire_charge") {
      this.launch(p, facing, BLAZE.FIREBALL_SPEED, 0, { kind: "small_fireball", noGravity: true, dmg: BLAZE.FIREBALL_DAMAGE });
      takeOne(inv, i);
      return "used";
    }
    if (item === "water_bucket" || item === "lava_bucket") {
      if (cell < 0 || !isReplaceable(fid) || isLiquidId(fid) && !(cellMeta(cell) & 15)) return "fail";
      if (!(this.h.dim === DIM.NETHER && item === "water_bucket")) this.h.setCell(fx, fy, fz, item === "water_bucket" ? B.WATER : B.LAVA, 0);
      this.replace(inv, i, stack("bucket"), p, facing);
      return "used";
    }
    if (item === "bucket" || item === "glass_bottle") {
      if (cell < 0 || !isLiquidId(fid) || (cellMeta(cell) & 15) !== 0 || item === "glass_bottle" && fid !== B.WATER) return "fail";
      if (item === "bucket") this.h.setCell(fx, fy, fz, B.AIR, 0);
      this.replace(inv, i, stack(item === "glass_bottle" ? "water_bottle" : fid === B.WATER ? "water_bucket" : "lava_bucket"), p, facing);
      return "used";
    }
    if (item === "tnt") {
      if (cell < 0 || !isReplaceable(fid)) return "fail";
      this.h.setCell(fx, fy, fz, B.TNT, 0);
      this.h.primeTnt(fx, fy, fz);
      takeOne(inv, i);
      return "used";
    }
    if (item === "flint_and_steel") {
      if (fid === B.TNT) this.h.primeTnt(fx, fy, fz);
      else if (fid === B.AIR && isFullSolid(cellId(Math.max(0, this.h.getCell(fx, fy - 1, fz))))) {
        this.h.setCell(fx, fy, fz, B.FIRE, 0);
        this.h.scheduleFire(fx, fy, fz);
      } else return "fail";
      this.wear(inv, i, s);
      return "used";
    }
    if (item === "bone_meal") {
      if (!this.h.boneMeal(fx, fy, fz)) return "fail";
      takeOne(inv, i);
      return "used";
    }
    if (item === "shears") {
      const sheep = this.h.mobs().find(m => m.def.key === "sheep" && !m.dead && inside(m, front) && this.h.shear(m));
      if (!sheep) return "fail";
      this.wear(inv, i, s);
      return "used";
    }
    if (item === "glowstone" && fid === B.RESPAWN_ANCHOR) {
      const charge = cellMeta(cell) & 7;
      if (charge >= 4) return "fail";
      this.h.setCell(fx, fy, fz, fid, charge + 1);
      takeOne(inv, i);
      return "used";
    }
    if (isShellBoxItem(item)) {
      const places = itemDef(item)?.places;
      if (places === undefined || cell < 0 || !isReplaceable(fid) || isLiquidId(fid) && !BLOCKS[fid]) return "fail";
      this.h.setCell(fx, fy, fz, places, 0);
      this.h.placed(fx, fy, fz, places, s.contents);
      takeOne(inv, i);
      return "used";
    }
    const def = itemDef(item), piece = ARMOR_PIECES.indexOf(def?.equipment ?? def?.armor?.piece ?? ("" as never));
    if (piece >= 0) { // giáp / cánh / bí ngô khắc: mặc cho người chơi đứng trước (ô giáp còn trống)
      const wearer = this.h.players().find(o => !o.dead && inside(o, front) && !o.inv.armor[piece]);
      if (wearer) {
        wearer.inv.armor[piece] = { ...s, count: 1 };
        wearer.invDirty = true;
        takeOne(inv, i);
        return "used";
      }
    }
    this.spit({ ...s, count: 1 }, p, facing);
    takeOne(inv, i);
    return "used";
  }

  /** Bắn đạn từ mặt trước (ProjectileDispenseBehavior: hướng + 0,1 lên, lệch Gauss × 0,0075 × độ lệch). */
  private launch(p: CircuitPos, facing: number, speed: number, spread: number, a: Partial<Omit<Arrow, "id" | "age" | "stuck">>): void {
    const [dx, dy, dz] = SIDES[facing]!, [x, y, z] = this.mouth(p, facing, 0.7, 0);
    const v = [dx, dy + 0.1, dz], len = Math.hypot(...v);
    const dir = v.map(c => c / len + this.gauss() * 0.0075 * spread);
    this.h.shoot({ x, y, z, vx: dir[0]! * speed, vy: dir[1]! * speed, vz: dir[2]! * speed, owner: 0, shooter: "", crit: false, mobOwner: 0,
      dmg: 0, pickup: false, kind: "arrow", ...a });
  }

  /** Nhả món (DefaultDispenseItemBehavior.spawnItem). */
  private spit(s: ItemStack, p: CircuitPos, facing: number): void {
    const [dx, , dz] = SIDES[facing]!, [x, y, z] = this.mouth(p, facing, 0.7, facing >= 4 ? 0.125 : 0.15625);
    const [lo, hi] = MACHINE.ITEM_SPEED, sp = lo + this.h.rng() * (hi - lo), jitter = () => (this.h.rng() - this.h.rng()) * 2;
    const up = facing === 5 ? -MACHINE.ITEM_LIFT : MACHINE.ITEM_LIFT;
    this.h.items.push(createItemEntity(s, x, y, z, dx * sp + jitter(), up + jitter(), dz * sp + jitter()));
  }

  private mouth(p: CircuitPos, facing: number, out: number, drop: number): [number, number, number] {
    const [dx, dy, dz] = SIDES[facing]!;
    return [p[0] + 0.5 + dx * out, p[1] + 0.5 + dy * out - drop, p[2] + 0.5 + dz * out];
  }

  /** Đổi 1 món thành món khác (xô ↔ xô đầy): chồng 1 thì đổi tại chỗ, không thì cất vào máy, đầy thì nhả ra. */
  private replace(inv: Inv, i: number, next: ItemStack, p: CircuitPos, facing: number): void {
    if (inv.get(i)!.count === 1) return void inv.set(i, next);
    takeOne(inv, i);
    if (insertStack(inv, next, 4) > 0) this.spit(next, p, facing);
  }

  private wear(inv: Inv, i: number, s: ItemStack): void {
    const damage = s.damage + 1;
    inv.set(i, damage >= maxDurability(s.item) ? null : { ...s, damage });
  }

  private gauss(): number {
    const u = Math.max(1e-9, this.h.rng()), v = this.h.rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
}

const inside = (e: { x: number; y: number; z: number }, [x, y, z]: CircuitPos): boolean =>
  e.x >= x && e.x < x + 1 && e.z >= z && e.z < z + 1 && e.y >= y - 1 && e.y < y + 1;
