import { B, DEEP_DARK as D, SCULK, VIBRATION as V, cellId, cellMeta, type Rng, type VibrationFrequency } from "../../../shared/src/index.js";
import type { Mob } from "../mobs/mob.js";
import type { WardenSound } from "../mobs/wardenAnger.js";
import type { ServerPlayer } from "../player.js";
import type { ServerWorld } from "../serverWorld.js";
import { Catalysts } from "./catalysts.js";
import { SculkIndex, center, sculkKey, tuple, type SculkPoint } from "./sculkIndex.js";
import { Vibrations } from "./vibrations.js";

interface Walker { distance: number; x: number; z: number; grounded: boolean; wet: boolean }

export class SculkSystem {
  readonly index = new SculkIndex();
  readonly vibrations: Vibrations;
  readonly catalysts: Catalysts;
  private readonly moved = new WeakMap<ServerPlayer | Mob, Walker>();
  private readonly rides = new WeakMap<ServerPlayer, number>();

  constructor(w: ServerWorld, private readonly players: () => ServerPlayer[], private readonly mobs: () => readonly Mob[], rng: Rng) {
    this.vibrations = new Vibrations(w, this.index, players);
    this.catalysts = new Catalysts(w, this.index, rng, (p, msg) => this.vibrations.visual(p, msg));
    const loaded = w.onChunkLoad;
    w.onChunkLoad = (cx, cz) => {
      const chunk = w.world.getChunk(cx, cz);
      if (chunk) for (const block of this.index.load(chunk)) {
        const state = cellMeta(w.getCell(...tuple(block)));
        const normal = block.id === B.SCULK_SHRIEKER ? state & D.CAN_SUMMON : 0;
        if (state !== normal) w.setCell(...tuple(block), block.id, normal);
      }
      loaded(cx, cz);
    };
    w.onChunkUnload = (cx, cz) => { this.index.unload(cx, cz); this.vibrations.unload(cx, cz); this.catalysts.unload(cx, cz); };
    w.onCellChanged = (x, y, z, before, after) => {
      if (cellId(before) === cellId(after)) return;
      const p = { x, y, z };
      this.index.change(p, before, after);
      this.vibrations.changed(p);
      this.catalysts.forget(sculkKey(p));
    };
  }

  emit(p: SculkPoint, f: VibrationFrequency, actor?: ServerPlayer, id?: number, hearing?: Omit<WardenSound, "at"> | false): void {
    this.vibrations.emit(p, f, actor, id, hearing);
  }
  block(p: SculkPoint, f: VibrationFrequency, actor?: ServerPlayer, id?: number): void { this.emit(center(p), f, actor, id); }

  movement(actor: ServerPlayer | Mob, grounded: boolean, wet: boolean, player?: ServerPlayer): void {
    const last = this.moved.get(actor);
    const d = last ? Math.hypot(actor.x - last.x, actor.z - last.z) : 0;
    const moved = d <= 2 && (grounded || wet) ? (last?.distance ?? 0) + d : 0;
    this.moved.set(actor, { x: actor.x, z: actor.z, distance: moved >= SCULK.STEP_DISTANCE ? 0 : moved, grounded, wet });
    if (last && !last.grounded && !last.wet && grounded && d <= 2) this.emit(actor, V.LAND, player, undefined, { from: actor });
    else if (moved >= SCULK.STEP_DISTANCE) this.emit(actor, V.STEP, player, undefined, { from: actor });
  }

  tick(): void {
    for (const p of this.players()) {
      const ride = p.state.rideId, last = this.rides.get(p) ?? 0;
      if (!p.dead && ride !== last) this.emit(p, ride ? V.MOUNT_OR_INTERACT : V.EQUIP_OR_DISMOUNT, p);
      this.rides.set(p, ride);
    }
    for (const m of this.mobs()) if (!m.dead && !m.warden) this.movement(m, m.body.onGround, m.body.inWater);
    this.vibrations.tick();
    this.catalysts.tick();
  }
}
