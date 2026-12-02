import * as THREE from 'three';

function cfgColor(tex: THREE.CanvasTexture, maxAniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function cfgData(tex: THREE.CanvasTexture, maxAniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  // Rich natural meadow base tone (avoids flat neon plastic look)
  ctx.fillStyle = '#4f8242';
  ctx.fillRect(0, 0, S, S);

  // Broad organic moss & soil patches
  for (let i = 0; i < 65; i++) {
    const x = hash2(i, 1) * S;
    const y = hash2(i, 2) * S;
    const r = 24 + hash2(i, 3) * 52;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone = i % 3 === 0 ? 'rgba(56, 98, 45, 0.28)' : i % 3 === 1 ? 'rgba(104, 152, 74, 0.24)' : 'rgba(92, 114, 58, 0.18)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(79, 130, 66, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine natural grass blade speckles
  for (let i = 0; i < 3400; i++) {
    const x = hash2(i, 7) * (S - 3);
    const y = hash2(i, 11) * (S - 6);
    const roll = i % 7;
    ctx.fillStyle =
      roll === 0
        ? 'rgba(38, 72, 32, 0.55)'
        : roll === 1
          ? 'rgba(126, 174, 88, 0.45)'
          : roll === 2
            ? 'rgba(72, 118, 54, 0.5)'
            : roll === 3
              ? 'rgba(150, 184, 102, 0.32)'
              : 'rgba(60, 102, 46, 0.48)';
    ctx.fillRect(x, y, 1.8, 5.2);
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 32, 32);
}

export function createGrassBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2200; i++) {
    const v = 86 + Math.floor(hash2(i, 19) * 124);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(hash2(i, 23) * (S - 2), hash2(i, 29) * (S - 4), 2, 4);
  }
  return cfgData(new THREE.CanvasTexture(c), maxAniso, 32, 32);
}

export function createRoadTexture(maxAniso: number, rx = 1, ry = 8): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2c333f';
  ctx.fillRect(0, 0, S, S);

  // Worn tire-track sheen along left & right lanes
  const laneGradL = ctx.createLinearGradient(72, 0, 192, 0);
  laneGradL.addColorStop(0, 'rgba(15,23,42,0)');
  laneGradL.addColorStop(0.5, 'rgba(15,23,42,0.22)');
  laneGradL.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.fillStyle = laneGradL;
  ctx.fillRect(72, 0, 120, S);

  const laneGradR = ctx.createLinearGradient(320, 0, 440, 0);
  laneGradR.addColorStop(0, 'rgba(15,23,42,0)');
  laneGradR.addColorStop(0.5, 'rgba(15,23,42,0.22)');
  laneGradR.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.fillStyle = laneGradR;
  ctx.fillRect(320, 0, 120, S);

  // Coarse asphalt mineral aggregate
  for (let i = 0; i < 4200; i++) {
    const x = hash2(i, 31) * (S - 2);
    const y = hash2(i, 37) * (S - 2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(226,232,240,0.065)' : 'rgba(10,15,26,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle asphalt seam cracks
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(148, 0);
  ctx.lineTo(154, 180);
  ctx.lineTo(146, 360);
  ctx.lineTo(150, 512);
  ctx.stroke();

  // Gutter edge shadow + crisp shoulder white stripes
  ctx.fillStyle = '#1a202c';
  ctx.fillRect(0, 0, 16, S);
  ctx.fillRect(S - 16, 0, 16, S);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(20, 0, 12, S);
  ctx.fillRect(S - 32, 0, 12, S);

  // Dashed yellow center divider with realistic wear
  ctx.fillStyle = '#eab308';
  ctx.fillRect(247, 28, 18, 188);
  ctx.fillRect(247, 284, 18, 188);

  return cfgColor(new THREE.CanvasTexture(c), maxAniso, rx, ry);
}

export function createAsphaltBumpTexture(maxAniso: number, rx = 1, ry = 8): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) {
    const v = 78 + Math.floor(hash2(i, 41) * 116);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(hash2(i, 43) * (S - 2), hash2(i, 47) * (S - 2), 2, 2);
  }
  return cfgData(new THREE.CanvasTexture(c), maxAniso, rx, ry);
}

