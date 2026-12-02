import * as THREE from 'three';
import { DOORS, DoorDef, MAP_BOXES, RAMPS } from '../shared/chaosCityData';
import {
  createCrateTexture,
  createHazardStripeTexture,
  createPlazaTileTexture,
  createStuccoTexture,
} from '../game/textures';
import {
  createCorrugatedBumpTexture,
  createCorrugatedMetalTexture,
  createRoofTileBumpTexture,
  createRoofTileTexture,
  createSidewalkTexture,
  createSignTexture,
} from './textures';
import { BatchCollector, RenderCache } from './renderCache';

export interface DoorVisual {
  def: DoorDef;
  mesh: THREE.Group;
  openProgress: number; // 0 = closed, 1 = open
  isOpen: boolean;
}

export interface BuildingsBuildResult {
  doors: DoorVisual[];
  exhaustFan: THREE.Group;
}

const _pObj = new THREE.Object3D();
const _cObj = new THREE.Object3D();
const _worldMat = new THREE.Matrix4();

function addLocalPart(
  batch: BatchCollector,
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  lx: number,
  ly: number,
  lz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  opts?: { castShadow?: boolean; receiveShadow?: boolean; color?: number }
) {
  _cObj.position.set(lx, ly, lz);
  _cObj.rotation.set(rx, ry, rz);
  _cObj.scale.set(1, 1, 1);
  _cObj.updateMatrix();
  _worldMat.multiplyMatrices(parent.matrix, _cObj.matrix);
  batch.addMatrix(geo, mat, _worldMat, opts);
}

