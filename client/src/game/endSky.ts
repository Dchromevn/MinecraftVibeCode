// Bầu trời Cõi Hư Không (Giai đoạn 11b; như SkyRenderer.renderEndSky + EndFlashState trong client.jar): hộp trời 6 mặt dán
// environment/end_sky.png lặp 16 lần mỗi mặt, nhân màu 0x282828; trời lóe tím (end_flash.png) mỗi chu kỳ 30 giây — lệch 0–10 giây,
// kéo dài 5–19 giây, độ sáng theo nửa hình sin; vị trí lóe ngẫu nhiên theo chu kỳ (cùng giờ thì mọi người thấy như nhau).
import * as THREE from "three";
import { END_SKY, hashInts, mulberry32 } from "../../../shared/src/index.js";

const D = 400; // nửa cạnh hộp trời (tỉ lệ ô ảnh / khoảng cách như Minecraft: 1/8)

function tex(url: string, repeat: number): THREE.Texture {
  const t = new THREE.TextureLoader().load(url);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

export class EndSky {
  private readonly box: THREE.Mesh;
  private readonly pivot = new THREE.Group();
  private readonly flashMat: THREE.MeshBasicMaterial;
  private period = -1;
  private offset = 0;
  private duration = 1;
  /** Độ sáng lóe hiện tại 0..1. */
  intensity = 0;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.MeshBasicMaterial({ map: tex("/environment/end_sky.png", 16), color: END_SKY.BOX_TINT, side: THREE.BackSide, fog: false, depthWrite: false });
    this.box = new THREE.Mesh(new THREE.BoxGeometry(D * 2, D * 2, D * 2), mat);
    this.box.renderOrder = -0.9;
    this.box.frustumCulled = false;
    this.flashMat = new THREE.MeshBasicMaterial({
      map: tex("/environment/end_flash.png", 1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
    });
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(D * 0.6, D * 0.6), this.flashMat);
    flash.position.set(0, D * 0.95, 0);
    flash.rotation.x = Math.PI / 2;
    flash.renderOrder = -0.8;
    flash.frustumCulled = false;
    this.pivot.add(flash);
    this.box.visible = this.pivot.visible = false;
    scene.add(this.box, this.pivot);
  }

  /** Mỗi khung hình (time: số tick của server). show = đang ở Cõi Hư Không. */
  update(time: number, camera: THREE.Camera, show: boolean): void {
    this.box.visible = this.pivot.visible = show;
    if (!show) return void (this.intensity = 0);
    const F = END_SKY.FLASH, p = Math.floor(time / F.PERIOD), t = time - p * F.PERIOD;
    if (p !== this.period) {
      this.period = p;
      const rng = mulberry32(hashInts(p, 0xf1a5));
      this.offset = F.OFFSET[0] + Math.floor(rng() * (F.OFFSET[1] - F.OFFSET[0] + 1));
      const hi = Math.min(F.DURATION[1], F.PERIOD - this.offset);
      this.duration = F.DURATION[0] + Math.floor(rng() * (hi - F.DURATION[0] + 1));
      const xa = F.X_ANGLE[0] + rng() * (F.X_ANGLE[1] - F.X_ANGLE[0]), ya = F.Y_ANGLE[0] + rng() * (F.Y_ANGLE[1] - F.Y_ANGLE[0]);
      // Minecraft: quay quanh Y (180 − ya) rồi quanh X (−90 − xa), ảnh nằm ở "đỉnh" sau khi quay
      this.pivot.rotation.set(THREE.MathUtils.degToRad(-90 - xa), THREE.MathUtils.degToRad(180 - ya), 0, "YXZ");
    }
    this.intensity = t >= this.offset && t <= this.offset + this.duration ? Math.max(0, Math.sin(((t - this.offset) * Math.PI) / this.duration)) : 0;
    this.flashMat.opacity = this.intensity;
    this.box.position.copy(camera.position);
    this.pivot.position.copy(camera.position);
  }
}