export function createSidewalkTexture(maxAniso: number, rx = 1, ry = 1): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, S, S);

  // Concrete paver slabs with slight variation
  for (let y = 0; y < S; y += 128) {
    for (let x = 0; x < S; x += 128) {
      const n = hash2(x, y);
      ctx.fillStyle = n > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(100,116,139,0.12)';
      ctx.fillRect(x, y, 128, 128);
    }
  }

  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.045)' : 'rgba(255,255,255,0.10)';
    ctx.fillRect(hash2(i, 53) * (S - 2), hash2(i, 59) * (S - 2), 2, 2);
  }

  ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= S; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, rx, ry);
}

export function createCrosswalkTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2c333f';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(hash2(i, 61) * 254, hash2(i, 67) * 254, 2, 2);
  }
  ctx.fillStyle = '#e2e8f0';
  for (let x = 14; x < 244; x += 44) {
    ctx.fillRect(x, 12, 26, 232);
    ctx.fillStyle = 'rgba(44,51,63,0.12)';
    ctx.fillRect(x + 4, 72, 18, 112);
    ctx.fillStyle = '#e2e8f0';
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 1, 1);
}

export function createRoofTileTexture(hex: string, maxAniso: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 32) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 32);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.75, 'rgba(0,0,0,0.02)');
    grad.addColorStop(1, 'rgba(15,23,42,0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, S, 32);

    const offset = (y / 32) % 2 === 0 ? 0 : 16;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    for (let x = offset; x < S; x += 32) {
      ctx.fillRect(x, y, 3, 28);
    }
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 3, 3);
}

export function createRoofTileBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#A0A0A0';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = '#383838';
    ctx.fillRect(0, y + 27, 256, 5);
    ctx.fillStyle = '#DCDCDC';
    ctx.fillRect(0, y, 256, 4);
    const offset = (y / 32) % 2 === 0 ? 0 : 16;
    ctx.fillStyle = '#585858';
    for (let x = offset; x < 256; x += 32) {
      ctx.fillRect(x, y, 3, 28);
    }
  }
  return cfgData(new THREE.CanvasTexture(c), maxAniso, 3, 3);
}

export function createCorrugatedMetalTexture(hex: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.20)';
    ctx.fillRect(x, 0, 8, 256);
  }
  ctx.fillStyle = 'rgba(15,23,42,0.24)';
  ctx.fillRect(0, 126, 256, 4);
  for (let x = 8; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x, 118, 2, 2);
    ctx.fillRect(x, 134, 2, 2);
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 2, 1);
}

export function createCorrugatedBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? '#E0E0E0' : '#484848';
    ctx.fillRect(x, 0, 8, 256);
    ctx.fillStyle = '#909090';
    ctx.fillRect(x + 8, 0, 8, 256);
  }
  return cfgData(new THREE.CanvasTexture(c), maxAniso, 2, 1);
}

export function createBarkTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = hash2(i, 71) * 252;
    const y = hash2(i, 79) * 236;
    const h = 12 + hash2(i, 83) * 32;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(34, 20, 10, 0.55)' : 'rgba(130, 88, 52, 0.35)';
    ctx.fillRect(x, y, 3 + (i % 3), h);
  }
  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 2, 2);
}

export function createWaterNormalTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const v = (y / S) * Math.PI * 2;
      const dx = Math.cos(u * 3 + Math.sin(v * 2)) * 0.28 + Math.cos(u * 5 - v * 3) * 0.14;
      const dy = Math.sin(v * 4 + Math.cos(u * 2)) * 0.28 + Math.sin(v * 6 + u * 2) * 0.14;
      const idx = (y * S + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.floor((dx * 0.5 + 0.5) * 255)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.floor((dy * 0.5 + 0.5) * 255)));
      d[idx + 2] = 245;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cfgData(new THREE.CanvasTexture(c), maxAniso, 4, 4);
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 256);

  // Inner beveled frame & corner rivets
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 212);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 54px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 118);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 184);

  return cfgColor(new THREE.CanvasTexture(c), maxAniso, 1, 1);
}
