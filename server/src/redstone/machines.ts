// (12d) Nối phễu, máy phân phát / máy thả và rương bẫy vào máy đá đỏ của một cõi.
import {
  ANIMALS, B, COLORS, MACHINE, chestTrapped, circuitId, dispenserInput, isDispenser, randInt, redstoneInput, stack, type CircuitPos, type Rng,
} from "../../../shared/src/index.js";
import type { Realm } from "../realm.js";
import type { ServerPlayer } from "../player.js";
import { Dispensers } from "./dispensers.js";
import { Hoppers } from "./hoppers.js";

export interface Machines { hoppers: Hoppers; dispensers: Dispensers }

export function connectMachines(r: Realm, players: () => ServerPlayer[], rng: Rng): Machines {
  const { w, ticker, containers, entities } = r, { redstone } = ticker;
  const host = {
    getCell: (x: number, y: number, z: number) => w.getCell(x, y, z),
    entities,
    openSlots: (p: CircuitPos) => containers.openSlots(p),
    changed: (positions: readonly CircuitPos[]) => containers.touched(positions),
  };
  const hoppers = new Hoppers({ ...host, loaded: (x, z) => w.world.isLoaded(x, z), items: r.items.list });
  const dispensers = new Dispensers({
    ...host, rng, dim: r.dim, items: r.items.list,
    setCell: (x, y, z, id, meta) => ticker.acc.setCell(x, y, z, id, meta),
    shoot: a => r.archery.add(a),
    primeTnt: (x, y, z) => r.explosions.prime(x, y, z),
    boneMeal: (x, y, z) => ticker.boneMeal(x, y, z),
    scheduleFire: (x, y, z) => ticker.scheduleFire(x, y, z),
    players, mobs: () => r.life.mobs.list,
    placed: (x, y, z, id, contents) => entities.placed(x, y, z, id, contents),
    shear: m => {
      if (m.sheared || m.baby) return false;
      m.sheared = true;
      r.items.pop(stack(`${COLORS[m.variant] ?? "white"}_wool`, randInt(rng, ANIMALS.SHEAR_MIN, ANIMALS.SHEAR_MAX)), Math.floor(m.x), Math.floor(m.y + 0.5), Math.floor(m.z));
      return true;
    },
  });
  const read = (x: number, y: number, z: number) => w.getCell(x, y, z);
  redstone.machine = (p, id, m, ready, schedule) => {
    if (id === B.HOPPER) { // có điện thì khóa (HopperBlock.checkPoweredState: không xét ô phía trên)
      entities.obtain(...p, id);
      const locked = redstoneInput(read, p) > 0;
      if (!!(m & MACHINE.HOPPER_LOCKED) !== locked) w.setCell(...p, id, m ^ MACHINE.HOPPER_LOCKED);
      return true;
    }
    if (!isDispenser(id)) return false;
    if (ready) { dispensers.fire(p, id, m); return true; }
    const on = dispenserInput(read, p) > 0, triggered = !!(m & MACHINE.DISPENSER_TRIGGERED);
    if (on && !triggered) {
      schedule(MACHINE.DISPENSER_DELAY);
      w.setCell(...p, id, m | MACHINE.DISPENSER_TRIGGERED);
    } else if (!on && triggered) w.setCell(...p, id, m & ~MACHINE.DISPENSER_TRIGGERED);
    return true;
  };
  const load = w.onChunkLoad;
  w.onChunkLoad = (cx, cz) => { // rương bẫy lưu lúc còn người mở: về 0 người khi nạp lại (phiên mở không lưu)
    load(cx, cz);
    const c = w.world.getChunk(cx, cz);
    if (c) for (let i = 0; i < c.data.length; i++) {
      if (c.data[i] === B.HOPPER) entities.obtain(cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15), B.HOPPER); // phễu chạy cả khi chưa ai mở
      if (c.data[i] !== B.CHEST || !chestTrapped(c.meta[i]!) || !(c.meta[i]! >> MACHINE.VIEWERS_SHIFT)) continue;
      const p: CircuitPos = [cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15)];
      if (!containers.openSlots(p) && circuitId(w.getCell(...p)) === B.CHEST) w.setCell(...p, B.CHEST, c.meta[i]! & 31);
    }
  };
  return { hoppers, dispensers };
}
