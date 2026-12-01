import { B, DROPPED, MOB_AI, PISTON, chestPartner, circuitId, conductsRedstone, playerBox, settle, type CircuitPos } from "../../../shared/src/index.js";
import type { Realm } from "../realm.js";
import type { ServerPlayer } from "../player.js";
import { readAnalogSignal } from "./analog.js";
import { pistonPusher } from "./pistonBodies.js";

export function connectRedstone(r: Realm, players: () => ServerPlayer[]): void {
  const { w, ticker } = r, { redstone } = ticker;
  const load = w.onChunkLoad, unload = w.onChunkUnload, change = w.onCellChanged;
  w.onChunkLoad = (cx, cz) => {
    load(cx, cz);
    const chunk = w.world.getChunk(cx, cz);
    if (chunk) redstone.load(cx, cz, chunk);
  };
  w.onChunkUnload = (cx, cz) => { unload(cx, cz); redstone.unload(cx, cz); };
  w.onCellChanged = (x, y, z, a, b) => {
    change(x, y, z, a, b);
    redstone.changed([x, y, z], a, b);
    if (circuitId(a) === B.COMPOSTER || circuitId(b) === B.COMPOSTER) ticker.composting.changed([x, y, z], b);
    if (conductsRedstone(circuitId(a)) !== conductsRedstone(circuitId(b))) {
      const chest = w.getCell(x, y - 1, z);
      const partner = circuitId(chest) === B.CHEST ? chestPartner(chest, x, y - 1, z) : null;
      if (partner) redstone.analogChanged([partner.x, partner.y, partner.z]);
    }
  };
  redstone.readAnalog = readAnalogSignal(w, r.entities, r.containers);
  r.containers.onContentsChanged = p => redstone.analogChanged(p);
  redstone.pistons.onMotion = (motion, changed, drops) => {
    const turns = changed.map(([x, y, z]) => ({ x, y, z }));
    const push = pistonPusher(ticker.acc.getCell, motion);
    for (const p of players()) if (!p.dead && !p.flying && push(p.state, playerBox(p.state))) {
      p.state.fallDist = 0;
      r.movement.pushed(p);
    }
    for (const mob of r.life.mobs.list) if (!mob.dead && mob.def.key !== "ender_dragon")
      push(mob.body, bodyBox(mob.body, mob.width, mob.height));
    for (const item of r.items.list) push(item, bodyBox(item, DROPPED.SIZE, DROPPED.SIZE));
    ticker.spawnDrops([...drops, ...settle(ticker.acc, turns, ticker.startFalling)], null);
    const [x, y, z, cell] = motion.base;
    r.sculk.block({ x, y, z }, motion.extending ? PISTON.VIBRATION_EXTEND : PISTON.VIBRATION_RETRACT, undefined, circuitId(cell));
    r.pistonMotions.push(motion);
  };
  redstone.prime = (x, y, z) => r.explosions.prime(x, y, z);
  redstone.smoke = (x, y, z) => {
    for (const p of players()) if (Math.hypot(p.x - x, p.y - y, p.z - z) <= MOB_AI.VIEW)
      p.send({ t: "fx", kind: "smoke", x: x + 0.5, y: y + 0.45, z: z + 0.5 });
  };
}

function bodyBox(body: { x: number; y: number; z: number }, width: number, height: number): number[] {
  const { x, y, z } = body, half = width / 2;
  return [x - half, y, z - half, x + half, y + height, z + half];
}

export function tickRedstone(r: Realm, players: readonly ServerPlayer[]): void {
  const arrows = r.archery.list, buttons: CircuitPos[] = [];
  for (const a of arrows) if (a.stuckButton) buttons.push(a.stuckButton);
  r.ticker.stepPlates(players.filter(p => !p.dead && !p.flying), r.items.list, r.life.mobs.list.filter(m => !m.dead), arrows, buttons);
  r.ticker.redstone.tick();
  r.machines.hoppers.tick(); // (12d)
}
