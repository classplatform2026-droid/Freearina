import * as THREE from 'three';

function configureColorTex(tex: THREE.CanvasTexture, maxAniso: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createPlazaTileTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 512, 512);

  const cell = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const even = (x + y) % 2 === 0;
      ctx.fillStyle = even ? '#FEF3C7' : '#E0F2FE';
      ctx.fillRect(x * cell + 4, y * cell + 4, cell - 8, cell - 8);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x * cell + 4, y * cell + 4, cell - 8, cell - 8);
    }
  }
  return configureColorTex(new THREE.CanvasTexture(canvas), maxAniso, 16, 16);
}

export function createCrateTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D97706';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#B45309';
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillRect(0, 230, 256, 26);
  ctx.fillRect(0, 0, 26, 256);
  ctx.fillRect(230, 0, 26, 256);

  // Diagonal plank brace
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(24, 24);
  ctx.lineTo(232, 232);
  ctx.stroke();

  // Plank grain lines
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 48; i < 220; i += 36) {
    ctx.beginPath();
    ctx.moveTo(26, i);
    ctx.lineTo(230, i);
    ctx.stroke();
  }
  return configureColorTex(new THREE.CanvasTexture(canvas), maxAniso, 1, 1);
}

export function createStuccoTexture(baseHex: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle playful cartoon brick/tile speckles
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
    const x = (i * 73) % 240;
    const y = (i * 47) % 240;
    ctx.fillRect(x, y, 22, 12);
  }
  return configureColorTex(new THREE.CanvasTexture(canvas), maxAniso, 2, 2);
}

export function createWaterTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0EA5E9';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
  ctx.lineWidth = 5;
  for (let y = 24; y < 256; y += 44) {
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wave = Math.sin((x / 256) * Math.PI * 4 + y) * 7;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  return configureColorTex(new THREE.CanvasTexture(canvas), maxAniso, 4, 4);
}

export function createHazardStripeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1E293B';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 288, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  return configureColorTex(new THREE.CanvasTexture(canvas), maxAniso, 1, 1);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
  grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.18)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNameplateSprite(name: string, colorHex: string, healthPct = 1): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 72);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 8, 224, 52, 14);
  ctx.fill();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name.slice(0, 14), 128, 34);

  // Health bar background
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(36, 44, 184, 8);
  ctx.fillStyle = healthPct > 0.45 ? '#22C55E' : healthPct > 0.2 ? '#FACC15' : '#EF4444';
  ctx.fillRect(36, 44, Math.max(0, 184 * healthPct), 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.9, 0.54, 1);
  sprite.userData.canvas = canvas;
  sprite.userData.tex = tex;
  sprite.userData.lastHealth = healthPct;
  sprite.userData.lastName = name;
  sprite.userData.lastColor = colorHex;
  return sprite;
}

export function updateNameplateSprite(sprite: THREE.Sprite, name: string, colorHex: string, healthPct: number) {
  if (
    sprite.userData.lastHealth === healthPct &&
    sprite.userData.lastName === name &&
    sprite.userData.lastColor === colorHex
  ) {
    return;
  }
  const canvas = sprite.userData.canvas as HTMLCanvasElement;
  const tex = sprite.userData.tex as THREE.CanvasTexture;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 72);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 8, 224, 52, 14);
  ctx.fill();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name.slice(0, 14), 128, 34);

  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(36, 44, 184, 8);
  ctx.fillStyle = healthPct > 0.45 ? '#22C55E' : healthPct > 0.2 ? '#FACC15' : '#EF4444';
  ctx.fillRect(36, 44, Math.max(0, 184 * healthPct), 8);

  tex.needsUpdate = true;
  sprite.userData.lastHealth = healthPct;
  sprite.userData.lastName = name;
  sprite.userData.lastColor = colorHex;
}
