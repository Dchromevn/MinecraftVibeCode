// Bản đồ thế giới cho quản trị viên (phím M, thêm 2026-11-24, mức "nhẹ"): ảnh nhìn từ trên xuống tính theo seed cho cả 3 cõi —
// biome, độ cao, nước; ghi chú làng / công trình / pháo đài; vị trí mọi người chơi (server gửi mỗi giây, chỉ cho quản trị viên).
// Kéo: di chuyển · lăn chuột: phóng · nhấp đúp: /tp tới đó · Tab: đổi cõi · C: về chỗ mình · M / Esc: đóng.
import { DIM, MAP, type ClientMsg, type CustomStructure, type MapMark, type ServerMsg, type StructureData } from "../../../shared/src/index.js";
import { STR_MAP, mapBiomeName } from "../stringsMap.js";
import { MapTiles } from "./mapTiles.js";

const ZOOMS = [0.25, 0.5, 1, 2, 4, 8, 16, 32]; // block mỗi điểm ảnh màn hình
const MARK_COLOR: Record<string, string> = {
  village: "#ffd23c", outpost: "#b04040", witch_hut: "#9a50c8", mansion: "#8a5a2a", desert_pyramid: "#e8b040", igloo: "#bfe8ff",
  camp: "#c08040", shipwreck: "#7a5a3a", ocean_ruin: "#40c0b0", ruined_portal: "#7040c0", stronghold: "#3df0a0", fortress: "#c83030",
  bastion: "#202020", podium: "#000000", platform: "#3a2050", spike: "#1a1028", spawn: "#ff5050",
  end_city: "#b467dc", end_ship: "#ffba62", end_gateway: "#78eee5", end_return: "#78b9ff",
  ancient_city: "#23dbbd",
};
const SMALL = new Set(["ruined_portal", "spike"]); // nhiều: chỉ hiện khi phóng gần (≤ 4 block / điểm ảnh), không ghi tên
const CSS = `
#wmap { position: fixed; inset: 0; display: none; z-index: 6; background: #000; font: 13px monospace; color: #eee; user-select: none; }
#wmap canvas { position: absolute; inset: 0; cursor: grab; }
#wmap .bar { position: absolute; left: 0; right: 0; padding: 4px 10px; background: #000a; pointer-events: none; white-space: pre-wrap; }
#wmap .top { top: 0; font-weight: bold; } #wmap .bot { bottom: 0; } #wmap .dim { color: #aaa; font-size: 11px; }
`;

interface Deps {
  seed: number; structures: StructureData | null; customs: { list: CustomStructure[]; cuts: number[] };
  dim(): number; me(): { x: number; z: number; yaw: number; name: string }; spawn(): { x: number; z: number };
  send(m: ClientMsg): void; chat(text: string): void; canOpen(): boolean; onClose(): void;
}

export class WorldMapScreen {
  private readonly root = document.createElement("div");
  private readonly cv = document.createElement("canvas");
  private readonly top = document.createElement("div");
  private readonly bot = document.createElement("div");
  private readonly tiles: MapTiles;
  private players: { name: string; x: number; z: number; dim: number }[] = [];
  private viewDim = 0;
  private gates: MapMark[] = [];
  private visible: MapMark[] = [];
  private cx = 0;
  private cz = 0;
  private zi = 2;
  private mouse: { x: number; y: number } | null = null;
  private drag: { x: number; y: number; cx: number; cz: number } | null = null;
  private timer = 0;
  private msg = "";
  open = false;

