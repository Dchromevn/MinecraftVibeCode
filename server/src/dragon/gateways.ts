import { B, DIM, DRAGON, EndTerrain, GATEWAY as G, PLAYER, chunkKey, dismount, gatewayRing, naturalGateway, paintGateway, type GatewayPos } from "../../../shared/src/index.js";
import { endArrival } from "../endWorld.js";
import type { ServerPlayer } from "../player.js";
import type { ServerWorld } from "../serverWorld.js";
import { aroundGate, findOuterGate, gatewayLanding } from "./gatewayLanding.js";

type Gate = { outer: GatewayPos | null };
const same = (a: GatewayPos, b: GatewayPos): boolean => a.x === b.x && a.y === b.y && a.z === b.z;

export class Gateways {
  readonly ring: GatewayPos[];
  private readonly terrain: EndTerrain;
  private readonly waiting = new Map<number, ((p: GatewayPos) => void)[]>();
  private gates: Gate[] = [];
  private legacy = false;
  private ticks = 0;
  readonly seenNatural = new Set<number>();
  private readonly pulses = new Map<string, { pos: GatewayPos; until: number; seen: Set<ServerPlayer> }>();

  chunkLoaded(cx: number, cz: number): void {
    const gate = naturalGateway(this.terrain, cx, cz), key = chunkKey(cx, cz);
    if (!gate || this.seenNatural.has(key) || this.w.getCell(gate.x, gate.y, gate.z) !== B.END_GATEWAY) return;
    this.seenNatural.add(key);
    this.flash(gate, G.CREATE_TICKS);
  }

  constructor(private readonly w: ServerWorld, private readonly players: () => ServerPlayer[],
    private readonly put: (x: number, y: number, z: number, id: number) => void) {
    this.ring = gatewayRing(w.seed);
    this.terrain = new EndTerrain(w.seed);
  }

  save(): Gate[] { return this.gates.map(g => ({ outer: g.outer && { ...g.outer } })); }

  mapGates(): GatewayPos[] {
    return this.gates.flatMap(({ outer }, i) => outer ? [this.ring[i]!, outer] : [this.ring[i]!]);
  }

  load(gates: Gate[] | undefined, killedBefore: boolean): void {
    this.gates = gates?.slice(0, G.COUNT) ?? [];
    this.legacy = killedBefore && !this.gates.length;
  }

  open(): void {
    const gate = this.ring[this.gates.length];
    if (!gate) return;
    paintGateway(gate, this.put);
    this.gates.push({ outer: null });
    this.flash(gate, G.CREATE_TICKS);
  }

  private flash(gate: GatewayPos, ticks: number): void {
    const key = [gate.x, gate.y, gate.z].join(",");
    const old = this.pulses.get(key);
    if (!old || old.until < this.ticks + ticks) this.pulses.set(key, { pos: gate, until: this.ticks + ticks, seen: new Set() });
    this.sendPulses(this.players());
  }

  private sendPulses(players: ServerPlayer[]): void {
    for (const [key, pulse] of this.pulses) {
      const ticks = pulse.until - this.ticks;
      if (ticks <= 0) { this.pulses.delete(key); continue; }
      for (const p of players) if (!pulse.seen.has(p) && Math.hypot(p.x - pulse.pos.x, p.z - pulse.pos.z) <= DRAGON.RANGE) {
        p.send({ t: "gatewayBeam", ...pulse.pos, ticks });
        pulse.seen.add(p);
      }
    }
  }

  tick(): void {
    this.ticks++;
    const players = this.players();
    this.sendPulses(players);
    if (!players.length) return;
    if (this.legacy) { this.legacy = false; this.open(); }
    if (this.ticks % G.FLASH_PERIOD === 0) {
      this.gates.forEach((g, i) => { this.flash(this.ring[i]!, G.TRAVEL_TICKS); if (g.outer) this.flash(g.outer, G.TRAVEL_TICKS); });
      for (const chunk of this.w.world.chunks.values()) {
        const g = naturalGateway(this.terrain, chunk.cx, chunk.cz);
        if (g && this.w.getCell(g.x, g.y, g.z) === B.END_GATEWAY) this.flash(g, G.TRAVEL_TICKS);
      }
    }
    for (const p of players) {
      if (p.dead || p.portalPending) continue;
      const h = PLAYER.WIDTH / 2;
      const { x: px, y: py, z: pz } = p;
      contact: for (let x = Math.floor(px - h); x <= Math.floor(px + h); x++) for (let z = Math.floor(pz - h); z <= Math.floor(pz + h); z++)
        for (let y = Math.floor(py); y < py + PLAYER.HEIGHT; y++) {
          if (this.w.getCell(x, y, z) === B.END_GATEWAY) { this.travel(p, { x, y, z }); break contact; }
        }
    }
  }

  travel(p: ServerPlayer, at: GatewayPos): void {
    if (p.dead || p.portalPending || p.dim !== DIM.END || this.w.getCell(at.x, at.y, at.z) !== B.END_GATEWAY) return;
    p.portalPending = true;
    this.flash(at, G.TRAVEL_TICKS);
    const arrive = (pos: GatewayPos): void => {
      p.portalPending = false;
      if (p.dead || p.dim !== DIM.END || !this.players().includes(p)) return;
      if (p.state.rideId) dismount(p.state, (x, y, z) => this.w.getCell(x, y, z), p.lookYaw);
      Object.assign(p.state, pos, { vx: 0, vy: 0, vz: 0, fallDist: 0, gliding: false, rocketS: 0 });
      p.stateDirty = true;
      p.send({ t: "tp", ...pos });
    };
    const through = (to: GatewayPos): void => aroundGate(this.w, to, G.LAND_RADIUS, () => {
      arrive(gatewayLanding(this.w, to)); this.flash(to, G.TRAVEL_TICKS);
    });
    const i = this.gates.findIndex((_, n) => same(this.ring[n]!, at));
    if (i >= 0) {
      const g = this.gates[i]!;
      if (g.outer) return through(g.outer);
      const waiting = this.waiting.get(i);
      if (waiting) { waiting.push(through); return; }
      this.waiting.set(i, [through]);
      findOuterGate(this.w, at, dest => {
        paintGateway(dest, this.put);
        g.outer = dest;
        this.flash(dest, G.CREATE_TICKS);
        const callbacks = this.waiting.get(i)!;
        this.waiting.delete(i);
        for (const cb of callbacks) cb(dest);
      });
      return;
    }
    const paired = this.gates.findIndex(g => g.outer && same(g.outer, at));
    if (paired >= 0) return through(this.ring[paired]!);
    const dest = endArrival();
    aroundGate(this.w, dest, G.LAND_RADIUS, () => arrive({ ...dest, y: dest.y + 1 }));
  }
}
