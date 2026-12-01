// Gộp mọi texture block thành một atlas. Thiếu file thì vẽ tạm bằng canvas.
import * as THREE from "three";
import { drawFallbackTile } from "./fallbackTextures.js";
import { loadImage } from "./util/loadImage.js";

export interface TileUV {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export class Atlas {
  constructor(
    readonly texture: THREE.CanvasTexture,
    private readonly uvs: Map<string, TileUV>,
    readonly missing: readonly string[],
  ) {}

  uv(name: string): TileUV {
    return this.uvs.get(name) ?? this.uvs.get("missing")!;
  }
}

/**
 * @param names tên texture (không có .png), tìm trong /textures/
 * @param tileSize kích thước tile, mặc định 16
 */
export async function buildAtlas(names: readonly string[], tileSize = 16, model?: { name: string; path: string }): Promise<Atlas> {
  const all = ["missing", ...new Set(names.filter((n) => n !== "" && n !== "missing"))];
  const [images, modelImage] = await Promise.all([
    Promise.all(all.map((n) => (n === "missing" ? Promise.resolve(null) : loadImage(`/textures/${n}.png`)))),
    model ? loadImage(model.path) : null,
  ]);

  const cols = Math.ceil(Math.sqrt(all.length));
  const rows = Math.ceil(all.length / cols);
  const canvas = document.createElement("canvas");
  const tileHeight = rows * tileSize;
  canvas.width = Math.max(cols * tileSize, modelImage?.width ?? 0);
  canvas.height = tileHeight + (modelImage?.height ?? 0);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  const uvs = new Map<string, TileUV>();
  const missing: string[] = [];
  // lùi vào 1/128 texel để nearest sampling không lấy nhầm tile kề
  const epsU = 1 / (128 * canvas.width);
  const epsV = 1 / (128 * canvas.height);

  all.forEach((name, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * tileSize;
    const y = row * tileSize;
    const img = images[i] ?? null;
    if (img) {
      ctx.drawImage(img, 0, 0, img.width, img.height, x, y, tileSize, tileSize);
    } else {
      drawFallbackTile(ctx, name, x, y, tileSize);
      if (name !== "missing") missing.push(name);
    }
    uvs.set(name, {
      u0: x / canvas.width + epsU,
      u1: (x + tileSize) / canvas.width - epsU,
      v1: 1 - y / canvas.height - epsV,
      v0: 1 - (y + tileSize) / canvas.height + epsV,
    });
  });
  if (model) {
    if (modelImage) {
      ctx.drawImage(modelImage, 0, tileHeight);
      uvs.set(model.name, {
        u0: 0, u1: modelImage.width / canvas.width,
        v0: 0, v1: 1 - tileHeight / canvas.height,
      });
    } else missing.push(model.name);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  return new Atlas(texture, uvs, missing);
}

/** Nạp một texture riêng (lặp lại được, ví dụ nước để trôi). Thiếu file thì vẽ tạm. */
export async function loadTileTexture(name: string, tileSize = 16): Promise<THREE.Texture> {
  const img = await loadImage(`/textures/${name}.png`);
  const canvas = document.createElement("canvas");
  canvas.width = tileSize;
  canvas.height = tileSize;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  if (img) ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, tileSize, tileSize);
  else drawFallbackTile(ctx, name, 0, 0, tileSize);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
