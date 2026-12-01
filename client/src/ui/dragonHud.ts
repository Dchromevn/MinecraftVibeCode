// Thanh máu trùm của rồng + hạt đám hơi tím (Giai đoạn 11c1). Thanh: ảnh boss_bar màu tím của client.jar (182 × 5, phóng 2 lần) ở giữa
// trên màn hình, hiện khi có rồng trong 192 block. Đám hơi: server gửi cả danh sách (gói "clouds") — mỗi khung rải hạt tím trong đĩa.
import type { Particles } from "../fx/particles.js";
import { STR } from "../strings.js";
import { STR_END } from "../stringsEnd.js";

const CSS = `
#bossbar { position: fixed; top: 8px; left: 50%; transform: translateX(-50%); display: none; z-index: 3; text-align: center; pointer-events: none;
  font: 14px monospace; color: #fff; text-shadow: 1px 1px 0 #3f3f3f; }
#bossbar .bar { position: relative; width: 364px; height: 10px; margin-top: 3px; background: url(/ui/boss_purple_bg.png) 0 0 / 100% 100%; image-rendering: pixelated; }
#bossbar .fill { position: absolute; left: 0; top: 0; bottom: 0; background: url(/ui/boss_purple.png) 0 0 / 364px 100%; image-rendering: pixelated; }
`;

export interface BossHealth { key: "ender_dragon" | "warden"; hp: number; max: number }

export class DragonHud {
  private readonly el = document.createElement("div");
  private readonly fill = document.createElement("div");
  private readonly label = document.createElement("div");
  private list: number[] = [];

  constructor(private readonly fx: Particles) {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    this.el.id = "bossbar";
    const bar = document.createElement("div");
    bar.className = "bar";
    this.fill.className = "fill";
    bar.appendChild(this.fill);
    this.el.append(this.label, bar);
    document.body.appendChild(this.el);
  }

  /** Gói "clouds": [id, x, y, z, bán kính, hơi thở] × n. */
  clouds(list: number[]): void {
    this.list = list;
  }

  update(dt: number, boss: BossHealth | null): void {
    this.el.style.display = boss ? "block" : "none";
    if (boss) {
      const name = boss.key === "warden" ? STR.mobs.warden! : STR_END.bossName;
      if (this.label.textContent !== name) this.label.textContent = name;
      this.fill.style.width = `${Math.max(0, Math.min(1, boss.hp / boss.max)) * 100}%`;
    }
    for (let i = 0; i + 6 <= this.list.length; i += 6) {
      const [, x, y, z, r] = this.list.slice(i, i + 6) as [number, number, number, number, number, number];
      for (let n = Math.min(12, Math.ceil(r * r * 6 * dt)); n > 0; n--) { // hạt tím rải trong đĩa, bay lên chậm
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
        this.fx.spell(x + Math.cos(a) * d, y + Math.random() * 0.4, z + Math.sin(a) * d, Math.random() < 0.5 ? 0xb040d0 : 0xe060ff, [0, 0.25, 0]);
      }
    }
  }
}
