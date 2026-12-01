import * as THREE from "three";

const stripe = new THREE.MeshBasicMaterial({ color: 0xffbb72, side: THREE.DoubleSide });
const maskMat = new THREE.MeshBasicMaterial({ color: 0x373759 });
let wingMat: THREE.MeshBasicMaterial | undefined;

function wing(s: number): THREE.Group {
  if (!wingMat) {
    const texture = new THREE.TextureLoader().load("/entities/armor/elytra_wing.png");
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    wingMat = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide });
  }
  const part = new THREE.Group(), mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.95), wingMat);
  mesh.position.set(s * 0.24, -0.43, 0);
  mesh.scale.x = s;
  part.add(mesh);
  part.position.x = s * 0.06;
  return part;
}

export class WingEquipment {
  private readonly wings = [wing(-1), wing(1)];
  private readonly mask = new THREE.Group();

  constructor(body: THREE.Group, head: THREE.Group) {
    for (const w of this.wings) {
      w.position.set(w.position.x, -0.04, -0.151);
      body.add(w);
    }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.29, 0.1), maskMat);
    plate.position.set(0, 0.23, 0.26);
    this.mask.add(plate);
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 4), stripe);
      horn.position.set(s * 0.25, 0.47, 0.13);
      horn.rotation.z = -s * 0.3;
      this.mask.add(horn);
    }
    head.add(this.mask);
    this.set(null, null, false);
  }

  set(chest: string | null, head: string | null, glide: boolean): void {
    this.mask.visible = head === "dragon_head";
    this.wings.forEach((w, i) => {
      w.visible = chest === "elytra";
      w.rotation.set(glide ? -0.4 : 0.08, glide ? 0 : (i ? 1.36 : -1.36), glide ? 0 : (i ? -0.16 : 0.16));
    });
  }
}
