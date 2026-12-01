import { B, CRYSTAL, END, RESUMMON as R, paintPodium, paintSpike, type EndSpike } from "../../../shared/src/index.js";
import type { Mob } from "../mobs/mob.js";
import type { FightDeps } from "./endFight.js";

export class Resummon {
  elapsed = -1;
  private beam = 0;
  private readonly edges: { x: number; z: number }[];

  constructor(private readonly d: FightDeps, private readonly y: number, private readonly spikes: EndSpike[],
    private readonly put: (x: number, y: number, z: number, id: number, meta?: number) => void) {
    this.edges = [{ x: R.EDGE, z: 0 }, { x: -R.EDGE, z: 0 }, { x: 0, z: R.EDGE }, { x: 0, z: -R.EDGE }];
  }

  private onEdge(c: Mob, x: number, z: number): boolean {
    return c.def.key === "end_crystal" && !c.dead && Math.floor(c.x) === x && Math.floor(c.z) === z && Math.floor(c.y) === this.y + 1;
  }

  crystalBeam(c: Mob): number {
    if (this.elapsed < 0) return 0;
    if (this.edges.some(e => this.onEdge(c, e.x, e.z))) return this.beam;
    const rebuilt = Math.floor((this.elapsed - R.PREPARE) / R.PER_SPIKE);
    return this.spikes.some((s, i) => i < rebuilt && Math.floor(c.x) === s.x && Math.floor(c.z) === s.z && Math.floor(c.y) === s.top + 1 && c.variant === 1)
      ? R.SKY_BEAM : 0;
  }

  /** Hủy ngay khi một tinh thể nghi thức bị đánh; hết 4 tinh thể mới bắt đầu được lần khác. */
  cancel(): void {
    this.elapsed = -1;
    this.beam = 0;
    paintPodium(this.y, this.put, true);
  }

  /** true đúng tick hoàn tất. Khi vùng bệ chưa tải (kể cả vừa đọc save), chờ sinh vật được nạp. */
  tick(): boolean {
    if (this.edges.some(e => !this.d.w.world.isLoaded(e.x, e.z))) return false;
    const mobs = this.d.mobs();
    const crystals: Mob[] = [];
    for (const e of this.edges) {
      const c = mobs.list.find(m => this.onEdge(m, e.x, e.z));
      if (!c) { if (this.elapsed >= 0) this.cancel(); return false; }
      crystals.push(c);
    }
    if (this.elapsed < 0) {
      paintPodium(this.y, this.put, false);
      if (this.d.w.getCell(0, this.y + END.PODIUM.PILLAR, 0) === B.DRAGON_EGG) this.put(0, this.y + END.PODIUM.PILLAR, 0, B.AIR);
      this.elapsed = 0;
    }
    const i = Math.floor((this.elapsed - R.PREPARE) / R.PER_SPIKE);
    const spike = this.spikes[i];
    this.beam = spike ? R.SPIKE_BEAM + i : R.SKY_BEAM;
    if (spike && (this.elapsed - R.PREPARE + 1) % R.PER_SPIKE === 0) this.rebuild(spike);
    if (++this.elapsed < R.TOTAL) return false;
    this.elapsed = -1;
    for (const c of crystals) mobs.remove(c);
    for (const c of crystals) this.d.blast(c.x, c.y, c.z, CRYSTAL.POWER);
    return true;
  }

  destroyed(c: Mob): void {
    if (this.elapsed >= 0 && this.edges.some(e => this.onEdge(c, e.x, e.z))) this.cancel();
  }

  private rebuild(s: EndSpike): void {
    const mobs = this.d.mobs(), r = R.CLEAR;
    // Tải lại cả tinh thể đã cất trước khi thay cột; không để hai tinh thể chồng nhau sau khi người chơi quay lại.
    this.d.w.cellLoading(s.x, s.top, s.z);
    for (const c of [...mobs.list]) if (c.def.key === "end_crystal" && Math.floor(c.x) === s.x && Math.floor(c.z) === s.z && Math.floor(c.y) === s.top + 1) mobs.remove(c);
    for (let x = s.x - r; x <= s.x + r; x++) for (let z = s.z - r; z <= s.z + r; z++)
      for (let y = s.top - r; y <= s.top + r; y++) this.put(x, y, z, B.AIR);
    this.d.blast(s.x + 0.5, s.top + 1, s.z + 0.5, R.BLAST);
    paintSpike(s, this.put, false);
    mobs.spawn("end_crystal", s.x + 0.5, s.top + 1, s.z + 0.5, { variant: 1 }).persistent = true;
  }
}