  constructor(private readonly d: Deps) {
    this.tiles = new MapTiles({ seed: d.seed, structures: d.structures, customs: d.customs });
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    this.root.id = "wmap";
    this.top.className = "bar top";
    this.bot.className = "bar bot";
    this.root.append(this.cv, this.top, this.bot);
    document.body.appendChild(this.root);
    document.addEventListener("keydown", (e) => this.key(e));
    this.cv.addEventListener("mousedown", (e) => (this.drag = { x: e.clientX, y: e.clientY, cx: this.cx, cz: this.cz }));
    window.addEventListener("mouseup", () => (this.drag = null));
    this.cv.addEventListener("mousemove", (e) => {
      this.mouse = { x: e.clientX, y: e.clientY };
      if (!this.drag) return;
      const z = ZOOMS[this.zi]!;
      this.cx = this.drag.cx - (e.clientX - this.drag.x) * z;
      this.cz = this.drag.cz - (e.clientY - this.drag.y) * z;
    });
    this.cv.addEventListener("mouseleave", () => (this.mouse = null));
    this.cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      const [wx, wz] = this.world(e.clientX, e.clientY), zi = Math.max(0, Math.min(ZOOMS.length - 1, this.zi + (e.deltaY > 0 ? 1 : -1)));
      this.zi = zi; // giữ nguyên điểm dưới con trỏ
      this.cx = wx - (e.clientX - this.cv.width / 2) * ZOOMS[zi]!;
      this.cz = wz - (e.clientY - this.cv.height / 2) * ZOOMS[zi]!;
    }, { passive: false });
    this.cv.addEventListener("dblclick", (e) => {
      if (this.viewDim !== this.d.dim()) return void (this.msg = STR_MAP.otherDim);
      const [x, z] = this.world(e.clientX, e.clientY);
      const mark = this.nearestMark(e.clientX, e.clientY, this.visible);
      this.d.chat(mark?.y !== undefined ? `/tp ${mark.x} ${mark.y} ${mark.z}` : `/tp ${Math.floor(x)} ${Math.floor(z)}`);
      this.close();
    });
  }

  /** Nhận vị trí mọi người chơi (gói "mapPlayers"). */
  setLiveMarks(m: Extract<ServerMsg, { t: "mapPlayers" }>): void {
    this.players = m.list;
    this.gates = (m.gates ?? []).map((g) => ({ ...g, y: g.y + 3, k: "end_gateway" }));
  }

  private key(e: KeyboardEvent): void {
    if (document.activeElement instanceof HTMLInputElement) return; // đang gõ chat
    if (!this.open) {
      if (e.code === "KeyM" && this.d.canOpen()) this.show();
      return;
    }
    if (e.code === "KeyM" || e.code === "Escape") this.close();
    else if (e.code === "Tab") {
      this.viewDim = (this.viewDim + 1) % 3;
      this.visible = [];
    }
    else if (e.code === "KeyC") this.center();
    else if (e.code === "Equal" || e.code === "NumpadAdd") this.zi = Math.max(0, this.zi - 1);
    else if (e.code === "Minus" || e.code === "NumpadSubtract") this.zi = Math.min(ZOOMS.length - 1, this.zi + 1);
    else return;
    e.preventDefault();
  }

  private center(): void {
    const me = this.d.me();
    [this.viewDim, this.cx, this.cz] = [this.d.dim(), me.x, me.z];
  }

  private show(): void {
    this.open = true;
    this.msg = "";
    this.center();
    document.exitPointerLock();
    this.root.style.display = "block";
    this.d.send({ t: "mapPlayers" });
    this.timer = window.setInterval(() => this.d.send({ t: "mapPlayers" }), 1000);
    const loop = (): void => {
      if (!this.open) return;
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.root.style.display = "none";
    window.clearInterval(this.timer);
    this.d.onClose();
  }

  /** Điểm màn hình → tọa độ block. */
  private world(sx: number, sy: number): [number, number] {
    const z = ZOOMS[this.zi]!;
    return [this.cx + (sx - this.cv.width / 2) * z, this.cz + (sy - this.cv.height / 2) * z];
  }

  private screen(x: number, z: number): [number, number] {
    const k = ZOOMS[this.zi]!;
    return [(x - this.cx) / k + this.cv.width / 2, (z - this.cz) / k + this.cv.height / 2];
  }

  private draw(): void {
    const cv = this.cv, W = (cv.width = window.innerWidth), H = (cv.height = window.innerHeight), g = cv.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#111";
    g.fillRect(0, 0, W, H);
    const zoom = ZOOMS[this.zi]!, ts = Math.max(1, zoom), span = MAP.TILE * ts, dim = this.viewDim;
    const [ax, az] = this.world(0, 0), [bx, bz] = this.world(W, H);
    const list: [number, number][] = [], marks: MapMark[] = [];
    for (let tx = Math.floor(ax / span); tx <= Math.floor(bx / span); tx++) for (let tz = Math.floor(az / span); tz <= Math.floor(bz / span); tz++) list.push([tx, tz]);
    const mid = (t: [number, number]): number => Math.hypot((t[0] + 0.5) * span - this.cx, (t[1] + 0.5) * span - this.cz);
    list.sort((a, b) => mid(a) - mid(b));
    for (const [tx, tz] of list) {
      const [sx, sy] = this.screen(tx * span, tz * span), size = span / zoom, t = this.tiles.get(dim, ts, tx, tz);
      if (t) {
        g.drawImage(t.canvas, sx, sy, size, size);
        marks.push(...t.marks);
        continue;
      }
      const p = this.tiles.get(dim, ts * 2, Math.floor(tx / 2), Math.floor(tz / 2)); // đang vẽ: tạm dùng ô thô hơn
      if (p) g.drawImage(p.canvas, (tx & 1) * 64, (tz & 1) * 64, 64, 64, sx, sy, size, size);
    }
    this.tiles.want(dim, ts, list);
    if (dim === 0) marks.push({ k: "spawn", ...this.d.spawn() });
    if (dim === DIM.END) marks.push(...this.gates);
    this.visible = marks.filter((mark) => mark.k === "end_ship" ? zoom <= 2 : !SMALL.has(mark.k) || zoom <= 4);
    this.drawMarks(g, this.visible, zoom);
    this.drawPlayers(g);
    this.drawBars(dim, zoom, this.visible);
  }

  private drawMarks(g: CanvasRenderingContext2D, marks: MapMark[], zoom: number): void {
    g.font = "bold 12px monospace";
    g.textBaseline = "middle";
    for (const m of marks) {
      const [x, y] = this.screen(m.x, m.z), r = SMALL.has(m.k) ? 4 : 6;
      g.fillStyle = MARK_COLOR[m.k] ?? "#fff";
      g.strokeStyle = m.k === "bastion" || m.k === "podium" || m.k === "spike" ? "#d0a0ff" : "#000";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath();
      g.fill();
      g.stroke();
      if (SMALL.has(m.k) || zoom > 16) continue;
      const offset = m.k === "end_city" ? -11 : m.k === "end_ship" ? 11 : 0;
      this.label(g, this.markName(m, zoom), x + r + 4, y + offset);
    }
  }

  private drawPlayers(g: CanvasRenderingContext2D): void {
    const me = this.d.me();
    for (const p of this.players) {
      if (p.dim !== this.viewDim || p.name === me.name) continue;
      const [x, y] = this.screen(p.x, p.z);
      g.fillStyle = "#4af";
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
      this.label(g, p.name, x + 9, y);
    }
    if (this.viewDim !== this.d.dim()) return;
    const [x, y] = this.screen(me.x, me.z), s = Math.sin(me.yaw), c = Math.cos(me.yaw); // mũi tên theo hướng nhìn (−Z khi yaw = 0)
    g.fillStyle = "#fff";
    g.strokeStyle = "#000";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - s * 9, y - c * 9); g.lineTo(x + c * 6 + s * 5, y - s * 6 + c * 5); g.lineTo(x - c * 6 + s * 5, y + s * 6 + c * 5); g.closePath();
    g.fill();
    g.stroke();
  }

  private label(g: CanvasRenderingContext2D, text: string, x: number, y: number): void {
    g.lineWidth = 3;
    g.strokeStyle = "#000c";
    g.strokeText(text, x, y);
    g.fillStyle = "#fff";
    g.fillText(text, x, y);
  }

  private markName(m: MapMark, zoom = ZOOMS[this.zi]!): string {
    if (m.k === "spawn") return STR_MAP.spawn;
    const n = STR_MAP.places[m.k] ?? m.k;
    if (m.k === "end_city" && m.t === "ship" && zoom > 2) return `${n} · ${STR_MAP.places.end_ship}`;
    return m.t && STR_MAP.villages[m.t] ? `${n} ${STR_MAP.villages[m.t]}` : n;
  }

  private nearestMark(sx: number, sy: number, marks: readonly MapMark[]): MapMark | undefined {
    let nearest: MapMark | undefined, distance = 10;
    for (const m of marks) {
      const [x, y] = this.screen(m.x, m.z), d = Math.hypot(x - sx, y - sy);
      if (d < distance) { nearest = m; distance = d; }
    }
    return nearest;
  }

  private drawBars(dim: number, zoom: number, marks: MapMark[]): void {
    const sc = zoom >= 1 ? STR_MAP.scale.replace("{0}", String(zoom)) : STR_MAP.scaleIn.replace("{0}", String(1 / zoom));
    const wait = this.tiles.waiting ? ` · ${STR_MAP.loading.replace("{0}", String(this.tiles.waiting))}` : "";
    this.top.textContent = `${STR_MAP.title} — ${STR_MAP.dims[dim]} · ${sc}${wait}`;
    let info = this.msg;
    if (this.mouse) {
      const [x, z] = this.world(this.mouse.x, this.mouse.y), ts = Math.max(1, zoom), span = MAP.TILE * ts;
      const tx = Math.floor(x / span), tz = Math.floor(z / span), t = this.tiles.get(dim, ts, tx, tz);
      info = `x ${Math.floor(x)}, z ${Math.floor(z)}`;
      if (t) {
        const i = Math.floor((z - tz * span) / ts) * MAP.TILE + Math.floor((x - tx * span) / ts), k = t.kind[i]!, h = t.h[i]!;
        info += ` · ${mapBiomeName(k)}`;
        if (k !== MAP.VOID && k < MAP.NETHER || k >= MAP.END && k !== MAP.VOID)
          info += ` · ${(k === MAP.OCEAN || k === MAP.RIVER || k === MAP.LAKE ? STR_MAP.depth : STR_MAP.height).replace("{0}", String(h))}`;
      }
      const near = this.nearestMark(this.mouse.x, this.mouse.y, marks);
      if (near) info += ` · ${this.markName(near)} (${[near.x, near.y, near.z].filter((v) => v !== undefined).join(", ")})`;
      if (this.msg) info += ` · ${this.msg}`;
    }
    this.bot.innerHTML = "";
    this.bot.append(info, document.createElement("br"));
    const hint = document.createElement("span");
    hint.className = "dim";
    hint.textContent = `${STR_MAP.hint}\n${STR_MAP.note}`;
    this.bot.append(hint);
  }
}
