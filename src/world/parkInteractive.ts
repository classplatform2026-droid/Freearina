import * as THREE from 'three';
import {
  PARK_HOOP,
  PARK_INITIAL_BINS,
  PARK_PICNIC_TABLES,
  PARK_SEESAW,
  PARK_SLIDE,
  PARK_SWING_FRAME,
  PARK_VENDING,
  ParkStateSnapshot,
} from '../shared/parkData';
import { createSignTexture } from './textures';
import { RenderCache } from './renderCache';

export interface ParkVisualRefs {
  swingPivots: [THREE.Group, THREE.Group];
  seesawPlank: THREE.Group;
  basketball: THREE.Mesh;
  hoopNet: THREE.Mesh;
  vendingCan: THREE.Mesh;
  binMeshes: Map<string, THREE.Group>;
  leavesMesh: THREE.InstancedMesh;
  leavesData: Array<{ baseX: number; baseY: number; baseZ: number; phase: number; speed: number }>;
  butterflies: Array<{ group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; cx: number; cy: number; cz: number; radius: number; speed: number; phase: number }>;
  fountainBurstRing: THREE.Mesh;
  update: (state: ParkStateSnapshot, elapsedSec: number, dt: number, nowMs: number, skipAmbient?: boolean) => void;
}

export function buildInteractivePark(scene: THREE.Scene, maxAniso: number, cache?: RenderCache): ParkVisualRefs {
  const parkTarget: THREE.Object3D = cache ? cache.zones.parkGroup : scene;
  // === 1. INTERACTIVE SWING PIVOTS (2 seats hanging from top bar y=3.0) ===
  const chainMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72, roughness: 0.28 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
  const swingPivots: THREE.Group[] = [];

  for (let i = 0; i < 2; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(
      PARK_SWING_FRAME.x + PARK_SWING_FRAME.seatOffsetsX[i],
      PARK_SWING_FRAME.pivotY,
      PARK_SWING_FRAME.z
    );
    const L = PARK_SWING_FRAME.chainLength;
    for (const cx of [-0.28, 0.28]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, L, 5), chainMat);
      chain.position.set(cx, -L * 0.5, 0);
      pivot.add(chain);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.36), seatMat);
    seat.position.set(0, -L, 0);
    seat.castShadow = true;
    pivot.add(seat);
    parkTarget.add(pivot);
    swingPivots.push(pivot);
  }

  // === 2. INTERACTIVE SEESAW (-18.5, 0, -40.5) ===
  const fulcrumMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });
  const fulcrumBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.8), fulcrumMat);
  fulcrumBase.position.set(PARK_SEESAW.x, 0.35, PARK_SEESAW.z);
  fulcrumBase.castShadow = true;
  const fulcrumAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 8), fulcrumMat);
  fulcrumAxle.rotation.x = Math.PI / 2;
  fulcrumAxle.position.set(PARK_SEESAW.x, PARK_SEESAW.y, PARK_SEESAW.z);
  parkTarget.add(fulcrumBase, fulcrumAxle);

  const seesawPlank = new THREE.Group();
  seesawPlank.position.set(PARK_SEESAW.x, PARK_SEESAW.y, PARK_SEESAW.z);
  const plankMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.14, 0.54),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 })
  );
  plankMesh.castShadow = true;
  plankMesh.receiveShadow = true;
  seesawPlank.add(plankMesh);

  const cushionColors = [0xef4444, 0x3b82f6];
  [-1, 1].forEach((sign, idx) => {
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.1, 0.48),
      new THREE.MeshStandardMaterial({ color: cushionColors[idx], roughness: 0.45 })
    );
    cushion.position.set(sign * 1.85, 0.11, 0);
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.035, 6, 10, Math.PI),
      fulcrumMat
    );
    handle.position.set(sign * 1.35, 0.18, 0);
    handle.rotation.y = Math.PI / 2;
    seesawPlank.add(cushion, handle);
  });
  parkTarget.add(seesawPlank);

  // === 3. PLAYGROUND SLIDE CHUTE (extends park-slide-top -12, 2.4, -38.1 down to -42.5) ===
  const chuteLen = Math.hypot(
    PARK_SLIDE.bottomZ - PARK_SLIDE.topZ,
    PARK_SLIDE.topY - PARK_SLIDE.bottomY
  );
  const chuteAngle = Math.atan2(
    PARK_SLIDE.topY - PARK_SLIDE.bottomY,
    Math.abs(PARK_SLIDE.bottomZ - PARK_SLIDE.topZ)
  );
  const chuteGroup = new THREE.Group();
  chuteGroup.position.set(
    PARK_SLIDE.topX,
    (PARK_SLIDE.topY + PARK_SLIDE.bottomY) * 0.5,
    (PARK_SLIDE.topZ + PARK_SLIDE.bottomZ) * 0.5
  );
  const chuteMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.15 });
  const chuteBed = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, chuteLen), chuteMat);
  chuteBed.rotation.x = -chuteAngle;
  chuteBed.castShadow = true;
  chuteBed.receiveShadow = true;
  chuteGroup.add(chuteBed);

  const railMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.35 });
  for (const sx of [-0.72, 0.72]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, chuteLen), railMat);
    rail.position.set(sx, 0.12, 0);
    rail.rotation.x = -chuteAngle;
    chuteGroup.add(rail);
  }
  parkTarget.add(chuteGroup);

  // === 4. BASKETBALL COURT, HOOP, NET & BOUNCY BASKETBALL (13, 0, -49) ===
  const courtPad = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 7.6),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 })
  );
  courtPad.rotation.x = -Math.PI / 2;
  courtPad.position.set(PARK_HOOP.courtCenterX, 0.025, PARK_HOOP.courtCenterZ);
  courtPad.receiveShadow = true;
  parkTarget.add(courtPad);

  // White court perimeter border & key lines
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const keyBox = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.92, 20, 1, 0, Math.PI), lineMat);
  keyBox.rotation.x = -Math.PI / 2;
  keyBox.position.set(PARK_HOOP.x, 0.032, PARK_HOOP.z + 2.3);
  parkTarget.add(keyBox);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.68 });
  const hoopPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 10), poleMat);
  hoopPole.position.set(PARK_HOOP.x, 1.8, PARK_HOOP.z);
  hoopPole.castShadow = true;
  const hoopArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.75), poleMat);
  hoopArm.position.set(PARK_HOOP.x, 3.15, PARK_HOOP.z + 0.35);
  const backboard = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.25, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78, roughness: 0.15 })
  );
  backboard.position.set(PARK_HOOP.x, 3.3, PARK_HOOP.z + 0.32);
  const shooterSquare = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.5, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
  );
  shooterSquare.position.set(PARK_HOOP.x, 3.25, PARK_HOOP.z + 0.33);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(PARK_HOOP.rimRadius, 0.045, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3, metalness: 0.4 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(PARK_HOOP.rimX, PARK_HOOP.rimY, PARK_HOOP.rimZ);

  const hoopNet = new THREE.Mesh(
    new THREE.CylinderGeometry(PARK_HOOP.rimRadius * 0.92, PARK_HOOP.rimRadius * 0.55, 0.55, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, wireframe: true, roughness: 0.7 })
  );
  hoopNet.position.set(PARK_HOOP.rimX, PARK_HOOP.rimY - 0.28, PARK_HOOP.rimZ);
  parkTarget.add(hoopPole, hoopArm, backboard, shooterSquare, rim, hoopNet);

  // Basketball mesh
  const basketball = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55 })
  );
  basketball.castShadow = true;
  // Dark seam stripes
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const seamA = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.012, 5, 18), seamMat);
  const seamB = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.012, 5, 18), seamMat);
  seamB.rotation.y = Math.PI / 2;
  basketball.add(seamA, seamB);
  parkTarget.add(basketball);

  // === 5. VENDING MACHINE ("CHAOS SODA" at -6.5, 0, -44.5) ===
  const vendGroup = new THREE.Group();
  vendGroup.position.set(PARK_VENDING.x, 0, PARK_VENDING.z);
  const vendBody = new THREE.Mesh(
    new THREE.BoxGeometry(PARK_VENDING.w, PARK_VENDING.h, PARK_VENDING.d),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.25 })
  );
  vendBody.position.y = PARK_VENDING.h * 0.5;
  vendBody.castShadow = true;
  const vendSignTex = createSignTexture('CHAOS SODA', 'PRESS E · +20 HP', '#0284C7', '#FFFFFF', '#FACC15', maxAniso);
  const vendHeader = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.42, 0.08),
    new THREE.MeshStandardMaterial({ map: vendSignTex, emissive: 0x0369a1, emissiveIntensity: 0.35 })
  );
  vendHeader.position.set(0, 2.04, 0.51);
  const vendGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.95, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.4 })
  );
  vendGlass.position.set(-0.14, 1.28, 0.49);
  const vendTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.32, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
  );
  vendTray.position.set(-0.14, 0.45, 0.48);

  // Display cans inside vending window
  const canColors = [0xef4444, 0xfacc15, 0x22c55e, 0xa855f7];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const dc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: canColors[(row * 3 + col) % canColors.length], roughness: 0.25, metalness: 0.5 })
      );
      dc.position.set(-0.36 + col * 0.22, 1.44 - row * 0.34, 0.52);
      vendGroup.add(dc);
    }
  }

  // Animated dispensed soda can in pickup tray
  const vendingCan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.25 })
  );
  vendingCan.rotation.z = Math.PI / 2;
  vendingCan.position.set(-0.14, 0.45, 0.56);
  vendingCan.visible = false;
  vendGroup.add(vendBody, vendHeader, vendGlass, vendTray, vendingCan);
  parkTarget.add(vendGroup);

  // === 6. WOODEN PICNIC TABLES (2 sets with benches + tabletop snacks) ===
  const picnicWoodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  const picnicIronMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.55 });
  for (const pt of PARK_PICNIC_TABLES) {
    const tg = new THREE.Group();
    tg.position.set(pt.x, 0, pt.z);
    const top = new THREE.Mesh(new THREE.BoxGeometry(pt.w, 0.1, 0.85), picnicWoodMat);
    top.position.y = 0.74;
    top.castShadow = true;
    top.receiveShadow = true;
    tg.add(top);

    for (const bz of [-0.95, 0.95]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(pt.w, 0.09, 0.38), picnicWoodMat);
      bench.position.set(0, 0.45, bz);
      bench.castShadow = true;
      tg.add(bench);
    }
    for (const lx of [-0.72, 0.72]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 1.9), picnicIronMat);
      frame.position.set(lx, 0.36, 0);
      tg.add(frame);
    }
    // Tabletop juice cup & plate details
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.06, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 })
    );
    cup.position.set(-0.35, 0.89, 0.12);
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.03, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    plate.position.set(0.35, 0.8, -0.08);
    tg.add(cup, plate);
    parkTarget.add(tg);
  }

  // === 7. KNOCKABLE PARK GARBAGE BINS (3 dynamic bins) ===
  const binMeshes = new Map<string, THREE.Group>();
  const binBodyGeo = new THREE.CylinderGeometry(0.32, 0.28, 0.9, 10);
  const binRimGeo = new THREE.TorusGeometry(0.32, 0.04, 6, 12);
  binRimGeo.rotateX(Math.PI / 2);
  const binBodyMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.48 });
  const binRimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
  for (const b of PARK_INITIAL_BINS) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(binBodyGeo, binBodyMat);
    body.position.y = 0.45;
    body.castShadow = true;
    const rimMesh = new THREE.Mesh(binRimGeo, binRimMat);
    rimMesh.position.y = 0.9;
    bg.add(body, rimMesh);
    bg.position.set(b.x, 0, b.z);
    parkTarget.add(bg);
    binMeshes.set(b.id, bg);
  }

  // === 8. ANIMATED TREE LEAVES & BUTTERFLIES IN CITY PARK ===
  const leafCount = 48;
  const leafGeo = new THREE.BoxGeometry(0.16, 0.02, 0.1);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const leavesMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const leavesData: ParkVisualRefs['leavesData'] = [];
  const treeHubs: Array<[number, number]> = [
    [-22, -28], [-22, -46], [-6, -52], [6, -52], [23, -32], [24, -46],
  ];
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const leafColors = [0x4ade80, 0x22c55e, 0xfacc15, 0x86efac];

  for (let i = 0; i < leafCount; i++) {
    const [tx, tz] = treeHubs[i % treeHubs.length];
    const ang = (i * 2.4) % (Math.PI * 2);
    const rad = 0.8 + (i % 5) * 0.45;
    leavesData.push({
      baseX: tx + Math.cos(ang) * rad,
      baseY: 2.2 + (i % 6) * 0.45,
      baseZ: tz + Math.sin(ang) * rad,
      phase: i * 0.73,
      speed: 0.55 + (i % 4) * 0.18,
    });
    dummy.position.set(leavesData[i].baseX, leavesData[i].baseY, leavesData[i].baseZ);
    dummy.updateMatrix();
    leavesMesh.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(leafColors[i % leafColors.length]);
    leavesMesh.setColorAt(i, cTmp);
  }
  leavesMesh.computeBoundingSphere();
  parkTarget.add(leavesMesh);

  // Butterflies (8 lightweight 2-wing groups fluttering around pond, flowers & trees)
  const butterflies: ParkVisualRefs['butterflies'] = [];
  const wingGeo = new THREE.PlaneGeometry(0.16, 0.12);
  const butterflyColors = [0xf472b6, 0xfacc15, 0x38bdf8, 0xfb7185];
  const butterflySpots: Array<[number, number, number]> = [
    [9, 1.3, -38],
    [16, 1.4, -31],
    [-10, 1.6, -42],
    [-18, 1.5, -35],
    [2, 1.3, -44],
    [-5, 1.4, -31],
    [18, 1.5, -40],
    [-20, 1.6, -46],
  ];
  butterflySpots.forEach(([bx, by, bz], i) => {
    const bg = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: butterflyColors[i % butterflyColors.length],
      side: THREE.DoubleSide,
      roughness: 0.4,
    });
    const wingL = new THREE.Mesh(wingGeo, mat);
    wingL.position.x = -0.07;
    const wingR = new THREE.Mesh(wingGeo, mat);
    wingR.position.x = 0.07;
    bg.add(wingL, wingR);
    bg.position.set(bx, by, bz);
    parkTarget.add(bg);
    butterflies.push({
      group: bg,
      wingL,
      wingR,
      cx: bx,
      cy: by,
      cz: bz,
      radius: 1.6 + (i % 3) * 0.7,
      speed: 0.7 + (i % 4) * 0.22,
      phase: i * 1.3,
    });
  });

  // === 9. FOUNTAIN SUPER-SPLASH WATER RING ===
  const fountainBurstRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.98, 2.68, 2.35, 20, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.68,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  fountainBurstRing.position.set(0, 1.92, 0);
  fountainBurstRing.visible = false;
  (cache ? cache.zones.cityStructures : scene).add(fountainBurstRing);

  // Reusable update method (zero per-frame heap allocations)
  const update = (state: ParkStateSnapshot, elapsedSec: number, _dt: number, nowMs: number, skipAmbient = false) => {
    // Swings
    swingPivots[0].rotation.x = state.swingAngles[0] || 0;
    swingPivots[1].rotation.x = state.swingAngles[1] || 0;

    // Seesaw
    seesawPlank.rotation.z = state.seesawAngle || 0;

    // Basketball
    basketball.position.set(state.ball.x, state.ball.y, state.ball.z);
    if (!state.ball.holderId) {
      basketball.rotation.x += state.ball.vz * 0.025;
      basketball.rotation.z -= state.ball.vx * 0.025;
    }

    // Hoop Net swish wobble
    const sinceSwish = nowMs - state.ball.lastScoredAt;
    if (sinceSwish >= 0 && sinceSwish < 700) {
      const s = 1 + Math.sin(sinceSwish * 0.03) * 0.25 * (1 - sinceSwish / 700);
      hoopNet.scale.set(s, 1, s);
    } else {
      hoopNet.scale.set(1, 1, 1);
    }

    // Vending machine dispensed soda can animation
    const sinceVend = nowMs - state.vendingLastAt;
    if (sinceVend >= 0 && sinceVend < 2500) {
      vendingCan.visible = true;
      const popT = Math.min(1, sinceVend / 350);
      vendingCan.position.set(-0.14, 0.56 - popT * 0.11, 0.56 + popT * 0.08);
    } else {
      vendingCan.visible = false;
    }

    // Dynamic trash bins
    for (const b of state.bins) {
      const mesh = binMeshes.get(b.id);
      if (mesh) {
        mesh.position.set(b.x, b.knocked ? 0.3 : 0, b.z);
        mesh.rotation.set(b.rotX, 0, b.rotZ);
      }
    }

    if (!skipAmbient) {
      // Falling/swirling tree leaves
      for (let i = 0; i < leafCount; i++) {
        const ld = leavesData[i];
        const drop = ((elapsedSec * ld.speed + ld.phase) % 3.2);
        dummy.position.set(
          ld.baseX + Math.sin(elapsedSec * 1.4 + ld.phase) * 0.65,
          Math.max(0.08, ld.baseY + 1.4 - drop),
          ld.baseZ + Math.cos(elapsedSec * 1.2 + ld.phase) * 0.65
        );
        dummy.rotation.set(
          elapsedSec * 2 + ld.phase,
          elapsedSec * 1.5,
          Math.sin(elapsedSec * 2 + ld.phase) * 0.8
        );
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        leavesMesh.setMatrixAt(i, dummy.matrix);
      }
      leavesMesh.instanceMatrix.needsUpdate = true;

      // Fluttering butterflies
      for (const bf of butterflies) {
        const t = elapsedSec * bf.speed + bf.phase;
        const nx = bf.cx + Math.cos(t) * bf.radius;
        const nz = bf.cz + Math.sin(t * 1.3) * bf.radius;
        const ny = bf.cy + Math.sin(t * 2.7) * 0.35;
        bf.group.position.set(nx, ny, nz);
        bf.group.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t * 1.3));
        const flap = Math.sin(elapsedSec * 18 + bf.phase) * 0.9;
        bf.wingL.rotation.y = flap;
        bf.wingR.rotation.y = -flap;
      }
    }

    // Fountain Burst Ring
    const burstActive = nowMs < state.fountainBurstUntil;
    fountainBurstRing.visible = burstActive;
    if (burstActive) {
      const pulse = 1 + Math.sin(elapsedSec * 16) * 0.14;
      fountainBurstRing.scale.set(pulse, 0.9 + Math.sin(elapsedSec * 12) * 0.25, pulse);
      fountainBurstRing.rotation.y = elapsedSec * 4;
    }
  };

  return {
    swingPivots: swingPivots as [THREE.Group, THREE.Group],
    seesawPlank,
    basketball,
    hoopNet,
    vendingCan,
    binMeshes,
    leavesMesh,
    leavesData,
    butterflies,
    fountainBurstRing,
    update,
  };
}
