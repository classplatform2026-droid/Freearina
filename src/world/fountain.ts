import * as THREE from 'three';
import { RenderCache } from './renderCache';

export interface FountainController {
  root: THREE.Group;
  fountainJet: THREE.Mesh;
  statueTop: THREE.Group;
  updateFountain: (elapsedSec: number, dt: number, burstActive: boolean) => void;
}

interface DropletSpec {
  originX: number;
  originY: number;
  originZ: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  period: number;
  gravity: number;
  baseScale: number;
}

const _dummy = new THREE.Object3D();

function createFountainMosaicTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const cx = S / 2;
  const cy = S / 2;

  // Deep cerulean base pool floor
  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, S * 0.52);
  bg.addColorStop(0, '#0ea5e9');
  bg.addColorStop(0.45, '#0369a1');
  bg.addColorStop(0.85, '#0c4a6e');
  bg.addColorStop(1, '#082f49');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Concentric mosaic tile rings
  const rings = [48, 88, 128, 168, 208, 240];
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const r = rings[rIdx];
    const segs = 16 + rIdx * 8;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0 + 0.015, a1 - 0.015);
      ctx.arc(cx, cy, Math.max(12, r - 30), a1 - 0.015, a0 + 0.015, true);
      ctx.closePath();
      if (rIdx === 4 && i % 2 === 0) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      } else {
        ctx.fillStyle =
          (i + rIdx) % 3 === 0
            ? 'rgba(56, 189, 248, 0.32)'
            : (i + rIdx) % 3 === 1
              ? 'rgba(14, 116, 144, 0.38)'
              : 'rgba(186, 230, 253, 0.22)';
      }
      ctx.fill();
    }
  }

  // Golden compass sun-star inlay in center
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(14, -95);
    ctx.lineTo(0, -148);
    ctx.lineTo(-14, -95);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.72)' : 'rgba(224, 242, 254, 0.52)';
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createMarbleStoneTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ede8de';
  ctx.fillRect(0, 0, S, S);

  // Subtle travertine mineral speckles & soft marble veins
  for (let i = 0; i < 900; i++) {
    const x = ((Math.sin(i * 19.7) * 43758.5) % 1 + 1) % 1;
    const y = ((Math.sin(i * 53.3) * 19341.2) % 1 + 1) % 1;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(148, 163, 184, 0.14)' : 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(x * S, y * S, 3, 2);
  }

  ctx.strokeStyle = 'rgba(180, 168, 148, 0.24)';
  ctx.lineWidth = 2;
  for (let v = 0; v < 5; v++) {
    ctx.beginPath();
    const y0 = 24 + v * 48;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(S * 0.3, y0 + 18, S * 0.65, y0 - 20, S, y0 + 8);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createWingGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.28, 0.55, 0.72, 0.92);
  shape.quadraticCurveTo(1.06, 1.08, 1.24, 0.98);
  shape.quadraticCurveTo(1.12, 0.72, 0.95, 0.62);
  shape.quadraticCurveTo(1.14, 0.56, 1.22, 0.44);
  shape.quadraticCurveTo(1.0, 0.28, 0.82, 0.24);
  shape.quadraticCurveTo(0.98, 0.14, 1.04, 0.02);
  shape.quadraticCurveTo(0.62, -0.18, 0.18, -0.2);
  shape.quadraticCurveTo(0.04, -0.12, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

function createTailFeatherGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-0.14, 0.42, -0.08, 0.86);
  shape.quadraticCurveTo(0, 1.04, 0.08, 0.86);
  shape.quadraticCurveTo(0.14, 0.42, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 8,
  });
  return geo;
}

function createCrestPlumeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.12, 0.22, 0.24, 0.44);
  shape.quadraticCurveTo(0.12, 0.36, 0.05, 0.25);
  shape.quadraticCurveTo(0.08, 0.42, 0.06, 0.56);
  shape.quadraticCurveTo(-0.04, 0.36, -0.05, 0.18);
  shape.quadraticCurveTo(-0.12, 0.32, -0.18, 0.4);
  shape.quadraticCurveTo(-0.1, 0.16, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 8,
  });
  return geo;
}

