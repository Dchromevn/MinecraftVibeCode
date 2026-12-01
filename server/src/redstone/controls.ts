import {
  B, NET, PLAYER, REDSTONE_CIRCUIT as R, SWITCHES, cellMeta, circuitId, circuitKey, isButton, isPlate, platePower, switchFace, switchMeta, switchOn,
  weightedPlate, type BlockAccess, type ChunkData, type CircuitPos,
} from "../../../shared/src/index.js";

interface Body { x: number; y: number; z: number; width?: number }
interface Plate extends Body { id: number; count: number }

/** Nút, cần gạt và tấm áp lực ghi tín hiệu vào meta. Việc truyền do RedstoneEngine xử lý. */
export class RedstoneControls {
  private readonly buttons = new Map<string, { p: CircuitPos; until: number; id: number }>();
  private readonly plates = new Map<string, { p: CircuitPos; until: number; id: number }>();
  private now = 0;
  onPlate: (x: number, y: number, z: number) => void = () => undefined;
  constructor(private readonly world: BlockAccess) {}

  tick(): void { this.now++; }

  releaseOnLoad(cx: number, cz: number, c: ChunkData): void {
    for (let i = 0; i < c.data.length; i++) {
      const id = c.data[i]!, m = c.meta[i]!;
      if (!(isButton(id) && switchOn(m) || isPlate(id) && platePower(id, m))) continue;
      const p: CircuitPos = [cx * 16 + (i & 15), i >> 8, cz * 16 + ((i >> 4) & 15)];
      const key = circuitKey(p);
      if (this.buttons.has(key) || this.plates.has(key)) continue;
      this.world.setCell(...p, id, isButton(id) ? switchMeta(switchFace(m), false) : 0);
    }
  }

  press(p: CircuitPos): void {
    const c = this.world.getCell(...p), id = circuitId(c), m = cellMeta(c);
    if (isButton(id)) {
      if (switchOn(m)) return;
      const time = id === B.STONE_BUTTON ? SWITCHES.STONE_BUTTON_S : SWITCHES.WOOD_BUTTON_S;
      this.buttons.set(circuitKey(p), { p, id, until: this.now + Math.round(time * NET.SERVER_TICK_RATE) });
      this.world.setCell(...p, id, switchMeta(switchFace(m), true));
    } else if (id === B.LEVER) this.world.setCell(...p, id, switchMeta(switchFace(m), !switchOn(m)));
  }

  private arrows(stuck: readonly CircuitPos[]): void {
    const held = new Set<string>();
    for (const p of stuck) {
      const c = this.world.getCell(...p);
      if (circuitId(c) !== B.OAK_BUTTON) continue;
      const key = circuitKey(p);
      held.add(key);
      if (!this.buttons.has(key)) this.buttons.set(key, { p, id: B.OAK_BUTTON, until: this.now });
      if (!switchOn(cellMeta(c))) this.world.setCell(...p, B.OAK_BUTTON, switchMeta(switchFace(cellMeta(c)), true));
    }
    for (const [key, { p, until, id }] of this.buttons) {
      const c = this.world.getCell(...p);
      if (circuitId(c) !== id) { this.buttons.delete(key); continue; }
      if (until > this.now || held.has(key)) continue;
      this.buttons.delete(key);
      if (switchOn(cellMeta(c))) this.world.setCell(...p, id, switchMeta(switchFace(cellMeta(c)), false));
    }
  }

  step(players: readonly Body[], items: readonly Body[], mobs: readonly Body[] = [], projectiles: readonly Body[] = [], stuck: readonly CircuitPos[] = []): void {
    this.arrows(stuck);
    const pressed = new Map<string, Plate>();
    const scan = (b: Body, half: number, living: boolean): void => {
      const y = Math.floor(b.y);
      if (b.y - y >= SWITCHES.PLATE_TRIGGER_H) return;
      for (let x = Math.floor(b.x - half); x <= Math.floor(b.x + half); x++)
        for (let z = Math.floor(b.z - half); z <= Math.floor(b.z + half); z++) {
          const id = circuitId(this.world.getCell(x, y, z));
          if (!isPlate(id) || !living && id === B.STONE_PRESSURE_PLATE) continue;
          if (b.x + half <= x + 1 / 16 || b.x - half >= x + 15 / 16 || b.z + half <= z + 1 / 16 || b.z - half >= z + 15 / 16) continue;
          const key = circuitKey([x, y, z]), prior = pressed.get(key);
          if (prior) prior.count++;
          else pressed.set(key, { x, y, z, id, count: 1 });
        }
    };
    for (const b of players) scan(b, PLAYER.WIDTH / 2, true);
    for (const b of mobs) scan(b, (b.width ?? PLAYER.WIDTH) / 2, true);
    for (const b of items) scan(b, 0.125, false);
    for (const b of projectiles) scan(b, 0.125, false);
    for (const [key, { x, y, z, id, count }] of pressed) {
      const p: CircuitPos = [x, y, z];
      const until = this.now + (weightedPlate(id) ? R.WEIGHTED_PLATE_REFRESH : Math.round(SWITCHES.PLATE_RELEASE_S * NET.SERVER_TICK_RATE));
      this.plates.set(key, { p, until, id });
      const level = Math.min(R.MAX_POWER, id === B.IRON_PRESSURE_PLATE ? Math.ceil(count / R.HEAVY_PLATE_WEIGHT) : count);
      const desired = weightedPlate(id) ? level : switchMeta(0, true);
      const old = cellMeta(this.world.getCell(...p));
      if (old !== desired) {
        this.world.setCell(...p, id, desired);
        if (!platePower(id, old)) this.onPlate(...p);
      }
    }
    for (const [key, { p, id, until }] of this.plates) {
      const c = this.world.getCell(...p);
      if (circuitId(c) !== id) { this.plates.delete(key); continue; }
      if (until > this.now) continue;
      this.plates.delete(key);
      this.world.setCell(...p, id, 0);
    }
  }
}
