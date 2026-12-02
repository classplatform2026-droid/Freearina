import * as THREE from 'three';
import {
  KART_BARRIER_HALF_WIDTH,
  KART_TRACK_HALF_WIDTH,
  STARTING_GRID_SLOTS,
  TRACK_BOOST_PADS,
  TRACK_SAMPLES,
  TRACK_SAMPLE_COUNT,
  KartTrackSample,
} from '../shared/kartTrackData';
import { createAsphaltBumpTexture, createBarkTexture, createSidewalkTexture } from './textures';
import type { RenderCache } from './renderCache';

export interface KartCircuit3DHandle {
  update: (
    phase: 'lobby' | 'countdown' | 'playing' | 'results',
    countdownRemaining: number,
    elapsedTime: number,
    skipAmbient?: boolean
  ) => void;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createCircuitAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#232832';
  ctx.fillRect(0, 0, S, S);

  // Subtle rubberized racing-line grooves
  const grooveL = ctx.createLinearGradient(88, 0, 210, 0);
  grooveL.addColorStop(0, 'rgba(10, 14, 22, 0)');
  grooveL.addColorStop(0.5, 'rgba(10, 14, 22, 0.34)');
  grooveL.addColorStop(1, 'rgba(10, 14, 22, 0)');
  ctx.fillStyle = grooveL;
  ctx.fillRect(88, 0, 122, S);

  const grooveR = ctx.createLinearGradient(302, 0, 424, 0);
  grooveR.addColorStop(0, 'rgba(10, 14, 22, 0)');
  grooveR.addColorStop(0.5, 'rgba(10, 14, 22, 0.34)');
  grooveR.addColorStop(1, 'rgba(10, 14, 22, 0)');
  ctx.fillStyle = grooveR;
  ctx.fillRect(302, 0, 122, S);

