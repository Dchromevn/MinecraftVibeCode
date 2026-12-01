import {
  B, DEEP_DARK as D, NET, SCULK, VIBRATION, applyEffect, cellId, cellMeta, raycast, type ServerMsg, type VibrationFrequency,
} from "../../../shared/src/index.js";
import type { ServerPlayer } from "../player.js";
import type { ServerWorld } from "../serverWorld.js";
import type { WardenSound } from "../mobs/wardenAnger.js";
import { SculkIndex, center, distance, sculkKey, tuple, type SculkBlock, type SculkPoint } from "./sculkIndex.js";

export type SculkFx = Extract<ServerMsg, { t: "sculkFx" }>;
interface Signal { sensor: SculkBlock; source?: ServerPlayer; frequency: VibrationFrequency; phase: number; at: number }
interface Shriek { block: SculkBlock; natural: boolean; summon: boolean; at: number }
const TICK_S = 1 / NET.SERVER_TICK_RATE;
export const dampensVibration = (id: number): boolean => id === B.WOOL || id === B.CARPET;
const survival = (p: ServerPlayer): boolean => !p.admin && !p.dead;

export class Vibrations {
  private readonly sensors = new Map<string, Signal>();
  private readonly shrieks = new Map<string, Shriek>();
  private readonly standing = new WeakMap<ServerPlayer, string>();
  private ticks = 0;
  onSound: (sound: WardenSound, frequency: VibrationFrequency) => void = () => undefined;
  summonWarden: (where: SculkBlock) => void = () => undefined;
  wardenNear: (where: SculkPoint) => boolean = () => false;

  constructor(private readonly w: ServerWorld, private readonly index: SculkIndex,
    private readonly players: () => ServerPlayer[]) {}

  private cell(p: SculkPoint): number { return this.w.getCell(...tuple(p)); }
  private put(p: SculkPoint, id: number, m: number): void { this.w.setCell(...tuple(p), id, m); }

  visual(p: SculkPoint, msg: SculkFx): void {
    for (const player of this.players()) if (distance(p, player) <= SCULK.FX_RADIUS) player.send(msg);
  }

  blocked(a: SculkPoint, b: SculkPoint): boolean {
    const d = distance(a, b);
    if (d < 1e-6) return false;
    return !!raycast((x, y, z) => cellId(this.w.getCell(x, y, z)) === B.WOOL ? B.WOOL : B.AIR,
      ...tuple(a), b.x - a.x, b.y - a.y, b.z - a.z, d);
  }

  emit(p: SculkPoint, frequency: VibrationFrequency, source?: ServerPlayer, block?: number, hearing?: Omit<WardenSound, "at"> | false): void {
    if (source?.admin ||
      ((frequency === VIBRATION.BREAK_OR_PICKUP || frequency === VIBRATION.PLACE_OR_POUR) && block !== undefined && dampensVibration(block))) return;
    if (frequency <= VIBRATION.LAND && dampensVibration(cellId(this.w.getCell(Math.floor(p.x), Math.floor(p.y - 0.005), Math.floor(p.z))))) return;
    if (hearing !== false) this.onSound({ at: p, from: source, ...hearing }, frequency);
    if (source?.sneaking && frequency <= VIBRATION.SHOOT_OR_FINISH) return;
    for (const sensor of this.index.near(p, SCULK.LISTEN_RADIUS, B.SCULK_SENSOR)) {
      const target = center(sensor);
      if (this.sensors.has(sensor.key) || this.blocked(p, target)) continue;
      const time = Math.max(1, Math.ceil(distance(p, target)));
      this.sensors.set(sensor.key, { sensor, frequency, source, phase: 0, at: this.ticks + time });
      this.visual(target, { t: "sculkFx", kind: "vibration", from: tuple(p), to: tuple(target), ticks: time, frequency });
    }
  }