export function buildBuildingsAndDoors(scene: THREE.Scene, maxAniso: number, cache?: RenderCache): BuildingsBuildResult {
  const structTarget: THREE.Object3D = cache ? cache.zones.cityStructures : scene;
  const detailTarget: THREE.Group = cache ? cache.zones.cityDetails : (scene as unknown as THREE.Group);
  const interiorTarget: THREE.Object3D = cache ? cache.zones.cityInteriors : scene;

  const detailBatch = cache ? cache.createBatch() : new BatchCollector();
  const structBatch = cache ? cache.createBatch() : new BatchCollector();
  const interiorBatch = cache ? cache.createBatch() : new BatchCollector();

  const plazaTex = createPlazaTileTexture(maxAniso);
  const crateTex = createCrateTexture(maxAniso);
  const woodDeckTex = createSidewalkTexture(maxAniso, 3, 2);
  const roofBump = createRoofTileBumpTexture(maxAniso);
  const corrugatedBump = createCorrugatedBumpTexture(maxAniso);
  const hazardTex = createHazardStripeTexture(maxAniso);

  const stuccoCache = new Map<string, THREE.MeshStandardMaterial>();
  const metalCache = new Map<string, THREE.MeshStandardMaterial>();
  const roofCache = new Map<string, THREE.MeshStandardMaterial>();

  const getStucco = (hex: string) => {
    if (!stuccoCache.has(hex)) {
      stuccoCache.set(hex, new THREE.MeshStandardMaterial({ map: createStuccoTexture(hex, maxAniso), roughness: 0.74 }));
    }
    return stuccoCache.get(hex)!;
  };
  const getMetal = (hex: string) => {
    if (!metalCache.has(hex)) {
      const mat = new THREE.MeshStandardMaterial({
        map: createCorrugatedMetalTexture(hex, maxAniso),
        bumpMap: corrugatedBump,
        bumpScale: 0.045,
        roughness: 0.42,
        metalness: 0.48,
      });
      cache?.registerBumpMat(mat, 0.045);
      metalCache.set(hex, mat);
    }
    return metalCache.get(hex)!;
  };
  const getRoofTile = (hex: string) => {
    if (!roofCache.has(hex)) {
      const mat = new THREE.MeshStandardMaterial({
        map: createRoofTileTexture(hex, maxAniso),
        bumpMap: roofBump,
        bumpScale: 0.055,
        roughness: 0.68,
      });
      cache?.registerBumpMat(mat, 0.055);
      roofCache.set(hex, mat);
    }
    return roofCache.get(hex)!;
  };

  const plazaMat = new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.65 });
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.78 });
  const bridgeWoodMat = new THREE.MeshStandardMaterial({ map: woodDeckTex, color: 0xd97706, roughness: 0.75 });
  const plinthMat = cache ? cache.stdMat(0x94a3b8, { roughness: 0.85 }) : new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const whiteTrimMat = cache ? cache.stdMat(0xf8fafc, { roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  // Shared window materials & geometries (eliminates 16 × ~17 = 272 individual draw calls!)
  const winFrameMat = cache ? cache.stdMat(0xf1f5f9, { roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
  const winGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.06,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.5,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.08,
  });
  cache?.registerClearcoatMat(winGlassMat, 1.0);
  const shutterBaseMat = cache ? cache.stdMat(0xffffff, { roughness: 0.65 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const potMat = cache ? cache.stdMat(0xb45309, { roughness: 0.78 }) : new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  const leafMat = cache ? cache.stdMat(0x16a34a, { roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
  const petalBaseMat = cache ? cache.stdMat(0xffffff, { roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });

  const winFrameGeo = cache ? cache.boxGeo(1.56, 1.36, 0.16) : new THREE.BoxGeometry(1.56, 1.36, 0.16);
  const winPaneGeo = cache ? cache.boxGeo(1.24, 1.04, 0.2) : new THREE.BoxGeometry(1.24, 1.04, 0.2);
  const winMulVGeo = cache ? cache.boxGeo(0.08, 1.06, 0.22) : new THREE.BoxGeometry(0.08, 1.06, 0.22);
  const winMulHGeo = cache ? cache.boxGeo(1.26, 0.08, 0.22) : new THREE.BoxGeometry(1.26, 0.08, 0.22);
  const winSillGeo = cache ? cache.boxGeo(1.74, 0.12, 0.26) : new THREE.BoxGeometry(1.74, 0.12, 0.26);
  const winShutGeo = cache ? cache.boxGeo(0.32, 1.28, 0.12) : new THREE.BoxGeometry(0.32, 1.28, 0.12);
  const potGeo = cache ? cache.boxGeo(1.36, 0.22, 0.28) : new THREE.BoxGeometry(1.36, 0.22, 0.28);
  const tuftGeo = cache ? cache.dodecGeo(0.11, 0) : new THREE.DodecahedronGeometry(0.11, 0);
  const bloomGeo = cache ? cache.sphereGeo(0.07, 6, 5) : new THREE.SphereGeometry(0.07, 6, 5);
  const petalColors = [0xf43f5e, 0xfacc15, 0xf472b6];

  const addWindowTrim = (
    x: number,
    y: number,
    z: number,
    rotY = 0,
    shutterColor = 0x334155,
    withFlowerBox = true
  ) => {
    _pObj.position.set(x, y, z);
    _pObj.rotation.set(0, rotY, 0);
    _pObj.scale.set(1, 1, 1);
    _pObj.updateMatrix();

    addLocalPart(detailBatch, _pObj, winFrameGeo, winFrameMat, 0, 0, 0);
    addLocalPart(detailBatch, _pObj, winPaneGeo, winGlassMat, 0, 0, 0);
    addLocalPart(detailBatch, _pObj, winMulVGeo, winFrameMat, 0, 0, 0);
    addLocalPart(detailBatch, _pObj, winMulHGeo, winFrameMat, 0, 0, 0);
    addLocalPart(detailBatch, _pObj, winSillGeo, winFrameMat, 0, -0.7, 0.04);
    addLocalPart(detailBatch, _pObj, winShutGeo, shutterBaseMat, -0.94, 0, 0.02, 0, 0, 0, { color: shutterColor });
    addLocalPart(detailBatch, _pObj, winShutGeo, shutterBaseMat, 0.94, 0, 0.02, 0, 0, 0, { color: shutterColor });

    if (withFlowerBox) {
      addLocalPart(detailBatch, _pObj, potGeo, potMat, 0, -0.82, 0.12);
      for (let i = -2; i <= 2; i++) {
        addLocalPart(detailBatch, _pObj, tuftGeo, leafMat, i * 0.25, -0.68, 0.14);
        addLocalPart(detailBatch, _pObj, bloomGeo, petalBaseMat, i * 0.25, -0.58, 0.16, 0, 0, 0, {
          color: petalColors[Math.abs(i) % petalColors.length],
        });
      }
    }
  };

  // Shared Chimney mats & geos
  const brickMat = cache ? cache.stdMat(0x991b1b, { roughness: 0.85 }) : new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 });
  const chimCapMat = cache ? cache.stdMat(0x475569, { roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 });
  const smokeMat = cache ? cache.stdMat(0xf8fafc, { transparent: true, opacity: 0.7, roughness: 1.0 }) : new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.7, roughness: 1.0 });
  const chimGeo = cache ? cache.boxGeo(0.9, 1.8, 0.9) : new THREE.BoxGeometry(0.9, 1.8, 0.9);
  const chimCapGeo = cache ? cache.boxGeo(1.18, 0.22, 1.18) : new THREE.BoxGeometry(1.18, 0.22, 1.18);
  const smokeGeo = cache ? cache.dodecGeo(0.32, 1) : new THREE.DodecahedronGeometry(0.32, 1);

  const addChimney = (x: number, y: number, z: number) => {
    detailBatch.add(chimGeo, brickMat, x, y + 0.9, z, 0, 0, 0, 1, 1, 1, { castShadow: true });
    detailBatch.add(chimCapGeo, chimCapMat, x, y + 1.85, z);
    for (let i = 0; i < 3; i++) {
      const s = (0.28 + i * 0.1) / 0.32;
      detailBatch.add(smokeGeo, smokeMat, x + i * 0.28, y + 2.35 + i * 0.65, z - i * 0.18, 0, 0, 0, s, s, s);
    }
  };

  // Shared Awning mats & geos
  const awningBaseMat = cache ? cache.stdMat(0xffffff, { roughness: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const awningStrutMat = cache ? cache.stdMat(0x334155, { roughness: 0.4, metalness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 });
  const awningUnitSegGeo = cache ? cache.boxGeo(1, 0.14, 1.55) : new THREE.BoxGeometry(1, 0.14, 1.55);
  const awningStrutGeo = cache ? cache.cylGeo(0.04, 0.04, 1.4, 6) : new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6);

  const addStripedAwning = (x: number, y: number, z: number, w: number, rotY: number, c1: number, c2: number) => {
    _pObj.position.set(x, y, z);
    _pObj.rotation.set(0, rotY, 0);
    _pObj.scale.set(1, 1, 1);
    _pObj.updateMatrix();
    const count = 6;
    const segW = w / count;
    for (let i = 0; i < count; i++) {
      _cObj.position.set(-w * 0.5 + segW * (i + 0.5), 0, 0);
      _cObj.rotation.set(0.28, 0, 0);
      _cObj.scale.set(segW, 1, 1);
      _cObj.updateMatrix();
      _worldMat.multiplyMatrices(_pObj.matrix, _cObj.matrix);
      detailBatch.addMatrix(awningUnitSegGeo, awningBaseMat, _worldMat, {
        castShadow: true,
        color: i % 2 === 0 ? c1 : c2,
      });
    }
    for (const sx of [-w * 0.46, w * 0.46]) {
      addLocalPart(detailBatch, _pObj, awningStrutGeo, awningStrutMat, sx, -0.25, -0.1, Math.PI * 0.35, 0, 0);
    }
  };

  // Shared handrail mats & geos
  const unitRailGeo = cache ? cache.boxGeo(0.08, 0.09, 1) : new THREE.BoxGeometry(0.08, 0.09, 1);
  const unitStringerGeo = cache ? cache.boxGeo(0.1, 0.16, 1) : new THREE.BoxGeometry(0.1, 0.16, 1);
  const balusterGeo = cache ? cache.cylGeo(0.04, 0.04, 0.92, 6) : new THREE.CylinderGeometry(0.04, 0.04, 0.92, 6);
  const metalRailBaseMat = cache ? cache.stdMat(0xffffff, { roughness: 0.45, metalness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.45 });

  const addStairHandrails = (
    startX: number,
    startZ: number,
    dir: '+z' | '-z',
    totalH: number,
    steps: number,
    width: number,
    stepRun: number,
    railColor: number
  ) => {
    const runLen = steps * stepRun;
    const hyp = Math.hypot(runLen, totalH);
    const angle = Math.atan2(totalH, runLen);
    const signZ = dir === '+z' ? 1 : -1;
    const midZ = startZ + signZ * runLen * 0.5;
    const midY = totalH * 0.5;
    const rotX = dir === '+z' ? -angle : angle;

    for (const side of [-1, 1]) {
      const rx = startX + side * (width * 0.5 + 0.05);
      detailBatch.add(unitRailGeo, metalRailBaseMat, rx, midY + 0.88, midZ, rotX, 0, 0, 1, 1, hyp, {
        castShadow: true,
        color: railColor,
      });
      detailBatch.add(unitStringerGeo, metalRailBaseMat, rx, midY - 0.05, midZ, rotX, 0, 0, 1, 1, hyp, {
        color: railColor,
      });
      for (const frac of [0.1, 0.5, 0.9]) {
        const bz = startZ + signZ * runLen * frac;
        const by = totalH * frac;
        detailBatch.add(balusterGeo, metalRailBaseMat, rx, by + 0.44, bz, 0, 0, 0, 1, 1, 1, {
          color: railColor,
        });
      }
    }
  };

  const guardTopGeo = cache ? cache.boxGeo(0.08, 0.08, 1) : new THREE.BoxGeometry(0.08, 0.08, 1);
  const guardMidGeo = cache ? cache.boxGeo(0.06, 0.05, 1) : new THREE.BoxGeometry(0.06, 0.05, 1);
  const guardPostGeo = cache ? cache.cylGeo(0.04, 0.04, 0.88, 6) : new THREE.CylinderGeometry(0.04, 0.04, 0.88, 6);

  const addEdgeGuardrail = (x1: number, z1: number, x2: number, z2: number, y: number, color = 0x334155) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const rotY = Math.atan2(x2 - x1, z2 - z1);

    detailBatch.add(guardTopGeo, metalRailBaseMat, midX, y + 0.85, midZ, 0, rotY, 0, 1, 1, len, { color });
    detailBatch.add(guardMidGeo, metalRailBaseMat, midX, y + 0.45, midZ, 0, rotY, 0, 1, 1, len, { color });

    const postCount = Math.max(2, Math.round(len / 2.0) + 1);
    for (let i = 0; i < postCount; i++) {
      const t = i / (postCount - 1);
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      detailBatch.add(guardPostGeo, metalRailBaseMat, px, y + 0.44, pz, 0, 0, 0, 1, 1, 1, { color });
    }
  };

  const addPitchedRoofPeak = (x: number, y: number, z: number, w: number, h: number, d: number, colorHex: string) => {
    const geo = new THREE.ConeGeometry(Math.max(w, d) * 0.62, h, 4);
    geo.rotateY(Math.PI / 4);
    const mesh = new THREE.Mesh(geo, getRoofTile(colorHex));
    mesh.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    mesh.position.set(x, y + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    structTarget.add(mesh);

    const trim = new THREE.Mesh(
      cache ? cache.boxGeo(w + 0.14, 0.12, d + 0.14) : new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14),
      whiteTrimMat
    );
    trim.position.set(x, y + 0.04, z);
    structTarget.add(trim);
  };

  // Render all MAP_BOXES colliders with appropriate stylized architectural materials
  const unitBoxGeo = cache ? cache.boxGeo(1, 1, 1) : new THREE.BoxGeometry(1, 1, 1);
  for (const box of MAP_BOXES) {
    if (box.kind === 'fence') continue;
    if (box.id === 'sq-fountain-base' || box.id === 'sq-fountain-pedestal') continue;
    const geo = cache ? cache.boxGeo(box.w, box.h, box.d) : new THREE.BoxGeometry(box.w, box.h, box.d);
    let mat: THREE.Material;
    if (box.id === 'sq-plaza-pad') {
      mat = plazaMat;
    } else if (box.id.includes('crate')) {
      mat = crateMat;
    } else if (box.id === 'park-bridge-1' || box.id === 'park-gazebo-deck') {
      mat = bridgeWoodMat;
    } else if (box.kind === 'container' || box.id.startsWith('ind-warehouse') || box.id.startsWith('mkt-bridge')) {
      mat = getMetal(box.color || '#64748B');
    } else if (box.kind === 'roof' && !box.id.includes('balcony') && !box.id.includes('slide')) {
      mat = getRoofTile(box.color || '#64748B');
    } else {
      mat = getStucco(box.color || '#94A3B8');
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(box.x, box.y + box.h * 0.5, box.z);
    mesh.receiveShadow = true;
    mesh.castShadow = box.kind !== 'ground';
    structTarget.add(mesh);
  }

  // Stone foundation plinths (batched into cityStructures)
  const solidPlinthSpecs = [
    { x: -35, z: -31, w: 11.08, d: 8.08 },
    { x: -45, z: 14, w: 10.08, d: 9.08 },
    { x: -35, z: 31, w: 11.08, d: 8.08 },
    { x: 45, z: -13, w: 10.08, d: 9.08 },
  ];
  for (const sp of solidPlinthSpecs) {
    structBatch.add(unitBoxGeo, plinthMat, sp.x, 0.12, sp.z, 0, 0, 0, sp.w, 0.24, sp.d, { receiveShadow: true });
  }
  const enterableSidePlinths = [
    { cx: -29, cz: -14, w: 10, d: 9 },
    { cx: -45, cz: -14, w: 10, d: 9 },
    { cx: -29, cz: 14, w: 10, d: 9 },
    { cx: 29, cz: -13, w: 10, d: 9 },
    { cx: 29, cz: 13, w: 10, d: 9 },
    { cx: 45, cz: 13, w: 10, d: 9 },
    { cx: -12, cz: 38, w: 16, d: 12 },
  ];
  for (const ep of enterableSidePlinths) {
    for (const side of [-1, 1]) {
      structBatch.add(
        unitBoxGeo,
        plinthMat,
        ep.cx + side * (ep.w * 0.5 - 0.3),
        0.12,
        ep.cz,
        0,
        0,
        0,
        0.68,
        0.24,
        ep.d + 0.08,
        { receiveShadow: true }
      );
    }
  }

  // Render Ramps
  for (const r of RAMPS) {
    if (r.id === 'ramp-slide-chute') continue;
    const len = r.dir === '+x' || r.dir === '-x' ? r.w : r.d;
    const width = r.dir === '+x' || r.dir === '-x' ? r.d : r.w;
    const hyp = Math.hypot(len, r.height);
    const angle = Math.atan2(r.height, len);
    const rw = r.dir === '+x' || r.dir === '-x' ? hyp : width;
    const rd = r.dir === '+x' || r.dir === '-x' ? width : hyp;
    const rampMesh = new THREE.Mesh(
      cache ? cache.boxGeo(rw, 0.28, rd) : new THREE.BoxGeometry(rw, 0.28, rd),
      cache ? cache.stdMat(typeof r.color === 'number' ? r.color : new THREE.Color(r.color).getHex(), { roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: r.color, roughness: 0.6 })
    );
    rampMesh.position.set(r.x, r.y + r.height * 0.5 - 0.1, r.z);
    if (r.dir === '+x') rampMesh.rotation.z = angle;
    else if (r.dir === '-x') rampMesh.rotation.z = -angle;
    else if (r.dir === '+z') rampMesh.rotation.x = -angle;
    else rampMesh.rotation.x = angle;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    structTarget.add(rampMesh);
  }

  // === STAIRCASE HANDRAILS & BALCONY / SKYBRIDGE GUARDRAILS ===
  addStairHandrails(-39.1, -18.2, '+z', 4.4, 7, 1.8, 1.15, 0x0f766e);
  addStairHandrails(-35.0, 18.2, '-z', 4.4, 7, 1.8, 1.15, 0xb45309);
  addStairHandrails(23.0, -17.0, '+z', 4.6, 7, 1.8, 1.15, 0x92400e);
  addStairHandrails(23.0, 17.0, '-z', 4.6, 7, 1.8, 1.15, 0xc2410c);
  addStairHandrails(-3.0, 43.2, '-z', 5.4, 8, 2.0, 1.25, 0x334155);

  addEdgeGuardrail(-33.1, 7.28, -24.9, 7.28, 4.15, 0x78350f);
  addEdgeGuardrail(33.9, -14.52, 40.1, -14.52, 4.85, 0x334155);
  addEdgeGuardrail(33.9, -11.48, 40.1, -11.48, 4.85, 0x334155);
  addEdgeGuardrail(33.9, 11.48, 40.1, 11.48, 4.85, 0x334155);
  addEdgeGuardrail(33.9, 14.52, 40.1, 14.52, 4.85, 0x334155);

  // === ARCHITECTURAL DETAILS: ROOFS, WINDOWS, CHIMNEYS, INTERIORS & SIGNS ===
  addPitchedRoofPeak(-29, 4.45, -14, 10.6, 2.2, 9.6, '#BE123C');
  addChimney(-26, 4.6, -16);
  addPitchedRoofPeak(-35, 4.45, -31, 11.8, 2.4, 8.8, '#0369A1');
  addChimney(-32, 4.7, -32);
  addPitchedRoofPeak(-45, 4.9, 14, 10.6, 2.1, 9.6, '#5B21B6');
  addPitchedRoofPeak(-35, 4.25, 31, 11.6, 2.2, 8.6, '#C2410C');
  addChimney(-38, 4.4, 32);

  // Windows with Shutters & Flower Window-Boxes
  addWindowTrim(-32.2, 2.2, -9.45, 0, 0x9f1239, true);
  addWindowTrim(-25.8, 2.2, -9.45, 0, 0x9f1239, true);
  addWindowTrim(-48.2, 2.2, -9.45, 0, 0x065f46, true);
  addWindowTrim(-41.8, 2.2, -9.45, 0, 0x065f46, true);
  addWindowTrim(-32.2, 2.2, 9.45, 0, 0x92400e, true);
  addWindowTrim(-25.8, 2.2, 9.45, 0, 0x92400e, true);
  addWindowTrim(-45, 2.2, 9.45, 0, 0x5b21b6, true);
  addWindowTrim(-35, 2.2, -26.9, 0, 0x0369a1, true);
  addWindowTrim(-35, 2.2, 26.9, 0, 0xc2410c, true);
  // Market Shop Front Windows
  addWindowTrim(25.8, 2.1, -8.45, 0, 0xca8a04, false);
  addWindowTrim(32.2, 2.1, -8.45, 0, 0xca8a04, false);
  addWindowTrim(45.0, 2.1, -8.45, 0, 0x9f1239, false);
  addWindowTrim(25.8, 2.1, 8.45, 0, 0xc2410c, false);
  addWindowTrim(32.2, 2.1, 8.45, 0, 0xc2410c, false);
  addWindowTrim(41.8, 2.1, 8.45, 0, 0x1e40af, false);
  addWindowTrim(48.2, 2.1, 8.45, 0, 0x1e40af, false);

  // Interior hardwood floors & simple furniture inside enterable houses/shops -> cityInteriors
  const woodFloorMat = cache ? cache.stdMat(0xb45309, { roughness: 0.75 }) : new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
  const arcadeFloorMat = cache ? cache.stdMat(0x0f172a, { roughness: 0.55, metalness: 0.15 }) : new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.15 });
  const enterables = [
    { x: -29, z: -14, w: 9.0, d: 8.0 },
    { x: -45, z: -14, w: 9.0, d: 8.0 },
    { x: -29, z: 14, w: 9.0, d: 8.0 },
    { x: 29, z: -13, w: 9.0, d: 8.0 },
    { x: 29, z: 13, w: 9.0, d: 8.0 },
    { x: 45, z: 13, w: 9.0, d: 8.0 },
    { x: -12, z: 38, w: 14.8, d: 10.8 },
  ];
  for (const e of enterables) {
    interiorBatch.add(
      unitBoxGeo,
      e.x === 45 && e.z === 13 ? arcadeFloorMat : woodFloorMat,
      e.x,
      0.04,
      e.z,
      0,
      0,
      0,
      e.w,
      0.08,
      e.d,
      { receiveShadow: true }
    );
  }

  const tableMat = cache ? cache.stdMat(0xfef08a, { roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });
  interiorBatch.add(unitBoxGeo, tableMat, -26.5, 0.46, -14, 0, 0, 0, 1.8, 0.85, 1.1);
  interiorBatch.add(unitBoxGeo, tableMat, 31.5, 0.5, -13, 0, 0, 0, 2.2, 0.95, 1.0);

  const ceilingBulbMat = cache
    ? cache.stdMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 0.9 })
    : new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9 });
  const shadeMat = cache ? cache.stdMat(0x334155, { roughness: 0.5 }) : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  const shadeGeo = cache ? cache.coneGeo(0.45, 0.3, 8) : new THREE.ConeGeometry(0.45, 0.3, 8);
  const bulbGeo = cache ? cache.sphereGeo(0.14, 8, 6) : new THREE.SphereGeometry(0.14, 8, 6);
  for (const e of enterables) {
    const cy = e.x === -12 ? 4.8 : 3.7;
    interiorBatch.add(shadeGeo, shadeMat, e.x, cy, e.z);
    interiorBatch.add(bulbGeo, ceilingBulbMat, e.x, cy - 0.14, e.z);
  }
  interiorBatch.flushTo(interiorTarget as THREE.Group);

  // Market Street Awnings & Colorful Shop Signs
  addStripedAwning(29, 3.1, -7.8, 7.6, 0, 0xfacc15, 0xf8fafc);
  addStripedAwning(45, 3.1, -7.8, 7.6, 0, 0xf43f5e, 0xf8fafc);
  addStripedAwning(29, 3.1, 7.8, 7.6, Math.PI, 0xf97316, 0xfef3c7);
  addStripedAwning(45, 3.1, 7.8, 7.6, Math.PI, 0x3b82f6, 0xe0f2fe);

  const signSpecs = [
    { x: 29, y: 5.5, z: -8.6, rotY: 0, title: 'BANANA SHOP', sub: '100% POTASSIUM', bg: '#FACC15', fg: '#1E293B', ac: '#B45309' },
    { x: 45, y: 5.5, z: -8.6, rotY: 0, title: 'CHAOS DINER', sub: 'OPEN 24 HOURS', bg: '#E11D48', fg: '#FFFFFF', ac: '#FDE047' },
    { x: 29, y: 5.5, z: 8.6, rotY: Math.PI, title: 'SUNNY BAKERY', sub: 'FRESH MUFFINS', bg: '#EA580C', fg: '#FFFFFF', ac: '#FEF08A' },
    { x: 45, y: 5.5, z: 8.6, rotY: Math.PI, title: 'PIXEL ARCADE', sub: 'INSERT COINS', bg: '#1D4ED8', fg: '#FFFFFF', ac: '#38BDF8' },
    { x: -12, y: 6.4, z: 32.0, rotY: 0, title: 'CHAOS LOGISTICS', sub: 'WAREHOUSE 01', bg: '#334155', fg: '#FACC15', ac: '#F97316' },
  ];
  const signGeo = cache ? cache.boxGeo(5.6, 2.0, 0.28) : new THREE.BoxGeometry(5.6, 2.0, 0.28);
  for (const s of signSpecs) {
    const tex = createSignTexture(s.title, s.sub, s.bg, s.fg, s.ac, maxAniso);
    const sign = new THREE.Mesh(
      signGeo,
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
    );
    sign.position.set(s.x, s.y, s.z);
    sign.rotation.y = s.rotY;
    detailTarget.add(sign);
  }

  // Giant 3D Banana Sculpture on Banana Shop Roof!
  const bananaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.3, 0, 0),
    new THREE.Vector3(0, 0.8, 0),
    new THREE.Vector3(1.3, 0, 0),
  ]);
  const giantBanana = new THREE.Mesh(
    new THREE.TubeGeometry(bananaCurve, 12, 0.38, 10, false),
    cache ? cache.stdMat(0xfacc15, { roughness: 0.3 }) : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 })
  );
  giantBanana.position.set(29, 5.5, -13);
  detailTarget.add(giantBanana);

  // Rooftop AC units with louvered side grills (batched)
  const acMat = cache ? cache.stdMat(0x94a3b8, { roughness: 0.45, metalness: 0.4 }) : new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.4 });
  const grillMat = cache ? cache.stdMat(0x334155, { roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const acGeo = cache ? cache.boxGeo(1.6, 0.9, 1.4) : new THREE.BoxGeometry(1.6, 0.9, 1.4);
  const grillGeo = cache ? cache.cylGeo(0.45, 0.45, 0.08, 12) : new THREE.CylinderGeometry(0.45, 0.45, 0.08, 12);
  const acCoords = [
    [43, 4.9, -15],
    [47, 4.9, 15],
    [-16, 5.65, 41],
  ];
  for (const [ax, ay, az] of acCoords) {
    detailBatch.add(acGeo, acMat, ax, ay + 0.45, az, 0, 0, 0, 1, 1, 1, { castShadow: true });
    detailBatch.add(grillGeo, grillMat, ax, ay + 0.92, az);
  }

  // Warehouse Rooftop Spinning Exhaust Vent Fan
  const exhaustHousing = new THREE.Mesh(
    cache ? cache.cylGeo(0.95, 1.05, 0.55, 14) : new THREE.CylinderGeometry(0.95, 1.05, 0.55, 14),
    cache ? cache.stdMat(0x475569, { roughness: 0.45, metalness: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.55 })
  );
  exhaustHousing.position.set(-10, 5.92, 39);
  detailTarget.add(exhaustHousing);

  const exhaustFan = new THREE.Group();
  exhaustFan.position.set(-10, 6.2, 39);
  const bladeMat = cache ? cache.stdMat(0xfacc15, { roughness: 0.35, metalness: 0.4 }) : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 });
  const bladeGeo = cache ? cache.boxGeo(1.45, 0.06, 0.24) : new THREE.BoxGeometry(1.45, 0.06, 0.24);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(bladeGeo, bladeMat);
    b.rotation.y = (i * Math.PI) / 4;
    exhaustFan.add(b);
  }
  detailTarget.add(exhaustFan);

  // Warehouse Hazard Loading Bay Apron
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dockStrip = new THREE.Mesh(
    cache ? cache.planeGeo(5.8, 1.4) : new THREE.PlaneGeometry(5.8, 1.4),
    hazardMat
  );
  dockStrip.rotation.x = -Math.PI / 2;
  dockStrip.position.set(-12, 0.04, 31.1);
  detailTarget.add(dockStrip);

  // Park Gazebo Pillars & Pitched Roof Peak
  const pillarMat = cache ? cache.stdMat(0xf8fafc, { roughness: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const pilGeo = cache ? cache.cylGeo(0.18, 0.18, 3.2, 8) : new THREE.CylinderGeometry(0.18, 0.18, 3.2, 8);
  for (const [px, pz] of [
    [-15.1, -51.1],
    [-8.9, -51.1],
    [-15.1, -44.9],
    [-8.9, -44.9],
  ]) {
    structBatch.add(pilGeo, pillarMat, px, 2.0, pz, 0, 0, 0, 1, 1, 1, { castShadow: true });
  }
  addPitchedRoofPeak(-12, 4.1, -48, 7.6, 2.1, 7.6, '#047857');

  // Industrial Pipes & Silos next to Warehouse
  const pipeMat = cache ? cache.stdMat(0xf59e0b, { roughness: 0.35, metalness: 0.55 }) : new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.55 });
  const silo = new THREE.Mesh(
    cache ? cache.cylGeo(2.0, 2.0, 6.2, 16) : new THREE.CylinderGeometry(2.0, 2.0, 6.2, 16),
    getMetal('#475569')
  );
  silo.position.set(-23, 3.1, 41);
  silo.castShadow = true;
  const siloCap = new THREE.Mesh(
    cache ? cache.cylGeo(1.7, 2.05, 0.35, 16) : new THREE.CylinderGeometry(1.7, 2.05, 0.35, 16),
    getMetal('#334155')
  );
  siloCap.position.set(-23, 6.25, 41);
  structTarget.add(silo, siloCap);

  const pipeGeo = cache ? cache.cylGeo(0.32, 0.32, 7.5, 10) : new THREE.CylinderGeometry(0.32, 0.32, 7.5, 10);
  structBatch.add(pipeGeo, pipeMat, -20.5, 4.4, 41, 0, 0, Math.PI / 2);

  const flangeGeo = cache ? cache.cylGeo(0.42, 0.42, 0.16, 10) : new THREE.CylinderGeometry(0.42, 0.42, 0.16, 10);
  for (const fx of [-22.4, -20.5, -18.6]) {
    detailBatch.add(flangeGeo, pipeMat, fx, 4.4, 41, 0, 0, Math.PI / 2);
  }

  // === INTERACTIVE OPENABLE DOORS & ARCHITECTURAL DOOR JAMB FRAMES ===
  const jambMat = cache ? cache.stdMat(0xf8fafc, { roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const thresholdMat = cache ? cache.stdMat(0x94a3b8, { roughness: 0.75 }) : new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 });
  const handleMat = cache ? cache.stdMat(0xfacc15, { roughness: 0.25, metalness: 0.7 }) : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.7 });
  const doorGlassMat = cache ? cache.stdMat(0xbae6fd, { roughness: 0.1, metalness: 0.35 }) : new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.1, metalness: 0.35 });
  const doorVisuals: DoorVisual[] = [];

  for (const def of DOORS) {
    structBatch.add(unitBoxGeo, jambMat, def.x - def.w * 0.5 - 0.09, def.y + def.h * 0.5 + 0.05, def.z, 0, 0, 0, 0.18, def.h + 0.14, def.d + 0.22);
    structBatch.add(unitBoxGeo, jambMat, def.x + def.w * 0.5 + 0.09, def.y + def.h * 0.5 + 0.05, def.z, 0, 0, 0, 0.18, def.h + 0.14, def.d + 0.22);
    structBatch.add(unitBoxGeo, jambMat, def.x, def.y + def.h + 0.08, def.z, 0, 0, 0, def.w + 0.38, 0.2, def.d + 0.26);
    structBatch.add(unitBoxGeo, thresholdMat, def.x, def.y + 0.02, def.z, 0, 0, 0, def.w + 0.2, 0.04, def.d + 0.45);

    const doorGroup = new THREE.Group();
    const panel = new THREE.Mesh(
      cache ? cache.boxGeo(def.w, def.h, def.d) : new THREE.BoxGeometry(def.w, def.h, def.d),
      cache ? cache.stdMat(typeof def.color === 'number' ? def.color : new THREE.Color(def.color).getHex(), { roughness: 0.45, metalness: 0.15 }) : new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.45, metalness: 0.15 })
    );
    panel.position.y = def.h * 0.5;
    panel.castShadow = true;
    doorGroup.add(panel);

    const handle = new THREE.Mesh(
      cache ? cache.boxGeo(0.22, 0.22, def.d + 0.12) : new THREE.BoxGeometry(0.22, 0.22, def.d + 0.12),
      handleMat
    );
    handle.position.set(def.w * 0.35, 1.2, 0);
    doorGroup.add(handle);

    if (def.id !== 'door-ind-1') {
      const doorWin = new THREE.Mesh(
        cache ? cache.boxGeo(0.75, 0.65, def.d + 0.06) : new THREE.BoxGeometry(0.75, 0.65, def.d + 0.06),
        doorGlassMat
      );
      doorWin.position.set(0, 1.85, 0);
      doorGroup.add(doorWin);
    }

    doorGroup.position.set(def.x, def.y, def.z);
    structTarget.add(doorGroup);
    doorVisuals.push({ def, mesh: doorGroup, openProgress: 0, isOpen: false });
  }

  structBatch.flushTo(structTarget as THREE.Group);
  const detailInstanced = detailBatch.flushTo(detailTarget);
  for (const obj of detailInstanced) {
    if (obj.castShadow) cache?.registerDetailShadowCaster(obj);
  }

  return { doors: doorVisuals, exhaustFan };
}
