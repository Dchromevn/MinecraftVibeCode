import { moveBox, type CellReader } from "./collide.js";
import { PLAYER } from "./constants.js";
import { WINGS as W } from "./endCityConstants.js";
import type { ItemStack } from "./inventory.js";
import type { PlayerInput, PlayerState } from "./physics.js";
import { hurt, tickSurvival } from "./survival.js";

export const usableWings = (item: ItemStack | null | undefined): boolean =>
  item?.item === "elytra" && item.damage < W.DURABILITY - 1;

export function glide(s: PlayerState, input: PlayerInput, cell: CellReader, dt: number): void {
  const pitch = input.pitch ?? 0, cp = Math.cos(pitch);
  const x = -Math.sin(input.yaw) * cp, y = Math.sin(pitch), z = -Math.cos(input.yaw) * cp;
  const step = dt / W.TICK;
  const oldSpeed = Math.hypot(s.vx, s.vz);
  s.vy += (-W.FALL_ACCEL + cp * cp * W.LIFT) * step / W.TICK;
  if (s.vy < 0 && cp > 1e-4) {
    const lift = -s.vy * cp * cp * W.STEER * step;
    s.vy += lift;
    s.vx += x / cp * lift;
    s.vz += z / cp * lift;
  }
  if (pitch > 0 && cp > 1e-4) {
    const lift = oldSpeed * y * 0.04 * step;
    s.vy += lift * 3.2;
    s.vx -= x / cp * lift;
    s.vz -= z / cp * lift;
  }
  if (cp > 1e-4) {
    s.vx += (x / cp * oldSpeed - s.vx) * W.STEER * step;
    s.vz += (z / cp * oldSpeed - s.vz) * W.STEER * step;
  }
  s.vx *= W.DRAG ** step;
  s.vz *= W.DRAG ** step;
  s.vy *= 0.98 ** step;
  if (s.rocketS > 0) {
    const boost = Math.min(1, dt * 6);
    s.vx += (x * W.BOOST - s.vx) * boost;
    s.vy += (y * W.BOOST - s.vy) * boost;
    s.vz += (z * W.BOOST - s.vz) * boost;
    s.rocketS = Math.max(0, s.rocketS - dt);
  }
  const half = PLAYER.WIDTH / 2;
  const a = [s.x - half, s.y, s.z - half, s.x + half, s.y + W.HEIGHT, s.z + half];
  const before = Math.hypot(s.vx, s.vz), down = s.vy;
  const hit = moveBox(cell, a, s.vx * dt, s.vy * dt, s.vz * dt, { step: 0, edgeDrop: 0 });
  s.x = a[0]! + half; s.y = a[1]!; s.z = a[2]! + half;
  if (hit.hitX) s.vx = 0;
  if (hit.hitZ) s.vz = 0;
  s.collidedH = hit.hitX || hit.hitZ;
  if (s.collidedH) hurt(s, Math.max(0, (before - Math.hypot(s.vx, s.vz)) * W.CRASH_MULT - W.CRASH_BASE), "glide");
  if (hit.landed && down < -PLAYER.WALK_SPEED && pitch < -Math.PI * 50 / 180)
    hurt(s, Math.max(0, Math.floor(-down * W.CRASH_MULT - W.CRASH_BASE)), "fall");
  if (hit.landed || hit.hitCeiling) s.vy = 0;
  s.onGround = hit.landed;
  if (hit.landed) { s.gliding = false; s.rocketS = 0; }
  s.fallDist = s.landFall = 0;
  tickSurvival(s, dt);
}