  private activateShrieker(block: SculkBlock, p: ServerPlayer): void {
    if (!survival(p) || this.shrieks.has(block.key)) return;
    const cell = this.cell(block);
    if (cellId(cell) !== B.SCULK_SHRIEKER) return;
    const natural = !!(cellMeta(cell) & D.CAN_SUMMON), pos = center(block);
    let summon = false;
    if (natural) {
      if (p.sculkCooldownS > 0 || this.wardenNear(pos)) return;
      const group = this.players().filter(o => survival(o) && (o === p || distance(o, pos) <= SCULK.WARNING_RADIUS));
      const level = Math.min(SCULK.WARNING_MAX, 1 + Math.max(p.sculkWarning, ...group.map(o => o.sculkWarning)));
      summon = level === SCULK.WARNING_MAX;
      for (const o of group) {
        if (o.sculkCooldownS > 0) continue;
        o.sculkWarning = level;
        o.sculkWarningS = SCULK.WARNING_DECAY_S;
        o.sculkCooldownS = SCULK.WARNING_COOLDOWN_S;
        o.send({ t: "sculkWarning", level });
      }
    }
    this.shrieks.set(block.key, { block, natural, summon, at: this.ticks + SCULK.SHRIEK_TICKS });
    this.put(block, B.SCULK_SHRIEKER, cellMeta(cell) | D.SHRIEKING);
    this.visual(pos, { t: "sculkFx", kind: "shriek", at: tuple(pos), ticks: SCULK.SHRIEK_TICKS });
  }

  stepOn(p: ServerPlayer): void {
    const at = { x: Math.floor(p.x), y: Math.floor(p.y - 0.05), z: Math.floor(p.z) }, key = sculkKey(at);
    if (!survival(p) || Math.abs(p.y - at.y - 0.5) > 0.09 || cellId(this.cell(at)) !== B.SCULK_SHRIEKER) {
      this.standing.delete(p);
      return;
    }
    if (key === this.standing.get(p)) return;
    this.standing.set(p, key);
    this.activateShrieker({ ...at, key, id: B.SCULK_SHRIEKER }, p);
  }

  changed(p: SculkPoint): void {
    const k = sculkKey(p);
    this.sensors.delete(k);
    const shriek = this.shrieks.get(k);
    this.shrieks.delete(k);
    if (shriek?.summon) this.endShriek(shriek);
  }

  private endShriek({ block, natural, summon }: Shriek): void {
    if (!natural) return;
    const c = center(block);
    if (summon && !this.wardenNear(c)) this.summonWarden(block);
    for (const p of this.players()) if (survival(p) && distance(p, c) <= SCULK.DARK_RADIUS) {
      applyEffect(p.state, "darkness", SCULK.DARK_S);
      p.stateDirty = true;
    }
  }

  unload(cx: number, cz: number): void {
    const belongs = (p: SculkPoint) => p.x >> 4 === cx && p.z >> 4 === cz;
    for (const [key, e] of this.sensors) if (belongs(e.sensor)) this.sensors.delete(key);
    for (const [key, e] of this.shrieks) if (belongs(e.block)) this.shrieks.delete(key);
  }

  tick(): void {
    this.ticks++;
    const players = this.players();
    for (const p of players) {
      p.sculkCooldownS = p.sculkCooldownS <= TICK_S + 1e-9 ? 0 : p.sculkCooldownS - TICK_S;
      if (p.sculkWarning > 0 && (p.sculkWarningS -= TICK_S) <= 1e-7) {
        p.sculkWarning--;
        p.sculkWarningS = p.sculkWarning ? SCULK.WARNING_DECAY_S : 0;
      }
      this.stepOn(p);
    }
    for (const [key, signal] of this.sensors) {
      const { sensor, source, phase } = signal;
      if (this.ticks < signal.at) continue;
      if (cellId(this.cell(sensor)) !== B.SCULK_SENSOR) { this.sensors.delete(key); continue; }
      if (phase === 0) {
        this.put(sensor, B.SCULK_SENSOR, D.ACTIVATED);
        signal.phase = D.ACTIVATED;
        signal.at += SCULK.SENSOR_TICKS;
        if (source && players.includes(source) && survival(source)) {
          const a = center(sensor);
          for (const block of this.index.near(a, SCULK.LISTEN_RADIUS, B.SCULK_SHRIEKER))
            if (!this.blocked(a, center(block))) this.activateShrieker(block, source);
        }
      } else if (phase === D.ACTIVATED) {
        this.put(sensor, B.SCULK_SENSOR, D.COOLDOWN);
        signal.phase = D.COOLDOWN;
        signal.at += SCULK.SENSOR_COOLDOWN;
      } else {
        this.put(sensor, B.SCULK_SENSOR, 0);
        this.sensors.delete(key);
      }
    }
    for (const [key, shriek] of this.shrieks) {
      const { block, natural } = shriek;
      if (this.ticks < shriek.at) continue;
      this.shrieks.delete(key);
      if (cellId(this.cell(block)) !== B.SCULK_SHRIEKER) continue;
      this.put(block, B.SCULK_SHRIEKER, natural ? D.CAN_SUMMON : 0);
      this.endShriek(shriek);
    }
  }
}