  // Mineral aggregate + weathered tarmac grain
  for (let i = 0; i < 4800; i++) {
    const x = hash2(i, 3) * (S - 2);
    const y = hash2(i, 7) * (S - 2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(226,232,240,0.055)' : 'rgba(8,12,20,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp FIA white track boundary lines
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(14, 0, 12, S);
  ctx.fillRect(S - 26, 0, 12, S);

  // Subtle dashed centerline guide
  ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.fillRect(251, 30, 10, 184);
  ctx.fillRect(251, 286, 10, 184);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createKerbTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 64, 64, 64);
  // Subtle tire rubber scuff marks on kerbs
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.fillRect(8, 0, 12, 128);
  ctx.fillRect(36, 12, 8, 100);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCheckeredLineTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) | 0) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBoostPadTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 4; i++) {
    const y = 32 + i * 58;
    ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#facc15';
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(116, y + 34);
    ctx.lineTo(96, y + 34);
    ctx.lineTo(64, y + 14);
    ctx.lineTo(32, y + 34);
    ctx.lineTo(12, y + 34);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSignCanvasTexture(
  text: string,
  bgColor: string,
  fgColor: string,
  borderColor = '#ffffff'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = fgColor;
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRibbonGeometry(
  samples: KartTrackSample[],
  leftLat: number,
  rightLat: number,
  yOffset: number,
  uvTileMeters: number,
  closed = true
): THREE.BufferGeometry {
  const count = samples.length;
  const ringCount = closed ? count + 1 : count;
  const positions = new Float32Array(ringCount * 2 * 3);
  const normals = new Float32Array(ringCount * 2 * 3);
  const uvs = new Float32Array(ringCount * 2 * 2);
  const indices: number[] = [];

  let accumDist = 0;
  for (let i = 0; i < ringCount; i++) {
    const sIdx = i % count;
    const smp = samples[sIdx];
    if (i > 0) {
      const prev = samples[(sIdx - 1 + count) % count];
      accumDist += Math.hypot(smp.x - prev.x, smp.y - prev.y, smp.z - prev.z);
    }

    const lx = smp.x + smp.rx * leftLat + smp.ux * yOffset;
    const ly = smp.y + smp.ry * leftLat + smp.uy * yOffset;
    const lz = smp.z + smp.rz * leftLat + smp.uz * yOffset;

    const rx = smp.x + smp.rx * rightLat + smp.ux * yOffset;
    const ry = smp.y + smp.ry * rightLat + smp.uy * yOffset;
    const rz = smp.z + smp.rz * rightLat + smp.uz * yOffset;

    const baseV = i * 6;
    positions[baseV] = lx;
    positions[baseV + 1] = ly;
    positions[baseV + 2] = lz;
    positions[baseV + 3] = rx;
    positions[baseV + 4] = ry;
    positions[baseV + 5] = rz;

    normals[baseV] = smp.ux;
    normals[baseV + 1] = smp.uy;
    normals[baseV + 2] = smp.uz;
    normals[baseV + 3] = smp.ux;
    normals[baseV + 4] = smp.uy;
    normals[baseV + 5] = smp.uz;

    const vCoord = accumDist / uvTileMeters;
    const baseUv = i * 4;
    uvs[baseUv] = 0;
    uvs[baseUv + 1] = vCoord;
    uvs[baseUv + 2] = 1;
    uvs[baseUv + 3] = vCoord;

    if (i < ringCount - 1) {
      const v0 = i * 2;
      const v1 = v0 + 1;
      const v2 = v0 + 2;
      const v3 = v0 + 3;
      indices.push(v0, v2, v1);
      indices.push(v1, v2, v3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function buildKartCircuit3D(
  scene: THREE.Scene,
  maxAniso: number,
  cache?: RenderCache
): KartCircuit3DHandle {
  const circuitGroup = new THREE.Group();
  if (!cache) scene.add(circuitGroup);
  const mainTarget = cache ? cache.zones.kartCircuitMain : circuitGroup;
  const detailTarget = cache ? cache.zones.kartCircuitDetails : circuitGroup;

  const asphaltTex = createCircuitAsphaltTexture(maxAniso);
  const bumpTex = createAsphaltBumpTexture(maxAniso, 1, 1);
  const kerbTex = createKerbTexture(maxAniso);
  const boostTex = createBoostPadTexture(maxAniso);
  const sideTex = createSidewalkTexture(maxAniso, 8, 8);
  const barkTex = createBarkTexture(maxAniso);

  // 1. Main 16m-wide Weathered Asphalt Track Ribbon (closed 2.25 km loop)
  const asphaltGeo = buildRibbonGeometry(
    TRACK_SAMPLES,
    -KART_TRACK_HALF_WIDTH,
    KART_TRACK_HALF_WIDTH,
    0.04,
    14,
    true
  );
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    bumpMap: bumpTex,
    bumpScale: 0.032,
    roughness: 0.78,
    metalness: 0.05,
  });
  cache?.registerBumpMat(asphaltMat, 0.032);
  const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
  asphaltMesh.receiveShadow = true;
  mainTarget.add(asphaltMesh);

  // 2. Concrete Road Bed & Steel-Concrete Bridge Deck Underside
  const deckGeo = buildRibbonGeometry(
    TRACK_SAMPLES,
    -(KART_BARRIER_HALF_WIDTH + 0.35),
    KART_BARRIER_HALF_WIDTH + 0.35,
    -0.44,
    12,
    true
  );
  const deckTopGeo = buildRibbonGeometry(
    TRACK_SAMPLES,
    -(KART_BARRIER_HALF_WIDTH + 0.35),
    KART_BARRIER_HALF_WIDTH + 0.35,
    0.01,
    12,
    true
  );
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const deckTop = new THREE.Mesh(deckTopGeo, deckMat);
  deckTop.receiveShadow = true;
  const deckBottom = new THREE.Mesh(
    deckGeo,
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86, metalness: 0.25, side: THREE.DoubleSide })
  );
  mainTarget.add(deckTop, deckBottom);

  // 3. Alternating Red/White FIA Apex Kerbs on Left & Right edges
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.68 });
  const leftKerbGeo = buildRibbonGeometry(
    TRACK_SAMPLES,
    -(KART_TRACK_HALF_WIDTH + 0.9),
    -KART_TRACK_HALF_WIDTH,
    0.068,
    5.5,
    true
  );
  const rightKerbGeo = buildRibbonGeometry(
    TRACK_SAMPLES,
    KART_TRACK_HALF_WIDTH,
    KART_TRACK_HALF_WIDTH + 0.9,
    0.068,
    5.5,
    true
  );
  const leftKerbMesh = new THREE.Mesh(leftKerbGeo, kerbMat);
  const rightKerbMesh = new THREE.Mesh(rightKerbGeo, kerbMat);
  leftKerbMesh.receiveShadow = true;
  rightKerbMesh.receiveShadow = true;
  mainTarget.add(leftKerbMesh, rightKerbMesh);

  // 4. Instanced SAFER Barriers, Top Guardrails, Tire Stacks, Bridge Pillars & Girders, Chevron Signs & Floodlights
  const dummy = new THREE.Object3D();
  const cWork = new THREE.Color();

  const barrierPositions: Array<{ x: number; y: number; z: number; yaw: number; bankRad: number; color: number }> = [];
  const tireStackPositions: Array<{ x: number; y: number; z: number; color: number }> = [];
  const pillarPositions: Array<{ x: number; y: number; z: number; h: number }> = [];
  const bridgeTrussPositions: Array<{ x: number; y: number; z: number; yaw: number }> = [];
  const chevronPositions: Array<{ x: number; y: number; z: number; yaw: number }> = [];
  const lampPositions: Array<{ x: number; y: number; z: number; yaw: number }> = [];

  for (let i = 0; i < TRACK_SAMPLE_COUNT; i += 2) {
    const smp = TRACK_SAMPLES[i];
    const pitOpening = smp.s < 0.045 || smp.s > 0.955;

    // Right barrier (always present)
    barrierPositions.push({
      x: smp.x + smp.rx * KART_BARRIER_HALF_WIDTH,
      y: smp.y + smp.ry * KART_BARRIER_HALF_WIDTH,
      z: smp.z + smp.rz * KART_BARRIER_HALF_WIDTH,
      yaw: smp.yaw,
      bankRad: smp.bankRad,
      color: (i / 2) % 2 === 0 ? 0xdc2626 : 0xf1f5f9,
    });

    // Left barrier (open beside paddock/pit entry & exit)
    if (!pitOpening) {
      barrierPositions.push({
        x: smp.x - smp.rx * KART_BARRIER_HALF_WIDTH,
        y: smp.y - smp.ry * KART_BARRIER_HALF_WIDTH,
        z: smp.z - smp.rz * KART_BARRIER_HALF_WIDTH,
        yaw: smp.yaw,
        bankRad: smp.bankRad,
        color: (i / 2) % 2 === 0 ? 0x0284c7 : 0xf1f5f9,
      });
    }

    // Bridge concrete support pillars + steel girder parapet panels underneath & alongside elevated sections
    if (smp.y > 3.6 && i % 4 === 0) {
      for (const side of [-KART_BARRIER_HALF_WIDTH, KART_BARRIER_HALF_WIDTH]) {
        bridgeTrussPositions.push({
          x: smp.x + smp.rx * side,
          y: smp.y + smp.ry * side,
          z: smp.z + smp.rz * side,
          yaw: smp.yaw,
        });
      }
    }
    if (smp.y > 4.2 && i % 10 === 0) {
      for (const side of [-7.5, 7.5]) {
        const px = smp.x + smp.rx * side;
        const pz = smp.z + smp.rz * side;
        if (Math.abs(px - 246) < 11.5 && pz > -152 && pz < -108) continue;
        pillarPositions.push({ x: px, y: smp.y - 0.35, z: pz, h: smp.y });
      }
    }

    // Sharp corner detection -> Turn chevron warning signs & protective tire-stack barriers
    const next = TRACK_SAMPLES[(i + 8) % TRACK_SAMPLE_COUNT];
    const cross = smp.tx * next.tz - smp.tz * next.tx;
    if (Math.abs(cross) > 0.22) {
      const outerSide = cross > 0 ? -1 : 1;
      if (i % 6 === 0) {
        chevronPositions.push({
          x: smp.x + smp.rx * outerSide * (KART_BARRIER_HALF_WIDTH + 0.95),
          y: smp.y + smp.ry * outerSide * (KART_BARRIER_HALF_WIDTH + 0.95),
          z: smp.z + smp.rz * outerSide * (KART_BARRIER_HALF_WIDTH + 0.95),
          yaw: smp.yaw,
        });
      }
      if (!pitOpening && !smp.isBridge) {
        tireStackPositions.push({
          x: smp.x + smp.rx * outerSide * (KART_BARRIER_HALF_WIDTH - 0.52),
          y: smp.y + smp.ry * outerSide * (KART_BARRIER_HALF_WIDTH - 0.52),
          z: smp.z + smp.rz * outerSide * (KART_BARRIER_HALF_WIDTH - 0.52),
          color: (i / 2) % 2 === 0 ? 0xdc2626 : 0xf8fafc,
        });
      }
    }

    // Trackside twin-head stadium floodlights every 16 samples (~36m)
    if (i % 16 === 0 && !smp.isTunnel) {
      lampPositions.push({
        x: smp.x + smp.rx * (KART_BARRIER_HALF_WIDTH + 1.35),
        y: smp.y + smp.ry * (KART_BARRIER_HALF_WIDTH + 1.35),
        z: smp.z + smp.rz * (KART_BARRIER_HALF_WIDTH + 1.35),
        yaw: smp.yaw,
      });
    }
  }

  // Concrete / SAFER Barrier Walls + Top Metallic Guardrail Cap
  const barrierGeo = new THREE.BoxGeometry(0.46, 0.92, 4.75);
  const barrierMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.08 });
  const barriersInst = new THREE.InstancedMesh(barrierGeo, barrierMat, barrierPositions.length);
  barriersInst.castShadow = true;
  barriersInst.receiveShadow = true;

  const railCapGeo = new THREE.BoxGeometry(0.18, 0.16, 4.78);
  const railCapMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 });
  const railCapsInst = new THREE.InstancedMesh(railCapGeo, railCapMat, barrierPositions.length);

  barrierPositions.forEach((b, idx) => {
    dummy.position.set(b.x, b.y + 0.46, b.z);
    dummy.rotation.set(0, b.yaw, -b.bankRad);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    barriersInst.setMatrixAt(idx, dummy.matrix);
    cWork.setHex(b.color);
    barriersInst.setColorAt(idx, cWork);

    dummy.position.set(b.x, b.y + 0.98, b.z);
    dummy.updateMatrix();
    railCapsInst.setMatrixAt(idx, dummy.matrix);
  });
  barriersInst.computeBoundingSphere();
  railCapsInst.computeBoundingSphere();
  mainTarget.add(barriersInst, railCapsInst);

  // Protective Tire Stacks (3 stacked rubber tires per station around high-G corners)
  if (tireStackPositions.length > 0) {
    const tireGeo = new THREE.TorusGeometry(0.36, 0.16, 7, 12);
    tireGeo.rotateX(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
    const tiresInst = new THREE.InstancedMesh(tireGeo, tireMat, tireStackPositions.length * 3);
    tireStackPositions.forEach((ts, idx) => {
      for (let tier = 0; tier < 3; tier++) {
        dummy.position.set(ts.x, ts.y + 0.2 + tier * 0.31, ts.z);
        dummy.rotation.set(0, (idx + tier) * 0.4, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        const i3 = idx * 3 + tier;
        tiresInst.setMatrixAt(i3, dummy.matrix);
        cWork.setHex(tier === 1 ? 0x1e293b : ts.color);
        tiresInst.setColorAt(i3, cWork);
      }
    });
    tiresInst.computeBoundingSphere();
    detailTarget.add(tiresInst);
  }

  // Overpass Bridge Concrete Piers with Flared Capitals + Steel Side Girder Parapets
  if (pillarPositions.length > 0) {
    const pillarGeo = new THREE.CylinderGeometry(0.88, 1.1, 1, 10);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.84 });
    const pillarsInst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarPositions.length);
    pillarsInst.castShadow = true;
    const capGeo = new THREE.BoxGeometry(2.6, 0.65, 2.6);
    const capsInst = new THREE.InstancedMesh(capGeo, pillarMat, pillarPositions.length);

    pillarPositions.forEach((p, idx) => {
      dummy.position.set(p.x, p.h * 0.5, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, Math.max(1, p.h), 1);
      dummy.updateMatrix();
      pillarsInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, p.h - 0.55, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      capsInst.setMatrixAt(idx, dummy.matrix);
    });
    pillarsInst.computeBoundingSphere();
    capsInst.computeBoundingSphere();
    detailTarget.add(pillarsInst, capsInst);
  }

  if (bridgeTrussPositions.length > 0) {
    const girderGeo = new THREE.BoxGeometry(0.32, 0.95, 9.2);
    const girderMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 });
    const girdersInst = new THREE.InstancedMesh(girderGeo, girderMat, bridgeTrussPositions.length);
    bridgeTrussPositions.forEach((bt, idx) => {
      dummy.position.set(bt.x, bt.y - 0.25, bt.z);
      dummy.rotation.set(0, bt.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      girdersInst.setMatrixAt(idx, dummy.matrix);
    });
    girdersInst.computeBoundingSphere();
    detailTarget.add(girdersInst);
  }

  if (chevronPositions.length > 0) {
    const chevTex = createSignCanvasTexture('>>> TURN >>>', '#0f172a', '#facc15', '#facc15');
    const chevGeo = new THREE.BoxGeometry(0.22, 1.4, 2.8);
    const chevMat = new THREE.MeshStandardMaterial({ map: chevTex, roughness: 0.4 });
    const chevInst = new THREE.InstancedMesh(chevGeo, chevMat, chevronPositions.length);
    chevronPositions.forEach((c, idx) => {
      dummy.position.set(c.x, c.y + 1.58, c.z);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      chevInst.setMatrixAt(idx, dummy.matrix);
    });
    chevInst.computeBoundingSphere();
    detailTarget.add(chevInst);
  }

  if (lampPositions.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 6.8, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 });
    const bulbGeo = new THREE.BoxGeometry(1.6, 0.24, 0.65);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampPositions.length);
    lampPositions.forEach((l, idx) => {
      dummy.position.set(l.x, l.y + 3.4, l.z);
      dummy.rotation.set(0, l.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(l.x - Math.cos(l.yaw) * 0.72, l.y + 6.75, l.z + Math.sin(l.yaw) * 0.72);
      dummy.updateMatrix();
      bulbs.setMatrixAt(idx, dummy.matrix);
    });
    poles.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    detailTarget.add(poles, bulbs);
  }

  // 5. Detailed Enclosed Tunnel (Concrete Arch Segments, Ribbed Structural Rings, Ceiling Jet Fans, LED Strips & Road Cat's-Eyes)
  const tunnelSamples = TRACK_SAMPLES.filter((s) => s.isTunnel);
  if (tunnelSamples.length > 4) {
    const tunnelArchGeo = new THREE.CylinderGeometry(10.4, 10.4, 8.2, 14, 1, true, 0, Math.PI);
    tunnelArchGeo.rotateZ(Math.PI / 2);
    tunnelArchGeo.rotateY(Math.PI / 2);
    const tunnelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.86,
      side: THREE.DoubleSide,
    });
    const ribGeo = new THREE.TorusGeometry(10.15, 0.28, 6, 16, Math.PI);
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 });
    const stripGeo = new THREE.BoxGeometry(0.46, 0.18, 5.8);
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const fanGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.35, 10);
    fanGeo.rotateX(Math.PI / 2);
    const fanMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
    const catEyeGeo = new THREE.BoxGeometry(0.24, 0.06, 0.24);
    const catEyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    const step = 3;
    const archCount = Math.ceil(tunnelSamples.length / step);
    const arches = new THREE.InstancedMesh(tunnelArchGeo, tunnelMat, archCount);
    const ribs = new THREE.InstancedMesh(ribGeo, ribMat, archCount);
    const strips = new THREE.InstancedMesh(stripGeo, stripMat, archCount);
    const fans = new THREE.InstancedMesh(fanGeo, fanMat, Math.ceil(archCount / 2));
    const catEyes = new THREE.InstancedMesh(catEyeGeo, catEyeMat, archCount * 2);

    let fanIdx = 0;
    for (let k = 0; k < archCount; k++) {
      const smp = tunnelSamples[Math.min(tunnelSamples.length - 1, k * step)];
      dummy.position.set(smp.x, smp.y, smp.z);
      dummy.rotation.set(0, smp.yaw, 0);
      dummy.scale.set(1, 0.74, 1);
      dummy.updateMatrix();
      arches.setMatrixAt(k, dummy.matrix);

      dummy.position.set(smp.x, smp.y + 0.1, smp.z);
      dummy.scale.set(1, 0.74, 1);
      dummy.updateMatrix();
      ribs.setMatrixAt(k, dummy.matrix);

      dummy.position.set(smp.x, smp.y + 7.1, smp.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      strips.setMatrixAt(k, dummy.matrix);

      if (k % 2 === 0 && fanIdx < fans.count) {
        dummy.position.set(smp.x + smp.rx * 2.4, smp.y + 6.45, smp.z + smp.rz * 2.4);
        dummy.updateMatrix();
        fans.setMatrixAt(fanIdx++, dummy.matrix);
      }

      // Reflective cat's-eye road studs along both track edges inside tunnel
      for (let side = 0; side < 2; side++) {
        const lat = side === 0 ? -KART_TRACK_HALF_WIDTH + 0.45 : KART_TRACK_HALF_WIDTH - 0.45;
        dummy.position.set(smp.x + smp.rx * lat, smp.y + 0.065, smp.z + smp.rz * lat);
        dummy.rotation.set(0, smp.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        catEyes.setMatrixAt(k * 2 + side, dummy.matrix);
      }
    }
    arches.computeBoundingSphere();
    ribs.computeBoundingSphere();
    strips.computeBoundingSphere();
    fans.computeBoundingSphere();
    catEyes.computeBoundingSphere();
    mainTarget.add(arches, ribs, strips);
    detailTarget.add(fans, catEyes);

    // Concrete Tunnel Entrance & Exit Portals with Illuminated Signs
    const portalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82 });
    for (const endSmp of [tunnelSamples[0], tunnelSamples[tunnelSamples.length - 1]]) {
      const portal = new THREE.Group();
      portal.position.set(endSmp.x, endSmp.y, endSmp.z);
      portal.rotation.y = endSmp.yaw;
      const colL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.2, 1.8), portalMat);
      colL.position.set(-KART_BARRIER_HALF_WIDTH - 0.8, 4.1, 0);
      const colR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.2, 1.8), portalMat);
      colR.position.set(KART_BARRIER_HALF_WIDTH + 0.8, 4.1, 0);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(KART_BARRIER_HALF_WIDTH * 2 + 3.6, 2.2, 1.8), portalMat);
      lintel.position.set(0, 8.1, 0);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 1.65, 2.0),
        new THREE.MeshStandardMaterial({
          map: createSignCanvasTexture('MEGA MOUNTAIN TUNNEL', '#0f172a', '#38bdf8', '#facc15'),
          roughness: 0.35,
        })
      );
      sign.position.set(0, 8.1, 0);
      portal.add(colL, colR, lintel, sign);
      mainTarget.add(portal);
    }

    // Grassy Mountain Ridge Overburden Shell arching safely above the tunnel ceiling & outside side walls
    if (tunnelSamples.length > 10) {
      const profile: Array<[number, number]> = [
        [-19.0, -1.5],
        [-12.4, 5.2],
        [-7.2, 9.4],
        [0, 11.4],
        [7.2, 9.4],
        [12.4, 5.2],
        [19.0, -1.5],
      ];
      const cols = profile.length;
      const sliceStart = 2;
      const sliceEnd = tunnelSamples.length - 2;
      const rows = sliceEnd - sliceStart;
      if (rows > 2) {
        const mPos = new Float32Array(rows * cols * 3);
        const mColors = new Float32Array(rows * cols * 3);
        const mIdx: number[] = [];
        const mGrass = new THREE.Color(0x4d7c47);
        const mRock = new THREE.Color(0x64748b);
        const mCol = new THREE.Color();

        for (let r = 0; r < rows; r++) {
          const smp = tunnelSamples[sliceStart + r];
          const endFade = Math.min(1, r / 6, (rows - 1 - r) / 6);
          const heightScale = 0.78 + 0.22 * endFade;
          for (let c = 0; c < cols; c++) {
            const [lat, dy] = profile[c];
            const vi = (r * cols + c) * 3;
            const yAdj = dy < 0 ? dy : dy * heightScale;
            mPos[vi] = smp.x + smp.rx * lat;
            mPos[vi + 1] = smp.y + yAdj;
            mPos[vi + 2] = smp.z + smp.rz * lat;

            mCol.copy(mGrass).lerp(mRock, Math.abs(lat) > 10 && Math.abs(lat) < 15 ? 0.55 : 0.12);
            mColors[vi] = mCol.r;
            mColors[vi + 1] = mCol.g;
            mColors[vi + 2] = mCol.b;

            if (r < rows - 1 && c < cols - 1) {
              const a = r * cols + c;
              const b = a + 1;
              const d = a + cols;
              const e = d + 1;
              mIdx.push(a, d, b, b, d, e);
            }
          }
        }
        const ridgeGeo = new THREE.BufferGeometry();
        ridgeGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
        ridgeGeo.setAttribute('color', new THREE.BufferAttribute(mColors, 3));
        ridgeGeo.setIndex(mIdx);
        ridgeGeo.computeVertexNormals();
        const ridgeMesh = new THREE.Mesh(
          ridgeGeo,
          new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.92,
            metalness: 0.0,
            flatShading: true,
            side: THREE.DoubleSide,
          })
        );
        ridgeMesh.receiveShadow = true;
        mainTarget.add(ridgeMesh);
      }
    }
  }

  // 5b. Overhead Sector Timing Gantries (Sector 1, Sector 2, Sector 3) + Braking Marker Boards
  const gantryTrussMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 });
  const sectorSpecs = [
    { s: 0.25, label: 'SECTOR 1 · ALPINE CAROUSEL', bg: '#0f172a', fg: '#38bdf8' },
    { s: 0.56, label: 'SECTOR 2 · MOUNTAIN TUNNEL', bg: '#0f172a', fg: '#facc15' },
    { s: 0.82, label: 'SECTOR 3 · FINAL CHICANE', bg: '#0f172a', fg: '#34d399' },
  ];
  for (const sec of sectorSpecs) {
    const idx = Math.floor(sec.s * TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT;
    const smp = TRACK_SAMPLES[idx];
    const sg = new THREE.Group();
    sg.position.set(smp.x, smp.y, smp.z);
    sg.rotation.y = smp.yaw;
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.0, 0.65), gantryTrussMat);
    pL.position.set(-KART_BARRIER_HALF_WIDTH - 0.1, 3.5, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.0, 0.65), gantryTrussMat);
    pR.position.set(KART_BARRIER_HALF_WIDTH + 0.1, 3.5, 0);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(KART_BARRIER_HALF_WIDTH * 2 + 0.8, 1.5, 0.9),
      new THREE.MeshStandardMaterial({
        map: createSignCanvasTexture(sec.label, sec.bg, sec.fg, '#f8fafc'),
        roughness: 0.38,
      })
    );
    banner.position.set(0, 6.8, 0);
    sg.add(pL, pR, banner);
    mainTarget.add(sg);
  }

  // Braking Distance Marker Boards (150m, 100m, 50m) before major hairpins
  const brakeSAnchors = [0.155, 0.455, 0.745];
  const brakeLabels = ['150', '100', '50'];
  for (const baseS of brakeSAnchors) {
    brakeLabels.forEach((lbl, bi) => {
      const sVal = (baseS + bi * 0.014) % 1;
      const smp = TRACK_SAMPLES[Math.floor(sVal * TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT];
      const bg = new THREE.Group();
      bg.position.set(
        smp.x + smp.rx * (KART_BARRIER_HALF_WIDTH + 0.8),
        smp.y + smp.ry * (KART_BARRIER_HALF_WIDTH + 0.8),
        smp.z + smp.rz * (KART_BARRIER_HALF_WIDTH + 0.8)
      );
      bg.rotation.y = smp.yaw;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.14), gantryTrussMat);
      post.position.y = 0.9;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 1.15, 1.55),
        new THREE.MeshStandardMaterial({
          map: createSignCanvasTexture(lbl, '#f8fafc', '#dc2626', '#0f172a'),
          roughness: 0.42,
        })
      );
      board.position.y = 1.95;
      bg.add(post, board);
      detailTarget.add(bg);
    });
  }

  // 6. Paddock Apron, Access Road from Chaos City Gate, Pit Garages, Race Control Tower & Gateway Arch
  const paddockPad = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 144),
    new THREE.MeshStandardMaterial({ map: sideTex, color: 0x94a3b8, roughness: 0.84 })
  );
  paddockPad.rotation.x = -Math.PI / 2;
  paddockPad.position.set(74, 0.04, 0);
  paddockPad.receiveShadow = true;
  mainTarget.add(paddockPad);

  // Connecting road from Chaos City East Avenue (x=54..66, z=0)
  const gateRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 9),
    new THREE.MeshStandardMaterial({ color: 0x2c333f, roughness: 0.82 })
  );
  gateRoad.rotation.x = -Math.PI / 2;
  gateRoad.position.set(62, 0.048, 0);
  gateRoad.receiveShadow = true;
  mainTarget.add(gateRoad);

  // Chaos City -> Kart Paddock Welcome Archway at x=60, z=0
  const archGroup = new THREE.Group();
  archGroup.position.set(60, 0, 0);
  const archPostMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.2 });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.9), archPostMat);
  postL.position.set(0, 3.1, -5.2);
  postL.castShadow = true;
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.9), archPostMat);
  postR.position.set(0, 3.1, 5.2);
  postR.castShadow = true;
  const archHeader = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.85, 11.4),
    new THREE.MeshStandardMaterial({
      map: createSignCanvasTexture('MEGA KART PADDOCK ->', '#0f172a', '#facc15', '#ef4444'),
      roughness: 0.35,
    })
  );
  archHeader.position.set(0, 6.3, 0);
  archHeader.rotation.y = Math.PI / 2;
  archGroup.add(postL, postR, archHeader);
  detailTarget.add(archGroup);

  // 4 Detailed Pit Garages along West side of Paddock
  const garageColors = [0xdc2626, 0x0284c7, 0xd97706, 0x059669];
  [-42, -22, 22, 42].forEach((gz, idx) => {
    const garage = new THREE.Group();
    garage.position.set(64, 0, gz);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 4.3, 13.5),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.74 })
    );
    body.position.y = 2.15;
    body.castShadow = true;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.58, 14.4),
      new THREE.MeshStandardMaterial({ color: garageColors[idx], roughness: 0.46, metalness: 0.25 })
    );
    roof.position.y = 4.55;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.16, 12.0),
      new THREE.MeshStandardMaterial({ color: garageColors[idx], roughness: 0.55 })
    );
    awning.position.set(4.5, 3.35, 0);
    awning.rotation.z = -0.22;
    const bayDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 2.95, 9.6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.3 })
    );
    bayDoor.position.set(3.58, 1.48, 0);
    garage.add(body, roof, awning, bayDoor);
    detailTarget.add(garage);
  });

  // Multi-story Race Control Timing Tower beside Start/Finish (x=114, z=0)
  const towerGroup = new THREE.Group();
  towerGroup.position.set(114, 0, -2);
  const towerBase = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 10.5, 6.2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 })
  );
  towerBase.position.y = 5.25;
  towerBase.castShadow = true;
  const towerDeckMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 1.0,
    envMapIntensity: 1.5,
  });
  cache?.registerClearcoatMat(towerDeckMat, 1.0);
  const towerDeck = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 3.2, 8.4),
    towerDeckMat
  );
  towerDeck.position.y = 11.8;
  const towerRoof = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.55, 9.2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 })
  );
  towerRoof.position.y = 13.65;
  const towerBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 2.6, 5.2),
    new THREE.MeshStandardMaterial({
      map: createSignCanvasTexture('RACE CONTROL', '#0f172a', '#22c55e', '#facc15'),
      roughness: 0.35,
    })
  );
  towerBoard.position.set(-3.25, 7.2, 0);
  towerGroup.add(towerBase, towerDeck, towerRoof, towerBoard);
  detailTarget.add(towerGroup);

  // 7. Start / Finish Gantry, Checkered Line, Starting Grid Boxes & 5 Countdown Lights
  const startSmp = TRACK_SAMPLES[0];
  const gantry = new THREE.Group();
  gantry.position.set(startSmp.x, startSmp.y, startSmp.z);
  gantry.rotation.y = startSmp.yaw;

  const gpL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 7.8, 0.95), gantryTrussMat);
  gpL.position.set(-KART_BARRIER_HALF_WIDTH + 0.4, 3.9, 0);
  gpL.castShadow = true;
  const gpR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 7.8, 0.95), gantryTrussMat);
  gpR.position.set(KART_BARRIER_HALF_WIDTH - 0.4, 3.9, 0);
  gpR.castShadow = true;
  const gantryBridge = new THREE.Mesh(
    new THREE.BoxGeometry(KART_BARRIER_HALF_WIDTH * 2, 1.75, 1.45),
    new THREE.MeshStandardMaterial({
      map: createSignCanvasTexture('CHAOS GRAND PRIX · START / FINISH', '#0f172a', '#f8fafc', '#facc15'),
      roughness: 0.32,
    })
  );
  gantryBridge.position.set(0, 7.5, 0);
  gantry.add(gpL, gpR, gantryBridge);

  // Checkered Finish Line Strip
  const finishLine = new THREE.Mesh(
    new THREE.PlaneGeometry(KART_TRACK_HALF_WIDTH * 2, 3.4),
    new THREE.MeshStandardMaterial({
      map: createCheckeredLineTexture(maxAniso),
      roughness: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.position.set(0, 0.06, 0);
  gantry.add(finishLine);

  // 5 Countdown Light Bulbs mounted on front & back of Gantry
  const lightMats: THREE.MeshBasicMaterial[] = [];
  const lightBox = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.2, 0.75), gantryTrussMat);
  lightBox.position.set(0, 5.95, 0);
  gantry.add(lightBox);

  const bulbSphereGeo = new THREE.SphereGeometry(0.35, 12, 10);
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    lightMats.push(mat);
    const bulbF = new THREE.Mesh(bulbSphereGeo, mat);
    bulbF.position.set(-2.2 + i * 1.1, 5.95, 0.4);
    const bulbB = new THREE.Mesh(bulbSphereGeo, mat);
    bulbB.position.set(-2.2 + i * 1.1, 5.95, -0.4);
    gantry.add(bulbF, bulbB);
  }
  circuitGroup;
  mainTarget.add(gantry);

  // Animated Checkered Flags mounted on Gantry Roof
  const flagMeshes: THREE.Mesh[] = [];
  const flagTex = createCheckeredLineTexture(maxAniso);
  const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.6 });
  for (const fx of [-KART_BARRIER_HALF_WIDTH + 0.6, KART_BARRIER_HALF_WIDTH - 0.6]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), gantryTrussMat);
    pole.position.set(fx, 9.8, 0);
    gantry.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.15), flagMat);
    flag.position.set(fx + 1.05, 10.65, 0);
    gantry.add(flag);
    flagMeshes.push(flag);
  }

  // 8 Painted Starting Grid Brackets
  const gridMarkMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (const slot of STARTING_GRID_SLOTS) {
    const slotMark = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 4), gridMarkMat);
    slotMark.rotation.x = -Math.PI / 2;
    slotMark.rotation.z = Math.PI / 4;
    slotMark.position.set(slot.x, slot.y + 0.03, slot.z);
    mainTarget.add(slotMark);
  }

  // 8. Grandstands & Spectators along Start/Finish Straight, Carousel & Hairpin
  const standDefs = [
    { x: 112, y: 0, z: -22, rotY: -Math.PI / 2 },
    { x: 112, y: 0, z: 24, rotY: -Math.PI / 2 },
    { x: 225, y: 12.0, z: -298, rotY: 0 },
    { x: 215, y: 0.5, z: 268, rotY: Math.PI },
  ];
  const standStepMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
  const standRoofMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 });
  const specGeo = new THREE.BoxGeometry(0.55, 0.9, 0.45);
  const specMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  const specCoords: Array<{ x: number; y: number; z: number; color: number }> = [];
  const palette = [0xef4444, 0x38bdf8, 0xfacc15, 0x34d399, 0xa855f7, 0xfb923c];

  for (const st of standDefs) {
    const sg = new THREE.Group();
    sg.position.set(st.x, st.y, st.z);
    sg.rotation.y = st.rotY;
    for (let row = 0; row < 4; row++) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(28, 0.75, 1.8), standStepMat);
      bench.position.set(0, 0.5 + row * 0.95, -row * 1.6);
      bench.castShadow = true;
      sg.add(bench);

      for (let col = -12; col <= 12; col += 2.2) {
        const local = new THREE.Vector3(col, 1.3 + row * 0.95, -row * 1.6);
        local.applyAxisAngle(new THREE.Vector3(0, 1, 0), st.rotY);
        specCoords.push({
          x: st.x + local.x,
          y: st.y + local.y,
          z: st.z + local.z,
          color: palette[Math.abs(Math.round(col + row)) % palette.length],
        });
      }
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(29.5, 0.4, 8.2), standRoofMat);
    canopy.position.set(0, 5.4, -2.6);
    sg.add(canopy);
    detailTarget.add(sg);
  }

  const spectatorsInst = new THREE.InstancedMesh(specGeo, specMat, specCoords.length);
  specCoords.forEach((sp, idx) => {
    dummy.position.set(sp.x, sp.y, sp.z);
    dummy.rotation.set(0, idx * 0.3, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    spectatorsInst.setMatrixAt(idx, dummy.matrix);
    cWork.setHex(sp.color);
    spectatorsInst.setColorAt(idx, cWork);
  });
  spectatorsInst.computeBoundingSphere();
  detailTarget.add(spectatorsInst);

  // 9. Animated Boost Pads on Track
  const boostMat = new THREE.MeshBasicMaterial({
    map: boostTex,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const boostGeo = new THREE.PlaneGeometry(3.4, 6.2);
  for (const bp of TRACK_BOOST_PADS) {
    const pad = new THREE.Mesh(boostGeo, boostMat);
    pad.position.set(bp.x, bp.y + 0.075, bp.z);
    pad.rotation.order = 'YXZ';
    pad.rotation.y = bp.yaw;
    pad.rotation.x = -Math.PI / 2;
    mainTarget.add(pad);
  }

  // 10. Trackside Ad Billboards
  const adSpecs = [
    { x: 109, y: 0, z: -68, yaw: -Math.PI / 2, text: 'TURBO BANANA FUEL', bg: '#facc15', fg: '#0f172a' },
    { x: 255, y: 14, z: -292, yaw: 0.2, text: 'DRIFT FOR MINI-TURBO!', bg: '#0f172a', fg: '#38bdf8' },
    { x: 356, y: 1.5, z: -165, yaw: -Math.PI / 3, text: 'TUNNEL AHEAD ->', bg: '#dc2626', fg: '#ffffff' },
    { x: 155, y: 0.8, z: 264, yaw: Math.PI, text: 'FINAL SPRINT!', bg: '#059669', fg: '#ffffff' },
  ];
  const boardPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.5 });
  for (const ad of adSpecs) {
    const g = new THREE.Group();
    g.position.set(ad.x, ad.y, ad.z);
    g.rotation.y = ad.yaw;
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.2, 6), boardPostMat);
    p1.position.set(-4.2, 2.1, 0);
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.2, 6), boardPostMat);
    p2.position.set(4.2, 2.1, 0);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 2.6, 0.35),
      new THREE.MeshStandardMaterial({ map: createSignCanvasTexture(ad.text, ad.bg, ad.fg), roughness: 0.4 })
    );
    sign.position.set(0, 4.2, 0);
    g.add(p1, p2, sign);
    detailTarget.add(g);
  }

  // 11. Dense Realistic 2-Tier Alpine Pine Forest & Landscape Boulders framing the circuit
  const treeCoords: Array<[number, number, number]> = [
    [130, 0, 50], [134, 0, -40], [126, 0, -140], [82, 0, -155],
    [150, 3.5, -225], [220, 4, -220], [305, 6, -295], [372, 2, -230],
    [290, 2, -65], [325, 2, 65], [310, 2, 125], [260, 2, 210],
    [160, 1, 200], [125, 0, 120], [82, 0, 110], [415, 2, -40],
    [418, 2, 55], [410, 2, 150], [180, 1, 282], [290, 2, 235],
    [138, 1, -190], [195, 3, -245], [268, 4, -255], [342, 4, -268],
    [352, 2, -110], [346, 2, -25], [344, 2, 32], [352, 2, 95],
    [282, 2, 165], [225, 1.5, 185], [140, 0.5, 168], [76, 0, 148],
    [68, 0, -182], [110, 2, -250], [422, 4, -145], [428, 4, 108],
    [388, 12.5, -18], [386, 13.0, 24], [389, 12.2, 56],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.46, 3.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });
  const crownGeo = new THREE.ConeGeometry(2.35, 4.6, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length * 2);
  trunks.castShadow = true;
  crowns.castShadow = true;

  const pinePalette = [0x1b4332, 0x2d6a4f, 0x386641, 0x245829];
  treeCoords.forEach(([tx, ty, tz], idx) => {
    const s = 0.95 + (idx % 4) * 0.22;
    dummy.position.set(tx, ty + 1.55 * s, tz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    // Lower tier
    dummy.position.set(tx, ty + 4.0 * s, tz);
    dummy.scale.set(s * 1.1, s, s * 1.1);
    dummy.updateMatrix();
    crowns.setMatrixAt(idx * 2, dummy.matrix);
    cWork.setHex(pinePalette[idx % pinePalette.length]);
    crowns.setColorAt(idx * 2, cWork);

    // Upper tier
    dummy.position.set(tx, ty + 5.9 * s, tz);
    dummy.rotation.set(0, idx * 0.7 + 0.5, 0);
    dummy.scale.set(s * 0.78, s * 0.85, s * 0.78);
    dummy.updateMatrix();
    crowns.setMatrixAt(idx * 2 + 1, dummy.matrix);
    cWork.setHex(pinePalette[(idx + 1) % pinePalette.length]);
    crowns.setColorAt(idx * 2 + 1, cWork);
  });
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  cache?.registerDetailShadowCaster(trunks);
  cache?.registerDetailShadowCaster(crowns);
  detailTarget.add(trunks, crowns);

  // Scenic Boulders around circuit hills & tunnel ridge
  const boulderCoords: Array<[number, number, number, number]> = [
    [354, 1.8, -48, 2.2], [358, 1.5, 72, 2.6], [418, 3.0, -76, 3.1],
    [416, 3.0, 92, 2.8], [248, 5.5, -242, 3.2], [175, 2.5, -238, 2.5],
    [292, 2.5, 242, 2.7], [138, 0.8, 224, 2.4], [74, 0.2, -138, 2.1],
  ];
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const boulderMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
  const bouldersInst = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCoords.length);
  boulderCoords.forEach(([bx, by, bz, bs], idx) => {
    dummy.position.set(bx, by + bs * 0.4, bz);
    dummy.rotation.set(idx * 0.6, idx * 1.1, idx * 0.3);
    dummy.scale.set(bs * 1.3, bs * 0.75, bs);
    dummy.updateMatrix();
    bouldersInst.setMatrixAt(idx, dummy.matrix);
  });
  bouldersInst.computeBoundingSphere();
  detailTarget.add(bouldersInst);

  return {
    update: (phase, countdownRemaining, elapsedTime, skipAmbient = false) => {
      if (!skipAmbient) {
        // Animate glowing boost pad chevrons
        boostTex.offset.y = -(elapsedTime * 1.4) % 1;

        // Wave checkered flags gently in the breeze
        for (let f = 0; f < flagMeshes.length; f++) {
          flagMeshes[f].rotation.y = Math.sin(elapsedTime * 4.2 + f * 1.3) * 0.22;
        }
      }

      // Animate 5-light F1/Kart Countdown Gantry
      if (phase === 'countdown') {
        const ceilSec = Math.ceil(countdownRemaining);
        const litCount = ceilSec >= 3 ? 2 : ceilSec === 2 ? 4 : 5;
        for (let i = 0; i < 5; i++) {
          lightMats[i].color.setHex(i < litCount ? 0xef4444 : 0x334155);
        }
      } else if (phase === 'playing') {
        for (let i = 0; i < 5; i++) {
          lightMats[i].color.setHex(0x22c55e);
        }
      } else {
        for (let i = 0; i < 5; i++) {
          lightMats[i].color.setHex(0x334155);
        }
      }
    },
  };
}
