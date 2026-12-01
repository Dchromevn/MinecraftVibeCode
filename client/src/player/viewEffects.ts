// Hiệu ứng góc nhìn: FOV rộng ra khi chạy nhanh, ám màu + sương dày khi mắt ở trong
// nước / dung nham.
import * as THREE from "three";
import { ARCHERY, B, PLAYER, PORTAL, type World } from "../../../shared/src/index.js";
import { settings } from "../settings.js";

const WATER_TINT = "rgba(24, 64, 150, 0.38)";
const LAVA_TINT = "rgba(210, 80, 10, 0.7)";
const WATER_FOG = { color: new THREE.Color(0x14306a), near: 0.5, far: 18 };
const LAVA_FOG = { color: new THREE.Color(0xc04008), near: 0.1, far: 2.5 };
const DARK_FOG = new THREE.Color(0x020308);
const DARK_NEAR = 4, DARK_FAR = 18, DARK_PULSE_RANGE = 8;

export class ViewEffects {
  private readonly overlay: HTMLDivElement;
  private fov = settings.fov;
  private readonly normalFog = { color: new THREE.Color(), near: 0, far: 0 };
  private wasInside = false;
  private t = 0;
  private portalT = 0; // (10a) đã đứng trong cổng bao lâu: màn hình tím dần

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly world: World,
  ) {
    this.overlay = document.getElementById("tint") as HTMLDivElement;
  }

  /** Gọi sau khi đổi tầm nhìn (sương mù gốc thay đổi). */
  fogChanged(): void {
    this.wasInside = false;
  }

  /** Mắt đang ở trong block gì: "water" | "lava" | null. */
  eyeIn(): "water" | "lava" | null {
    const p = this.camera.position;
    const id = this.world.getBlock(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
    return id === B.WATER ? "water" : id === B.LAVA ? "lava" : null;
  }

  /** zoom: lực kéo cung (0..1) — góc nhìn hẹp lại như Minecraft (6b). */
  update(dt: number, sprinting: boolean, zoom = 0, nausea = false, darkS = 0): void {
    this.t += dt;
    const wobble = nausea ? 1 + Math.sin(this.t * 2.5) * 0.15 : 1; // (7b) buồn nôn: góc nhìn co giãn
    const target = settings.fov * (sprinting ? PLAYER.SPRINT_FOV_FACTOR : 1) * (1 - ARCHERY.ZOOM * zoom * zoom) * wobble;
    this.fov += (target - this.fov) * Math.min(1, dt * 10);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    const inside = this.eyeIn();
    const fog = this.scene.fog as THREE.Fog | null;
    if (!fog) return;
    if (!inside && darkS <= 0) {
      if (this.wasInside) {
        fog.color.copy(this.normalFog.color);
        fog.near = this.normalFog.near;
        fog.far = this.normalFog.far;
      }
      this.wasInside = false;
      const p = this.camera.position, inPortal = [0, -1].some((dy) => this.world.getBlock(Math.floor(p.x), Math.floor(p.y) + dy, Math.floor(p.z)) === B.NETHER_PORTAL);
      this.portalT = inPortal ? this.portalT + dt : 0;
      this.overlay.style.display = inPortal ? "block" : "none";
      if (inPortal) this.overlay.style.background = `rgba(110, 30, 200, ${Math.min(0.45, 0.1 + (this.portalT / PORTAL.WAIT_S) * 0.35).toFixed(2)})`;
      return;
    }
    if (!this.wasInside) {
      this.normalFog.color.copy(fog.color);
      this.normalFog.near = fog.near;
      this.normalFog.far = fog.far;
    }
    this.wasInside = true;
    if (darkS > 0 && !inside) {
      const pulse = (1 + Math.cos(this.t * Math.PI * 0.95)) * 0.5;
      const fade = Math.min(1, darkS);
      fog.color.copy(this.normalFog.color).lerp(DARK_FOG, fade);
      fog.near = THREE.MathUtils.lerp(this.normalFog.near, DARK_NEAR, fade);
      fog.far = THREE.MathUtils.lerp(this.normalFog.far, DARK_FAR - DARK_PULSE_RANGE * pulse, fade);
      this.overlay.style.display = "none";
      return;
    }
    const f = inside === "water" ? WATER_FOG : LAVA_FOG;
    fog.color.copy(f.color);
    fog.near = f.near;
    fog.far = f.far;
    this.overlay.style.display = "block";
    this.overlay.style.background = inside === "water" ? WATER_TINT : LAVA_TINT;
  }
}