export function buildCentralFountain(
  structTarget: THREE.Object3D,
  detailTarget: THREE.Object3D,
  maxAniso: number,
  shadowTex?: THREE.CanvasTexture,
  cache?: RenderCache
): FountainController {
  const root = new THREE.Group();
  root.name = 'central-grand-fountain';
  // Grounded flush on sq-plaza-pad top (y = 0.12)
  root.position.set(0, 0.12, 0);
  structTarget.add(root);

  // Textures
  const mosaicTex = createFountainMosaicTexture(maxAniso);
  const marbleTex = createMarbleStoneTexture(maxAniso);

  // Material hierarchy with strong roughness contrast (stone ~0.72, bronze ~0.35, gold ~0.22, water ~0.06)
  const marbleMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    color: 0xf4efe6,
    roughness: 0.72,
    metalness: 0.04,
  });
  const trimStoneMat = cache
    ? cache.stdMat(0xd6cfc2, { roughness: 0.78, metalness: 0.05 })
    : new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.78, metalness: 0.05 });
  const darkGraniteMat = cache
    ? cache.stdMat(0x475569, { roughness: 0.82, metalness: 0.08 })
    : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82, metalness: 0.08 });
  const mosaicFloorMat = new THREE.MeshStandardMaterial({
    map: mosaicTex,
    roughness: 0.38,
    metalness: 0.12,
    emissive: 0x075985,
    emissiveIntensity: 0.22,
  });
  // Warm subtle emissive fallback keeps gold & bronze readable on low quality (no envMap)
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.34,
    metalness: 0.78,
    emissive: 0x451a03,
    emissiveIntensity: 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.22,
    metalness: 0.84,
    emissive: 0x78350f,
    emissiveIntensity: 0.16,
  });
  const waterPoolMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.78,
    emissive: 0x0284c7,
    emissiveIntensity: 0.28,
  });
  cache?.registerClearcoatMat(waterPoolMat, 0.9);

  const waterStreamMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.68,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.38,
    depthWrite: false,
  });

  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 1.05,
    roughness: 0.25,
  });

  const aquaGemMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.25,
  });

  const obsidianEyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.4,
  });

  // Ground ambient contact shadow halo beneath fountain
  if (shadowTex) {
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 8.6),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    root.add(shadowDisc);
  }

  // === 1. LOWER STEPPED PLINTH & OUTER SCULPTED BASIN (LatheGeometry) ===
  // Square collider sq-fountain-base is 6.4x6.4 (half-extent 3.2) and h=0.65 (world y 0.12 -> 0.77).
  // Circular basin radius 3.38 sits cleanly around it while corner lantern piers anchor the ±3.2 corners.
  const outerWallPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(3.52, 0.0),
    new THREE.Vector2(3.52, 0.11),
    new THREE.Vector2(3.38, 0.13),
    new THREE.Vector2(3.34, 0.52),
    new THREE.Vector2(3.48, 0.58), // Molded overhang lip
    new THREE.Vector2(3.48, 0.7), // Bullnose coping top (world y = 0.82)
    new THREE.Vector2(3.04, 0.7),
    new THREE.Vector2(2.98, 0.58),
    new THREE.Vector2(2.94, 0.14),
    new THREE.Vector2(0.0, 0.14),
  ];
  const outerWallGeo = new THREE.LatheGeometry(outerWallPts, 32);
  const outerBasin = new THREE.Mesh(outerWallGeo, marbleMat);
  outerBasin.castShadow = true;
  outerBasin.receiveShadow = true;
  root.add(outerBasin);

  // Dark granite base step accent ring
  const graniteBaseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(3.55, 3.6, 0.09, 32),
    darkGraniteMat
  );
  graniteBaseRing.position.y = 0.045;
  graniteBaseRing.receiveShadow = true;
  root.add(graniteBaseRing);

  // Golden inlay band under the outer bullnose coping
  const outerGoldBand = new THREE.Mesh(new THREE.TorusGeometry(3.37, 0.045, 8, 40), goldMat);
  outerGoldBand.rotation.x = Math.PI / 2;
  outerGoldBand.position.y = 0.54;
  root.add(outerGoldBand);

  // Mosaic pool floor disc
  const mosaicFloor = new THREE.Mesh(new THREE.CircleGeometry(2.95, 32), mosaicFloorMat);
  mosaicFloor.rotation.x = -Math.PI / 2;
  mosaicFloor.position.y = 0.155;
  mosaicFloor.receiveShadow = true;
  root.add(mosaicFloor);

  // Underwater glowing cyan cove ring inside the outer basin
  const underwaterGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.45, 0.055, 8, 36),
    aquaGemMat
  );
  underwaterGlowRing.rotation.x = Math.PI / 2;
  underwaterGlowRing.position.y = 0.22;
  root.add(underwaterGlowRing);

  // Lower pool water surface (local y = 0.61 => world y = 0.73)
  const lowerWaterDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.98, 2.98, 0.05, 32), waterPoolMat);
  lowerWaterDisc.position.y = 0.6;
  root.add(lowerWaterDisc);

  // Animated concentric surface ripple rings on lower pool
  const rippleRings: THREE.Mesh[] = [];
  const rippleMats: THREE.MeshBasicMaterial[] = [];
  const rippleGeo = new THREE.TorusGeometry(1.0, 0.025, 6, 32);
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rippleGeo, rm);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.635;
    root.add(ring);
    rippleRings.push(ring);
    rippleMats.push(rm);
  }

  // === 2. FOUR CORNER LANTERN PIERS (Anchoring ±3.2x±3.2 Collider Corners) ===
  const cornerCoords: Array<[number, number]> = [
    [2.8, 2.8],
    [-2.8, 2.8],
    [-2.8, -2.8],
    [2.8, -2.8],
  ];
  const lanternGlassMeshes: THREE.Mesh[] = [];
  for (const [cx, cz] of cornerCoords) {
    const pier = new THREE.Group();
    pier.position.set(cx, 0, cz);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.86), darkGraniteMat);
    plinth.position.y = 0.11;
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.68), marbleMat);
    shaft.position.y = 0.63;
    shaft.castShadow = true;
    shaft.receiveShadow = true;

    const capStone = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.82), trimStoneMat);
    capStone.position.y = 1.11;
    capStone.castShadow = true;

    const lanternFrameBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.12, 6), bronzeMat);
    lanternFrameBase.position.y = 1.24;

    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.34, 6), lanternGlowMat);
    lanternGlass.position.y = 1.46;
    lanternGlassMeshes.push(lanternGlass);

    // 4 small corner lantern bars
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2 + Math.PI / 4;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 5), bronzeMat);
      bar.position.set(Math.cos(ba) * 0.18, 1.46, Math.sin(ba) * 0.18);
      pier.add(bar);
    }

    const lanternRoof = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 6), bronzeMat);
    lanternRoof.position.y = 1.74;
    lanternRoof.castShadow = true;

    const lanternFinial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), goldMat);
    lanternFinial.position.y = 1.88;

    pier.add(plinth, shaft, capStone, lanternFrameBase, lanternGlass, lanternRoof, lanternFinial);
    root.add(pier);
  }

  // 4 Cardinal Rim Bronze Gargoyle-Spout Finials around outer coping (N, S, E, W)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const spout = new THREE.Group();
    spout.position.set(Math.cos(a) * 3.12, 0.72, Math.sin(a) * 3.12);
    spout.rotation.y = -a + Math.PI / 2;

    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.28), bronzeMat);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.24, 8), goldMat);
    nozzle.rotation.x = Math.PI * 0.35;
    nozzle.position.set(0, 0.05, -0.14);
    spout.add(mount, nozzle);
    root.add(spout);
  }

  // === 3. CENTRAL FLUTED PEDESTAL & MIDDLE SCALLOPED CHALICE BASIN ===
  // Pedestal base sitting on mosaic floor inside sq-fountain-pedestal (radius <= 1.1)
  const pedBasePts = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(1.18, 0.14),
    new THREE.Vector2(1.14, 0.34),
    new THREE.Vector2(0.95, 0.48),
    new THREE.Vector2(0.82, 0.72),
    new THREE.Vector2(0.68, 1.05),
    new THREE.Vector2(0.66, 1.55),
    new THREE.Vector2(0.78, 1.78),
    new THREE.Vector2(1.22, 1.92),
    new THREE.Vector2(1.88, 2.04),
    new THREE.Vector2(1.98, 2.16), // Middle wide basin rim (local y = 2.16 -> world 2.28)
    new THREE.Vector2(1.82, 2.2),
    new THREE.Vector2(1.74, 2.08),
    new THREE.Vector2(0.96, 1.98),
    new THREE.Vector2(0.0, 1.98),
  ];
  const pedAndMidBowl = new THREE.Mesh(new THREE.LatheGeometry(pedBasePts, 28), marbleMat);
  pedAndMidBowl.castShadow = true;
  pedAndMidBowl.receiveShadow = true;
  root.add(pedAndMidBowl);

  // Decorative fluted ribs around the central stone shaft (8 vertical ribs)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.92, 8), trimStoneMat);
    rib.position.set(Math.cos(a) * 0.67, 1.24, Math.sin(a) * 0.67);
    rib.castShadow = true;
    root.add(rib);
  }

  // Bronze & gold architectural collars on pedestal & middle basin rim
  const lowerPedCollar = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.06, 8, 28), bronzeMat);
  lowerPedCollar.rotation.x = Math.PI / 2;
  lowerPedCollar.position.y = 0.72;
  const upperPedCollar = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 8, 28), goldMat);
  upperPedCollar.rotation.x = Math.PI / 2;
  upperPedCollar.position.y = 1.76;
  const midBowlGoldRim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.05, 8, 36), goldMat);
  midBowlGoldRim.rotation.x = Math.PI / 2;
  midBowlGoldRim.position.y = 2.17;
  root.add(lowerPedCollar, upperPedCollar, midBowlGoldRim);

  // Middle basin water disc
  const midWaterDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.76, 0.04, 28), waterPoolMat);
  midWaterDisc.position.y = 2.11;
  root.add(midWaterDisc);

  // === 4. UPPER STEM & CROWN BOWL ===
  const upperBowlPts = [
    new THREE.Vector2(0.0, 1.98),
    new THREE.Vector2(0.62, 1.98),
    new THREE.Vector2(0.54, 2.2),
    new THREE.Vector2(0.44, 2.52),
    new THREE.Vector2(0.52, 2.75),
    new THREE.Vector2(0.94, 2.94),
    new THREE.Vector2(1.16, 3.06), // Upper crown bowl rim (local y = 3.06 -> world 3.18)
    new THREE.Vector2(1.06, 3.1),
    new THREE.Vector2(0.98, 2.98),
    new THREE.Vector2(0.45, 2.9),
    new THREE.Vector2(0.0, 2.9),
  ];
  const upperBowlMesh = new THREE.Mesh(new THREE.LatheGeometry(upperBowlPts, 24), marbleMat);
  upperBowlMesh.castShadow = true;
  upperBowlMesh.receiveShadow = true;
  root.add(upperBowlMesh);

  const upperBowlGoldRim = new THREE.Mesh(new THREE.TorusGeometry(1.11, 0.042, 8, 28), goldMat);
  upperBowlGoldRim.rotation.x = Math.PI / 2;
  upperBowlGoldRim.position.y = 3.07;
  const stemBronzeRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 8, 24), bronzeMat);
  stemBronzeRing.rotation.x = Math.PI / 2;
  stemBronzeRing.position.y = 2.52;
  root.add(upperBowlGoldRim, stemBronzeRing);

  const upperWaterDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.04, 24), waterPoolMat);
  upperWaterDisc.position.y = 3.01;
  root.add(upperWaterDisc);

  // === 5. SCULPTED PARABOLIC WATER STREAMS (Tubes) + SPLASH RINGS ===
  const midStreamMeshes: THREE.Mesh[] = [];
  const midSplashRings: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // Decorative bronze spout on middle bowl rim
    const rimSpout = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), bronzeMat);
    rimSpout.position.set(cos * 1.92, 2.13, sin * 1.92);
    rimSpout.rotation.z = -cos * 1.15;
    rimSpout.rotation.x = sin * 1.15;
    root.add(rimSpout);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 1.88, 2.14, sin * 1.88),
      new THREE.Vector3(cos * 2.32, 2.02, sin * 2.32),
      new THREE.Vector3(cos * 2.58, 1.48, sin * 2.58),
      new THREE.Vector3(cos * 2.66, 0.62, sin * 2.66),
    ]);
    const streamMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.052, 6, false), waterStreamMat);
    root.add(streamMesh);
    midStreamMeshes.push(streamMesh);

    const splash = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 16), waterStreamMat);
    splash.rotation.x = Math.PI / 2;
    splash.position.set(cos * 2.66, 0.635, sin * 2.66);
    root.add(splash);
    midSplashRings.push(splash);
  }

  // 6 upper streams cascading from upper crown bowl into middle basin
  const upperStreamMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 1.04, 3.05, sin * 1.04),
      new THREE.Vector3(cos * 1.32, 2.96, sin * 1.32),
      new THREE.Vector3(cos * 1.46, 2.56, sin * 1.46),
      new THREE.Vector3(cos * 1.5, 2.11, sin * 1.5),
    ]);
    const stream = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.04, 6, false), waterStreamMat);
    root.add(stream);
    upperStreamMeshes.push(stream);
  }

  // === 6. CENTRAL CROWN WATER VEIL (`fountainJet`) ===
  // Flared hollow crystal water curtain rising from the upper bowl ring around the lotus pedestal
  const jetPts = [
    new THREE.Vector2(0.54, 0.0),
    new THREE.Vector2(0.68, 0.28),
    new THREE.Vector2(0.84, 0.65),
    new THREE.Vector2(0.92, 0.92),
    new THREE.Vector2(0.88, 1.04),
    new THREE.Vector2(0.76, 0.85),
  ];
  const fountainJet = new THREE.Mesh(new THREE.LatheGeometry(jetPts, 20), waterStreamMat);
  fountainJet.position.set(0, 3.02, 0);
  root.add(fountainJet);

  // === 7. HEROIC UPPER CENTERPIECE SCULPTURE (`statueTop` — Royal Phoenix-Duck Emblem) ===
  const statueTop = new THREE.Group();
  statueTop.name = 'fountain-statue-top';
  // Root is at world y=0.12; upper bowl water is at local y=3.01 -> statueTop sits at local y=3.01 (world 3.13)
  statueTop.position.set(0, 3.01, 0);
  root.add(statueTop);

  // 7a. Ornate Lotus Capital Plinth rising out of upper bowl
  const lotusPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.48, 0.0),
    new THREE.Vector2(0.42, 0.14),
    new THREE.Vector2(0.28, 0.28),
    new THREE.Vector2(0.32, 0.44),
    new THREE.Vector2(0.5, 0.58),
    new THREE.Vector2(0.44, 0.66),
    new THREE.Vector2(0.0, 0.66),
  ];
  const lotusBase = new THREE.Mesh(new THREE.LatheGeometry(lotusPts, 20), bronzeMat);
  lotusBase.castShadow = true;
  statueTop.add(lotusBase);

  // 8 sculpted gold lotus petals flaring around the capital
  const petalGeo = new THREE.ConeGeometry(0.15, 0.36, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, goldMat);
    petal.position.set(Math.cos(a) * 0.42, 0.56, Math.sin(a) * 0.42);
    petal.rotation.z = -Math.cos(a) * 0.58;
    petal.rotation.x = Math.sin(a) * 0.58;
    statueTop.add(petal);
  }

  // Luminous Aqua Chaos Core Ring embedded in the lotus base
  const chaosCoreRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 24), aquaGemMat);
  chaosCoreRing.rotation.x = Math.PI / 2;
  chaosCoreRing.position.y = 0.66;
  statueTop.add(chaosCoreRing);

  // 7b. Sculpted Gilded Bird Torso (proud sweeping chest & back)
  const birdGroup = new THREE.Group();
  birdGroup.position.set(0, 0.68, 0);
  statueTop.add(birdGroup);

  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.08),
    new THREE.Vector2(0.46, 0.32),
    new THREE.Vector2(0.42, 0.64),
    new THREE.Vector2(0.28, 0.92),
    new THREE.Vector2(0.16, 1.06),
    new THREE.Vector2(0.0, 1.08),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
  const torsoMesh = new THREE.Mesh(torsoGeo, goldMat);
  torsoMesh.scale.set(0.88, 1.0, 1.18);
  torsoMesh.rotation.x = -0.18;
  torsoMesh.castShadow = true;
  birdGroup.add(torsoMesh);

  // Embossed Bronze Breastplate & Chest Chaos Crest
  const breastplate = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), bronzeMat);
  breastplate.scale.set(0.84, 1.08, 0.55);
  breastplate.position.set(0, 0.46, 0.3);
  breastplate.rotation.x = -0.22;
  birdGroup.add(breastplate);

  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), aquaGemMat);
  chestGem.scale.set(0.95, 1.35, 0.6);
  chestGem.position.set(0, 0.52, 0.48);
  birdGroup.add(chestGem);

  // 7c. Graceful S-Curved Neck (`TubeGeometry`)
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.88, 0.06),
    new THREE.Vector3(0, 1.16, 0.2),
    new THREE.Vector3(0, 1.44, 0.14),
    new THREE.Vector3(0, 1.66, 0.24),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 14, 0.155, 12, false);
  const neckMesh = new THREE.Mesh(neckGeo, goldMat);
  neckMesh.castShadow = true;
  birdGroup.add(neckMesh);

  // Sculpted bronze collar necklace
  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 20), bronzeMat);
  neckCollar.rotation.x = Math.PI * 0.44;
  neckCollar.position.set(0, 1.02, 0.14);
  birdGroup.add(neckCollar);

  // 7d. Sculpted Head, Eyes, Crest Plumes, & Golden Bill holding Star-Pearl
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.72, 0.27);
  birdGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), goldMat);
  cranium.scale.set(0.92, 0.96, 1.14);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Sculpted upper & lower bill
  const upperBill = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 8), bronzeMat);
  upperBill.scale.set(1.25, 1.0, 0.62);
  upperBill.rotation.x = Math.PI * 0.54;
  upperBill.position.set(0, -0.02, 0.3);
  headGroup.add(upperBill);

  const lowerBill = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 8), goldMat);
  lowerBill.scale.set(1.15, 1.0, 0.48);
  lowerBill.rotation.x = Math.PI * 0.58;
  lowerBill.position.set(0, -0.09, 0.26);
  headGroup.add(lowerBill);

  // Floating radiant Chaos Star-Pearl cradled in front of the bill
  const beakPearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 1), aquaGemMat);
  beakPearl.position.set(0, -0.02, 0.49);
  headGroup.add(beakPearl);

  // Glossy obsidian eyes with bronze orbital rings
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), obsidianEyeMat);
    eye.position.set(side * 0.165, 0.06, 0.13);
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 6, 14), bronzeMat);
    eyeRing.position.set(side * 0.165, 0.06, 0.13);
    eyeRing.rotation.y = side * Math.PI * 0.38;
    headGroup.add(eye, eyeRing);
  }

  // Swept 3-plume Royal Head Crest + Crown Band
  const crestGeo = createCrestPlumeGeometry();
  const headCrest = new THREE.Mesh(crestGeo, goldMat);
  headCrest.position.set(0, 0.18, -0.05);
  headCrest.rotation.x = -0.52;
  headGroup.add(headCrest);

  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 18), bronzeMat);
  crownRing.rotation.x = Math.PI * 0.46;
  crownRing.position.set(0, 0.17, 0.0);
  headGroup.add(crownRing);

  // 7e. Spread Sculpted Feathered Wings (ExtrudeGeometry)
  const wingGeo = createWingGeometry();
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, goldMat);
    wing.position.set(side * 0.72, 0.86, -0.1);
    wing.scale.set(side, 1, 1);
    wing.rotation.set(-0.2, -side * 0.38, side * 0.22);
    wing.castShadow = true;
    birdGroup.add(wing);

    // Bronze inner wing shoulder guard
    const shoulder = new THREE.Mesh(wingGeo, bronzeMat);
    shoulder.position.set(side * 0.56, 0.74, -0.04);
    shoulder.scale.set(side * 0.64, 0.64, 1.15);
    shoulder.rotation.set(-0.18, -side * 0.34, side * 0.16);
    birdGroup.add(shoulder);
  }

  // 7f. Fanned 3-Feather Tail Plumes (`ExtrudeGeometry`)
  const tailGeo = createTailFeatherGeometry();
  for (let t = -1; t <= 1; t++) {
    const tail = new THREE.Mesh(tailGeo, t === 0 ? goldMat : bronzeMat);
    tail.position.set(t * 0.14, 0.35, -0.34);
    tail.rotation.set(-0.62 - Math.abs(t) * 0.1, t * 0.18, -t * 0.28);
    tail.scale.setScalar(t === 0 ? 1.08 : 0.9);
    tail.castShadow = true;
    birdGroup.add(tail);
  }

  // 7g. Radiant Sun-Halo Arch & Star Rays Framing the Sculpture
  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 1.56, -0.2);
  birdGroup.add(haloGroup);

  const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.042, 8, 36, Math.PI * 1.4), goldMat);
  haloOuter.rotation.z = -Math.PI * 0.2;
  haloGroup.add(haloOuter);

  const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.024, 6, 30, Math.PI * 1.25), bronzeMat);
  haloInner.rotation.z = -Math.PI * 0.125;
  haloGroup.add(haloInner);

  const rayGeo = new THREE.ConeGeometry(0.055, 0.28, 4);
  for (let r = 0; r < 7; r++) {
    const ang = -0.35 + (r / 6) * (Math.PI + 0.7);
    const ray = new THREE.Mesh(rayGeo, r % 2 === 0 ? goldMat : aquaGemMat);
    ray.position.set(Math.cos(ang) * 1.06, Math.sin(ang) * 1.06, 0);
    ray.rotation.z = ang - Math.PI / 2;
    haloGroup.add(ray);
  }

  // Top Chaos Spire Star Finial above halo
  const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldMat);
  topStar.position.set(0, 1.14, 0);
  haloGroup.add(topStar);

  // === 8. INSTANCED PARABOLIC WATER DROPLET FOUNTAIN (Zero GC) ===
  const dropletCount = 72;
  const dropletGeo = new THREE.OctahedronGeometry(0.055, 0);
  const dropletMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.6,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  const dropletMesh = new THREE.InstancedMesh(dropletGeo, dropletMat, dropletCount);
  dropletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Generous bounding sphere covers max splash arcs so frustum culling never clips droplets
  dropletMesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.2, 0), 6.0);
  root.add(dropletMesh);

  const droplets: DropletSpec[] = [];
  for (let i = 0; i < dropletCount; i++) {
    if (i < 32) {
      // Upper crown spray jets arcing outward around the lotus base
      const a = (i / 32) * Math.PI * 2;
      const speed = 0.9 + (i % 3) * 0.18;
      droplets.push({
        originX: Math.cos(a) * 0.45,
        originY: 3.16,
        originZ: Math.sin(a) * 0.45,
        vx: Math.cos(a) * speed,
        vy: 3.3 + (i % 4) * 0.35,
        vz: Math.sin(a) * speed,
        phase: (i * 0.173) % 1,
        period: 1.05,
        gravity: 6.4,
        baseScale: 0.85 + (i % 3) * 0.2,
      });
    } else if (i < 56) {
      // Middle basin cascade droplets falling to lower pool
      const a = ((i - 32) / 24) * Math.PI * 2;
      droplets.push({
        originX: Math.cos(a) * 1.9,
        originY: 2.15,
        originZ: Math.sin(a) * 1.9,
        vx: Math.cos(a) * 0.72,
        vy: 0.4 + (i % 2) * 0.25,
        vz: Math.sin(a) * 0.72,
        phase: (i * 0.237) % 1,
        period: 0.78,
        gravity: 6.2,
        baseScale: 0.78,
      });
    } else {
      // Outer rim fountain jets shooting inward toward central column
      const a = ((i - 56) / 16) * Math.PI * 2;
      droplets.push({
        originX: Math.cos(a) * 2.95,
        originY: 0.78,
        originZ: Math.sin(a) * 2.95,
        vx: -Math.cos(a) * 1.25,
        vy: 2.85 + (i % 2) * 0.3,
        vz: -Math.sin(a) * 1.25,
        phase: (i * 0.31) % 1,
        period: 0.95,
        gravity: 6.2,
        baseScale: 0.82,
      });
    }
  }

  // Keep detailTarget referenced in case caller routes shadows/details separately
  void detailTarget;

  // === 9. ANIMATION UPDATE (Zero Per-Frame Allocations) ===
  const updateFountain = (elapsedSec: number, dt: number, burstActive: boolean) => {
    const burstScale = burstActive ? 1.45 : 1.0;

    // Central water spire pulse & spin
    const jetPulse = (0.88 + Math.sin(elapsedSec * 7.2) * 0.16) * (burstActive ? 1.38 : 1.0);
    fountainJet.scale.set(burstActive ? 1.28 : 1.0, jetPulse, burstActive ? 1.28 : 1.0);
    fountainJet.rotation.y += dt * (burstActive ? 4.4 : 2.1);

    // Subtle shimmer on water stream opacity & aqua gem glow
    waterStreamMat.opacity = burstActive
      ? 0.82 + Math.sin(elapsedSec * 12) * 0.1
      : 0.64 + Math.sin(elapsedSec * 4.5) * 0.06;
    aquaGemMat.emissiveIntensity = (burstActive ? 1.45 : 0.85) + Math.sin(elapsedSec * 3.8) * 0.2;

    // Gentle floating spin on beak star-pearl & top star
    beakPearl.rotation.y = elapsedSec * 1.8;
    beakPearl.position.y = -0.02 + Math.sin(elapsedSec * 3.2) * 0.025;
    topStar.rotation.y = -elapsedSec * 1.6;

    // Expanding concentric ripples in lower basin
    for (let i = 0; i < 3; i++) {
      const cycle = (elapsedSec * 0.42 + i / 3) % 1;
      const rad = 0.85 + cycle * 2.05;
      rippleRings[i].scale.set(rad, rad, 1);
      rippleMats[i].opacity = (1 - cycle) * (burstActive ? 0.65 : 0.42);
    }

    // Pulsing splash rings where middle cascade streams hit lower water
    for (let i = 0; i < midSplashRings.length; i++) {
      const s = 0.85 + Math.sin(elapsedSec * 6.5 + i * 0.9) * 0.25;
      midSplashRings[i].scale.set(s * burstScale, s * burstScale, 1);
    }

    // Animated parabolic water droplets
    for (let i = 0; i < dropletCount; i++) {
      const d = droplets[i];
      const u = ((elapsedSec * (burstActive ? 1.35 : 1.0)) / d.period + d.phase) % 1;
      const t = u * d.period;
      const vy = d.vy * burstScale;
      const vx = d.vx * (burstActive ? 1.18 : 1.0);
      const vz = d.vz * (burstActive ? 1.18 : 1.0);
      const px = d.originX + vx * t;
      const py = d.originY + vy * t - 0.5 * d.gravity * t * t;
      const pz = d.originZ + vz * t;

      // Fade scale smoothly near spawn and splashdown (0.61 is pool surface)
      const fade = Math.sin(u * Math.PI);
      const sc = py < 0.6 ? 0.001 : d.baseScale * fade * (burstActive ? 1.25 : 1.0);

      _dummy.position.set(px, Math.max(0.6, py), pz);
      _dummy.rotation.set(t * 4, t * 3, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      dropletMesh.setMatrixAt(i, _dummy.matrix);
    }
    dropletMesh.instanceMatrix.needsUpdate = true;
  };

  return {
    root,
    fountainJet,
    statueTop,
    updateFountain,
  };
}
