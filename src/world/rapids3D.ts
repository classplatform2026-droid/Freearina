import * as THREE from 'three';
import {
  RAPIDS_OBSTACLES,
  RAPIDS_RAFT_RADIUS,
  RAPIDS_SEAT_COUNT,
  RAPIDS_SEAT_RING_RADIUS,
  RAPIDS_STATIC_BOXES,
  RAPIDS_STATIC_RAMPS,
  RAPIDS_STATION,
  RAPIDS_TRACK_SAMPLES,
  RAPIDS_ZONES,
  RapidsRaftState,
  evaluateRapidsTrack,
} from '../shared/rapidsData';
import { createBarkTexture, createSidewalkTexture } from './textures';
import type { RenderCache } from './renderCache';

export interface Rapids3DHandle {
  root: THREE.Group;
  dropletGroup: THREE.Group;
  update: (
    raft: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      roll: number;
      speed: number;
      vx: number;
      vz: number;
      inTunnel: boolean;
      inWaterfall: boolean;
      inWhirlpool: boolean;
      splashIntensity: number;
      bumpIntensity: number;
    },
    elapsedSec: number,
    dt: number,
    localRidingRapids: boolean,
    camX?: number,
    camZ?: number
  ) => void;
  dispose: () => void;
}

function makeRapidsBannerTexture(
  title: string,
  subtitle: string,
  bg = '#082f49',
  border = '#38bdf8',
  textCol = '#facc15'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = textCol;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(subtitle, 256, 88);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Build continuous U-channel trough geometry along closed river spline
function buildRapidsTroughGeometry(): THREE.BufferGeometry {
  const samples = RAPIDS_TRACK_SAMPLES;
  const n = samples.length;
  // Cross section offsets (lateral frac/offset, yOffset, color RGB)
  const ptsPerRing = 8;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBank = new THREE.Color(0x64748b);
  const cCoping = new THREE.Color(0x0284c7);
  const cWall = new THREE.Color(0x475569);
  const cBed = new THREE.Color(0x1e293b);
  const cUnder = new THREE.Color(0x334155);

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const hw = s.halfWidth;
    const wallTopY = 1.48;
    const bedY = -0.68;
    const keelY = -1.25;

    // 8 points wrapping U-channel from left outer lip -> inner wall -> bed -> right inner wall -> right outer lip -> keel
    const ring: Array<[number, number, THREE.Color]> = [
      [-(hw + 1.35), wallTopY + 0.05, cBank],
      [-hw, wallTopY, cCoping],
      [-(hw - 0.35), bedY, cWall],
      [0, bedY - 0.12, cBed],
      [hw - 0.35, bedY, cWall],
      [hw, wallTopY, cCoping],
      [hw + 1.35, wallTopY + 0.05, cBank],
      [0, keelY, cUnder],
    ];

    for (let k = 0; k < ptsPerRing; k++) {
      const [lat, dy, col] = ring[k];
      positions.push(s.pos.x + s.right.x * lat, s.pos.y + dy, s.pos.z + s.right.z * lat);
      colors.push(col.r, col.g, col.b);
    }
  }

  for (let i = 0; i < n; i++) {
    const a = i * ptsPerRing;
    const b = (i + 1) * ptsPerRing;
    for (let k = 0; k < ptsPerRing; k++) {
      const kNext = (k + 1) % ptsPerRing;
      indices.push(a + k, b + k, b + kNext);
      indices.push(a + k, b + kNext, a + kNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Build single lightweight subdivided river water ribbon geometry with wave/whirlpool/speed attributes
function buildRapidsWaterGeometry(): THREE.BufferGeometry {
  const samples = RAPIDS_TRACK_SAMPLES;
  const n = samples.length;
  const acrossSegs = 6;
  const vertsPerRing = acrossSegs + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const zones: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const smp = samples[i % n];
    const hw = smp.halfWidth - 0.08;
    const vCoord = i * 0.25;
    for (let j = 0; j <= acrossSegs; j++) {
      const uFrac = j / acrossSegs;
      const lat = (uFrac * 2 - 1) * hw;
      positions.push(smp.pos.x + smp.right.x * lat, smp.pos.y, smp.pos.z + smp.right.z * lat);
      uvs.push(uFrac, vCoord);
      zones.push(smp.waveAmp, smp.whirlpool, smp.flowSpeed);
    }
  }

  for (let i = 0; i < n; i++) {
    const r0 = i * vertsPerRing;
    const r1 = (i + 1) * vertsPerRing;
    for (let j = 0; j < acrossSegs; j++) {
      indices.push(r0 + j, r1 + j, r1 + j + 1);
      indices.push(r0 + j, r1 + j + 1, r0 + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aZone', new THREE.Float32BufferAttribute(zones, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Build dark arched cavern tunnel shell around tunnel segments
function buildRapidsTunnelGeometry(): THREE.BufferGeometry {
  const samples = RAPIDS_TRACK_SAMPLES;
  const n = samples.length;
  const archSegs = 8;
  const vertsPerRing = archSegs + 1;
  const positions: number[] = [];
  const indices: number[] = [];
  const ringStarts: number[] = [];

  // Identify contiguous tunnel rings
  const isTunnelRing: boolean[] = samples.map((s) => s.inTunnel);
  let ringCursor = 0;

  for (let i = 0; i < n; i++) {
    if (!isTunnelRing[i]) {
      ringStarts.push(-1);
      continue;
    }
    ringStarts.push(ringCursor);
    ringCursor++;
    const s = samples[i];
    const rx = s.halfWidth + 0.9;
    const ry = 4.9;
    for (let j = 0; j <= archSegs; j++) {
      const ang = (j / archSegs) * Math.PI; // 0 (right) -> PI (left) overhead arch
      const lat = Math.cos(ang) * rx;
      const dy = Math.sin(ang) * ry + 0.55;
      positions.push(s.pos.x + s.right.x * lat, s.pos.y + dy, s.pos.z + s.right.z * lat);
    }
  }

  for (let i = 0; i < n; i++) {
    const r0 = ringStarts[i];
    const r1 = ringStarts[(i + 1) % n];
    if (r0 < 0 || r1 < 0) continue;
    const base0 = r0 * vertsPerRing;
    const base1 = r1 * vertsPerRing;
    for (let j = 0; j < archSegs; j++) {
      indices.push(base0 + j, base1 + j, base1 + j + 1);
      indices.push(base0 + j, base1 + j + 1, base0 + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createRaftGroup(disposables: Array<{ dispose: () => void }>): {
  group: THREE.Group;
  wakeRing: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Main inflatable circular outer pontoon tube (bright adventure orange + dark bumper rim)
  const tubeGeo = new THREE.TorusGeometry(RAPIDS_RAFT_RADIUS - 0.34, 0.38, 12, 28);
  tubeGeo.rotateX(Math.PI / 2);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.36,
    metalness: 0.08,
  });
  const tube = new THREE.Mesh(tubeGeo, tubeMat);
  tube.position.y = 0.28;
  tube.castShadow = true;
  group.add(tube);

  // Heavy-duty black rubber bumper rub-strake ring
  const bumperGeo = new THREE.TorusGeometry(RAPIDS_RAFT_RADIUS - 0.04, 0.11, 8, 28);
  bumperGeo.rotateX(Math.PI / 2);
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68 });
  const bumper = new THREE.Mesh(bumperGeo, bumperMat);
  bumper.position.y = 0.26;
  group.add(bumper);

  // Yellow high-visibility safety accent segments on top of pontoon
  const stripeGeo = new THREE.TorusGeometry(RAPIDS_RAFT_RADIUS - 0.34, 0.39, 8, 16, Math.PI * 0.24);
  stripeGeo.rotateX(Math.PI / 2);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(stripeGeo, stripeMat);
    seg.position.y = 0.28;
    seg.rotation.y = (i * Math.PI * 2) / 3;
    group.add(seg);
  }

  // Non-slip circular recessed floor deck inside raft
  const floorGeo = new THREE.CylinderGeometry(RAPIDS_RAFT_RADIUS - 0.56, RAPIDS_RAFT_RADIUS - 0.62, 0.16, 20);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = 0.1;
  group.add(floor);

  // Central stainless grab-handle ring pedestal
  const hubGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.52, 12);
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
  const hub = new THREE.Mesh(hubGeo, chromeMat);
  hub.position.y = 0.42;
  group.add(hub);

  const grabRingGeo = new THREE.TorusGeometry(0.46, 0.055, 8, 18);
  grabRingGeo.rotateX(Math.PI / 2);
  const grabRing = new THREE.Mesh(grabRingGeo, chromeMat);
  grabRing.position.y = 0.66;
  group.add(grabRing);

  // 6 Individual Contoured Passenger Seats matching getRapidsSeatTransform(0..5)
  const seatColors = [0x0284c7, 0x0ea5e9, 0x10b981, 0x8b5cf6, 0xec4899, 0xf59e0b];
  const seatPadGeo = new THREE.BoxGeometry(0.54, 0.12, 0.48);
  const seatBackGeo = new THREE.BoxGeometry(0.52, 0.42, 0.14);
  const handlePostGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.44, 6);

  for (let i = 0; i < RAPIDS_SEAT_COUNT; i++) {
    const ang = (i / RAPIDS_SEAT_COUNT) * Math.PI * 2;
    const seatGroup = new THREE.Group();
    seatGroup.position.set(Math.sin(ang) * RAPIDS_SEAT_RING_RADIUS, 0.34, Math.cos(ang) * RAPIDS_SEAT_RING_RADIUS);
    seatGroup.rotation.y = ang;

    const padMat = new THREE.MeshStandardMaterial({ color: seatColors[i], roughness: 0.48 });
    const pad = new THREE.Mesh(seatPadGeo, padMat);
    const back = new THREE.Mesh(seatBackGeo, padMat);
    back.position.set(0, 0.24, -0.2);

    // Side safety grab bar + spoke to center hub
    const spoke = new THREE.Mesh(handlePostGeo, chromeMat);
    spoke.rotation.x = Math.PI / 2;
    spoke.position.set(0, 0.2, -0.35);

    seatGroup.add(pad, back, spoke);
    group.add(seatGroup);
    disposables.push(padMat);
  }

  // Dynamic bow/wake foam ring around waterline of raft
  const wakeGeo = new THREE.RingGeometry(RAPIDS_RAFT_RADIUS - 0.15, RAPIDS_RAFT_RADIUS + 0.55, 24);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const wakeRing = new THREE.Mesh(wakeGeo, wakeMat);
  wakeRing.position.y = 0.08;
  group.add(wakeRing);

  disposables.push(
    tubeGeo,
    tubeMat,
    bumperGeo,
    bumperMat,
    stripeGeo,
    stripeMat,
    floorGeo,
    floorMat,
    hubGeo,
    chromeMat,
    grabRingGeo,
    seatPadGeo,
    seatBackGeo,
    handlePostGeo,
    wakeGeo,
    wakeMat
  );

  return { group, wakeRing };
}

// Reusable scratch transforms so update() never allocates
const _dummy = new THREE.Object3D();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface SplashParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

export function buildRapids3D(
  scene: THREE.Scene,
  maxAniso: number,
  isSoftwareGl: boolean,
  cache?: RenderCache
): Rapids3DHandle {
  const root = new THREE.Group();
  root.name = 'ExtremeWaterRapids';
  const mainTarget = cache ? cache.zones.rapidsMain : root;
  const detailTarget = cache ? cache.zones.rapidsDetails : root;
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. West Rapids Plaza Apron & Welcome Gate Archway (x = -60, z = 0)
  const sideTex = createSidewalkTexture(maxAniso, 4, 4);
  const barkTex = createBarkTexture(maxAniso);
  disposables.push(sideTex, barkTex);

  const plazaGeo = new THREE.PlaneGeometry(24, 30);
  plazaGeo.rotateX(-Math.PI / 2);
  const plazaMat = new THREE.MeshStandardMaterial({ map: sideTex, color: 0xcbd5e1, roughness: 0.85 });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.set(-70, 0.045, 0);
  plaza.receiveShadow = true;
  mainTarget.add(plaza);
  disposables.push(plazaGeo, plazaMat);

  // Welcome Archway matching East Paddock Arch
  const archGroup = new THREE.Group();
  archGroup.position.set(-60, 0, 0);
  const archPostMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.25 });
  const archPostGeo = new THREE.BoxGeometry(0.95, 6.2, 0.95);
  const postN = new THREE.Mesh(archPostGeo, archPostMat);
  postN.position.set(0, 3.1, -5.2);
  postN.castShadow = !isSoftwareGl;
  const postS = new THREE.Mesh(archPostGeo, archPostMat);
  postS.position.set(0, 3.1, 5.2);
  postS.castShadow = !isSoftwareGl;
  const archTex = makeRapidsBannerTexture('EXTREME WATER RAPIDS', '<- BOARD 6-SEAT RAFT · WEST CANYON');
  const archHeaderGeo = new THREE.BoxGeometry(1.1, 1.85, 11.4);
  const archHeaderMat = new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.35 });
  const archHeader = new THREE.Mesh(archHeaderGeo, archHeaderMat);
  archHeader.position.set(0, 6.3, 0);
  archHeader.rotation.y = Math.PI / 2;
  archGroup.add(postN, postS, archHeader);
  detailTarget.add(archGroup);
  disposables.push(archPostMat, archPostGeo, archTex, archHeaderGeo, archHeaderMat);

  // 2. Boarding Station Deck, Timber Ramp, Canopy Roof & Perimeter Safety Fences
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5, metalness: 0.2 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  disposables.push(woodMat, fenceMat, deckMat);

  for (const box of RAPIDS_STATIC_BOXES) {
    if (box.id === 'rapids-gate-n' || box.id === 'rapids-gate-s') continue;
    const bGeo = new THREE.BoxGeometry(box.w, box.h, box.d);
    const mat =
      box.id === 'rapids-deck'
        ? woodMat
        : box.id === 'rapids-kiosk'
          ? fenceMat
          : fenceMat;
    const mesh = new THREE.Mesh(bGeo, mat);
    mesh.position.set(box.x, box.y + box.h * 0.5, box.z);
    mesh.castShadow = !isSoftwareGl && box.h > 1.2;
    mesh.receiveShadow = true;
    mainTarget.add(mesh);
    disposables.push(bGeo);
  }

  for (const r of RAPIDS_STATIC_RAMPS) {
    const rLen = Math.hypot(r.w, r.height);
    const rGeo = new THREE.BoxGeometry(rLen, 0.16, r.d);
    const rMesh = new THREE.Mesh(rGeo, deckMat);
    rMesh.position.set(r.x, r.y + r.height * 0.5 - 0.04, r.z);
    rMesh.rotation.z = -Math.atan2(r.height, r.w);
    rMesh.receiveShadow = true;
    mainTarget.add(rMesh);
    disposables.push(rGeo);
  }

  // Station Striped Canopy Shelter + Marquee Sign
  const canopyPostGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8);
  const postMetalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.6 });
  for (const [px, pz] of [
    [-73.5, -1.5],
    [-73.5, 9.5],
    [-80.6, -1.5],
    [-80.6, 9.5],
  ]) {
    const p = new THREE.Mesh(canopyPostGeo, postMetalMat);
    p.position.set(px, 2.4, pz);
    mainTarget.add(p);
  }
  const canopyGeo = new THREE.BoxGeometry(8.8, 0.28, 12.6);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.48 });
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(RAPIDS_STATION.platformX, 4.2, RAPIDS_STATION.platformZ);
  mainTarget.add(canopy);

  const stationSignTex = makeRapidsBannerTexture('WATER RAPIDS DOCK', 'BOARD RAFT [E] · 6 PASSENGERS', '#0f172a', '#facc15', '#38bdf8');
  const signBoardGeo = new THREE.BoxGeometry(0.25, 1.3, 6.2);
  const signBoardMat = new THREE.MeshStandardMaterial({ map: stationSignTex, roughness: 0.35 });
  const signBoard = new THREE.Mesh(signBoardGeo, signBoardMat);
  signBoard.position.set(-72.8, 4.95, 4.0);
  detailTarget.add(signBoard);

  // Ticket kiosk window & roof cap
  const kioskRoofGeo = new THREE.ConeGeometry(2.6, 1.3, 4);
  kioskRoofGeo.rotateY(Math.PI / 4);
  const kioskRoofMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const kioskRoof = new THREE.Mesh(kioskRoofGeo, kioskRoofMat);
  kioskRoof.position.set(-68.5, 3.4, -8.2);
  const kioskSignTex = makeRapidsBannerTexture('RAPIDS TICKETS', 'FREE RIDE · BOARD ->', '#0f172a', '#38bdf8', '#facc15');
  const kioskWinGeo = new THREE.PlaneGeometry(2.2, 0.85);
  const kioskWinMat = new THREE.MeshStandardMaterial({ map: kioskSignTex, roughness: 0.4 });
  const kioskWin = new THREE.Mesh(kioskWinGeo, kioskWinMat);
  kioskWin.position.set(-66.85, 2.0, -8.2);
  kioskWin.rotation.y = Math.PI / 2;
  detailTarget.add(kioskRoof, kioskWin);
  disposables.push(
    canopyPostGeo,
    postMetalMat,
    canopyGeo,
    canopyMat,
    stationSignTex,
    signBoardGeo,
    signBoardMat,
    kioskRoofGeo,
    kioskRoofMat,
    kioskSignTex,
    kioskWinGeo,
    kioskWinMat
  );

  // 3. Continuous U-Channel Concrete/Rock River Trough & Support Columns
  const troughGeo = buildRapidsTroughGeometry();
  const troughMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.06,
  });
  const troughMesh = new THREE.Mesh(troughGeo, troughMat);
  troughMesh.receiveShadow = true;
  mainTarget.add(troughMesh);
  disposables.push(troughGeo, troughMat);

  // Support piers beneath elevated upper canyon & mega drop sections
  const pierSamples = RAPIDS_TRACK_SAMPLES.filter((_, idx) => idx % 5 === 0 && RAPIDS_TRACK_SAMPLES[idx].pos.y > 1.25);
  if (pierSamples.length > 0) {
    const colGeo = new THREE.CylinderGeometry(0.65, 0.88, 1, 8);
    const colMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
    const cols = new THREE.InstancedMesh(colGeo, colMat, pierSamples.length);
    pierSamples.forEach((smp, i) => {
      const h = Math.max(1.5, smp.pos.y + 1.0);
      _dummy.position.set(smp.pos.x, smp.pos.y - 1.15 - h * 0.5 + 1.1, smp.pos.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, h, 1);
      _dummy.updateMatrix();
      cols.setMatrixAt(i, _dummy.matrix);
    });
    cols.computeBoundingSphere();
    detailTarget.add(cols);
    disposables.push(colGeo, colMat);
  }

  // 4. Lightweight Animated Flowing Water Shader (ShaderMaterial with fog)
  const waterGeo = buildRapidsWaterGeometry();
  const fog = scene.fog instanceof THREE.FogExp2 ? scene.fog : null;
  const waterUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: fog ? fog.color.clone() : new THREE.Color(0xd4e8f9) },
    uFogDensity: { value: fog ? fog.density : 0.00105 },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aZone;
      varying vec2 vUv;
      varying vec3 vZone;
      varying float vFogDepth;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vZone = aZone;
        vec3 p = position;
        float waveAmp = aZone.x;
        float lat = (uv.x * 2.0 - 1.0) * 3.5;
        float chop = 0.045 * sin(uv.y * 8.0 - uTime * 4.4) * cos(lat * 0.9 + uTime * 2.5);
        float hyd = waveAmp * (0.62 * sin(uv.y * 5.0 - uTime * 5.6) + 0.38 * sin(lat * 1.35 + uTime * 4.2));
        p.y += chop + hyd;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vFogDepth = -mvPos.z;
        vWorldPos = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vZone;
      varying float vFogDepth;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float flowSpd = vZone.z * 0.22;
        vec2 uv1 = vec2(vUv.x * 4.5, vUv.y * 1.35 - uTime * flowSpd);
        vec2 uv2 = vec2(vUv.x * 7.2 + 0.35, vUv.y * 2.1 - uTime * flowSpd * 1.45);

        float r1 = sin(uv1.x * 6.283 + sin(uv1.y * 4.2)) * cos(uv1.y * 5.5);
        float r2 = sin(uv2.x * 6.283 - cos(uv2.y * 4.8)) * sin(uv2.y * 6.1);
        float ripple = (r1 + r2) * 0.25 + 0.5;

        // Edge bank foam & whitewater rapids foam
        float edgeDist = min(vUv.x, 1.0 - vUv.x);
        float edgeFoam = smoothstep(0.18, 0.015, edgeDist);
        float speedFoam = clamp((vZone.z - 9.0) / 9.5, 0.0, 1.0) * smoothstep(0.56, 0.88, ripple);
        float whirlFoam = vZone.y * smoothstep(0.35, 0.85, sin((vUv.x - 0.5) * 18.0 + uTime * 4.5) * 0.5 + 0.5);
        float foam = clamp(edgeFoam * 0.82 + speedFoam * 0.9 + whirlFoam * 0.65, 0.0, 1.0);

        vec3 deepWater = vec3(0.03, 0.36, 0.58);
        vec3 brightWater = vec3(0.14, 0.68, 0.88);
        vec3 foamColor = vec3(0.92, 0.97, 1.0);

        vec3 col = mix(deepWater, brightWater, ripple * 0.8 + vZone.x * 0.5);
        // Fresnel-like sky glint at grazing camera distance
        float glint = smoothstep(0.68, 0.98, ripple) * 0.22;
        col += vec3(0.35, 0.65, 0.85) * glint;
        col = mix(col, foamColor, foam);

        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  mainTarget.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 5. Dark Cavern Tunnel Shell & Glowing Interior Crystals
  const tunnelGeo = buildRapidsTunnelGeometry();
  const tunnelMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b2e,
    roughness: 0.95,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const tunnelMesh = new THREE.Mesh(tunnelGeo, tunnelMat);
  mainTarget.add(tunnelMesh);
  disposables.push(tunnelGeo, tunnelMat);

  const tunnelCrystals = RAPIDS_TRACK_SAMPLES.filter((_, idx) => idx % 4 === 0 && RAPIDS_TRACK_SAMPLES[idx].inTunnel);
  if (tunnelCrystals.length > 0) {
    const cryGeo = new THREE.OctahedronGeometry(0.42, 0);
    const cryMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const cryInst = new THREE.InstancedMesh(cryGeo, cryMat, tunnelCrystals.length * 2);
    tunnelCrystals.forEach((smp, i) => {
      for (let side = 0; side < 2; side++) {
        const sgn = side === 0 ? -1 : 1;
        _dummy.position.set(
          smp.pos.x + smp.right.x * sgn * (smp.halfWidth - 0.15),
          smp.pos.y + 3.2,
          smp.pos.z + smp.right.z * sgn * (smp.halfWidth - 0.15)
        );
        _dummy.rotation.set(i * 0.5, i * 1.1, sgn * 0.45);
        _dummy.scale.set(0.85, 1.45, 0.85);
        _dummy.updateMatrix();
        cryInst.setMatrixAt(i * 2 + side, _dummy.matrix);
      }
    });
    cryInst.computeBoundingSphere();
    detailTarget.add(cryInst);
    disposables.push(cryGeo, cryMat);
  }

  // 6. Waterfall Passages (Rock Archway + Animated Waterfall Curtain + Whirlpool Rings)
  const waterfallUniforms = { uTime: { value: 0 } };
  const waterfallMat = new THREE.ShaderMaterial({
    uniforms: waterfallUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float streak = sin(vUv.x * 38.0 + sin(vUv.y * 8.0 - uTime * 7.0)) * 0.5 + 0.5;
        float fall = sin((vUv.y * 6.0 + uTime * 4.8) * 3.14159) * 0.5 + 0.5;
        float mist = smoothstep(0.35, 0.0, vUv.y);
        vec3 col = mix(vec3(0.32, 0.78, 0.96), vec3(0.92, 0.98, 1.0), streak * 0.55 + fall * 0.25 + mist * 0.5);
        float alpha = (0.48 + streak * 0.28 + mist * 0.22) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  disposables.push(waterfallMat);

  const rockArchMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.92, flatShading: true });
  const wfColGeo = new THREE.BoxGeometry(1.8, 7.6, 1.8);
  const wfBeamGeo = new THREE.BoxGeometry(11.4, 2.0, 2.4);
  const wfCurtainGeo = new THREE.PlaneGeometry(8.8, 6.2, 8, 4);
  disposables.push(rockArchMat, wfColGeo, wfBeamGeo, wfCurtainGeo);

  const whirlpoolMeshes: THREE.Mesh[] = [];
  const whirlGeo = new THREE.RingGeometry(1.1, 4.4, 24);
  whirlGeo.rotateX(-Math.PI / 2);
  const whirlMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  disposables.push(whirlGeo, whirlMat);

  for (const zone of RAPIDS_ZONES) {
    if (zone.kind === 'waterfall') {
      const smp = evaluateRapidsTrack(zone.sStart + (zone.sEnd - zone.sStart) * 0.5);
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      const wfGroup = new THREE.Group();
      wfGroup.position.set(smp.pos.x, smp.pos.y, smp.pos.z);
      wfGroup.rotation.y = yaw;

      const colL = new THREE.Mesh(wfColGeo, rockArchMat);
      colL.position.set(-(smp.halfWidth + 0.8), 3.4, 0);
      const colR = new THREE.Mesh(wfColGeo, rockArchMat);
      colR.position.set(smp.halfWidth + 0.8, 3.4, 0);
      const beam = new THREE.Mesh(wfBeamGeo, rockArchMat);
      beam.position.set(0, 6.8, 0);
      beam.scale.x = (smp.halfWidth * 2 + 3.2) / 11.4;

      const curtain = new THREE.Mesh(wfCurtainGeo, waterfallMat);
      curtain.position.set(0, 3.4, 0);
      curtain.scale.x = (smp.halfWidth * 1.9) / 8.8;
      wfGroup.add(colL, colR, beam, curtain);
      detailTarget.add(wfGroup);
    } else if (zone.kind === 'whirlpool') {
      const smp = evaluateRapidsTrack(zone.sStart + (zone.sEnd - zone.sStart) * 0.5);
      const ring = new THREE.Mesh(whirlGeo, whirlMat);
      ring.position.set(smp.pos.x, smp.pos.y + 0.08, smp.pos.z);
      detailTarget.add(ring);
      whirlpoolMeshes.push(ring);
    }
  }

  // 7. Physical River Obstacles (Instanced Boulders & Canyon Bridge Piers matching RAPIDS_OBSTACLES 1:1)
  const boulderObs = RAPIDS_OBSTACLES.filter((o) => o.kind === 'boulder');
  const pillarObs = RAPIDS_OBSTACLES.filter((o) => o.kind === 'pillar');
  if (boulderObs.length > 0) {
    const bGeo = new THREE.DodecahedronGeometry(1, 0);
    const bMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, flatShading: true });
    const bInst = new THREE.InstancedMesh(bGeo, bMat, boulderObs.length);
    bInst.castShadow = !isSoftwareGl;
    cache?.registerDetailShadowCaster(bInst);
    boulderObs.forEach((o, i) => {
      _dummy.position.set(o.x, o.y + o.height * 0.45, o.z);
      _dummy.rotation.set(i * 0.7, i * 1.4, i * 0.3);
      _dummy.scale.set(o.radius, o.height * 0.52, o.radius);
      _dummy.updateMatrix();
      bInst.setMatrixAt(i, _dummy.matrix);
    });
    bInst.computeBoundingSphere();
    mainTarget.add(bInst);
    disposables.push(bGeo, bMat);
  }
  if (pillarObs.length > 0) {
    const pGeo = new THREE.CylinderGeometry(1, 1.15, 1, 10);
    const pMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const pInst = new THREE.InstancedMesh(pGeo, pMat, pillarObs.length);
    pillarObs.forEach((o, i) => {
      _dummy.position.set(o.x, o.y + o.height * 0.5, o.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(o.radius, o.height, o.radius);
      _dummy.updateMatrix();
      pInst.setMatrixAt(i, _dummy.matrix);
    });
    pInst.computeBoundingSphere();
    mainTarget.add(pInst);
    disposables.push(pGeo, pMat);
  }

  // 8. Canyon Scenery Props (Instanced Cliffs & Alpine Pines flanking riverbanks)
  const cliffMats = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92, flatShading: true });
  const cliffGeo = new THREE.DodecahedronGeometry(2.6, 0);
  const pineTrunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 2.8, 6);
  const pineTrunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 });
  const pineConeGeo = new THREE.ConeGeometry(1.75, 4.2, 6);
  const pineConeMat = new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.85 });

  const cliffTransforms: THREE.Matrix4[] = [];
  const pineTransforms: Array<{ trunk: THREE.Matrix4; cone: THREE.Matrix4 }> = [];

  for (let i = 0; i < RAPIDS_TRACK_SAMPLES.length; i += 6) {
    const smp = RAPIDS_TRACK_SAMPLES[i];
    if (smp.inTunnel) continue;
    for (const side of [-1, 1]) {
      const distOut = smp.halfWidth + 3.4 + ((i * 7 + (side > 0 ? 3 : 1)) % 4) * 1.1;
      const cx = smp.pos.x + smp.right.x * side * distOut;
      const cz = smp.pos.z + smp.right.z * side * distOut;
      // Keep clear of station plaza & Chaos City boundary
      if (cx > -82.5 && Math.abs(cz) < 16.5) continue;
      if (cx > -64) continue;

      _dummy.position.set(cx, smp.pos.y + 0.9, cz);
      _dummy.rotation.set(i * 0.3, i * 0.9, side * 0.2);
      const sc = 0.85 + ((i * 11) % 5) * 0.22;
      _dummy.scale.set(sc * 1.25, sc * 1.1, sc);
      _dummy.updateMatrix();
      cliffTransforms.push(_dummy.matrix.clone());

      if (i % 12 === 0 && !smp.inDrop) {
        const px = cx + smp.right.x * side * 3.2;
        const pz = cz + smp.right.z * side * 3.2;
        if (px < -66 && !(px > -83 && Math.abs(pz) < 17)) {
          _dummy.position.set(px, smp.pos.y + 1.8, pz);
          _dummy.rotation.set(0, i * 0.5, 0);
          _dummy.scale.set(1.1, 1.1, 1.1);
          _dummy.updateMatrix();
          const tM = _dummy.matrix.clone();

          _dummy.position.set(px, smp.pos.y + 4.4, pz);
          _dummy.scale.set(1.15, 1.15, 1.15);
          _dummy.updateMatrix();
          pineTransforms.push({ trunk: tM, cone: _dummy.matrix.clone() });
        }
      }
    }
  }

  if (cliffTransforms.length > 0) {
    const cliffs = new THREE.InstancedMesh(cliffGeo, cliffMats, cliffTransforms.length);
    cliffTransforms.forEach((m, i) => cliffs.setMatrixAt(i, m));
    cliffs.computeBoundingSphere();
    detailTarget.add(cliffs);
  }
  if (pineTransforms.length > 0) {
    const pTrunks = new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, pineTransforms.length);
    const pCones = new THREE.InstancedMesh(pineConeGeo, pineConeMat, pineTransforms.length);
    pineTransforms.forEach((pt, i) => {
      pTrunks.setMatrixAt(i, pt.trunk);
      pCones.setMatrixAt(i, pt.cone);
    });
    pTrunks.computeBoundingSphere();
    pCones.computeBoundingSphere();
    detailTarget.add(pTrunks, pCones);
  }
  disposables.push(cliffMats, cliffGeo, pineTrunkGeo, pineTrunkMat, pineConeGeo, pineConeMat);

  // 9. Circular 6-Seat Inflatable Raft Assembly
  const { group: raftGroup, wakeRing } = createRaftGroup(disposables);
  const startSample = evaluateRapidsTrack(0);
  raftGroup.position.set(startSample.pos.x, startSample.pos.y + 0.04, startSample.pos.z);
  mainTarget.add(raftGroup);

  // 10. Pooled Splash / Foam Particles (InstancedMesh, zero per-frame allocations)
  const MAX_SPLASH = isSoftwareGl ? 36 : 64;
  const splashGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  const splashMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.85,
  });
  const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, MAX_SPLASH);
  splashInst.frustumCulled = false;
  mainTarget.add(splashInst);
  disposables.push(splashGeo, splashMat);

  const splashPool: SplashParticle[] = [];
  for (let i = 0; i < MAX_SPLASH; i++) {
    splashPool.push({ active: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6, scale: 0 });
    _dummy.position.set(0, -999, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    splashInst.setMatrixAt(i, _dummy.matrix);
  }
  splashInst.instanceMatrix.needsUpdate = true;
  let splashCursor = 0;
  let spawnAccum = 0;

  // 11. Camera-Attached Water Droplets & Wind Streaks (pooled group)
  const dropletGroup = new THREE.Group();
  const dropGeo = new THREE.PlaneGeometry(0.032, 0.14);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const dropMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const dm = new THREE.Mesh(dropGeo, dropMat);
    const ang = (i / 24) * Math.PI * 2;
    const rad = 0.28 + ((i * 19) % 10) * 0.045;
    dm.position.set(Math.cos(ang) * rad * 1.45, Math.sin(ang) * rad * 0.9, -0.65 - (i % 4) * 0.12);
    dm.rotation.z = ang + Math.PI * 0.5;
    dropletGroup.add(dm);
    dropMeshes.push(dm);
  }
  dropletGroup.visible = false;
  disposables.push(dropGeo, dropMat);

  if (!cache) scene.add(root);

  return {
    root,
    dropletGroup,
    update(raft, elapsedSec, dt, localRidingRapids, camX, camZ) {
      // Sync circular raft position & YXZ Euler orientation
      raftGroup.position.set(raft.x, raft.y, raft.z);
      _euler.set(raft.pitch, raft.yaw, raft.roll, 'YXZ');
      raftGroup.quaternion.setFromEuler(_euler);

      const farAndIdle =
        !localRidingRapids &&
        camX !== undefined &&
        camZ !== undefined &&
        Math.hypot(camX - raft.x, camZ - raft.z) > 125 &&
        raft.speed < 0.5 &&
        raft.splashIntensity < 0.05;
      if (farAndIdle) {
        if (dropletGroup.visible) dropletGroup.visible = false;
        return;
      }

      waterUniforms.uTime.value = elapsedSec;
      waterfallUniforms.uTime.value = elapsedSec;

      // Wake foam pulse scales with speed & splash intensity
      const speedNorm = Math.min(1.4, raft.speed / 16.0);
      const wakeScale = 0.92 + speedNorm * 0.26 + Math.sin(elapsedSec * 9.0) * 0.04 * speedNorm;
      wakeRing.scale.set(wakeScale, 1, wakeScale);
      (wakeRing.material as THREE.MeshBasicMaterial).opacity = Math.min(0.85, 0.22 + speedNorm * 0.42 + raft.splashIntensity * 0.25);

      // Rotate whirlpool foam rings
      for (let i = 0; i < whirlpoolMeshes.length; i++) {
        whirlpoolMeshes[i].rotation.y = elapsedSec * (2.6 + i * 0.4);
      }

      // Pooled splash droplet emitter around raft rim
      const emitRate =
        (raft.speed > 4 ? raft.speed * 1.6 : 0) +
        raft.splashIntensity * 55 +
        raft.bumpIntensity * 48 +
        (raft.inWaterfall ? 35 : 0);

      spawnAccum += emitRate * dt;
      const toSpawn = Math.min(12, Math.floor(spawnAccum));
      spawnAccum -= toSpawn;

      for (let s = 0; s < toSpawn; s++) {
        const sp = splashPool[splashCursor];
        splashCursor = (splashCursor + 1) % MAX_SPLASH;
        const ang = (splashCursor * 2.39996 + elapsedSec * 11.3) % (Math.PI * 2);
        const rimR = RAPIDS_RAFT_RADIUS * (0.88 + ((splashCursor % 5) * 0.06));
        const burst = 1.8 + raft.splashIntensity * 4.5 + raft.bumpIntensity * 3.8;
        sp.active = true;
        sp.x = raft.x + Math.cos(ang) * rimR;
        sp.y = raft.y + 0.18;
        sp.z = raft.z + Math.sin(ang) * rimR;
        sp.vx = raft.vx * 0.35 + Math.cos(ang) * burst;
        sp.vy = 2.4 + burst * 0.85;
        sp.vz = raft.vz * 0.35 + Math.sin(ang) * burst;
        sp.life = 0;
        sp.maxLife = 0.38 + (splashCursor % 4) * 0.09;
        sp.scale = 0.7 + raft.splashIntensity * 0.9;
      }

      for (let i = 0; i < MAX_SPLASH; i++) {
        const sp = splashPool[i];
        if (!sp.active) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          _dummy.position.set(0, -999, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          splashInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        sp.vy -= 14.5 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        const fade = 1 - sp.life / sp.maxLife;
        const sc = sp.scale * fade;
        _dummy.position.set(sp.x, sp.y, sp.z);
        _dummy.rotation.set(sp.life * 6, sp.life * 4, 0);
        _dummy.scale.set(sc, sc, sc);
        _dummy.updateMatrix();
        splashInst.setMatrixAt(i, _dummy.matrix);
      }
      splashInst.instanceMatrix.needsUpdate = true;

      // Camera water droplet overlay while riding through drops, waterfalls, or high splashes
      const dropVisIntensity = localRidingRapids
        ? Math.max(
            raft.inWaterfall ? 0.82 : 0,
            raft.splashIntensity * 0.72,
            Math.max(0, (raft.speed - 11) / 14) * 0.48
          )
        : 0;
      if (dropVisIntensity > 0.05) {
        dropletGroup.visible = true;
        dropMat.opacity = THREE.MathUtils.damp(dropMat.opacity, Math.min(0.62, dropVisIntensity * 0.65), 10, dt);
        for (let i = 0; i < dropMeshes.length; i++) {
          const dm = dropMeshes[i];
          dm.position.y -= dt * (0.9 + (i % 3) * 0.35);
          if (dm.position.y < -0.45) dm.position.y = 0.45;
        }
      } else {
        dropMat.opacity = THREE.MathUtils.damp(dropMat.opacity, 0, 12, dt);
        if (dropMat.opacity < 0.02) dropletGroup.visible = false;
      }
    },
    dispose() {
      scene.remove(root);
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      }
    },
  };
}
