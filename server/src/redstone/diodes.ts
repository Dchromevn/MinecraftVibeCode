import {
  B, COMPARATOR_ON, COMPARATOR_SUBTRACT, REDSTONE_CIRCUIT as R, REPEATER_LOCKED, REPEATER_ON, SIDES, addSide,
  circuitId, conductsRedstone, diodeRearPower, diodeSidePower, isDiode, repeaterDelay, cellMeta, type CellReader, type CircuitPos,
} from "../../../shared/src/index.js";

export type AnalogReader = (p: CircuitPos, frameFacing?: number) => number | undefined;
type Schedule = (delay: number, priority?: number) => void;

export function advanceDiode(read: CellReader, analog: AnalogReader, p: CircuitPos, id: number, m: number, ready: boolean,
  schedule: Schedule): number {
  const direction = m & 3, rearDirection = direction ^ 2;
  const rear = addSide(p, SIDES[rearDirection]!);
  const input = diodeRearPower(read, p, rear), side = diodeSidePower(read, p, id, m);
  const front = read(...addSide(p, SIDES[direction]!));
  const feedsDiode = isDiode(circuitId(front)) && (cellMeta(front) & 3) !== direction;
  if (id === B.REPEATER) {
    if (side) return m | REPEATER_LOCKED;
    const unlocked = m & ~REPEATER_LOCKED, on = !!(m & REPEATER_ON), wanted = input > 0;
    const delay = repeaterDelay(m) * R.GAME_TICKS;
    const priority = feedsDiode ? 0 : on ? 1 : 2;
    if (!ready) {
      if (on !== wanted) schedule(delay, priority);
      return unlocked;
    }
    if (on) return wanted ? unlocked : unlocked & ~REPEATER_ON;
    // A rising transition already scheduled still fires when the input pulse was shorter than the delay.
    if (!wanted) schedule(delay, feedsDiode ? 0 : 1);
    return unlocked | REPEATER_ON;
  }
  let rearLevel = analog(rear);
  if (rearLevel === undefined && input < 15 && conductsRedstone(circuitId(read(...rear)))) {
    rearLevel = analog(addSide(rear, SIDES[rearDirection]!), rearDirection);
  }
  rearLevel ??= input;
  const subtract = !!(m & COMPARATOR_SUBTRACT);
  const level = subtract ? Math.max(0, rearLevel - side) : rearLevel >= side ? rearLevel : 0;
  const powered = rearLevel > 0 && (rearLevel > side || rearLevel === side && !subtract);
  const next = (m & 7) | (powered ? COMPARATOR_ON : 0) | (level << 4);
  if (!ready && next !== m) schedule(R.GAME_TICKS, feedsDiode ? 0 : 2);
  return ready ? next : m;
}
