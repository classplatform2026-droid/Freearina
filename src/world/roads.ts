import * as THREE from 'three';
import {
  createAsphaltBumpTexture,
  createCrosswalkTexture,
  createRoadTexture,
  createSidewalkTexture,
} from './textures';
import { BatchCollector, RenderCache } from './renderCache';

export function buildRoadNetwork(scene: THREE.Scene, maxAniso: number, cache?: RenderCache) {
  const structTarget: THREE.Object3D = cache ? cache.zones.cityStructures : scene;
  const detailTarget: THREE.Group = cache ? cache.zones.cityDetails : (scene as unknown as THREE.Group);

  const roadNS = createRoadTexture(maxAniso, 1, 9);
  const roadEW = createRoadTexture(maxAniso, 1, 9);
  const roadRing = createRoadTexture(maxAniso, 1, 6);
  const bumpNS = createAsphaltBumpTexture(maxAniso, 1, 9);
  const bumpRing = createAsphaltBumpTexture(maxAniso, 1, 6);
  const sidewalkTex = createSidewalkTexture(maxAniso, 2, 10);
  const crosswalkTex = createCrosswalkTexture(maxAniso);

  const makeRoadMat = (tex: THREE.CanvasTexture, bump: THREE.CanvasTexture) => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bump,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.04,
    });
    cache?.registerBumpMat(mat, 0.04);
    return mat;
  };

  const roadMatNS = makeRoadMat(roadNS, bumpNS);
  const roadMatEW = makeRoadMat(roadEW, bumpNS);
  const roadMatRing = makeRoadMat(roadRing, bumpRing);

  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.85 });
  const curbMat = cache ? cache.stdMat(0x94a3b8, { roughness: 0.78 }) : new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
  const crosswalkMat = new THREE.MeshStandardMaterial({
    map: crosswalkTex,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // 4 Cardinal Avenues (width 6m)
  const p6_36 = cache ? cache.planeGeo(6, 36) : new THREE.PlaneGeometry(6, 36);
  const p6_42 = cache ? cache.planeGeo(6, 42) : new THREE.PlaneGeometry(6, 42);
  const northAve = new THREE.Mesh(p6_36, roadMatNS);
  northAve.rotation.x = -Math.PI / 2;
  northAve.position.set(0, 0.04, -38);
  northAve.receiveShadow = true;
  structTarget.add(northAve);

  const southAve = new THREE.Mesh(p6_36, roadMatNS);
  southAve.rotation.x = -Math.PI / 2;
  southAve.position.set(0, 0.04, 38);
  southAve.receiveShadow = true;
  structTarget.add(southAve);

  const westAve = new THREE.Mesh(p6_42, roadMatEW);
  westAve.rotation.x = -Math.PI / 2;
  westAve.rotation.z = Math.PI / 2;
  westAve.position.set(-41, 0.04, 0);
  westAve.receiveShadow = true;
  structTarget.add(westAve);

  const eastAve = new THREE.Mesh(p6_36, roadMatEW);
  eastAve.rotation.x = -Math.PI / 2;
  eastAve.rotation.z = Math.PI / 2;
  eastAve.position.set(38, 0.04, 0);
  eastAve.receiveShadow = true;
  structTarget.add(eastAve);

  // Ring Road around Central Town Square
  const p6_40 = cache ? cache.planeGeo(6, 40) : new THREE.PlaneGeometry(6, 40);
  const p6_28 = cache ? cache.planeGeo(6, 28) : new THREE.PlaneGeometry(6, 28);
  const ringSegments = [
    { x: 0, z: -17, geo: p6_40, rotZ: Math.PI / 2 },
    { x: 0, z: 17, geo: p6_40, rotZ: Math.PI / 2 },
    { x: -17, z: 0, geo: p6_28, rotZ: 0 },
    { x: 17, z: 0, geo: p6_28, rotZ: 0 },
  ];
  for (const r of ringSegments) {
    const seg = new THREE.Mesh(r.geo, roadMatRing);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = r.rotZ;
    seg.position.set(r.x, 0.045, r.z);
    seg.receiveShadow = true;
    structTarget.add(seg);
  }

  // Sidewalks bordering main avenues + raised concrete curbs (batched into InstancedMesh!)
  const structBatch = cache ? cache.createBatch() : new BatchCollector();
  const unitSwGeo = cache ? cache.boxGeo(1, 0.07, 1) : new THREE.BoxGeometry(1, 0.07, 1);
  const unitCurbGeo = cache ? cache.boxGeo(1, 0.1, 1) : new THREE.BoxGeometry(1, 0.1, 1);
  const sidewalks = [
    { x: -4.2, z: -38, w: 2.2, d: 34, curbX: -3.15, curbZ: -38, cw: 0.16, cd: 34 },
    { x: 4.2, z: -38, w: 2.2, d: 34, curbX: 3.15, curbZ: -38, cw: 0.16, cd: 34 },
    { x: -4.2, z: 38, w: 2.2, d: 34, curbX: -3.15, curbZ: 38, cw: 0.16, cd: 34 },
    { x: 4.2, z: 38, w: 2.2, d: 34, curbX: 3.15, curbZ: 38, cw: 0.16, cd: 34 },
    { x: -38, z: -4.2, w: 34, d: 2.2, curbX: -38, curbZ: -3.15, cw: 34, cd: 0.16 },
    { x: -38, z: 4.2, w: 34, d: 2.2, curbX: -38, curbZ: 3.15, cw: 34, cd: 0.16 },
    { x: 38, z: -4.2, w: 34, d: 2.2, curbX: 38, curbZ: -3.15, cw: 34, cd: 0.16 },
    { x: 38, z: 4.2, w: 34, d: 2.2, curbX: 38, curbZ: 3.15, cw: 34, cd: 0.16 },
  ];
  for (const sw of sidewalks) {
    structBatch.add(unitSwGeo, sidewalkMat, sw.x, 0.035, sw.z, 0, 0, 0, sw.w, 1, sw.d, { receiveShadow: true });
    structBatch.add(unitCurbGeo, curbMat, sw.curbX, 0.05, sw.curbZ, 0, 0, 0, sw.cw, 1, sw.cd, { receiveShadow: true });
  }
  structBatch.flushTo(structTarget as THREE.Group);

  // Batch road & plaza details into cityDetails
  const detailBatch = cache ? cache.createBatch() : new BatchCollector();

  // Pedestrian Zebra Crosswalks & White Stop Lines at all 4 Town Square entrances
  const cwGeo = cache ? cache.planeGeo(4.4, 5.4) : new THREE.PlaneGeometry(4.4, 5.4);
  const stopGeo = cache ? cache.planeGeo(1, 1) : new THREE.PlaneGeometry(1, 1);
  const crosswalks = [
    { x: 0, z: -17, rotZ: 0, sx: 0, sz: -20.4, sw: 5.4, sd: 0.42 },
    { x: 0, z: 17, rotZ: 0, sx: 0, sz: 20.4, sw: 5.4, sd: 0.42 },
    { x: -17, z: 0, rotZ: Math.PI / 2, sx: -20.4, sz: 0, sw: 0.42, sd: 5.4 },
    { x: 17, z: 0, rotZ: Math.PI / 2, sx: 20.4, sz: 0, sw: 0.42, sd: 5.4 },
  ];
  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const cw of crosswalks) {
    detailBatch.add(cwGeo, crosswalkMat, cw.x, 0.055, cw.z, -Math.PI / 2, 0, cw.rotZ);
    detailBatch.add(stopGeo, paintMat, cw.sx, 0.056, cw.sz, -Math.PI / 2, 0, 0, cw.sw, cw.sd, 1);
  }

  // City Park curved/branching gravel walking paths with stone edging
  const parkPaths = [
    { x: -11, z: -32, w: 16, d: 2.4 },
    { x: 6, z: -35, w: 12, d: 2.4 },
    { x: -12, z: -43, w: 2.4, d: 12 },
  ];
  const gravelMat = cache ? cache.stdMat(0xfde68a, { roughness: 0.9 }) : new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 });
  const borderMat = cache ? cache.stdMat(0x94a3b8, { roughness: 0.85 }) : new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const unitBorderGeo = cache ? cache.boxGeo(1, 0.035, 1) : new THREE.BoxGeometry(1, 0.035, 1);
  const unitGravelGeo = cache ? cache.boxGeo(1, 0.05, 1) : new THREE.BoxGeometry(1, 0.05, 1);
  for (const pp of parkPaths) {
    detailBatch.add(unitBorderGeo, borderMat, pp.x, 0.018, pp.z, 0, 0, 0, pp.w + 0.24, 1, pp.d + 0.24, { receiveShadow: true });
    detailBatch.add(unitGravelGeo, gravelMat, pp.x, 0.025, pp.z, 0, 0, 0, pp.w, 1, pp.d, { receiveShadow: true });
  }

  // Drainage Grates & Round Cast-Iron Manhole Covers along roads
  const ironMat = cache ? cache.stdMat(0x1e293b, { roughness: 0.35, metalness: 0.72 }) : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 });
  const grateGeo = cache ? cache.boxGeo(0.9, 0.03, 0.6) : new THREE.BoxGeometry(0.9, 0.03, 0.6);
  for (const [gx, gz] of [
    [-2.4, -24],
    [2.4, 24],
    [-26, 2.4],
    [26, -2.4],
  ]) {
    detailBatch.add(grateGeo, ironMat, gx, 0.05, gz);
  }

  const manholeGeo = cache ? cache.cylGeo(0.46, 0.48, 0.025, 14) : new THREE.CylinderGeometry(0.46, 0.48, 0.025, 14);
  for (const [mx, mz] of [
    [1.1, -30],
    [-1.1, 30],
    [-31, -1.1],
    [31, 1.1],
    [0, -17],
    [0, 17],
  ]) {
    detailBatch.add(manholeGeo, ironMat, mx, 0.052, mz);
  }

  // Stone-bordered Flower Planter Rings around the 4 Plaza corner streetlamps (±12.5, ±12.5)
  const planterStoneMat = cache ? cache.stdMat(0x94a3b8, { roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
  const planterSoilMat = cache ? cache.stdMat(0x573b26, { roughness: 0.95 }) : new THREE.MeshStandardMaterial({ color: 0x573b26, roughness: 0.95 });
  const flowerMat = cache ? cache.stdMat(0xffffff, { roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const ringGeo = cache ? cache.cylGeo(0.88, 0.94, 0.22, 10) : new THREE.CylinderGeometry(0.88, 0.94, 0.22, 10);
  const soilGeo = cache ? cache.cylGeo(0.76, 0.76, 0.24, 10) : new THREE.CylinderGeometry(0.76, 0.76, 0.24, 10);
  const flowerGeo = cache ? cache.dodecGeo(0.14, 0) : new THREE.DodecahedronGeometry(0.14, 0);

  for (const [px, pz] of [
    [-12.5, -12.5],
    [12.5, -12.5],
    [-12.5, 12.5],
    [12.5, 12.5],
  ]) {
    detailBatch.add(ringGeo, planterStoneMat, px, 0.23, pz, 0, 0, 0, 1, 1, 1, { receiveShadow: true });
    detailBatch.add(soilGeo, planterSoilMat, px, 0.235, pz);

    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      detailBatch.add(
        flowerGeo,
        flowerMat,
        px + Math.cos(a) * 0.52,
        0.42,
        pz + Math.sin(a) * 0.52,
        0,
        0,
        0,
        1,
        1,
        1,
        { color: k % 2 === 0 ? 0xf43f5e : 0xfacc15 }
      );
    }
  }

  detailBatch.flushTo(detailTarget);
}
