// Trận đánh rồng ở Cõi Hư Không (Giai đoạn 11c1; EnderDragonFight trong client.jar). Lần đầu có người ở cõi đủ 1 giây: rồng sinh ở
// (0, 104, 0) và mỗi cột obsidian có một tinh thể (đặt khi chunk cột đã tải — thế giới đã vào Cõi Hư Không trước bản này cũng có, người
// dùng chọn). Còn người chơi, chưa hạ rồng mà không thấy rồng đâu (kể cả rồng đã cất theo chunk): sinh lại. Rồng tan: bệ cổng thoát thành
// cổng về (lòng bệ là khối cổng End), lần đầu thì có trứng rồng trên đỉnh cột giữa. Lưu trong entities.json của cõi.
import { B, DRAGON, END, EndGenerator, endSpikes, paintPodium, type EndSpike } from "../../../shared/src/index.js";
import type { Mob } from "../mobs/mob.js";
import type { Mobs } from "../mobs/mobs.js";
import type { ServerPlayer } from "../player.js";
import type { ServerWorld } from "../serverWorld.js";

import { Gateways } from "./gateways.js";
import { Resummon } from "./resummon.js";

export interface EndFightSave {
  gateways?: ReturnType<Gateways["save"]>;
  ritualTicks?: number;
  seenNatural?: number[];
  started: boolean; // rồng đầu tiên đã sinh
  killed: boolean; // rồng hiện tại đã bị hạ (11c2: gọi lại bằng 4 tinh thể)
  previouslyKilled: boolean; // đã từng hạ rồng (XP 500 thay vì 12000, không có trứng)
  pending: number[]; // chỉ số cột chưa đặt tinh thể
}

export interface FightDeps {
  w: ServerWorld; setCell(x: number, y: number, z: number, id: number, meta: number): void;
  mobs(): Mobs; players(): ServerPlayer[]; seed: number;
  spawnDragon(x: number, y: number, z: number): Mob;
  blast(x: number, y: number, z: number, power: number): void;
}

export class EndFight {
  readonly gateways: Gateways;
  readonly ritual: Resummon;
  started = false;
  killed = false;
  previouslyKilled = false;
  pending: number[] = [];
  private readonly spikes: EndSpike[];
  private readonly podiumY: number;
  private waitTicks = 0;
  private tickNo = 0;

  constructor(private readonly d: FightDeps) {
    this.spikes = endSpikes(d.seed);
    this.podiumY = new EndGenerator(d.seed).podiumLayer();
    this.gateways = new Gateways(d.w, d.players, this.put);
    this.ritual = new Resummon(d, this.podiumY, this.spikes, this.put);
  }

  /** Ô trống trên đỉnh cột đá nền giữa bệ: chỗ rồng đáp, chỗ trứng. */
  podiumTop(): { x: number; y: number; z: number } {
    return { x: 0, y: this.podiumY + END.PODIUM.PILLAR, z: 0 };
  }

  tick(): void {
    this.tickNo++;
    this.gateways.tick();
    if (this.killed && this.d.players().length && this.ritual.tick()) {
      this.killed = false;
      this.spawn();
    }
    const here = this.d.players().filter((p) => !p.dead);
    if (!this.started) {
      if (!here.length) return void (this.waitTicks = 0);
      if (++this.waitTicks < DRAGON.FIRST_DELAY_TICKS) return;
      this.started = true;
      this.pending = this.spikes.map((_, i) => i);
      this.spawn();
    } else if (!this.killed && here.length && this.tickNo % 100 === 0 && !this.hasDragon()) this.spawn();
    this.placeCrystals();
  }

  private spawn(): void {
    const S = DRAGON.SPAWN;
    this.d.spawnDragon(S.X + 0.5, S.Y, S.Z + 0.5);
  }

  /** Còn rồng (đang hoạt động hoặc đã cất theo chunk). */
  hasDragon(): boolean {
    const mobs = this.d.mobs();
    return mobs.list.some((m) => m.def.key === "ender_dragon" && !m.dead) || [...mobs.parked.values()].some((l) => l.some((s) => s.key === "ender_dragon"));
  }

  /** Tinh thể lên đỉnh cột (trên đá nền, giữa ngọn lửa) khi chunk cột đã tải. */
  private placeCrystals(): void {
    for (const i of [...this.pending]) {
      const s = this.spikes[i]!;
      if (!this.d.w.world.getChunk(s.x >> 4, s.z >> 4)) continue;
      const c = this.d.mobs().spawn("end_crystal", s.x + 0.5, s.top + 1, s.z + 0.5, { variant: 1 }); // biến thể 1: có đế đá nền
      c.persistent = true;
      this.pending.splice(this.pending.indexOf(i), 1);
    }
  }

  /** Rồng vừa tan: mở cổng thoát, trứng rồng (lần đầu). */
  dragonDied(_m: Mob): void {
    paintPodium(this.podiumY, this.put, true);
    this.gateways.open();
    const top = this.podiumTop();
    if (!this.previouslyKilled) this.put(top.x, top.y, top.z, B.DRAGON_EGG);
    this.killed = true;
    this.previouslyKilled = true;
  }

  private readonly put = (x: number, y: number, z: number, id: number, meta = 0): void => {
    if (this.d.w.cellLoading(x, y, z) !== (id | (meta << 16))) this.d.setCell(x, y, z, id, meta);
  };

  save(): EndFightSave {
    return { started: this.started, killed: this.killed, previouslyKilled: this.previouslyKilled, pending: [...this.pending], gateways: this.gateways.save(), ritualTicks: this.ritual.elapsed, seenNatural: [...this.gateways.seenNatural] };
  }

  load(s: EndFightSave | undefined): void {
    if (!s) return;
    this.gateways.load(s.gateways, s.previouslyKilled);
    for (const key of s.seenNatural ?? []) this.gateways.seenNatural.add(key);
    this.ritual.elapsed = s.ritualTicks ?? -1;
    Object.assign(this, { started: !!s.started, killed: !!s.killed, previouslyKilled: !!s.previouslyKilled, pending: [...(s.pending ?? [])] });
  }
}
