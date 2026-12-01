// Đám hơi tím của rồng (Giai đoạn 11c1; AreaEffectCloud trong client.jar): đĩa cao 0.5 trên mặt đất, bán kính đổi dần theo thời gian;
// người chơi trong đĩa nhận Sát thương tức thời (cấp DMG_LEVEL: 6 × 2^(cấp − 1) máu, bỏ qua giáp) mỗi CLOUD_EVERY tick. Cầu lửa rồng:
// bán kính 3 → 7 trong 30 giây, cấp II; hơi thở khi đậu: bán kính 5 trong 10 giây, cấp I. Gửi cho client để vẽ hạt (gói "clouds").
import { DRAGON, EFFECTS, type ServerMsg } from "../../../shared/src/index.js";
import type { Combat } from "../combat.js";
import type { ServerPlayer } from "../player.js";

export interface Cloud {
  id: number;
  x: number; y: number; z: number;
  r: number; dr: number; // bán kính, đổi mỗi tick
  ticks: number; // còn lại
  level: number; // cấp Sát thương tức thời
  wait: Map<number, number>; // người chơi id → tick còn phải chờ mới trúng lại
  breath: boolean; // hơi thở khi đậu (rồng xóa khi thôi phun)
}

type CloudKind = typeof DRAGON.FIRE_CLOUD;

export class Clouds {
  readonly list: Cloud[] = [];
  private nextId = 1;
  private tickNo = 0;

  constructor(private readonly combat: Combat, private readonly players: () => ServerPlayer[]) {}

  /** Đám hơi mới ở (x, y, z) (y: mặt đất). */
  add(x: number, y: number, z: number, k: CloudKind, breath = false): Cloud {
    const c: Cloud = { id: this.nextId++, x, y, z, r: k.R, dr: (k.R_END - k.R) / k.TICKS, ticks: k.TICKS, level: k.DMG_LEVEL, wait: new Map(), breath };
    this.list.push(c);
    this.send();
    return c;
  }

  remove(c: Cloud): void {
    const i = this.list.indexOf(c);
    if (i >= 0) (this.list.splice(i, 1), this.send());
  }

  tick(): void {
    this.tickNo++;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i]!;
      c.r += c.dr;
      if (--c.ticks <= 0 || c.r <= 0) {
        this.list.splice(i, 1);
        this.send();
        continue;
      }
      for (const p of this.players()) {
        if (p.dead || p.flying) continue;
        const w = (c.wait.get(p.id) ?? 0) - 1;
        c.wait.set(p.id, w);
        if (w > 0 || Math.hypot(p.x - c.x, p.z - c.z) > c.r || p.y > c.y + DRAGON.CLOUD_HEIGHT || p.y + 1.8 < c.y) continue;
        c.wait.set(p.id, DRAGON.CLOUD_EVERY);
        this.combat.mobHit(p, EFFECTS.INSTANT_DAMAGE * 2 ** (c.level - 1), p.x, p.z, "mob:ender_dragon", "magic", false, 0);
      }
    }
    if (this.list.length && this.tickNo % DRAGON.CLOUD_SYNC === 0) this.send();
  }

  /** Gửi cho mọi người trong cõi: [id, x, y, z, bán kính, 1 = hơi thở] × n. */
  private send(): void {
    const msg: ServerMsg = { t: "clouds", list: this.list.flatMap((c) => [c.id, c.x, c.y, c.z, c.r, c.breath ? 1 : 0]) };
    for (const p of this.players()) p.send(msg);
  }

  /** Người chơi mới vào cõi: gửi danh sách hiện có. */
  syncTo(p: ServerPlayer): void {
    p.send({ t: "clouds", list: this.list.flatMap((c) => [c.id, c.x, c.y, c.z, c.r, c.breath ? 1 : 0]) });
  }
}
