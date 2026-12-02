import * as THREE from 'three';
import { HILLS, getTerrainHeightAt } from '../shared/chaosCityData';
import { getCircuitTerrainBlend } from '../shared/kartTrackData';
import { getRapidsTerrainBlend } from '../shared/rapidsData';
import { getFerrisTerrainBlend } from '../shared/ferrisData';
import { createWaterTexture } from '../game/textures';
import { createWaterNormalTexture, createSidewalkTexture, createGrassTexture, createGrassBumpTexture } from './textures';
import { BatchCollector, RenderCache } from './renderCache';

export interface TerrainRefs {
  waterTex: THREE.CanvasTexture;
  waterNormalTex: THREE.CanvasTexture;
}

export function buildTerrain(scene: THREE.Scene, maxAniso: number, cache?: RenderCache): TerrainRefs {
  const structTarget: THREE.Object3D = cache ? cache.zones.cityStructures : scene;
  const detailTarget: THREE.Group = cache ? cache.zones.cityDetails : (scene as unknown as THREE.Group);
  const grassTex = createGrassTexture(maxAniso);
  grassTex.repeat.set(68, 68);
  const grassBump = createGrassBumpTexture(maxAniso);
  grassBump.repeat.set(68, 68);
  const sideTex = createSidewalkTexture(maxAniso, 6, 6);
  const waterTex = createWaterTexture(maxAniso);
  const waterNormalTex = createWaterNormalTexture(maxAniso);

  // Continuous 980m x 980m terrain centered at (165, 0) covering Chaos City + entire 2.25km Mega Circuit
  const geo = new THREE.PlaneGeometry(980, 980, 245, 245);
  geo.rotateX(-Math.PI / 2);
  geo.translate(165, 0, 0);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cMeadow = new THREE.Color(0xffffff);
  const cSand = new THREE.Color(0xdccaa2);
  const cGravel = new THREE.Color(0x9ca3af);
  const cPondBed = new THREE.Color(0x475569);
  const cHillTop = new THREE.Color(0xd9e8b8);
  const cRockCliff = new THREE.Color(0x6b7280);
  const cMountain = new THREE.Color(0x52755f);
  const cWork = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getTerrainHeightAt(x, z);

    const insideCity = Math.abs(x) <= 55 && Math.abs(z) <= 59;
    const circuitBlend = insideCity ? null : getCircuitTerrainBlend(x, z);
    const rapidsBlend = insideCity ? null : getRapidsTerrainBlend(x, z);
    const ferrisBlend = insideCity ? null : getFerrisTerrainBlend(x, z);

    if (!insideCity) {
      const outEdge = Math.max(0, x - 430, -255 - x, Math.abs(z) - 310);
      const wave = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 3.8 + Math.sin((x + z) * 0.028) * 2.6;
      const tunnelRidgeDx = Math.abs(x - 386);
      const tunnelRidgeDz = Math.max(0, Math.abs(z - 15) - 74);
      const tunnelHillDist = Math.hypot(tunnelRidgeDx, tunnelRidgeDz);
      const tunnelHillBoost = tunnelHillDist < 42 ? Math.pow(1 - tunnelHillDist / 42, 2) * 14.5 : 0;
      const envY = Math.max(-0.2, wave) + Math.min(28, outEdge * 0.28) + tunnelHillBoost;

      if (circuitBlend && circuitBlend.nearTrack) {
        if (circuitBlend.nearBridge) {
          y = Math.min(0, circuitBlend.safeClearY);
        } else if (circuitBlend.dist <= 14.2) {
          y = circuitBlend.safeClearY;
        } else {
          const tRaw = (circuitBlend.dist - 14.2) / (34.0 - 14.2);
          const smoothT = tRaw * tRaw * (3 - 2 * tRaw);
          const blended = THREE.MathUtils.lerp(circuitBlend.safeClearY, envY, smoothT);
          const maxSlopeY = circuitBlend.safeClearY + (circuitBlend.dist - 14.2) * 0.55;
          y = circuitBlend.dist < 21 ? Math.min(blended, maxSlopeY) : blended;
        }
      } else if (rapidsBlend && rapidsBlend.nearRapids) {
        if (rapidsBlend.inPlaza) {
          y = rapidsBlend.safeClearY;
        } else if (rapidsBlend.dist <= 9.2) {
          y = rapidsBlend.safeClearY;
        } else {
          const tRaw = Math.min(1, (rapidsBlend.dist - 9.2) / (24.0 - 9.2));
          const smoothT = tRaw * tRaw * (3 - 2 * tRaw);
          // Canyon embankments gently rise along sides of rapids while dipping cleanly beneath channel
          const canyonRimY = Math.max(envY, rapidsBlend.safeClearY + 3.2);
          y = THREE.MathUtils.lerp(rapidsBlend.safeClearY, canyonRimY, smoothT);
        }
      } else if (ferrisBlend && ferrisBlend.nearFerris) {
        if (ferrisBlend.dist <= 1.0) {
          y = ferrisBlend.safeClearY;
        } else {
          const tRaw = Math.min(1, (ferrisBlend.dist - 1.0) / 21.0);
          const smoothT = tRaw * tRaw * (3 - 2 * tRaw);
          y = THREE.MathUtils.lerp(ferrisBlend.safeClearY, envY, smoothT);
        }
      } else {
        y = envY;
      }
    }
    pos.setY(i, y);

    // Realistic biome vertex color blending
    cWork.copy(cMeadow);

    // City Park pond shoreline sand & bed (pond bounds x: 6.5..19.5, z: -41.5..-28.5)
    const pdx = Math.max(0, Math.abs(x - 13) - 6.5);
    const pdz = Math.max(0, Math.abs(z + 35) - 6.5);
    const pondEdgeDist = Math.hypot(pdx, pdz);
    if (y < -0.15) {
      cWork.lerp(cPondBed, 0.78);
    } else if (pondEdgeDist < 2.2) {
      const sandT = 1 - pondEdgeDist / 2.2;
      cWork.lerp(cSand, sandT * 0.85);
    }

    if (insideCity && y > 0.25) {
      let hillNorm = 0;
      for (const h of HILLS) {
        const d = Math.hypot(x - h.x, z - h.z);
        if (d < h.radius) {
          hillNorm = Math.max(hillNorm, 1 - d / h.radius);
        }
      }
      cWork.lerp(cHillTop, hillNorm * 0.38);
    }

    // Circuit gravel runoff shoulders (realistic pebble border beside track kerbs)
    if (circuitBlend && circuitBlend.nearTrack && !circuitBlend.nearBridge && circuitBlend.dist > 8.5 && circuitBlend.dist < 16.5) {
      const gravT = 1 - Math.abs(circuitBlend.dist - 12.2) / 4.2;
      cWork.lerp(cGravel, Math.max(0, gravT) * 0.62);
    }

    if (rapidsBlend && rapidsBlend.nearRapids && !rapidsBlend.inPlaza) {
      if (rapidsBlend.dist <= 9.5) {
        cWork.lerp(cPondBed, 0.72);
      } else if (rapidsBlend.dist <= 16.5) {
        cWork.lerp(cRockCliff, 0.48);
      }
    }

    if (!insideCity && y > 3.5) {
      const mT = Math.min(1, (y - 3.5) / 14);
      cWork.lerp(cMountain, mT * 0.62);
      if (y > 9.5) {
        cWork.lerp(cRockCliff, Math.min(0.75, (y - 9.5) / 11));
      }
    }

    colors[i * 3] = cWork.r;
    colors[i * 3 + 1] = cWork.g;
    colors[i * 3 + 2] = cWork.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    bumpMap: grassBump,
    bumpScale: 0.055,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  cache?.registerBumpMat(groundMat, 0.055);
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true;
  structTarget.add(ground);

  // District Paved Ground Pads (offset >= 0.025 on Y to prevent Z-fighting)
  const indConcrete = new THREE.Mesh(
    cache ? cache.planeGeo(54, 34) : new THREE.PlaneGeometry(54, 34),
    new THREE.MeshStandardMaterial({ map: sideTex, color: 0x94a3b8, roughness: 0.86 })
  );
  indConcrete.rotation.x = -Math.PI / 2;
  indConcrete.position.set(0, 0.025, 39);
  indConcrete.receiveShadow = true;
  structTarget.add(indConcrete);

  const marketPaving = new THREE.Mesh(
    cache ? cache.planeGeo(34, 40) : new THREE.PlaneGeometry(34, 40),
    new THREE.MeshStandardMaterial({ map: sideTex, color: 0xe2d6be, roughness: 0.8 })
  );
  marketPaving.rotation.x = -Math.PI / 2;
  marketPaving.position.set(37, 0.025, 0);
  marketPaving.receiveShadow = true;
  structTarget.add(marketPaving);

  // === CITY PARK POND WATER & SHORELINE DETAILS (x: 6..20, z: -42..-28) ===
  const pondWaterMat = new THREE.MeshPhysicalMaterial({
    map: waterTex,
    normalMap: waterNormalTex,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.84,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.4,
  });
  cache?.registerNormalMat(pondWaterMat, 0.45);
  cache?.registerClearcoatMat(pondWaterMat, 0.9);
  const pondWater = new THREE.Mesh(
    cache ? cache.planeGeo(13.6, 13.6) : new THREE.PlaneGeometry(13.6, 13.6),
    pondWaterMat
  );
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.set(13, -0.14, -35);
  structTarget.add(pondWater);

  // Shoreline pebble boulders (InstancedMesh, skipping bridge approaches at z = -35 ± 2.0)
  const pebbleCoords: Array<[number, number, number]> = [];
  for (let t = -6.2; t <= 6.2; t += 1.55) {
    pebbleCoords.push([13 + t, -41.9 + ((Math.abs(t) * 1.7) % 0.5), 0.7 + ((Math.abs(t) * 0.4) % 0.4)]);
    pebbleCoords.push([13 + t, -28.1 - ((Math.abs(t) * 1.3) % 0.5), 0.65 + ((Math.abs(t) * 0.5) % 0.4)]);
    if (Math.abs(t) > 2.2) {
      pebbleCoords.push([6.2 + ((Math.abs(t) * 0.7) % 0.4), -35 + t, 0.68 + ((Math.abs(t) * 0.3) % 0.35)]);
      pebbleCoords.push([19.8 - ((Math.abs(t) * 0.6) % 0.4), -35 + t, 0.72 + ((Math.abs(t) * 0.35) % 0.35)]);
    }
  }
  const pebbleGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, flatShading: true });
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCoords.length);
  const dummy = new THREE.Object3D();
  const pColor = new THREE.Color();
  pebbleCoords.forEach(([px, pz, ps], i) => {
    dummy.position.set(px, -0.05, pz);
    dummy.rotation.set(i * 0.6, i * 1.4, i * 0.3);
    dummy.scale.set(ps * 1.25, ps * 0.65, ps);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
    pColor.setHex(i % 3 === 0 ? 0x94a3b8 : i % 3 === 1 ? 0x78716c : 0xcbd5e1);
    pebbles.setColorAt(i, pColor);
  });
  pebbles.computeBoundingSphere();
  detailTarget.add(pebbles);

  // Cattail reeds along shallow pond corners
  const reedSpots: Array<[number, number]> = [
    [7.4, -40.8], [7.9, -40.2], [7.2, -39.5],
    [18.6, -40.6], [18.1, -40.0], [18.9, -39.3],
    [7.5, -29.2], [8.1, -29.7], [7.3, -30.4],
    [18.5, -29.3], [17.9, -29.9], [18.7, -30.5],
  ];
  const stalkGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.15, 5);
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 });
  const headGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.28, 6);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const reedStalks = new THREE.InstancedMesh(stalkGeo, stalkMat, reedSpots.length);
  const reedHeads = new THREE.InstancedMesh(headGeo, headMat, reedSpots.length);
  reedSpots.forEach(([rx, rz], i) => {
    const tilt = ((i % 3) - 1) * 0.08;
    dummy.position.set(rx, 0.18, rz);
    dummy.rotation.set(tilt, i * 0.9, -tilt);
    dummy.scale.set(1, 0.9 + (i % 3) * 0.12, 1);
    dummy.updateMatrix();
    reedStalks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(rx - tilt * 0.35, 0.62, rz + tilt * 0.35);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    reedHeads.setMatrixAt(i, dummy.matrix);
  });
  reedStalks.computeBoundingSphere();
  reedHeads.computeBoundingSphere();
  detailTarget.add(reedStalks, reedHeads);

  // Floating Lily Pads & Lotus Flowers on pond surface
  const lilyCoords: Array<[number, number, number, boolean]> = [
    [8.6, -38.8, 0.45, true],
    [9.4, -39.5, 0.35, false],
    [17.4, -38.4, 0.48, true],
    [16.6, -39.2, 0.32, false],
    [8.8, -31.2, 0.42, true],
    [9.6, -30.4, 0.34, false],
    [17.2, -31.0, 0.46, false],
    [16.3, -30.2, 0.38, true],
  ];
  const padGeo = new THREE.CylinderGeometry(1, 1, 0.03, 12, 1, false, 0.25, Math.PI * 1.85);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
  const pads = new THREE.InstancedMesh(padGeo, padMat, lilyCoords.length);
  const flowerCount = lilyCoords.filter((l) => l[3]).length;
  const lotusGeo = new THREE.ConeGeometry(0.16, 0.18, 6);
  lotusGeo.rotateX(Math.PI);
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });
  const lotuses = new THREE.InstancedMesh(lotusGeo, lotusMat, flowerCount);
  let fIdx = 0;
  lilyCoords.forEach(([lx, lz, lr, hasFlower], i) => {
    dummy.position.set(lx, -0.125, lz);
    dummy.rotation.set(0, i * 1.7, 0);
    dummy.scale.set(lr, 1, lr);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
    if (hasFlower) {
      dummy.position.set(lx, -0.04, lz);
      dummy.rotation.set(0, i * 0.8, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lotuses.setMatrixAt(fIdx++, dummy.matrix);
    }
  });
  pads.computeBoundingSphere();
  lotuses.computeBoundingSphere();
  detailTarget.add(pads, lotuses);

  // Wooden Side Handrails on Park Pond Bridge (batched into InstancedMeshes)
  const bridgeRailMat = cache ? cache.stdMat(0x92400e, { roughness: 0.72 }) : new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  const bridgePostGeo = cache ? cache.boxGeo(0.16, 0.85, 0.16) : new THREE.BoxGeometry(0.16, 0.85, 0.16);
  const bridgeRailGeo = cache ? cache.boxGeo(14.3, 0.11, 0.14) : new THREE.BoxGeometry(14.3, 0.11, 0.14);
  const bridgeBatch = cache ? cache.createBatch() : new BatchCollector();
  for (const rz of [-36.38, -33.62]) {
    bridgeBatch.add(bridgeRailGeo, bridgeRailMat, 13, 0.92, rz, 0, 0, 0, 1, 1, 1, { castShadow: true });
    for (const px of [6.2, 9.6, 13.0, 16.4, 19.8]) {
      bridgeBatch.add(bridgePostGeo, bridgeRailMat, px, 0.52, rz, 0, 0, 0, 1, 1, 1, { castShadow: true });
    }
  }
  const bridgeObjs = bridgeBatch.flushTo(detailTarget);
  for (const o of bridgeObjs) cache?.registerDetailShadowCaster(o);

  // Boundary Fences around playable perimeter (±58.6m) using InstancedMesh + spherical post caps
  const postGeo = cache ? cache.boxGeo(0.28, 1.4, 0.28) : new THREE.BoxGeometry(0.28, 1.4, 0.28);
  const postMat = cache ? cache.stdMat(0xf8fafc, { roughness: 0.65 }) : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const railGeo = cache ? cache.boxGeo(4.0, 0.16, 0.12) : new THREE.BoxGeometry(4.0, 0.16, 0.12);
  const railMat = cache ? cache.stdMat(0xe2e8f0, { roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
  const capGeo = cache ? cache.sphereGeo(0.18, 8, 6) : new THREE.SphereGeometry(0.18, 8, 6);
  const capMat = cache ? cache.stdMat(0xcbd5e1, { roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 });

  const postPositions: Array<{ x: number; z: number; rotY: number }> = [];
  for (let t = -56; t <= 56; t += 4) {
    // Leave 10m open North Sky Wheel Gate (x = -4.5..4.5)
    if (Math.abs(t) > 4.5) {
      postPositions.push({ x: t, z: -58.6, rotY: 0 });
    }
    postPositions.push({ x: t, z: 58.6, rotY: 0 });
    // Leave 10m open gateways at East Kart Gate & West Water Rapids Gate (z = -4.5..4.5)
    if (Math.abs(t) > 4.5) {
      postPositions.push({ x: -58.6, z: t, rotY: Math.PI / 2 });
      postPositions.push({ x: 58.6, z: t, rotY: Math.PI / 2 });
    }
  }

  const posts = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
  const rails = new THREE.InstancedMesh(railGeo, railMat, postPositions.length);
  const caps = new THREE.InstancedMesh(capGeo, capMat, postPositions.length);

  postPositions.forEach((p, idx) => {
    const gy = getTerrainHeightAt(p.x, p.z);
    dummy.position.set(p.x, gy + 0.7, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, gy + 1.05, p.z);
    dummy.updateMatrix();
    rails.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, gy + 1.46, p.z);
    dummy.updateMatrix();
    caps.setMatrixAt(idx, dummy.matrix);
  });
  posts.computeBoundingSphere();
  rails.computeBoundingSphere();
  caps.computeBoundingSphere();
  structTarget.add(posts, rails, caps);

  return { waterTex, waterNormalTex };
}
