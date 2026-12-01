import * as THREE from "three";
import { NET, WARDEN, type ServerMsg } from "../../../shared/src/index.js";
import { STR } from "../strings.js";

type Msg = Extract<ServerMsg, { t: "sculkFx" }>;
type WardenFx = Extract<ServerMsg, { t: "wardenFx" }>;
type Vec = [number, number, number];
interface Particle { sprite: THREE.Sprite; from: Vec; to: Vec; life: number; elapsed: number; wait: number; start: number; end: number; frames?: THREE.Texture[] }

function load(name: string): THREE.Texture {
  const t = new THREE.TextureLoader().load(`/particles/${name}.png`);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

export class SculkEffects {
  private readonly textures = { vibration: load("vibration"), shriek: load("shriek"), catalyst: load("sculk_soul") };
  private readonly particles: Particle[] = [];
  private readonly warning = document.createElement("div");
  private warningS = 0;
  private sonicFrames: THREE.Texture[] | null = null;

  constructor(private readonly scene: THREE.Scene) {
    Object.assign(this.warning.style, {
      position: "fixed", right: "20px", bottom: "125px", padding: "6px 10px", color: "#fff", background: "#000b",
      font: "14px monospace", display: "none", pointerEvents: "none", zIndex: "5",
    });
    this.warning.setAttribute("aria-live", "polite");
    document.body.appendChild(this.warning);
  }

  showWarning(level: number): void {
    this.subtitle(STR.sculkWarnings[level - 1]);
  }

  warden(m: WardenFx): void {
    this.sonicFrames ??= Array.from({ length: 16 }, (_, i) => load(`sonic_boom_${i}`));
    if (m.kind !== "sonic") { this.subtitle(STR.wardenWarnings[m.kind]); return; }
    const d = Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1], m.to[2] - m.from[2]);
    const life = Math.max(0.3, d / (WARDEN.SONIC_SPEED * NET.SERVER_TICK_RATE));
    for (let i = 0; i < 3; i++) this.add("vibration", m.from, m.to, life, i * 0.05, 0.85, 2.0, this.sonicFrames);
  }

  private subtitle(line?: string): void {
    if (!line) return;
    this.warning.textContent = line;
    this.warning.style.display = "block";
    this.warningS = 4;
  }

  apply(m: Msg): void {
    const seconds = m.ticks / NET.SERVER_TICK_RATE;
    if (m.kind === "vibration") {
      this.add(m.kind, m.from, m.to, seconds, 0, 0.32, 0.44);
      return;
    }
    const [x, y, z] = m.at;
    if (m.kind === "shriek") {
      for (let i = 0; i < 5; i++) this.add(m.kind, m.at, [x, y + 2.2, z], 1, i * seconds / 5, 0.3, 2);
    } else {
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        this.add(m.kind, m.at, [x + Math.cos(a) * 0.7, y + 1.5, z + Math.sin(a) * 0.7], 0.8, i * 0.13, 0.3, 0.45);
      }
    }
  }

  private add(kind: Msg["kind"], from: Vec, to: Vec, life: number, wait: number, start: number, end: number, frames?: THREE.Texture[]): void {
    if (this.particles.length >= 160) return;
    const material = new THREE.SpriteMaterial({ map: frames?.[0] ?? this.textures[kind], color: kind === "vibration" && !frames ? 0x64e9ff : 0xffffff,
      transparent: true, alphaTest: 0.08, depthWrite: false });
    const sprite = new THREE.Sprite(material);
    sprite.visible = wait === 0;
    sprite.position.set(...from);
    sprite.scale.setScalar(start);
    this.scene.add(sprite);
    this.particles.push({ sprite, from, to, life, wait, elapsed: 0, start, end, frames });
  }

  update(dt: number): void {
    if (this.warningS > 0 && (this.warningS -= dt) <= 0) this.warning.style.display = "none";
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.elapsed += dt;
      const k = (p.elapsed - p.wait) / p.life;
      if (k < 0) continue;
      if (k >= 1) { this.remove(i); continue; }
      p.sprite.visible = true;
      if (p.frames) p.sprite.material.map = p.frames[Math.floor(k * p.frames.length)]!;
      const [x, y, z] = p.from.map((v, j) => THREE.MathUtils.lerp(v, p.to[j]!, k));
      p.sprite.position.set(x!, y!, z!);
      p.sprite.material.opacity = Math.min(1, 2 * (1 - k));
      p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.start, p.end, k));
    }
  }

  clear(): void {
    this.warningS = 0;
    this.warning.style.display = "none";
    while (this.particles.length) this.remove(this.particles.length - 1);
  }

  private remove(i: number): void {
    const p = this.particles[i]!;
    this.scene.remove(p.sprite);
    p.sprite.material.dispose();
    this.particles.splice(i, 1);
  }
}
