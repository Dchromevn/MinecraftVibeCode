// Mắt ender bay (Giai đoạn 11a) — theo Minecraft EyeOfEnder.signalTo / tick: nhắm điểm cách 12 block về hướng pháo đài (cao hơn chỗ
// ném 8 block) hoặc thẳng góc chunk pháo đài (y 0 — nên mắt chúi xuống) khi đã gần; mỗi tick tốc độ ngang tiến dần (lerp 0.0025) tới
// khoảng cách còn lại, vận tốc dọc kéo dần về ±1 theo phía của điểm nhắm; xuyên qua block; sau 80 tick thì rơi (80%) hoặc vỡ.
import { ENDER_EYE as E } from "./strongholdConstants.js";

/** Vận tốc tính theo block / tick. */
export interface EyeFlight { tx: number; ty: number; tz: number; vx: number; vy: number; vz: number; life: number; survive: boolean }

/** Ném từ (x, y, z) về pháo đài ở (sx, sz). */
export function eyeLaunch(x: number, y: number, z: number, sx: number, sz: number, survive: boolean): EyeFlight {
  const dx = sx - x, dz = sz - z, d = Math.hypot(dx, dz);
  const far = d > E.FAR;
  return {
    tx: far ? x + (dx / d) * E.FAR : sx, ty: far ? y + E.RISE : 0, tz: far ? z + (dz / d) * E.FAR : sz,
    vx: 0, vy: 0, vz: 0, life: 0, survive,
  };
}

/** Một tick: dời theo vận tốc rồi tính vận tốc mới. true = hết thời gian bay. */
export function eyeStep(pos: { x: number; y: number; z: number }, f: EyeFlight): boolean {
  const oldY = pos.y;
  pos.x += f.vx;
  pos.y += f.vy;
  pos.z += f.vz;
  const dx = f.tx - pos.x, dz = f.tz - pos.z, hd = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
  let sp = Math.hypot(f.vx, f.vz);
  sp += (hd - sp) * E.ACCEL;
  let vy = f.vy;
  if (hd < 1) {
    sp *= E.NEAR_DAMP;
    vy *= E.NEAR_DAMP;
  }
  const sign = oldY < f.ty ? 1 : -1;
  f.vx = Math.cos(ang) * sp;
  f.vz = Math.sin(ang) * sp;
  f.vy = vy + (sign - vy) * E.VY_PULL;
  return ++f.life > E.LIFE_TICKS;
}
