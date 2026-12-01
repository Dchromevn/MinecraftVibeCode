import { B, DEEP_DARK as D, SCULK, SCULK_FACES, cellId, isFullSolid, randInt, type Rng } from "../../../shared/src/index.js";
import type { ServerWorld } from "../serverWorld.js";
import { center, distance, tuple, type SculkBlock, type SculkIndex, type SculkPoint } from "./sculkIndex.js";
import type { SculkFx } from "./vibrations.js";

const REPLACE = new Set<number>([
  B.STONE, B.DEEPSLATE, B.DIRT, B.GRASS, B.SAND, B.GRAVEL, B.BASALT, B.BLACKSTONE,
  B.NETHERRACK, B.SOUL_SAND, B.SOUL_SOIL, B.SANDSTONE,
]);

interface Charge { pos: SculkPoint; origin: SculkPoint; xp: number; left: number }
const plus = (p: SculkPoint, [dx, dy, dz]: readonly number[]): SculkPoint => ({ x: p.x + dx!, y: p.y + dy!, z: p.z + dz! });

export class Catalysts {
  private readonly charges: Charge[] = [];
  private readonly blooming = new Map<string, { block: SculkBlock; until: number }>();
  private tickNo = 0;

  constructor(private readonly w: ServerWorld, private readonly index: SculkIndex, private readonly rng: Rng,
    private readonly fx: (p: SculkPoint, msg: SculkFx) => void) {}

  private get(p: SculkPoint): number { return cellId(this.w.getCell(...tuple(p))); }
  private set(p: SculkPoint, id: number, meta = 0): void { this.w.setCell(...tuple(p), id, meta); }

  absorb(p: SculkPoint, xp: number): boolean {
    if (xp <= 0) return false;
    const ground = { x: Math.floor(p.x), y: Math.floor(p.y - 0.01), z: Math.floor(p.z) };
    if (!isFullSolid(this.get(ground))) return false;
    let closest: SculkBlock | undefined, best = SCULK.CATALYST_RADIUS;
    for (const block of this.index.near(p, SCULK.CATALYST_RADIUS, B.SCULK_CATALYST)) {
      const d = distance(p, center(block));
      if (p.y >= block.y && d <= best) { closest = block; best = d; }
    }
    if (!closest) return false;
    this.set(closest, B.SCULK_CATALYST, D.BLOOM);
    this.blooming.set(closest.key, { block: closest, until: this.tickNo + SCULK.BLOOM_TICKS });
    this.charges.push({ pos: ground, origin: ground, xp, left: SCULK.SPREAD_MAX_STEPS });
    const at = center(closest);
    this.fx(at, { t: "sculkFx", kind: "catalyst", at: tuple(at), ticks: SCULK.BLOOM_TICKS });
    return true;
  }

  private arrived(c: Charge): void {
    if (REPLACE.has(this.get(c.pos))) {
      this.set(c.pos, B.SCULK);
      this.veins(c.pos);
      this.grow(c.pos, c.origin);
      c.xp--;
    }
    const next = SCULK_FACES.map(d => plus(c.pos, d)).filter(p => Math.abs(p.x - c.origin.x) <= SCULK.CATALYST_RADIUS &&
      Math.abs(p.z - c.origin.z) <= SCULK.CATALYST_RADIUS && (REPLACE.has(this.get(p)) || this.get(p) === B.SCULK));
    const unconverted = next.filter(p => REPLACE.has(this.get(p)));
    const exposed = unconverted.filter(p => {
      const cap = this.get({ ...p, y: p.y + 1 });
      return cap === B.AIR || cap === B.SCULK_VEIN;
    });
    const options = exposed.length ? exposed : unconverted.length ? unconverted : next;
    if (!options.length) { c.left = 0; return; }
    c.pos = options[randInt(this.rng, 0, options.length - 1)]!;
    c.left--;
  }

  private veins(p: SculkPoint): void {
    for (const d of SCULK_FACES) {
      const q = plus(p, d), cell = this.w.getCell(...tuple(q)), id = cellId(cell);
      if (id !== B.AIR && id !== B.SCULK_VEIN) continue;
      let mask = cell >> 16;
      SCULK_FACES.forEach((side, i) => { if (isFullSolid(this.get(plus(q, side)))) mask |= 1 << i; });
      if (mask) this.set(q, B.SCULK_VEIN, mask);
    }
  }

  private grow(p: SculkPoint, origin: SculkPoint): void {
    const a = { ...p, y: p.y + 1 };
    if (Math.abs(a.x - origin.x) > SCULK.GROW_XZ || Math.abs(a.z - origin.z) > SCULK.GROW_XZ ||
      Math.abs(a.y - (origin.y + 1)) > SCULK.GROW_Y) return;
    const r = this.rng();
    if (r >= SCULK.GROW_SENSOR + SCULK.GROW_SHRIEKER) return;
    const id = this.get(a);
    if ((id !== B.AIR && id !== B.SCULK_VEIN) || this.get({ ...a, y: a.y + 1 }) !== B.AIR) return;
    let n = 0;
    const mid = center({ ...origin, y: origin.y + 1 });
    for (const b of this.index.near(mid, Math.hypot(SCULK.GROW_XZ, SCULK.GROW_Y, SCULK.GROW_XZ))) {
      if (b.id === B.SCULK_CATALYST || Math.abs(b.x - origin.x) > SCULK.GROW_XZ || Math.abs(b.z - origin.z) > SCULK.GROW_XZ ||
        Math.abs(b.y - (origin.y + 1)) > SCULK.GROW_Y) continue;
      if (++n >= SCULK.GROW_MAX) return;
    }
    this.set(a, r < SCULK.GROW_SHRIEKER ? B.SCULK_SHRIEKER : B.SCULK_SENSOR);
  }

  forget(key: string): void { this.blooming.delete(key); }
  unload(cx: number, cz: number): void {
    for (const [key, { block }] of this.blooming) if (block.x >> 4 === cx && block.z >> 4 === cz) this.blooming.delete(key);
  }

  tick(): void {
    this.tickNo++;
    for (const [key, { block, until }] of this.blooming) {
      if (this.tickNo < until) continue;
      this.blooming.delete(key);
      if (this.get(block) === B.SCULK_CATALYST) this.set(block, B.SCULK_CATALYST);
    }
    if (this.tickNo % SCULK.SPREAD_INTERVAL !== 0) return;
    for (let i = this.charges.length - 1; i >= 0; i--) {
      const c = this.charges[i]!;
      this.arrived(c);
      if (c.xp <= 0 || c.left <= 0) this.charges.splice(i, 1);
    }
  }
}
