import * as THREE from 'three';
import { MAP_BOXES, getTerrainHeightAt } from '../shared/chaosCityData';
import type { RampCollider } from '../shared/chaosCityData';
import {
  COASTER_CARS,
  COASTER_CAR_SPACING_METERS,
  COASTER_HAZARDS,
  COASTER_STATION,
  COASTER_TRACK_LENGTH,
  RIDE_STATIC_RAMPS,
  RidesStateSnapshot,
  TOWER_POS,
  TOWER_SEAT_COUNT,
  basisToQuaternion,
  evaluateCoasterTrack,
} from '../shared/ridesData';
import { createHazardStripeTexture } from '../game/textures';
import { createSignTexture } from './textures';
import type { RenderCache } from './renderCache';

export interface Rides3DHandle {
  root: THREE.Group;
  windGroup: THREE.Group;
  update: (
    state: RidesStateSnapshot,
    elapsedSec: number,
    dt: number,
    interpCoasterS: number,
    interpTowerHeight: number,
    windIntensity: number,
    camX?: number,
    camZ?: number,
    lowQuality?: boolean
  ) => void;
}

function buildClosedTrackTubeGeometry(
  offsetFn: (right: { x: number; y: number; z: number }, up: { x: number; y: number; z: number }) => {
    x: number;
    y: number;
    z: number;
  },
  radius: number,
  lengthSegs: number,
  radialSegs: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= lengthSegs; i++) {
    const s = (i % lengthSegs) / lengthSegs;
    const sample = evaluateCoasterTrack(s);
    const off = offsetFn(sample.right, sample.up);
    const cx = sample.pos.x + off.x;
    const cy = sample.pos.y + off.y;
    const cz = sample.pos.z + off.z;

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const nx = sample.right.x * ca + sample.up.x * sa;
      const ny = sample.right.y * ca + sample.up.y * sa;
      const nz = sample.right.z * ca + sample.up.z * sa;
      positions.push(cx + nx * radius, cy + ny * radius, cz + nz * radius);
      normals.push(nx, ny, nz);
    }
  }

  const ringCols = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringCols + j;
      const b = (i + 1) * ringCols + j;
      const c = (i + 1) * ringCols + (j + 1);
      const d = i * ringCols + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function buildRampMesh(r: RampCollider, mat: THREE.Material): THREE.Mesh {
  const hw = r.w * 0.5;
  const hd = r.d * 0.5;
  const h = r.height;
  let vertices: number[];
  if (r.dir === '-z') {
    vertices = [
      -hw, 0, hd, hw, 0, hd, hw, h, -hd,
      -hw, 0, hd, hw, h, -hd, -hw, h, -hd,
      -hw, 0, hd, -hw, h, -hd, -hw, 0, -hd,
      hw, 0, hd, hw, 0, -hd, hw, h, -hd,
      -hw, 0, -hd, hw, h, -hd, hw, 0, -hd,
      -hw, 0, -hd, -hw, h, -hd, hw, h, -hd,
    ];
  } else {
    vertices = [
      -hw, 0, -hd, hw, h, hd, hw, 0, -hd,
      -hw, 0, -hd, -hw, h, hd, hw, h, hd,
      -hw, 0, -hd, -hw, 0, hd, -hw, h, hd,
      hw, 0, -hd, hw, h, hd, hw, 0, hd,
      -hw, 0, hd, hw, 0, hd, hw, h, hd,
      -hw, 0, hd, hw, h, hd, -hw, h, hd,
    ];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(r.x, r.y, r.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function isPillarBlocked(x: number, z: number): boolean {
  // Cardinal avenues + sidewalks
  if (Math.abs(x) < 5.6 || Math.abs(z) < 5.6) return true;
  // Ring Road around Central Town Square
  if (Math.abs(x) <= 21.5 && Math.abs(z) <= 21.5 && (Math.abs(x) >= 13.5 || Math.abs(z) >= 13.5)) return true;
  // Coaster station footprint
  if (x > 7.8 && x < 18.2 && z > -26.6 && z < -21.2) return true;
  // Park pond
  if (x > 5.0 && x < 21.0 && z > -43.0 && z < -27.0) return true;
  // Skate plaza
  if (x > 24.4 && x < 45.6 && z > -35.6 && z < -24.4) return true;
  // Basketball court
  if (x > 7.4 && x < 18.6 && z > -53.6 && z < -43.4) return true;
  // Gazebo
  if (x > -16.6 && x < -7.4 && z > -52.6 && z < -43.4) return true;
  // Free fall tower deck
  if (x > 27.8 && x < 36.2 && z > -51.2 && z < -42.8) return true;
  // Any solid building, container, or cover footprint
  for (const b of MAP_BOXES) {
    if (b.kind === 'fence' || b.kind === 'ground') continue;
    if (Math.abs(x - b.x) < b.w * 0.5 + 0.85 && Math.abs(z - b.z) < b.d * 0.5 + 0.85) {
      return true;
    }
  }
  return false;
}

export function buildRides3D(scene: THREE.Scene, maxAniso: number, cache?: RenderCache): Rides3DHandle {
  const root = new THREE.Group();
  root.name = 'extreme-amusement-rides';
  (cache?.zones.parkGroup ?? scene).add(root);

  const hazardTex = createHazardStripeTexture(maxAniso);
  hazardTex.repeat.set(4, 1);

  const railMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.85 });
  const spineMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.35 });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.6 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.48, metalness: 0.45 });
  const footingMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.55 });
  const woodDeckMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.65 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.8 });
  const canopyRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
  const canopyYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

  // =========================================================================
  // 1. MEGA ROLLER COASTER
  // =========================================================================
  const coasterGroup = new THREE.Group();
  root.add(coasterGroup);

  const trackSegs = 640;
  const leftRailGeo = buildClosedTrackTubeGeometry(
    (r, u) => ({
      x: -r.x * 0.48 - u.x * 0.03,
      y: -r.y * 0.48 - u.y * 0.03,
      z: -r.z * 0.48 - u.z * 0.03,
    }),
    0.068,
    trackSegs,
    7
  );
  const rightRailGeo = buildClosedTrackTubeGeometry(
    (r, u) => ({
      x: r.x * 0.48 - u.x * 0.03,
      y: r.y * 0.48 - u.y * 0.03,
      z: r.z * 0.48 - u.z * 0.03,
    }),
    0.068,
    trackSegs,
    7
  );
  const spineGeo = buildClosedTrackTubeGeometry(
    (_r, u) => ({
      x: -u.x * 0.34,
      y: -u.y * 0.34,
      z: -u.z * 0.34,
    }),
    0.15,
    trackSegs,
    8
  );

  const leftRail = new THREE.Mesh(leftRailGeo, railMat);
  const rightRail = new THREE.Mesh(rightRailGeo, railMat);
  const spineMesh = new THREE.Mesh(spineGeo, spineMat);
  leftRail.castShadow = true;
  rightRail.castShadow = true;
  spineMesh.castShadow = true;
  coasterGroup.add(leftRail, rightRail, spineMesh);

  // Instanced cross-ties + spine web struts along track
  const tieCount = 420;
  const tieGeo = new THREE.BoxGeometry(1.06, 0.08, 0.14);
  const tieInst = new THREE.InstancedMesh(tieGeo, tieMat, tieCount);
  const strutGeo = new THREE.BoxGeometry(0.11, 0.3, 0.11);
  const strutInst = new THREE.InstancedMesh(strutGeo, spineMat, tieCount);

  const dummy = new THREE.Object3D();
  const qTmp = new THREE.Quaternion();
  for (let i = 0; i < tieCount; i++) {
    const sample = evaluateCoasterTrack(i / tieCount);
    const q = basisToQuaternion(sample.right, sample.up, sample.tangent);
    qTmp.set(q.x, q.y, q.z, q.w);

    dummy.position.set(
      sample.pos.x - sample.up.x * 0.06,
      sample.pos.y - sample.up.y * 0.06,
      sample.pos.z - sample.up.z * 0.06
    );
    dummy.quaternion.copy(qTmp);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tieInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(
      sample.pos.x - sample.up.x * 0.2,
      sample.pos.y - sample.up.y * 0.2,
      sample.pos.z - sample.up.z * 0.2
    );
    dummy.updateMatrix();
    strutInst.setMatrixAt(i, dummy.matrix);
  }
  tieInst.instanceMatrix.needsUpdate = true;
  strutInst.instanceMatrix.needsUpdate = true;
  tieInst.computeBoundingSphere();
  strutInst.computeBoundingSphere();
  coasterGroup.add(tieInst, strutInst);

  // Terrain-grounded vertical support pillars (avoiding roads, pond, skate, court, gazebo, tower, buildings)
  const pillarEntries: Array<{ x: number; z: number; topY: number; groundY: number }> = [];
  const pillarSteps = 110;
  for (let i = 0; i < pillarSteps; i++) {
    const sample = evaluateCoasterTrack(i / pillarSteps);
    if (sample.pos.y < 2.2) continue;
    // Skip upper inverted arc of vertical loops so no beam pierces lower loop track
    if (sample.inLoop && sample.pos.y > 7.2) continue;
    if (isPillarBlocked(sample.pos.x, sample.pos.z)) continue;
    const gx = sample.pos.x - sample.up.x * 0.36;
    const gz = sample.pos.z - sample.up.z * 0.36;
    if (isPillarBlocked(gx, gz)) continue;
    const groundY = getTerrainHeightAt(gx, gz);
    const topY = sample.pos.y - sample.up.y * 0.36;
    if (topY - groundY < 1.2) continue;
    pillarEntries.push({ x: gx, z: gz, topY, groundY });
  }

  // Dedicated twin lateral A-frame supports flanking BOTH 360° Vertical Loops
  for (const lx of [23.6, 31.4]) {
    const gY = getTerrainHeightAt(lx, 56.2);
    pillarEntries.push({ x: lx, z: 56.2, topY: 19.2, groundY: gY });
  }
  for (const lx of [7.6, 15.4]) {
    const gY = getTerrainHeightAt(lx, -57.0);
    pillarEntries.push({ x: lx, z: -57.0, topY: 18.2, groundY: gY });
  }

  if (pillarEntries.length > 0) {
    const pGeo = new THREE.CylinderGeometry(0.24, 0.28, 1, 8);
    const fGeo = new THREE.CylinderGeometry(0.46, 0.54, 0.42, 8);
    const pInst = new THREE.InstancedMesh(pGeo, pillarMat, pillarEntries.length);
    const fInst = new THREE.InstancedMesh(fGeo, footingMat, pillarEntries.length);
    pInst.castShadow = true;
    pInst.receiveShadow = true;

    pillarEntries.forEach((pe, idx) => {
      const h = Math.max(0.5, pe.topY - pe.groundY);
      dummy.quaternion.identity();
      dummy.position.set(pe.x, pe.groundY + h * 0.5, pe.z);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      pInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(pe.x, pe.groundY + 0.16, pe.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fInst.setMatrixAt(idx, dummy.matrix);
    });
    pInst.instanceMatrix.needsUpdate = true;
    fInst.instanceMatrix.needsUpdate = true;
    pInst.computeBoundingSphere();
    fInst.computeBoundingSphere();
    coasterGroup.add(pInst, fInst);
  }

  // Loop summit cross-braces connecting A-frame posts to apex spines
  const loopBrace1 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.3, 0.34), spineMat);
  loopBrace1.position.set(27.5, 19.2, 55.6);
  coasterGroup.add(loopBrace1);

  const loopBrace2 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.3, 0.34), spineMat);
  loopBrace2.position.set(11.5, 18.2, -56.4);
  coasterGroup.add(loopBrace2);

  // 31.5m Lift Summit Warning Beacon Arch
  const summitBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.1,
  });
  const summitPoleL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), steelDarkMat);
  summitPoleL.position.set(48.5, 32.8, -26.4);
  const summitPoleR = summitPoleL.clone();
  summitPoleR.position.set(48.5, 32.8, -23.6);
  const summitBulbL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), summitBeaconMat);
  summitBulbL.position.set(48.5, 34.5, -26.4);
  const summitBulbR = summitBulbL.clone();
  summitBulbR.position.set(48.5, 34.5, -23.6);
  const dangerSignTex = createSignTexture('DANGER 31.5M', 'EXTREME DROP AHEAD', '#7F1D1D', '#FEF08A', '#EF4444', maxAniso);
  const dangerSummitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.2, 3.2),
    new THREE.MeshStandardMaterial({ map: dangerSignTex, roughness: 0.35 })
  );
  dangerSummitSign.position.set(48.5, 33.8, -25.0);
  coasterGroup.add(summitPoleL, summitPoleR, summitBulbL, summitBulbR, dangerSummitSign);

  // =========================================================================
  // TRACK DANGER HAZARDS: FIRE RINGS, SPINNING SAWBLADES & LASER GATES
  // =========================================================================
  const fireMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xff4500,
    emissiveIntensity: 1.35,
    roughness: 0.3,
  });
  const flameTipMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const bladeSteelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.18,
  });
  const laserMat = new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0xff0033,
    emissiveIntensity: 1.8,
    transparent: true,
    opacity: 0.88,
  });

  const fireRingAnims: Array<{ flames: THREE.Mesh[]; s: number; mat: THREE.MeshStandardMaterial }> = [];
  const sawbladeAnims: Array<{ blades: THREE.Group[]; s: number }> = [];
  const laserGateAnims: Array<{ beams: THREE.Mesh[]; s: number }> = [];

  for (const haz of COASTER_HAZARDS) {
    const hGroup = new THREE.Group();
    hGroup.position.set(haz.pos.x, haz.pos.y, haz.pos.z);
    const hq = basisToQuaternion(haz.right, haz.up, haz.tangent);
    hGroup.quaternion.set(hq.x, hq.y, hq.z, hq.w);
    coasterGroup.add(hGroup);

    if (haz.kind === 'fire_ring') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.16, 8, 22), steelDarkMat);
      ring.position.set(0, 0.9, 0);
      hGroup.add(ring);

      const flames: THREE.Mesh[] = [];
      const flameMatLocal = fireMat.clone();
      for (let f = 0; f < 10; f++) {
        const ang = (f / 10) * Math.PI * 2;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78, 6), f % 2 === 0 ? flameMatLocal : flameTipMat);
        cone.position.set(Math.cos(ang) * 2.1, 0.9 + Math.sin(ang) * 2.1, 0);
        cone.rotation.z = ang + Math.PI * 0.5;
        hGroup.add(cone);
        flames.push(cone);
      }
      fireRingAnims.push({ flames, s: haz.s, mat: flameMatLocal });
    } else if (haz.kind === 'sawblade') {
      // Twin hazard-striped gantries flanking track with giant spinning toothed sawblades
      const archTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.34), hazardMat);
      archTop.position.set(0, 3.1, 0);
      hGroup.add(archTop);

      const blades: THREE.Group[] = [];
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.28), steelDarkMat);
        post.position.set(side * 2.65, 1.4, 0);
        hGroup.add(post);

        const sawRoot = new THREE.Group();
        sawRoot.position.set(side * 1.85, 1.15, 0);
        sawRoot.rotation.y = Math.PI * 0.5;
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.08, 16), bladeSteelMat);
        disc.rotation.x = Math.PI * 0.5;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 10), canopyRedMat);
        hub.rotation.x = Math.PI * 0.5;
        sawRoot.add(disc, hub);

        for (let t = 0; t < 8; t++) {
          const ta = (t / 8) * Math.PI * 2;
          const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 4), bladeSteelMat);
          tooth.position.set(Math.cos(ta) * 1.12, Math.sin(ta) * 1.12, 0);
          tooth.rotation.z = ta - Math.PI * 0.5;
          sawRoot.add(tooth);
        }
        hGroup.add(sawRoot);
        blades.push(sawRoot);
      }
      sawbladeAnims.push({ blades, s: haz.s });
    } else {
      // Laser Gate portal
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.5, 0.26), hazardMat);
      postL.position.set(-2.3, 1.45, 0);
      const postR = postL.clone();
      postR.position.set(2.3, 1.45, 0);
      const beamTop = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.3, 0.32), steelDarkMat);
      beamTop.position.set(0, 3.15, 0);
      hGroup.add(postL, postR, beamTop);

      const beams: THREE.Mesh[] = [];
      for (const lz of [-0.45, 0.45]) {
        const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.4, 6), laserMat);
        b1.rotation.z = Math.PI * 0.34;
        b1.position.set(0, 1.65, lz);
        const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.4, 6), laserMat);
        b2.rotation.z = -Math.PI * 0.34;
        b2.position.set(0, 1.65, lz);
        hGroup.add(b1, b2);
        beams.push(b1, b2);
      }
      laserGateAnims.push({ beams, s: haz.s });
    }
  }

  // Coaster Station Deck & Canopy
  const stDeck = new THREE.Mesh(
    new THREE.BoxGeometry(COASTER_STATION.w, COASTER_STATION.y, COASTER_STATION.d),
    woodDeckMat
  );
  stDeck.position.set(COASTER_STATION.x, COASTER_STATION.y * 0.5, COASTER_STATION.z);
  stDeck.castShadow = true;
  stDeck.receiveShadow = true;
  coasterGroup.add(stDeck);

  const stTrim = new THREE.Mesh(
    new THREE.BoxGeometry(COASTER_STATION.w + 0.12, 0.16, COASTER_STATION.d + 0.12),
    hazardMat
  );
  stTrim.position.set(COASTER_STATION.x, COASTER_STATION.y - 0.05, COASTER_STATION.z);
  coasterGroup.add(stTrim);

  // Station Canopy Columns & Striped Roof
  for (const cx of [COASTER_STATION.x - 4.2, COASTER_STATION.x + 4.2]) {
    for (const cz of [COASTER_STATION.z - 1.75, COASTER_STATION.z + 1.75]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), steelDarkMat);
      col.position.set(cx, COASTER_STATION.y + 1.8, cz);
      col.castShadow = true;
      coasterGroup.add(col);
    }
  }
  for (let s = 0; s < 5; s++) {
    const segW = COASTER_STATION.w / 5;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(segW, 0.24, COASTER_STATION.d + 0.5),
      s % 2 === 0 ? canopyRedMat : canopyYellowMat
    );
    panel.position.set(
      COASTER_STATION.x - COASTER_STATION.w * 0.5 + segW * (s + 0.5),
      COASTER_STATION.y + 3.7,
      COASTER_STATION.z
    );
    panel.castShadow = true;
    coasterGroup.add(panel);
  }

  // Station Marquee Sign
  const coasterSignTex = createSignTexture('MEGA COASTER', '2 LOOPS • DANGER ZONE', '#7F1D1D', '#FEF08A', '#EF4444', maxAniso);
  const coasterSign = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 1.35, 0.22),
    new THREE.MeshStandardMaterial({ map: coasterSignTex, roughness: 0.4 })
  );
  coasterSign.position.set(COASTER_STATION.x, COASTER_STATION.y + 4.35, COASTER_STATION.z + 2.05);
  coasterGroup.add(coasterSign);

  // Animated Station Safety Gate
  const coasterGatePivot = new THREE.Group();
  coasterGatePivot.position.set(COASTER_STATION.x - 2.6, COASTER_STATION.y + 0.55, COASTER_STATION.z + 1.78);
  const coasterGateBar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 0.12), canopyYellowMat);
  coasterGateBar.position.set(2.6, 0, 0);
  coasterGatePivot.add(coasterGateBar);
  coasterGroup.add(coasterGatePivot);

  // Render Coaster + Tower Ramps from shared RIDE_STATIC_RAMPS
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.62 });
  for (const r of RIDE_STATIC_RAMPS) {
    root.add(buildRampMesh(r, rampMat));
  }

  // 4 Articulated Roller Coaster Cars (each holds 2 side-by-side seats)
  const carColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xa855f7];
  const coasterCars: Array<{ group: THREE.Group; restraintPivot: THREE.Group }> = [];

  for (let c = 0; c < COASTER_CARS; c++) {
    const carGroup = new THREE.Group();
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: carColors[c % carColors.length],
      roughness: 0.25,
      metalness: 0.18,
      clearcoat: 0.8,
    });
    cache?.registerClearcoatMat(bodyMat, 0.8);

    // Chassis base
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.24, 2.05), steelDarkMat);
    base.position.set(0, 0.16, 0);
    base.castShadow = true;
    carGroup.add(base);

    // Side cowlings & nose/tail shell
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.52, 1.92), bodyMat);
    hull.position.set(0, 0.44, 0);
    hull.castShadow = true;
    carGroup.add(hull);

    if (c === 0) {
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.85, 8), bodyMat);
      nose.rotation.x = -Math.PI / 2;
      nose.position.set(0, 0.42, -1.28);
      carGroup.add(nose);
      const headlight = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      headlight.position.set(0, 0.45, -1.68);
      carGroup.add(headlight);
    }

    // Two bucket seats (x = ±0.46)
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });
    for (const sx of [-0.46, 0.46]) {
      const seatPan = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.54), cushionMat);
      seatPan.position.set(sx, 0.56, 0.06);
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.74, 0.14), cushionMat);
      seatBack.position.set(sx, 0.9, 0.3);
      carGroup.add(seatPan, seatBack);
    }

    // Wheel bogies hugging rails at x = ±0.48
    for (const wx of [-0.48, 0.48]) {
      for (const wz of [-0.62, 0.62]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 10), canopyYellowMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.02, wz);
        carGroup.add(wheel);
      }
    }

    // Pivoting lap-bar safety restraint
    const restraintPivot = new THREE.Group();
    restraintPivot.position.set(0, 0.95, -0.34);
    const barCross = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.24, 8), canopyYellowMat);
    barCross.rotation.z = Math.PI / 2;
    barCross.position.set(0, -0.18, 0.28);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), steelDarkMat);
    armL.position.set(-0.6, -0.1, 0.14);
    armL.rotation.x = 0.65;
    const armR = armL.clone();
    armR.position.x = 0.6;
    restraintPivot.add(barCross, armL, armR);
    carGroup.add(restraintPivot);

    coasterGroup.add(carGroup);
    coasterCars.push({ group: carGroup, restraintPivot });
  }

  // =========================================================================
  // 2. FREE FALL TOWER ("CHAOS DROP")
  // =========================================================================
  const towerGroup = new THREE.Group();
  root.add(towerGroup);

  // Boarding Deck
  const tDeck = new THREE.Mesh(
    new THREE.BoxGeometry(TOWER_POS.deckSize, TOWER_POS.deckY, TOWER_POS.deckSize),
    pillarMat
  );
  tDeck.position.set(TOWER_POS.x, TOWER_POS.deckY * 0.5, TOWER_POS.z);
  tDeck.castShadow = true;
  tDeck.receiveShadow = true;
  towerGroup.add(tDeck);

  const tTrim = new THREE.Mesh(
    new THREE.BoxGeometry(TOWER_POS.deckSize + 0.12, 0.14, TOWER_POS.deckSize + 0.12),
    hazardMat
  );
  tTrim.position.set(TOWER_POS.x, TOWER_POS.deckY - 0.05, TOWER_POS.z);
  towerGroup.add(tTrim);

  // Deck Safety Perimeter Railings (leaving south entry opening near x=TOWER_POS.x, z=-43.3)
  const railHeight = 0.95;
  const rHalf = TOWER_POS.deckSize * 0.5 - 0.12;
  const deckRailDefs = [
    { x: TOWER_POS.x, z: TOWER_POS.z - rHalf, w: TOWER_POS.deckSize - 0.3, d: 0.1 }, // North
    { x: TOWER_POS.x - rHalf, z: TOWER_POS.z, w: 0.1, d: TOWER_POS.deckSize - 0.3 }, // West
    { x: TOWER_POS.x + rHalf, z: TOWER_POS.z, w: 0.1, d: TOWER_POS.deckSize - 0.3 }, // East
    { x: TOWER_POS.x - 2.65, z: TOWER_POS.z + rHalf, w: 2.1, d: 0.1 }, // South-West
    { x: TOWER_POS.x + 2.65, z: TOWER_POS.z + rHalf, w: 2.1, d: 0.1 }, // South-East
  ];
  for (const rd of deckRailDefs) {
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(rd.w, 0.08, rd.d), canopyYellowMat);
    topBar.position.set(rd.x, TOWER_POS.deckY + railHeight, rd.z);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(rd.w, 0.06, rd.d), steelDarkMat);
    midBar.position.set(rd.x, TOWER_POS.deckY + railHeight * 0.5, rd.z);
    towerGroup.add(topBar, midBar);
  }

  // Entrance Archway Sign on South Deck Edge
  const towerSignTex = createSignTexture('CHAOS DROP', '28M FREE FALL', '#0F172A', '#38BDF8', '#FACC15', maxAniso);
  const towerSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.15, 0.22),
    new THREE.MeshStandardMaterial({ map: towerSignTex, roughness: 0.4 })
  );
  towerSign.position.set(TOWER_POS.x, TOWER_POS.deckY + 3.25, TOWER_POS.z + rHalf);
  towerGroup.add(towerSign);
  for (const sx of [-1.6, 1.6]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.2, 8), steelDarkMat);
    post.position.set(TOWER_POS.x + sx, TOWER_POS.deckY + 1.6, TOWER_POS.z + rHalf);
    towerGroup.add(post);
  }

  // Central Industrial Spine + 4 Truss Columns + Dual Silver Guide Rails
  const spineCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.78, TOWER_POS.topHeight, 12),
    steelDarkMat
  );
  spineCore.position.set(TOWER_POS.x, TOWER_POS.topHeight * 0.5, TOWER_POS.z);
  spineCore.castShadow = true;
  towerGroup.add(spineCore);

  for (const cx of [-0.72, 0.72]) {
    for (const cz of [-0.72, 0.72]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, TOWER_POS.topHeight, 8),
        spineMat
      );
      col.position.set(TOWER_POS.x + cx, TOWER_POS.topHeight * 0.5, TOWER_POS.z + cz);
      col.castShadow = true;
      towerGroup.add(col);
    }
  }

  // Dual vertical guide rails
  for (const gx of [-0.88, 0.88]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, TOWER_POS.topHeight, 0.16), railMat);
    rail.position.set(TOWER_POS.x + gx, TOWER_POS.topHeight * 0.5, TOWER_POS.z);
    towerGroup.add(rail);
  }

  // Lattice Truss Cross-Rings every 2.2m (InstancedMesh)
  const ringCount = 12;
  const ringGeo = new THREE.BoxGeometry(1.56, 0.12, 1.56);
  const ringInst = new THREE.InstancedMesh(ringGeo, steelDarkMat, ringCount);
  for (let i = 0; i < ringCount; i++) {
    dummy.quaternion.identity();
    dummy.position.set(TOWER_POS.x, 2.0 + i * 2.2, TOWER_POS.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ringInst.setMatrixAt(i, dummy.matrix);
  }
  ringInst.instanceMatrix.needsUpdate = true;
  ringInst.computeBoundingSphere();
  towerGroup.add(ringInst);

  // Magnetic Eddy-Current Copper Brake Fins on lower tower (y = 1.6..7.2m)
  for (let b = 0; b < 5; b++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.75, 0.14), copperMat);
    fin.position.set(TOWER_POS.x, 1.8 + b * 1.25, TOWER_POS.z);
    towerGroup.add(fin);
  }

  // Top Winch Crown & Flashing Beacons
  const crown = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 3.4), steelDarkMat);
  crown.position.set(TOWER_POS.x, TOWER_POS.topHeight + 0.3, TOWER_POS.z);
  crown.castShadow = true;
  towerGroup.add(crown);

  const crownCap = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.4, 4), canopyRedMat);
  crownCap.rotation.y = Math.PI / 4;
  crownCap.position.set(TOWER_POS.x, TOWER_POS.topHeight + 1.65, TOWER_POS.z);
  towerGroup.add(crownCap);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf97316,
    emissiveIntensity: 0.5,
  });
  const beacons: THREE.Mesh[] = [];
  for (const bx of [-1.5, 1.5]) {
    for (const bz of [-1.5, 1.5]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), beaconMat);
      b.position.set(TOWER_POS.x + bx, TOWER_POS.topHeight + 1.1, TOWER_POS.z + bz);
      towerGroup.add(b);
      beacons.push(b);
    }
  }

  // Dynamic Hoist Cables connecting crown to gondola
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 });
  const cableGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6);
  const cables: THREE.Mesh[] = [];
  for (const cx of [-0.85, 0.85]) {
    const cable = new THREE.Mesh(cableGeo, cableMat);
    cable.position.set(TOWER_POS.x + cx, TOWER_POS.topHeight * 0.5, TOWER_POS.z);
    towerGroup.add(cable);
    cables.push(cable);
  }

  // 6-Seat Outward-Facing Radial Gondola Carriage
  const gondola = new THREE.Group();
  gondola.position.set(TOWER_POS.x, TOWER_POS.minHeight, TOWER_POS.z);
  towerGroup.add(gondola);

  const gondolaHub = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.85, 0.34, 12), canopyRedMat);
  gondolaHub.position.y = 0.08;
  gondolaHub.castShadow = true;
  gondola.add(gondolaHub);

  const gondolaTrim = new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.12, 0.12, 12), canopyYellowMat);
  gondolaTrim.position.y = 0.22;
  gondola.add(gondolaTrim);

  const towerRestraints: THREE.Group[] = [];
  const towerSeatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.68 });
  const towerPadMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 });

  for (let i = 0; i < TOWER_SEAT_COUNT; i++) {
    const angle = (i / TOWER_SEAT_COUNT) * Math.PI * 2;
    const seatRoot = new THREE.Group();
    seatRoot.position.set(Math.cos(angle) * TOWER_POS.seatRadius, 0.28, Math.sin(angle) * TOWER_POS.seatRadius);
    seatRoot.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));

    const pan = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.56), towerSeatMat);
    pan.position.set(0, 0.04, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.9, 0.16), towerPadMat);
    back.position.set(0, 0.52, 0.24);
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.18), canopyYellowMat);
    headrest.position.set(0, 1.05, 0.24);

    // Over-the-shoulder harness bar pivoting from above head
    const harnessPivot = new THREE.Group();
    harnessPivot.position.set(0, 1.15, 0.16);
    const yokeTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.34), canopyYellowMat);
    yokeTop.position.set(0, 0, -0.17);
    const barL = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.62, 6), canopyRedMat);
    barL.position.set(-0.2, -0.32, -0.32);
    const barR = barL.clone();
    barR.position.x = 0.2;
    const lapCross = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.08), canopyYellowMat);
    lapCross.position.set(0, -0.6, -0.32);
    harnessPivot.add(yokeTop, barL, barR, lapCross);

    seatRoot.add(pan, back, headrest, harnessPivot);
    gondola.add(seatRoot);
    towerRestraints.push(harnessPivot);
  }

  // =========================================================================
  // 3. CAMERA-ATTACHED WIND SPEED STREAKS (attached to camera by ChaosEngine)
  // =========================================================================
  const windGroup = new THREE.Group();
  const windStreaks: Array<{ mesh: THREE.Mesh; radius: number; angle: number; z: number; speedMult: number }> = [];
  const streakGeo = new THREE.BoxGeometry(0.018, 0.018, 1.25);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + (i % 2) * 0.2;
    const radius = 1.05 + (i % 3) * 0.36;
    const z = -1.5 - (i % 5) * 1.1;
    const mesh = new THREE.Mesh(streakGeo, streakMat);
    mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.72, z);
    windGroup.add(mesh);
    windStreaks.push({ mesh, radius, angle, z, speedMult: 14 + (i % 4) * 5 });
  }
  windGroup.visible = false;

  // Rail Spark Particles trailing lead car at high speed
  const sparkGroup = new THREE.Group();
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const sparks: Array<{ mesh: THREE.Mesh; offset: number; phase: number }> = [];
  for (let i = 0; i < 12; i++) {
    const sm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.28), sparkMat);
    sparkGroup.add(sm);
    sparks.push({ mesh: sm, offset: (i % 2 === 0 ? -0.48 : 0.48), phase: i * 0.52 });
  }
  sparkGroup.visible = false;
  coasterGroup.add(sparkGroup);

  const qCar = new THREE.Quaternion();

  const update: Rides3DHandle['update'] = (
    state,
    elapsedSec,
    dt,
    interpCoasterS,
    interpTowerHeight,
    windIntensity,
    camX,
    camZ,
    lowQuality
  ) => {
    // 1. Update Roller Coaster Cars & Station Gate
    const openGate = state.coaster.phase !== 'running';
    coasterGatePivot.rotation.z = THREE.MathUtils.damp(coasterGatePivot.rotation.z, openGate ? 1.15 : 0, 8, dt);

    const restraintAngle = THREE.MathUtils.lerp(-0.95, 0.05, state.coaster.restraintClosed);
    for (let c = 0; c < coasterCars.length; c++) {
      const sOff = (c * COASTER_CAR_SPACING_METERS) / COASTER_TRACK_LENGTH;
      const sample = evaluateCoasterTrack(interpCoasterS - sOff);
      const car = coasterCars[c];
      car.group.position.set(sample.pos.x, sample.pos.y, sample.pos.z);
      const q = basisToQuaternion(sample.right, sample.up, sample.tangent);
      qCar.set(q.x, q.y, q.z, q.w);
      car.group.quaternion.copy(qCar);
      car.restraintPivot.rotation.x = restraintAngle;
    }

    // Animate Danger Summit Beacons, Fire Rings, Sawblades, Laser Gates & Rail Sparks
    const skipFarCoasterHazards =
      state.coaster.phase === 'boarding' &&
      (Boolean(lowQuality) ||
        (camX !== undefined && camZ !== undefined && Math.hypot(camX - 15, camZ + 30) > 140));

    if (!skipFarCoasterHazards) {
      summitBeaconMat.emissiveIntensity = 0.6 + 0.9 * Math.abs(Math.sin(elapsedSec * 7.5));

      const wrapDist = (a: number, b: number) => {
        const d = Math.abs(a - b);
        return Math.min(d, 1 - d);
      };

      for (const fr of fireRingAnims) {
        const near = state.coaster.phase === 'running' && wrapDist(interpCoasterS, fr.s) < 0.035;
        fr.mat.emissiveIntensity = near ? 2.4 : 1.15 + 0.35 * Math.sin(elapsedSec * 9);
        for (let i = 0; i < fr.flames.length; i++) {
          const fl = fr.flames[i];
          const flicker = (near ? 1.65 : 1.0) + 0.28 * Math.sin(elapsedSec * 18 + i * 1.3);
          fl.scale.set(near ? 1.25 : 1, flicker, near ? 1.25 : 1);
        }
      }

      for (const sb of sawbladeAnims) {
        const near = state.coaster.phase === 'running' && wrapDist(interpCoasterS, sb.s) < 0.04;
        const spinSpeed = near ? 16 : 8.5;
        sb.blades[0].rotation.z += dt * spinSpeed;
        sb.blades[1].rotation.z -= dt * spinSpeed;
      }

      laserMat.opacity = 0.55 + 0.4 * Math.abs(Math.sin(elapsedSec * 14));
      for (const lg of laserGateAnims) {
        const near = state.coaster.phase === 'running' && wrapDist(interpCoasterS, lg.s) < 0.035;
        for (const bm of lg.beams) {
          const sc = near ? 1.45 : 0.95;
          bm.scale.set(sc, 1, sc);
        }
      }
    }

    if (state.coaster.phase === 'running' && state.coaster.speed > 24) {
      sparkGroup.visible = true;
      const lead = evaluateCoasterTrack(interpCoasterS);
      sparkGroup.position.set(lead.pos.x, lead.pos.y, lead.pos.z);
      const lq = basisToQuaternion(lead.right, lead.up, lead.tangent);
      sparkGroup.quaternion.set(lq.x, lq.y, lq.z, lq.w);
      for (const sp of sparks) {
        const cyc = (elapsedSec * 9 + sp.phase) % 1;
        sp.mesh.position.set(
          sp.offset + Math.sin(sp.phase * 13 + elapsedSec * 20) * 0.28,
          0.08 + cyc * 0.55,
          0.35 + cyc * 2.2
        );
        sp.mesh.scale.setScalar(1.0 - cyc * 0.7);
      }
    } else {
      sparkGroup.visible = false;
    }

    // 2. Update Free Fall Tower Gondola, Cables, Restraints & Beacons
    gondola.position.y = interpTowerHeight;
    const harnessAngle = THREE.MathUtils.lerp(1.15, 0.02, state.tower.restraintClosed);
    for (const h of towerRestraints) {
      h.rotation.x = harnessAngle;
    }

    const topAttachY = TOWER_POS.topHeight - 0.35;
    const carAttachY = interpTowerHeight + 0.65;
    const cableLen = Math.max(0.4, topAttachY - carAttachY);
    for (const cable of cables) {
      cable.scale.set(1, cableLen, 1);
      cable.position.y = carAttachY + cableLen * 0.5;
    }

    const alarmPhase =
      state.tower.phase === 'locking' ||
      state.tower.phase === 'top_pause' ||
      state.tower.phase === 'dropping';
    const pulse = alarmPhase ? 0.65 + 0.35 * Math.sin(elapsedSec * 14) : 0.25;
    beaconMat.emissiveIntensity = pulse * 1.4;
    beaconMat.emissive.setHex(state.tower.phase === 'dropping' ? 0xef4444 : 0xfacc15);

    // 3. Wind Speed Streaks
    if (windIntensity > 0.08) {
      windGroup.visible = true;
      streakMat.opacity = Math.min(0.65, windIntensity * 0.58);
      for (const st of windStreaks) {
        st.z += dt * st.speedMult * (0.6 + windIntensity * 1.6);
        if (st.z > -0.3) st.z = -7.0;
        st.mesh.position.z = st.z;
      }
    } else {
      windGroup.visible = false;
    }
  };

  return { root, windGroup, update };
}
