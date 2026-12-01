import { ARCHERY, ARROW_TICK, SHELL, WINGS, rayBox, type stepArrow } from "../../shared/src/index.js";
import type { Arrow } from "./archery.js";
import type { ServerPlayer } from "./player.js";

export function launchRocket(p: ServerPlayer, duration: number): Omit<Arrow, "id" | "age" | "stuck"> {
  return { x: p.x, y: p.y + 1, z: p.z, vx: 0, vy: WINGS.BOOST, vz: 0, noGravity: true, owner: p.id,
    shooter: p.name, crit: false, mobOwner: 0, dmg: 0, pickup: false, kind: "rocket", rocketLife: duration };
}

export function stepRocket(a: Arrow, players: ServerPlayer[]): boolean {
  a.y += a.vy * ARROW_TICK;
  if (a.age < (a.rocketLife ?? 1)) return true;
  for (const p of players) if (Math.hypot(p.x - a.x, p.z - a.z) <= ARCHERY.VIEW) {
    p.send({ t: "fx", kind: "splash", x: a.x, y: a.y, z: a.z, n: 0xf2a66f });
  }
  return false;
}

export function breakShellBolt(list: readonly Arrow[], seg: ReturnType<typeof stepArrow>, distance: number): Arrow | null {
  const r = 0.25;
  let best: Arrow | null = null;
  for (const a of list) {
    if (a.kind !== "shell_bolt" || a.age > SHELL.LIFE) continue;
    const hit = rayBox(seg.from, seg.dir, [a.x - r, a.y - r, a.z - r, a.x + r, a.y + r, a.z + r]);
    if (hit === null || hit > distance) continue;
    best = a;
    distance = hit;
  }
  if (best) best.age = SHELL.LIFE + 1;
  return best;
}
