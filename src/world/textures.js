import * as THREE from 'three';
import { createRng, noise2D } from '../math/noise.js';

/**
 * Converts a 2D scalar height array [0..1] into a seamless tangent-space THREE.CanvasTexture normal map.
 */
function heightArrayToNormalTexture(heights, size, strength = 2.0, repeat = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const sample = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);

      const nx = (hL - hR) * strength;
      const ny = (hU - hD) * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function finalizeTexture(canvas, { isColor = false, repeat = 1 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

function createStoneTextures(size = 256) {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const heights = new Float32Array(size * size);
  const cImg = ctx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const rows = 4;
  const rowH = size / rows;

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / rowH);
    const localY = y % rowH;
    const offset = (row % 2) * (size / 4);
    const blockW = size / 2;

    for (let x = 0; x < size; x++) {
      const shiftedX = (x + offset) % size;
      const localX = shiftedX % blockW;
      const isMortar = localY < 3 || localX < 3;

      const grain = noise2D(x * 0.09, y * 0.09) * 0.5 + noise2D(x * 0.24, y * 0.24) * 0.25;
      const mossPatch = noise2D(x * 0.03 + 12, y * 0.03 - 7);
      const h = (isMortar ? 0.18 : 0.65 + grain * 0.22);
      const idx = y * size + x;
      heights[idx] = h;

      // Warm weathered sandstone palette
      let r = 148 + grain * 26 - (isMortar ? 38 : 0);
      let g = 132 + grain * 22 - (isMortar ? 34 : 0);
      let b = 108 + grain * 18 - (isMortar ? 28 : 0);

      if (mossPatch > 0.35) {
        const m = (mossPatch - 0.35) * 1.1;
        r = r * (1 - m) + 74 * m;
        g = g * (1 - m) + 98 * m;
        b = b * (1 - m) + 60 * m;
      }

      const p = idx * 4;
      cImg.data[p] = Math.max(0, Math.min(255, r));
      cImg.data[p + 1] = Math.max(0, Math.min(255, g));
      cImg.data[p + 2] = Math.max(0, Math.min(255, b));
      cImg.data[p + 3] = 255;

      const rough = isMortar ? 235 : 185 + grain * 35;
      rImg.data[p] = rough;
      rImg.data[p + 1] = rough;
      rImg.data[p + 2] = rough;
      rImg.data[p + 3] = 255;
    }
  }

  ctx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(colorCanvas, { isColor: true, repeat: 2 }),
    roughnessMap: finalizeTexture(roughCanvas, { repeat: 2 }),
    normalMap: heightArrayToNormalTexture(heights, size, 2.2, 2)
  };
}

function createBasaltTextures(size = 256) {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = noise2D(x * 0.14, y * 0.14) * 0.5 + noise2D(x * 0.38, y * 0.38) * 0.25;
      const idx = y * size + x;
      heights[idx] = 0.5 + n * 0.2;
      const base = 42 + n * 14;
      const p = idx * 4;
      img.data[p] = base;
      img.data[p + 1] = base + 2;
      img.data[p + 2] = base + 5;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(colorCanvas, { isColor: true, repeat: 1 }),
    normalMap: heightArrayToNormalTexture(heights, size, 1.3, 1)
  };
}

function createBarkTextures(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Vertically elongated bark ridges
      const furrow = Math.sin(x * 0.22 + noise2D(x * 0.05, y * 0.02) * 3.0) * 0.5;
      const grain = noise2D(x * 0.28, y * 0.06) * 0.5;
      const h = 0.5 + furrow * 0.3 + grain * 0.2;
      const idx = y * size + x;
      heights[idx] = h;

      const p = idx * 4;
      img.data[p] = Math.max(0, Math.min(255, 78 + h * 36));
      img.data[p + 1] = Math.max(0, Math.min(255, 56 + h * 28));
      img.data[p + 2] = Math.max(0, Math.min(255, 42 + h * 18));
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(canvas, { isColor: true, repeat: 1 }),
    normalMap: heightArrayToNormalTexture(heights, size, 2.5, 1)
  };
}

function createGroundDetailTextures(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(404);
  const heights = new Float32Array(size * size);
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = noise2D(x * 0.12, y * 0.12) * 0.5 + (rng() - 0.5) * 0.22;
      const idx = y * size + x;
      heights[idx] = 0.5 + n * 0.3;
      const tone = 225 + n * 30;
      const p = idx * 4;
      img.data[p] = Math.min(255, Math.max(160, tone));
      img.data[p + 1] = Math.min(255, Math.max(160, tone));
      img.data[p + 2] = Math.min(255, Math.max(150, tone - 6));
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: finalizeTexture(canvas, { isColor: true, repeat: 28 }),
    normalMap: heightArrayToNormalTexture(heights, size, 1.4, 28)
  };
}

function createWaterNormalTexture(size = 256) {
  const heights = new Float32Array(size * size);
  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * twoPi;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * twoPi;
      // Periodic waves tile seamlessly
      const w1 = Math.sin(u * 3 + Math.cos(v * 2) * 0.8) * 0.35;
      const w2 = Math.cos(v * 4 - Math.sin(u * 3) * 0.6) * 0.28;
      const w3 = Math.sin(u * 7 + v * 5) * 0.12;
      heights[y * size + x] = 0.5 + (w1 + w2 + w3) * 0.35;
    }
  }
  return heightArrayToNormalTexture(heights, size, 2.1, 4);
}

/**
 * Generates all procedural canvas textures once on startup.
 */
export function createProceduralTextures() {
  return {
    stone: createStoneTextures(256),
    basalt: createBasaltTextures(256),
    bark: createBarkTextures(256),
    ground: createGroundDetailTextures(256),
    waterNormal: createWaterNormalTexture(256)
  };
}

