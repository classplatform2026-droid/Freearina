import * as THREE from 'three';
import {
  FERRIS_CABIN_COLORS,
  FERRIS_CABIN_COUNT,
  FERRIS_CABIN_DIMS,
  FERRIS_CABIN_STEP,
  FERRIS_HUB,
  FERRIS_MAX_PER_CABIN,
  FERRIS_PLATFORM,
  FERRIS_STATIC_RAMPS,
  FerrisStateSnapshot,
  getCabinOccupancy,
} from '../shared/ferrisData';
import type { RampCollider } from '../shared/chaosCityData';
import { createSidewalkTexture, createSignTexture } from './textures';
import type { RenderCache } from './renderCache';

export interface Ferris3DHandle {
  root: THREE.Group;
  update: (
    state: FerrisStateSnapshot,
    elapsedSec: number,
    interpTheta: number,
    interpSway: number,
    interpDoorOpen: number,
    lowQuality?: boolean
  ) => void;
}

interface CabinVisualRefs {
  group: THREE.Group;
  doorL: THREE.Mesh;
  doorR: THREE.Mesh;
  lockBarMat: THREE.MeshBasicMaterial;
  ceilingLedMat: THREE.MeshBasicMaterial;
}

const _ledColor = new THREE.Color();

function buildRampMesh(r: RampCollider, mat: THREE.Material): THREE.Mesh {
  const hw = r.w * 0.5;
  const hd = r.d * 0.5;
  const h = r.height;
  const vertices = [
    -hw, 0, hd, hw, 0, hd, hw, h, -hd,
    -hw, 0, hd, hw, h, -hd, -hw, h, -hd,
    -hw, 0, hd, -hw, h, -hd, -hw, 0, -hd,
    hw, 0, hd, hw, 0, -hd, hw, h, -hd,
    -hw, 0, -hd, hw, h, -hd, hw, 0, -hd,
    -hw, 0, -hd, -hw, h, -hd, hw, h, -hd,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(r.x, r.y, r.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createCabinNumberAtlas(maxAniso: number): THREE.CanvasTexture {
  const cols = 6;
  const rows = 4;
  const cw = 96;
  const ch = 48;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cw;
  canvas.height = rows * ch;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < FERRIS_CABIN_COUNT; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * cw;
    const y = row * ch;
    const accent = `#${FERRIS_CABIN_COLORS[i % FERRIS_CABIN_COLORS.length].toString(16).padStart(6, '0')}`;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "Fredoka", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${i + 1}`, x + cw * 0.5, y + ch * 0.5 + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createBadgePlaneForCabin(cabinIndex: number, w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const cols = 6;
  const rows = 4;
  const col = cabinIndex % cols;
  const row = Math.floor(cabinIndex / cols);
  const u0 = col / cols;
  const u1 = (col + 1) / cols;
  // Canvas Y=0 is top; UV V=1 is top in Three.js
  const v1 = 1 - row / rows;
  const v0 = 1 - (row + 1) / rows;
  const uv = geo.attributes.uv;
  uv.setXY(0, u0, v1);
  uv.setXY(1, u1, v1);
  uv.setXY(2, u0, v0);
  uv.setXY(3, u1, v0);
  uv.needsUpdate = true;
  return geo;
}

export function buildFerrisWheel3D(scene: THREE.Scene, maxAniso: number, cache?: RenderCache): Ferris3DHandle {
  const root = new THREE.Group();
  root.name = 'giant-ferris-wheel-park';
  (cache?.zones.parkGroup ?? scene).add(root);

  const stoneTex = createSidewalkTexture(maxAniso, 8, 6);
  const plazaMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xdbe4ee, roughness: 0.84 });
  const steelFrameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, metalness: 0.62 });
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });
  const hubAccentMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.32, metalness: 0.45 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86 });
  const deckWoodMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.2 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.45 });
  const boothBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 });
  const boothGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.48,
  });
  const glassPaneMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.24,
  });
  const chromeRailMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
  const benchCushionMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });

  // =========================================================================
  // 1. NORTH PARK PLAZA, PROMENADE, ARCHWAY GATE & PERIMETER FENCE
  // =========================================================================
  const plazaPad = new THREE.Mesh(new THREE.BoxGeometry(48.0, 0.06, 35.5), plazaMat);
  plazaPad.position.set(0, 0.025, -76.25);
  plazaPad.receiveShadow = true;
  root.add(plazaPad);

  // Connecting promenade seamlessly linking North Avenue (z=-56) through North Gate (z=-59)
  const gateWalkway = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.07, 6.2), plazaMat);
  gateWalkway.position.set(0, 0.03, -58.8);
  gateWalkway.receiveShadow = true;
  root.add(gateWalkway);

  // North Gate Archway & Illuminated Overhead Marquee
  const gatePillarGeo = new THREE.BoxGeometry(1.0, 6.0, 1.0);
  for (const gx of [-5.2, 5.2]) {
    const gp = new THREE.Mesh(gatePillarGeo, hubAccentMat);
    gp.position.set(gx, 3.0, -59.2);
    gp.castShadow = true;
    gp.receiveShadow = true;
    root.add(gp);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false })
    );
    cap.position.set(gx, 6.25, -59.2);
    root.add(cap);
  }
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.35, 0.9), steelDarkMat);
  gateBeam.position.set(0, 5.65, -59.2);
  gateBeam.castShadow = true;
  root.add(gateBeam);

  const gateSignTex = createSignTexture(
    'CHAOS SKY WHEEL',
    '58M GIANT OBSERVATION WHEEL · FREE RIDE',
    '#1e1b4b',
    '#fef08a',
    '#38bdf8',
    maxAniso
  );
  const gateSignMat = new THREE.MeshBasicMaterial({ map: gateSignTex, toneMapped: false });
  for (const [sz, ry] of [[-58.73, 0], [-59.67, Math.PI]] as Array<[number, number]>) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.15), gateSignMat);
    sign.position.set(0, 5.65, sz);
    sign.rotation.y = ry;
    root.add(sign);
  }

  // Plaza perimeter fencing (West, East, North) matching city white fence style
  const plazaPosts: Array<{ x: number; z: number; rotY: number }> = [];
  for (let z = -60; z >= -93; z -= 3.3) {
    plazaPosts.push({ x: -24.2, z, rotY: Math.PI / 2 });
    plazaPosts.push({ x: 24.2, z, rotY: Math.PI / 2 });
  }
  for (let x = -23.5; x <= 23.5; x += 3.35) {
    plazaPosts.push({ x, z: -94.2, rotY: 0 });
  }
  const fPostGeo = new THREE.BoxGeometry(0.26, 1.4, 0.26);
  const fRailGeo = new THREE.BoxGeometry(3.4, 0.15, 0.12);
  const fPostInst = new THREE.InstancedMesh(fPostGeo, steelFrameMat, plazaPosts.length);
  const fRailInst = new THREE.InstancedMesh(fRailGeo, concreteMat, plazaPosts.length);
  const dummy = new THREE.Object3D();
  plazaPosts.forEach((p, i) => {
    dummy.position.set(p.x, 0.7, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fPostInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 1.05, p.z);
    dummy.updateMatrix();
    fRailInst.setMatrixAt(i, dummy.matrix);
  });
  fPostInst.computeBoundingSphere();
  fRailInst.computeBoundingSphere();
  root.add(fPostInst, fRailInst);

  // Decorative plaza lamps (matching FERRIS_STATIC_CYLINDERS)
  const lampPostGeo = new THREE.CylinderGeometry(0.11, 0.16, 4.1, 8);
  const lampBulbGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, toneMapped: false });
  for (const [lx, lz] of [
    [-5.2, -63.2],
    [5.2, -63.2],
    [-14.5, -66.0],
    [14.5, -66.0],
  ]) {
    const pole = new THREE.Mesh(lampPostGeo, steelDarkMat);
    pole.position.set(lx, 2.05, lz);
    pole.castShadow = true;
    const bulb = new THREE.Mesh(lampBulbGeo, lampBulbMat);
    bulb.position.set(lx, 4.2, lz);
    root.add(pole, bulb);
  }

  // Entrance Queue Stanchions & Velvet Ropes leading toward West Entry Ramp (-4.2)
  const queuePostCoords: Array<[number, number]> = [
    [-6.2, -60.6],
    [-6.2, -62.4],
    [-2.4, -60.6],
    [-2.4, -62.4],
    [2.4, -60.6],
    [2.4, -62.4],
    [6.2, -60.6],
    [6.2, -62.4],
  ];
  const stPostGeo = new THREE.CylinderGeometry(0.06, 0.14, 1.0, 8);
  const stPostMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.7 });
  const stInst = new THREE.InstancedMesh(stPostGeo, stPostMat, queuePostCoords.length);
  queuePostCoords.forEach(([qx, qz], i) => {
    dummy.position.set(qx, 0.5, qz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stInst.setMatrixAt(i, dummy.matrix);
  });
  stInst.computeBoundingSphere();
  root.add(stInst);

  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.6 });
  for (const rx of [-6.2, -2.4, 2.4, 6.2]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.8, 6), ropeMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.set(rx, 0.85, -61.5);
    root.add(rope);
  }

  // =========================================================================
  // 2. BOARDING PLATFORM, RAMPS, GATES, OPERATOR BOOTH & LIVE STATUS BOARD
  // =========================================================================
  const platDeck = new THREE.Mesh(
    new THREE.BoxGeometry(FERRIS_PLATFORM.w, FERRIS_PLATFORM.y, FERRIS_PLATFORM.d),
    deckWoodMat
  );
  platDeck.position.set(FERRIS_PLATFORM.x, FERRIS_PLATFORM.y * 0.5, FERRIS_PLATFORM.z);
  platDeck.receiveShadow = true;
  platDeck.castShadow = true;
  root.add(platDeck);

  // Yellow hazard boarding strip at berth edge
  const berthStrip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 0.42), railMat);
  berthStrip.position.set(0, FERRIS_PLATFORM.y + 0.015, -74.08);
  root.add(berthStrip);

  // North exit/inspection deck behind wheel (z=-79.2)
  const northDeck = new THREE.Mesh(new THREE.BoxGeometry(12.0, 1.6, 3.0), deckWoodMat);
  northDeck.position.set(0, 0.8, -79.2);
  northDeck.receiveShadow = true;
  root.add(northDeck);

  // Entry & Exit Ramps matching FERRIS_STATIC_RAMPS
  for (const r of FERRIS_STATIC_RAMPS) {
    const rampMat = new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.72 });
    root.add(buildRampMesh(r, rampMat));
  }

  // Platform Safety Railings (matching collider positions)
  const addRailSegment = (x: number, y: number, z: number, w: number, d: number) => {
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), railMat);
    topBar.position.set(x, y + 1.0, z);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), steelFrameMat);
    midBar.position.set(x, y + 0.55, z);
    root.add(topBar, midBar);
    const span = Math.max(w, d);
    const alongX = w >= d;
    const count = Math.max(2, Math.round(span / 1.5) + 1);
    const pGeo = new THREE.BoxGeometry(0.1, 1.02, 0.1);
    for (let k = 0; k < count; k++) {
      const t = count === 1 ? 0 : k / (count - 1) - 0.5;
      const post = new THREE.Mesh(pGeo, steelDarkMat);
      post.position.set(x + (alongX ? t * (w - 0.15) : 0), y + 0.51, z + (!alongX ? t * (d - 0.15) : 0));
      root.add(post);
    }
  };
  addRailSegment(-4.25, 1.6, -74.15, 5.9, 0.18);
  addRailSegment(4.25, 1.6, -74.15, 5.9, 0.18);
  addRailSegment(-7.05, 1.6, -70.6, 0.18, 7.1);
  addRailSegment(7.05, 1.6, -70.6, 0.18, 7.1);
  addRailSegment(0, 1.6, -67.05, 4.8, 0.18);
  addRailSegment(0, 1.6, -80.55, 12.0, 0.18);

  // Animated Platform Boarding Gates at x = ±0.65, z = -74.15
  const platGateMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.4 });
  const platGateGeo = new THREE.BoxGeometry(1.22, 0.96, 0.1);
  const platGateL = new THREE.Mesh(platGateGeo, platGateMat);
  const platGateR = new THREE.Mesh(platGateGeo, platGateMat);
  platGateL.position.set(-0.63, 2.1, -74.15);
  platGateR.position.set(0.63, 2.1, -74.15);
  root.add(platGateL, platGateR);

  // Operator Booth on West end of boarding deck (-5.4, 1.6, -71.2)
  const boothGroup = new THREE.Group();
  boothGroup.position.set(-5.4, 1.6, -71.2);
  const boothBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 2.1), boothBlueMat);
  boothBase.position.y = 0.525;
  boothBase.castShadow = true;
  const boothGlass = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.05, 1.95), boothGlassMat);
  boothGlass.position.y = 1.55;
  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.25, 2.45), steelDarkMat);
  boothRoof.position.y = 2.2;
  boothRoof.castShadow = true;
  const boothConsole = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.55), steelDarkMat);
  boothConsole.position.set(0.55, 1.12, 0);
  const consoleGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 0.28),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false })
  );
  consoleGlow.position.set(0.55, 1.24, 0);
  consoleGlow.rotation.x = -Math.PI / 2;
  const boothSignTex = createSignTexture('OPERATOR', 'SKY WHEEL CONTROL', '#0f172a', '#fde047', '#38bdf8', maxAniso);
  const boothSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.52),
    new THREE.MeshBasicMaterial({ map: boothSignTex, toneMapped: false })
  );
  boothSign.position.set(1.12, 2.02, 0);
  boothSign.rotation.y = Math.PI / 2;
  boothGroup.add(boothBase, boothGlass, boothRoof, boothConsole, consoleGlow, boothSign);
  root.add(boothGroup);

  // Safety Sign Placard on East side of Entry Queue
  const safetyTex = createSignTexture(
    'SAFETY RULES',
    'MAX 4/CABIN · AUTO-LOCK DOORS · STAY INSIDE',
    '#7f1d1d',
    '#ffffff',
    '#fbbf24',
    maxAniso
  );
  const safetyPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.1, 6), steelDarkMat);
  safetyPost.position.set(-2.6, 2.65, -67.3);
  const safetyBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.95, 0.08),
    [
      steelDarkMat,
      steelDarkMat,
      steelDarkMat,
      steelDarkMat,
      new THREE.MeshBasicMaterial({ map: safetyTex, toneMapped: false }),
      steelDarkMat,
    ]
  );
  safetyBoard.position.set(-2.6, 3.65, -67.3);
  root.add(safetyPost, safetyBoard);

  // Dynamic Live Boarding Indicator Display Board above East berth rail (x=3.1, y=3.6, z=-73.9)
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 512;
  boardCanvas.height = 192;
  const boardCtx = boardCanvas.getContext('2d')!;
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = maxAniso;

  const boardPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.0, 6), steelDarkMat);
  boardPost.position.set(3.2, 2.6, -73.95);
  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.85, 1.15, 0.14),
    [
      steelDarkMat,
      steelDarkMat,
      steelDarkMat,
      steelDarkMat,
      new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }),
      steelDarkMat,
    ]
  );
  boardFrame.position.set(3.2, 3.7, -73.95);
  root.add(boardPost, boardFrame);

  let lastBoardKey = '';
  const redrawBoard = (cabinNum: number, riders: number, phase: string, doorVal: number) => {
    const doorOpen = doorVal >= 0.45;
    const statusLabel =
      phase === 'boarding'
        ? doorOpen
          ? 'DOORS OPEN · BOARD NOW'
          : 'OPENING DOORS...'
        : phase === 'decelerating'
          ? 'DOCKING AT STATION...'
          : phase === 'accelerating'
            ? 'DOORS LOCKED · DEPARTING'
            : 'ROTATING · PRESS [E] TO DOCK';
    const key = `${cabinNum}|${riders}|${statusLabel}`;
    if (key === lastBoardKey) return;
    lastBoardKey = key;

    boardCtx.fillStyle = '#090d1f';
    boardCtx.fillRect(0, 0, 512, 192);
    boardCtx.strokeStyle = doorOpen ? '#22c55e' : '#38bdf8';
    boardCtx.lineWidth = 8;
    boardCtx.strokeRect(6, 6, 500, 180);

    boardCtx.fillStyle = '#94a3b8';
    boardCtx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
    boardCtx.textAlign = 'left';
    boardCtx.fillText('CHAOS SKY WHEEL · STATION 1', 24, 38);

    boardCtx.fillStyle = '#fde047';
    boardCtx.font = 'bold 46px "Fredoka", "Plus Jakarta Sans", sans-serif';
    boardCtx.fillText(`CABIN #${cabinNum}`, 24, 96);

    boardCtx.textAlign = 'right';
    boardCtx.fillStyle = riders >= FERRIS_MAX_PER_CABIN ? '#fb7185' : '#34d399';
    boardCtx.font = 'bold 38px "JetBrains Mono", monospace';
    boardCtx.fillText(`${riders}/${FERRIS_MAX_PER_CABIN}`, 484, 94);

    boardCtx.textAlign = 'center';
    boardCtx.fillStyle = doorOpen ? '#4ade80' : '#38bdf8';
    boardCtx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    boardCtx.fillText(statusLabel, 256, 154);

    boardTex.needsUpdate = true;
  };
  redrawBoard(1, 0, 'cruising', 0);

  // =========================================================================
  // 3. HEAVY SUPPORT A-FRAME PILLARS, CONCRETE FOOTINGS & CENTRAL HUB
  // =========================================================================
  const footGeo = new THREE.BoxGeometry(2.4, 1.4, 2.4);
  for (const [fx, fz] of [
    [-11.4, -70.0],
    [11.4, -70.0],
    [-11.4, -82.0],
    [11.4, -82.0],
  ]) {
    const foot = new THREE.Mesh(footGeo, concreteMat);
    foot.position.set(fx, 0.7, fz);
    foot.castShadow = true;
    foot.receiveShadow = true;
    root.add(foot);
  }

  // 4 angled steel A-frame truss legs connecting footings to hub bearings (z = -73.2 and -78.8)
  const addStrutBetween = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    radius: number,
    mat: THREE.Material,
    castShadow = true
  ) => {
    const dist = p1.distanceTo(p2);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.12, dist, 8), mat);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    mesh.castShadow = castShadow;
    root.add(mesh);
  };

  const southHub = new THREE.Vector3(0, FERRIS_HUB.y, FERRIS_HUB.z + 2.8);
  const northHub = new THREE.Vector3(0, FERRIS_HUB.y, FERRIS_HUB.z - 2.8);
  const legSW = new THREE.Vector3(-11.4, 1.2, -70.0);
  const legSE = new THREE.Vector3(11.4, 1.2, -70.0);
  const legNW = new THREE.Vector3(-11.4, 1.2, -82.0);
  const legNE = new THREE.Vector3(11.4, 1.2, -82.0);

  addStrutBetween(legSW, southHub, 0.42, steelFrameMat);
  addStrutBetween(legSE, southHub, 0.42, steelFrameMat);
  addStrutBetween(legNW, northHub, 0.42, steelFrameMat);
  addStrutBetween(legNE, northHub, 0.42, steelFrameMat);

  // Horizontal cross-bracing tie beams at mid-height on each A-frame & side trusses
  for (const frac of [0.36, 0.68]) {
    addStrutBetween(
      legSW.clone().lerp(southHub, frac),
      legSE.clone().lerp(southHub, frac),
      0.22,
      steelDarkMat,
      false
    );
    addStrutBetween(
      legNW.clone().lerp(northHub, frac),
      legNE.clone().lerp(northHub, frac),
      0.22,
      steelDarkMat,
      false
    );
    addStrutBetween(
      legSW.clone().lerp(southHub, frac),
      legNW.clone().lerp(northHub, frac),
      0.18,
      steelDarkMat,
      false
    );
    addStrutBetween(
      legSE.clone().lerp(southHub, frac),
      legNE.clone().lerp(northHub, frac),
      0.18,
      steelDarkMat,
      false
    );
  }

  // Stationary hub axle & bearing housings
  const mainAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 7.2, 16),
    steelDarkMat
  );
  mainAxle.rotation.x = Math.PI / 2;
  mainAxle.position.set(FERRIS_HUB.x, FERRIS_HUB.y, FERRIS_HUB.z);
  root.add(mainAxle);

  for (const bz of [FERRIS_HUB.z + 2.8, FERRIS_HUB.z - 2.8]) {
    const bearing = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 1.25, 14), hubAccentMat);
    bearing.rotation.x = Math.PI / 2;
    bearing.position.set(FERRIS_HUB.x, FERRIS_HUB.y, bz);
    root.add(bearing);
  }

  // =========================================================================
  // 4. MECHANICAL ROTATING WHEEL GROUP (ALL RIMS, SPOKES, LEDS & 24 CABINS)
  // =========================================================================
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(FERRIS_HUB.x, FERRIS_HUB.y, FERRIS_HUB.z);
  root.add(wheelGroup);

  // Rotating drive drum + 12-ray glowing hub star
  const hubDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 3.6, 24), hubAccentMat);
  hubDrum.rotation.x = Math.PI / 2;
  wheelGroup.add(hubDrum);

  const starRayGeo = new THREE.BoxGeometry(0.28, 4.4, 0.16);
  const starRayMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
  for (const sz of [1.88, -1.88]) {
    const starDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.18, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false })
    );
    starDisc.rotation.x = Math.PI / 2;
    starDisc.position.z = sz;
    wheelGroup.add(starDisc);

    for (let r = 0; r < 6; r++) {
      const ray = new THREE.Mesh(starRayGeo, starRayMat);
      ray.position.z = sz;
      ray.rotation.z = (r / 6) * Math.PI;
      wheelGroup.add(ray);
    }
  }

  // Twin outer steel rims & twin inner truss rims
  const outerRimGeo = new THREE.TorusGeometry(FERRIS_HUB.wheelRadius, 0.22, 6, 48);
  const innerRimGeo = new THREE.TorusGeometry(FERRIS_HUB.innerRadius, 0.16, 6, 48);
  for (const rz of [-1.45, 1.45]) {
    const outerRim = new THREE.Mesh(outerRimGeo, steelFrameMat);
    outerRim.position.z = rz;
    wheelGroup.add(outerRim);
  }
  for (const rz of [-1.35, 1.35]) {
    const innerRim = new THREE.Mesh(innerRimGeo, hubAccentMat);
    innerRim.position.z = rz;
    wheelGroup.add(innerRim);
  }

  // Instanced radial spokes (48), truss struts (48), and cabin cross-axles (24)
  const spokeLen = FERRIS_HUB.wheelRadius - 2.1;
  const spokeGeo = new THREE.CylinderGeometry(0.085, 0.12, spokeLen, 5);
  const spokeInst = new THREE.InstancedMesh(spokeGeo, steelFrameMat, FERRIS_CABIN_COUNT * 2);

  const trussLen = Math.hypot(
    FERRIS_HUB.wheelRadius - FERRIS_HUB.innerRadius,
    (FERRIS_HUB.wheelRadius * Math.PI * 2) / FERRIS_CABIN_COUNT
  );
  const trussGeo = new THREE.BoxGeometry(0.11, trussLen * 0.58, 0.11);
  const trussInst = new THREE.InstancedMesh(trussGeo, steelDarkMat, FERRIS_CABIN_COUNT * 2);

  const axleGeo = new THREE.CylinderGeometry(0.12, 0.12, 2.95, 6);
  axleGeo.rotateX(Math.PI / 2);
  const axleInst = new THREE.InstancedMesh(axleGeo, steelDarkMat, FERRIS_CABIN_COUNT);

  let sIdx = 0;
  for (let i = 0; i < FERRIS_CABIN_COUNT; i++) {
    const ang = i * FERRIS_CABIN_STEP - Math.PI * 0.5;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const midR = 2.1 + spokeLen * 0.5;

    for (const rz of [-1.42, 1.42]) {
      dummy.position.set(ca * midR, sa * midR, rz);
      dummy.rotation.set(0, 0, ang - Math.PI * 0.5);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      spokeInst.setMatrixAt(sIdx, dummy.matrix);

      // Diagonal rim-to-inner-ring brace
      const bAng = ang + FERRIS_CABIN_STEP * 0.5;
      const midBraceR = (FERRIS_HUB.wheelRadius + FERRIS_HUB.innerRadius) * 0.5;
      dummy.position.set(Math.cos(bAng) * midBraceR, Math.sin(bAng) * midBraceR, rz);
      dummy.rotation.set(0, 0, bAng + 0.55);
      dummy.updateMatrix();
      trussInst.setMatrixAt(sIdx, dummy.matrix);
      sIdx++;
    }

    dummy.position.set(ca * FERRIS_HUB.pivotRadius, sa * FERRIS_HUB.pivotRadius, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    axleInst.setMatrixAt(i, dummy.matrix);
  }
  spokeInst.computeBoundingSphere();
  trussInst.computeBoundingSphere();
  axleInst.computeBoundingSphere();
  wheelGroup.add(spokeInst, trussInst, axleInst);

  // Decorative Instanced LED Bulbs around outer rim (96), inner rim (48), and spokes (144)
  const totalLeds = 96 + 48 + 144;
  const ledGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, totalLeds);
  ledInst.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  let ledCursor = 0;

  // 96 outer rim bulbs (48 per side)
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const x = Math.cos(a) * (FERRIS_HUB.wheelRadius + 0.25);
    const y = Math.sin(a) * (FERRIS_HUB.wheelRadius + 0.25);
    for (const lz of [-1.52, 1.52]) {
      dummy.position.set(x, y, lz);
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ledInst.setMatrixAt(ledCursor++, dummy.matrix);
    }
  }
  // 48 inner rim bulbs (24 per side)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x = Math.cos(a) * (FERRIS_HUB.innerRadius - 0.16);
    const y = Math.sin(a) * (FERRIS_HUB.innerRadius - 0.16);
    for (const lz of [-1.42, 1.42]) {
      dummy.position.set(x, y, lz);
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(0.85, 0.85, 0.85);
      dummy.updateMatrix();
      ledInst.setMatrixAt(ledCursor++, dummy.matrix);
    }
  }
  // 144 radial spoke bulbs (24 angles x 3 radial rings x 2 sides)
  for (let i = 0; i < FERRIS_CABIN_COUNT; i++) {
    const a = i * FERRIS_CABIN_STEP - Math.PI * 0.5;
    for (const rad of [7.5, 13.5, 19.5]) {
      for (const lz of [-1.45, 1.45]) {
        dummy.position.set(Math.cos(a) * rad, Math.sin(a) * rad, lz);
        dummy.rotation.set(0, 0, a);
        dummy.scale.set(0.75, 0.75, 0.75);
        dummy.updateMatrix();
        ledInst.setMatrixAt(ledCursor++, dummy.matrix);
      }
    }
  }
  ledInst.computeBoundingSphere();
  wheelGroup.add(ledInst);

  // =========================================================================
  // 5. 24 FUNCTIONAL PASSENGER CABINS WITH SHARED GEOMETRY & SEATS/DOORS/RAILS
  // =========================================================================
  const cabW = FERRIS_CABIN_DIMS.width;
  const cabD = FERRIS_CABIN_DIMS.depth;
  const drop = FERRIS_CABIN_DIMS.hangerDrop;

  const hangerPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.58, 6);
  const yokeBarGeo = new THREE.BoxGeometry(cabW + 0.18, 0.1, 0.1);
  const floorGeo = new THREE.BoxGeometry(cabW, 0.1, cabD);
  const roofGeo = new THREE.BoxGeometry(cabW + 0.16, 0.14, cabD + 0.16);
  const roofCapGeo = new THREE.CylinderGeometry(0.45, 0.75, 0.24, 4);
  roofCapGeo.rotateY(Math.PI * 0.25);
  const cornerPostGeo = new THREE.BoxGeometry(0.085, 2.28, 0.085);
  const skirtSideGeo = new THREE.BoxGeometry(0.08, 0.74, cabD - 0.12);
  const skirtNorthGeo = new THREE.BoxGeometry(cabW - 0.12, 0.74, 0.08);
  const glassSideGeo = new THREE.BoxGeometry(0.04, 1.46, cabD - 0.18);
  const glassNorthGeo = new THREE.BoxGeometry(cabW - 0.18, 1.46, 0.04);
  const railSideGeo = new THREE.BoxGeometry(0.05, 0.055, cabD - 0.14);
  const railNorthGeo = new THREE.BoxGeometry(cabW - 0.14, 0.055, 0.05);
  const doorGeo = new THREE.BoxGeometry(cabW * 0.34, 1.65, 0.065);
  const benchBaseGeo = new THREE.BoxGeometry(cabW - 0.36, 0.38, 0.44);
  const benchPadGeo = new THREE.BoxGeometry(cabW - 0.38, 0.09, 0.42);
  const ceilingLedGeo = new THREE.BoxGeometry(0.65, 0.06, 0.35);
  const lockBarGeo = new THREE.BoxGeometry(0.6, 0.07, 0.08);

  const cabinColorMats = FERRIS_CABIN_COLORS.map(
    (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.42, metalness: 0.22 })
  );
  const badgeAtlasTex = createCabinNumberAtlas(maxAniso);
  const badgeMat = new THREE.MeshBasicMaterial({ map: badgeAtlasTex, toneMapped: false });

  const cabins: CabinVisualRefs[] = [];
  for (let i = 0; i < FERRIS_CABIN_COUNT; i++) {
    const rimAngle = i * FERRIS_CABIN_STEP - Math.PI * 0.5;
    const cGroup = new THREE.Group();
    cGroup.position.set(
      Math.cos(rimAngle) * FERRIS_HUB.pivotRadius,
      Math.sin(rimAngle) * FERRIS_HUB.pivotRadius,
      0
    );
    wheelGroup.add(cGroup);

    const accentMat = cabinColorMats[i % cabinColorMats.length];

    // Hanger arms from axle down to cabin roof
    for (const hx of [-cabW * 0.48, cabW * 0.48]) {
      const arm = new THREE.Mesh(hangerPostGeo, steelDarkMat);
      arm.position.set(hx, -0.26, 0);
      cGroup.add(arm);
    }
    const yoke = new THREE.Mesh(yokeBarGeo, steelDarkMat);
    yoke.position.set(0, -0.49, 0);
    cGroup.add(yoke);

    // Floor deck (y = -drop)
    const floor = new THREE.Mesh(floorGeo, steelDarkMat);
    floor.position.set(0, -drop - 0.04, 0);
    floor.receiveShadow = true;
    cGroup.add(floor);

    // Roof canopy (y = -drop + 2.28 = -0.47)
    const roofY = -drop + FERRIS_CABIN_DIMS.height;
    const roof = new THREE.Mesh(roofGeo, accentMat);
    roof.position.set(0, roofY, 0);
    cGroup.add(roof);

    const roofCap = new THREE.Mesh(roofCapGeo, steelFrameMat);
    roofCap.position.set(0, roofY + 0.16, 0);
    cGroup.add(roofCap);

    // Cabin # badge on South roof valance & North bench back
    const badgeGeo = createBadgePlaneForCabin(i, 0.72, 0.36);
    const badgeFront = new THREE.Mesh(badgeGeo, badgeMat);
    badgeFront.position.set(0, roofY - 0.22, cabD * 0.5 + 0.04);
    const badgeBack = new THREE.Mesh(badgeGeo, badgeMat);
    badgeBack.position.set(0, roofY - 0.22, -cabD * 0.5 - 0.04);
    badgeBack.rotation.y = Math.PI;
    cGroup.add(badgeFront, badgeBack);

    // 4 Corner structural posts
    for (const cx of [-cabW * 0.48, cabW * 0.48]) {
      for (const cz of [-cabD * 0.48, cabD * 0.48]) {
        const post = new THREE.Mesh(cornerPostGeo, steelFrameMat);
        post.position.set(cx, -drop + FERRIS_CABIN_DIMS.height * 0.5, cz);
        cGroup.add(post);
      }
    }

    // Side & North lower skirts, panoramic safety glass & waist safety rails
    for (const sx of [-cabW * 0.48, cabW * 0.48]) {
      const skirt = new THREE.Mesh(skirtSideGeo, accentMat);
      skirt.position.set(sx, -drop + 0.37, 0);
      const glass = new THREE.Mesh(glassSideGeo, glassPaneMat);
      glass.position.set(sx, -drop + 1.48, 0);
      const rail = new THREE.Mesh(railSideGeo, chromeRailMat);
      rail.position.set(sx, -drop + 0.96, 0);
      cGroup.add(skirt, glass, rail);
    }

    const northSkirt = new THREE.Mesh(skirtNorthGeo, accentMat);
    northSkirt.position.set(0, -drop + 0.37, -cabD * 0.48);
    const northGlass = new THREE.Mesh(glassNorthGeo, glassPaneMat);
    northGlass.position.set(0, -drop + 1.48, -cabD * 0.48);
    const northRail = new THREE.Mesh(railNorthGeo, chromeRailMat);
    northRail.position.set(0, -drop + 0.96, -cabD * 0.48);
    cGroup.add(northSkirt, northGlass, northRail);

    // Two cushioned passenger benches (South & North inside cabin)
    for (const bz of [-0.54, 0.54]) {
      const bBase = new THREE.Mesh(benchBaseGeo, accentMat);
      bBase.position.set(0, -drop + 0.19, bz);
      const bPad = new THREE.Mesh(benchPadGeo, benchCushionMat);
      bPad.position.set(0, -drop + 0.41, bz);
      cGroup.add(bBase, bPad);
    }

    // Dual sliding doors on South boarding side (z = +cabD * 0.48)
    const doorL = new THREE.Mesh(doorGeo, accentMat);
    doorL.position.set(-cabW * 0.18, -drop + 0.85, cabD * 0.48);
    const doorR = new THREE.Mesh(doorGeo, accentMat);
    doorR.position.set(cabW * 0.18, -drop + 0.85, cabD * 0.48);
    cGroup.add(doorL, doorR);

    // Decorative cabin ceiling light & door lock indicator LED
    const ceilingLedMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, toneMapped: false });
    const ceilingLed = new THREE.Mesh(ceilingLedGeo, ceilingLedMat);
    ceilingLed.position.set(0, roofY - 0.08, 0);
    cGroup.add(ceilingLed);

    const lockBarMat = new THREE.MeshBasicMaterial({ color: 0xef4444, toneMapped: false });
    const lockBar = new THREE.Mesh(lockBarGeo, lockBarMat);
    lockBar.position.set(0, -drop + 1.78, cabD * 0.51);
    cGroup.add(lockBar);

    cabins.push({ group: cGroup, doorL, doorR, lockBarMat, ceilingLedMat });
  }

  let frameSkip = 0;

  const update = (
    state: FerrisStateSnapshot,
    elapsedSec: number,
    interpTheta: number,
    interpSway: number,
    interpDoorOpen: number,
    lowQuality = false
  ) => {
    // Mechanical rotation: rotate entire wheelGroup as a rigid body, counter-rotate cabin pivots
    wheelGroup.rotation.z = interpTheta;
    const counterZ = -interpTheta + interpSway;

    for (let i = 0; i < FERRIS_CABIN_COUNT; i++) {
      const cab = cabins[i];
      cab.group.rotation.z = counterZ;

      // Only docked cabin opens doors smoothly; all other cabins keep doors locked
      const dOpen = i === state.dockedCabinIndex ? interpDoorOpen : 0;
      cab.doorL.position.x = -cabW * 0.18 - dOpen * 0.56;
      cab.doorR.position.x = cabW * 0.18 + dOpen * 0.56;
      cab.lockBarMat.color.setHex(dOpen >= 0.45 ? 0x22c55e : 0xef4444);
    }

    // Platform station gates open symmetrically in sync with cabin doors
    platGateL.position.x = -0.63 - interpDoorOpen * 1.05;
    platGateR.position.x = 0.63 + interpDoorOpen * 1.05;

    // Live Boarding Indicator Board (redrawn only on text change)
    const dockedOcc = getCabinOccupancy(state, state.dockedCabinIndex);
    redrawBoard(state.dockedCabinIndex + 1, dockedOcc.length, state.phase, interpDoorOpen);

    // Animated Carnival LED Light Show (throttle color upload on lowQuality Android tier)
    frameSkip++;
    if (!lowQuality || frameSkip % 2 === 0) {
      let cursor = 0;
      const t = elapsedSec;
      for (let i = 0; i < 48; i++) {
        const hue = ((i / 48 + t * 0.08) % 1 + 1) % 1;
        const pulse = 0.55 + 0.45 * Math.sin(t * 4.0 - i * 0.45);
        _ledColor.setHSL(hue, 0.92, 0.42 + pulse * 0.25);
        ledInst.setColorAt(cursor++, _ledColor);
        ledInst.setColorAt(cursor++, _ledColor);
      }
      for (let i = 0; i < 24; i++) {
        const hue = ((i / 24 - t * 0.11) % 1 + 1) % 1;
        _ledColor.setHSL(hue, 0.95, 0.58);
        ledInst.setColorAt(cursor++, _ledColor);
        ledInst.setColorAt(cursor++, _ledColor);
      }
      for (let i = 0; i < FERRIS_CABIN_COUNT; i++) {
        for (let r = 0; r < 3; r++) {
          const hue = ((i / FERRIS_CABIN_COUNT + r * 0.15 + t * 0.15) % 1 + 1) % 1;
          const wave = 0.5 + 0.5 * Math.sin(t * 5.2 - r * 1.1 + i * 0.4);
          _ledColor.setHSL(hue, 0.9, 0.4 + wave * 0.28);
          ledInst.setColorAt(cursor++, _ledColor);
          ledInst.setColorAt(cursor++, _ledColor);
        }
      }
      if (ledInst.instanceColor) {
        ledInst.instanceColor.needsUpdate = true;
      }
    }
  };

  return { root, update };
}
