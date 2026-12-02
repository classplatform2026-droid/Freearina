import * as THREE from 'three';
import {
  ARCADE_MACHINES,
  ARCADE_ROOM_POS,
  CityFeaturesStateSnapshot,
  MINI_SHOP_POS,
  SKATE_PLAZA_POS,
  SKATE_RAILS,
} from '../shared/cityFeaturesData';
import { createSignTexture } from './textures';
import type { RenderCache } from './renderCache';

export interface CityFeatures3DHandle {
  update: (state: CityFeaturesStateSnapshot, elapsedSec: number, dt: number, camX?: number, camZ?: number) => void;
}

function createShopItemMesh(catalogId: string): THREE.Group {
  const g = new THREE.Group();
  if (catalogId === 'banana-chips') {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    bag.position.y = 0.18;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.29, 0.12, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5 })
    );
    stripe.position.y = 0.2;
    g.add(bag, stripe);
  } else if (catalogId === 'chaos-cola') {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.45 })
    );
    can.position.y = 0.15;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.8 })
    );
    rim.position.y = 0.29;
    g.add(can, rim);
  } else if (catalogId === 'mega-donut') {
    const dough = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.065, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 })
    );
    dough.rotation.x = Math.PI / 2;
    dough.position.y = 0.1;
    const icing = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.055, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 })
    );
    icing.rotation.x = Math.PI / 2;
    icing.position.y = 0.125;
    g.add(dough, icing);
  } else if (catalogId === 'hot-sauce') {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 })
    );
    bottle.position.y = 0.13;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.055, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 })
    );
    neck.position.y = 0.31;
    g.add(bottle, neck);
  } else if (catalogId === 'rubber-chicken') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.45 })
    );
    body.scale.set(0.85, 1.35, 0.85);
    body.position.y = 0.18;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.06, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.45 })
    );
    neck.position.y = 0.36;
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.43, 0.08);
    g.add(body, neck, beak);
  } else {
    // Confetti Party Horn
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.35 })
    );
    cone.rotation.z = -0.35;
    cone.position.y = 0.2;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.025, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 })
    );
    ring.position.set(0.07, 0.34, 0);
    g.add(cone, ring);
  }
  g.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
    }
  });
  return g;
}

function createSkateboardMesh(deckHex: string, stripeHex: string): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: deckHex, roughness: 0.45 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.4 });
  const truckMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

  // Main deck + top grip tape + racing stripe
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 1.24), deckMat);
  deck.position.y = 0.11;
  deck.castShadow = true;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.015, 1.18), gripMat);
  grip.position.y = 0.136;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 1.16), stripeMat);
  stripe.position.y = 0.138;

  // Kicktails nose & tail
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.26), deckMat);
  nose.position.set(0, 0.145, -0.7);
  nose.rotation.x = 0.28;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.26), deckMat);
  tail.position.set(0, 0.145, 0.7);
  tail.rotation.x = -0.28;

  g.add(deck, grip, stripe, nose, tail);

  // Metal Trucks & 4 Wheels
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10);
  wheelGeo.rotateZ(Math.PI / 2);

  for (const tz of [-0.42, 0.42]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 6), truckMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.058, tz);
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), truckMat);
    hanger.position.set(0, 0.082, tz);
    g.add(axle, hanger);

    for (const tx of [-0.21, 0.21]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(tx, 0.058, tz);
      g.add(w);
      wheels.push(w);
    }
  }

  return { group: g, wheels };
}

export function buildCityFeatures3D(
  scene: THREE.Scene,
  maxAniso: number,
  cache?: RenderCache
): CityFeatures3DHandle {
  const interiorTarget = cache?.zones.cityInteriors ?? scene;
  const structTarget = cache?.zones.cityStructures ?? scene;
  const detailTarget = cache?.zones.cityDetails ?? scene;
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 });
  const shelfBoardMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.7 });
  const regScreenMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.7,
  });

  // ==========================================================
  // 1. MINI SHOP INTERIOR (inside Banana Shop at 29, -13)
  // ==========================================================
  const buildShelfUnit = (sx: number, sz: number, w: number, d: number) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0.04, sz);
    // 4 Corner uprights
    for (const cx of [-w * 0.46, w * 0.46]) {
      for (const cz of [-d * 0.46, d * 0.46]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.75, 0.08), woodMat);
        post.position.set(cx, 0.875, cz);
        sg.add(post);
      }
    }
    // 3 Shelf tiers
    for (const sy of [0.35, 1.05, 1.65]) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), shelfBoardMat);
      tier.position.y = sy;
      tier.castShadow = true;
      tier.receiveShadow = true;
      sg.add(tier);
    }
    // Price strip accent
    const tagStrip = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.02, 0.05, d + 0.02),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 })
    );
    tagStrip.position.y = 1.02;
    sg.add(tagStrip);
    interiorTarget.add(sg);
  };

  buildShelfUnit(25.4, -13.0, 0.95, 4.1);
  buildShelfUnit(32.0, -15.7, 2.1, 0.85);

  // Cash Register on the counter (prop-table-banana at 31.5, 0.99, -13)
  const regGroup = new THREE.Group();
  regGroup.position.set(MINI_SHOP_POS.registerX, MINI_SHOP_POS.registerY, MINI_SHOP_POS.registerZ);
  regGroup.rotation.y = -Math.PI * 0.5;
  const regDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.52), metalMat);
  regDrawer.position.y = 0.07;
  const regBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.36), metalMat);
  regBody.position.set(0, 0.24, -0.05);
  const regDisplayPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 6), metalMat);
  regDisplayPole.position.set(0.16, 0.44, -0.14);
  const regDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.05), regScreenMat);
  regDisplay.position.set(0.16, 0.56, -0.14);
  const regKeys = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.05, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
  );
  regKeys.position.set(-0.08, 0.35, 0.06);
  regKeys.rotation.x = 0.3;
  regGroup.add(regDrawer, regBody, regDisplayPole, regDisplay, regKeys);
  interiorTarget.add(regGroup);

  // Shop "MINI MART" Banner inside shop wall
  const shopMenuTex = createSignTexture('CHAOS MINI SHOP', 'SNACKS · DRINKS · TOYS', '#FEF08A', '#1E293B', '#EA580C', maxAniso);
  const shopMenu = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 1.1, 3.0),
    new THREE.MeshStandardMaterial({ map: shopMenuTex, roughness: 0.4 })
  );
  shopMenu.position.set(24.9, 2.75, -13);
  interiorTarget.add(shopMenu);

  // Dynamic Shop World Items (meshes map keyed by uid)
  const itemMeshMap = new Map<string, THREE.Group>();

  // ==========================================================
  // 2. ARCADE ROOM INTERIOR (inside Pixel Arcade at 45, 13)
  // ==========================================================
  const arcNeonCyan = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.0,
  });
  const arcNeonPink = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 0.9,
  });
  const arcNeonGold = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.85,
  });
  const arcCabMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.3 });

  // Retro neon geometric carpet pad on Pixel Arcade floor (low-cost single quad)
  const carpetCanvas = document.createElement('canvas');
  carpetCanvas.width = 256;
  carpetCanvas.height = 256;
  const cctx = carpetCanvas.getContext('2d')!;
  cctx.fillStyle = '#0B1120';
  cctx.fillRect(0, 0, 256, 256);
  cctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  cctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 32) {
    cctx.beginPath();
    cctx.moveTo(i, 0);
    cctx.lineTo(i, 256);
    cctx.moveTo(0, i);
    cctx.lineTo(256, i);
    cctx.stroke();
  }
  const motifs = ['#EC4899', '#FACC15', '#38BDF8', '#A855F7'];
  for (let i = 0; i < 18; i++) {
    cctx.fillStyle = motifs[i % motifs.length];
    const mx = ((i * 73) % 220) + 18;
    const my = ((i * 119) % 220) + 18;
    cctx.fillRect(mx, my, 8, 8);
  }
  const carpetTex = new THREE.CanvasTexture(carpetCanvas);
  carpetTex.wrapS = THREE.RepeatWrapping;
  carpetTex.wrapT = THREE.RepeatWrapping;
  carpetTex.repeat.set(3, 3);
  carpetTex.colorSpace = THREE.SRGBColorSpace;
  const arcCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.02, 7.4),
    new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.85 })
  );
  arcCarpet.position.set(ARCADE_ROOM_POS.centerX, 0.045, ARCADE_ROOM_POS.centerZ);
  arcCarpet.receiveShadow = true;
  interiorTarget.add(arcCarpet);

  // Lightweight neon ceiling tubes + single non-shadow point light for vibrant arcade mood
  const neonStripC = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.1, 0.14), arcNeonCyan);
  neonStripC.position.set(ARCADE_ROOM_POS.centerX, 3.85, ARCADE_ROOM_POS.centerZ - 1.4);
  const neonStripP = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.1, 0.14), arcNeonPink);
  neonStripP.position.set(ARCADE_ROOM_POS.centerX, 3.85, ARCADE_ROOM_POS.centerZ + 1.4);
  const arcPointLight = new THREE.PointLight(0x38bdf8, 1.25, 13, 1.5);
  arcPointLight.position.set(ARCADE_ROOM_POS.centerX, 3.3, ARCADE_ROOM_POS.centerZ);
  interiorTarget.add(neonStripC, neonStripP, arcPointLight);

  // Wall Marquee Signage inside Arcade
  const wallBoardTex = createSignTexture('ARCADE CENTER', 'AIR HOCKEY · HOOPS · MOLE', '#0F172A', '#38BDF8', '#EC4899', maxAniso);
  const wallBoard = new THREE.Mesh(
    new THREE.BoxGeometry(5.0, 1.35, 0.12),
    new THREE.MeshStandardMaterial({ map: wallBoardTex, roughness: 0.3 })
  );
  wallBoard.position.set(45, 2.85, 17.05);
  const hockeyWallTex = createSignTexture('NEON AIR HOCKEY', '2P VERSUS ARENA', '#0C4A6E', '#E0F2FE', '#38BDF8', maxAniso);
  const hockeyWallSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 1.0, 3.2),
    new THREE.MeshStandardMaterial({ map: hockeyWallTex, roughness: 0.3 })
  );
  hockeyWallSign.position.set(49.55, 2.75, 13.4);
  interiorTarget.add(wallBoard, hockeyWallSign);

  // Animated 3D Machine Handles
  let ahPuckMesh: THREE.Mesh | null = null;
  let ahPad0Mesh: THREE.Mesh | null = null;
  let ahPad1Mesh: THREE.Mesh | null = null;
  let ahGantryMesh: THREE.Mesh | null = null;
  const ahOrigin = { x: 47.7, y: 0.96, z: 13.4 };

  let hoopRimMesh: THREE.Mesh | null = null;
  let hoopBackboardGlow: THREE.Mesh | null = null;
  let hoopBallMesh: THREE.Mesh | null = null;
  let hoopReturnBallMesh: THREE.Mesh | null = null;

  const moleMeshes: THREE.Group[] = [];
  let moleHeaderMat: THREE.MeshStandardMaterial | null = null;

  for (const m of ARCADE_MACHINES) {
    const cab = new THREE.Group();
    cab.position.set(m.x, 0.04, m.z);
    cab.rotation.y = m.rotY;

    const accentMat = new THREE.MeshStandardMaterial({
      color: m.accent,
      emissive: m.accent,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });

    if (m.id === 'airhockey') {
      // North-South aligned Air Hockey Table (Seat 0 South +Z, Seat 1 North -Z)
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.78, 2.08), arcCabMat);
      base.position.y = 0.39;
      base.castShadow = true;

      // Painted playfield texture
      const pfCanvas = document.createElement('canvas');
      pfCanvas.width = 256;
      pfCanvas.height = 512;
      const pctx = pfCanvas.getContext('2d')!;
      pctx.fillStyle = '#E0F2FE';
      pctx.fillRect(0, 0, 256, 512);
      pctx.strokeStyle = '#38BDF8';
      pctx.lineWidth = 6;
      pctx.strokeRect(10, 10, 236, 492);
      pctx.strokeStyle = '#EC4899';
      pctx.lineWidth = 8;
      pctx.beginPath();
      pctx.moveTo(10, 256);
      pctx.lineTo(246, 256);
      pctx.stroke();
      pctx.beginPath();
      pctx.arc(128, 256, 44, 0, Math.PI * 2);
      pctx.stroke();
      pctx.fillStyle = '#020617';
      pctx.fillRect(76, 0, 104, 18);
      pctx.fillRect(76, 494, 104, 18);
      const pfTex = new THREE.CanvasTexture(pfCanvas);
      pfTex.colorSpace = THREE.SRGBColorSpace;

      const playfield = new THREE.Mesh(
        new THREE.BoxGeometry(1.04, 0.08, 1.94),
        new THREE.MeshStandardMaterial({ map: pfTex, roughness: 0.16, emissive: 0x0284c7, emissiveIntensity: 0.18 })
      );
      playfield.position.y = 0.84;

      // Side & End Rails
      for (const rx of [-0.55, 0.55]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 2.1), accentMat);
        rail.position.set(rx, 0.88, 0);
        cab.add(rail);
      }
      for (const rz of [-1.01, 1.01]) {
        for (const endX of [-0.36, 0.36]) {
          const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), accentMat);
          bumper.position.set(endX, 0.88, rz);
          cab.add(bumper);
        }
      }
      // Overhead score gantry
      for (const gx of [-0.56, 0.56]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.08), metalMat);
        post.position.set(gx, 1.24, 0);
        cab.add(post);
      }
      ahGantryMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.16), arcNeonCyan);
      ahGantryMesh.position.set(0, 1.62, 0);
      cab.add(base, playfield, ahGantryMesh);

      // Live synced 3D Puck + Paddles in world space
      ahPuckMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.035, 12),
        arcNeonGold
      );
      ahPuckMesh.position.set(ahOrigin.x, ahOrigin.y, ahOrigin.z);
      ahPad0Mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.055, 12),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.35, roughness: 0.25 })
      );
      ahPad0Mesh.position.set(ahOrigin.x, ahOrigin.y, ahOrigin.z + 0.65);
      ahPad1Mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.055, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.25 })
      );
      ahPad1Mesh.position.set(ahOrigin.x, ahOrigin.y, ahOrigin.z - 0.65);
      interiorTarget.add(ahPuckMesh, ahPad0Mesh, ahPad1Mesh);
    } else if (m.id === 'hoops') {
      // Basketball Arcade Cage Cabinet (rotY = +PI/2 -> local +X faces East into center aisle)
      const lowerBox = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.88, 1.15), arcCabMat);
      lowerBox.position.set(0, 0.44, 0);
      lowerBox.castShadow = true;

      // Angled ball return ramp sloping forward (+X)
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.06, 0.92),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
      );
      ramp.position.set(0.05, 0.88, 0);
      ramp.rotation.z = -0.18;

      // Cage Side Frame & Mesh Netting Borders
      for (const cz of [-0.52, 0.52]) {
        const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.55, 6), accentMat);
        backPost.position.set(-0.52, 1.62, cz);
        const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 6), accentMat);
        topRail.rotation.z = Math.PI / 2;
        topRail.position.set(0, 2.34, cz);
        cab.add(backPost, topRail);
      }

      // Glowing Backboard & Header
      const hoopTitleTex = createSignTexture('HOOP SHOT PRO', 'AIM & SHOOT', '#7C2D12', '#FEF08A', '#F97316', maxAniso);
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.34, 1.12),
        new THREE.MeshStandardMaterial({ map: hoopTitleTex, roughness: 0.3 })
      );
      header.position.set(-0.5, 2.28, 0);

      hoopBackboardGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.56, 0.84),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xf97316, emissiveIntensity: 0.35, roughness: 0.25 })
      );
      hoopBackboardGlow.position.set(-0.46, 1.72, 0);

      hoopRimMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.025, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.5 })
      );
      hoopRimMesh.rotation.x = Math.PI / 2;
      hoopRimMesh.position.set(-0.24, 1.56, 0);

      // Animated 3D Basketballs inside cabinet
      const bBallMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
      hoopBallMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bBallMat);
      hoopBallMesh.position.set(0.25, 1.12, 0);
      hoopReturnBallMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bBallMat);
      hoopReturnBallMesh.position.set(0.1, 0.96, 0.22);

      cab.add(lowerBox, ramp, header, hoopBackboardGlow, hoopRimMesh, hoopBallMesh, hoopReturnBallMesh);
    } else if (m.id === 'whackamole') {
      // Whack-a-Mole Arcade Cabinet (rotY = +PI/2 -> local +X faces East)
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.92, 1.18), arcCabMat);
      base.position.y = 0.46;
      base.castShadow = true;

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 1.22), accentMat);
      trim.position.y = 0.94;

      const greenDeck = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.06, 0.98),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 })
      );
      greenDeck.position.set(0.08, 0.98, 0);

      // Back Marquee Display
      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 1.16), arcCabMat);
      backPanel.position.set(-0.44, 1.38, 0);
      moleHeaderMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.7 });
      const moleSignTex = createSignTexture('WHACK-A-MOLE', 'BONK FAST!', '#991B1B', '#FEF08A', '#EF4444', maxAniso);
      const marquee = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.34, 1.16),
        new THREE.MeshStandardMaterial({ map: moleSignTex, roughness: 0.3 })
      );
      marquee.position.set(-0.4, 1.72, 0);
      const scoreScreen = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.86), moleHeaderMat);
      scoreScreen.position.set(-0.28, 1.34, 0);

      cab.add(base, trim, greenDeck, backPanel, marquee, scoreScreen);

      // 3x3 Holes + Animated 3D Moles!
      const holeMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 });
      const moleMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });
      const noseMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const hx = 0.32 - r * 0.24;
          const hz = (c - 1) * 0.28;
          const holeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 10), holeMat);
          holeRing.position.set(hx, 1.01, hz);
          cab.add(holeRing);

          const moleG = new THREE.Group();
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.18, 8), moleMat);
          body.position.y = 0.09;
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), moleMat);
          head.position.y = 0.18;
          const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 5), noseMat);
          nose.position.set(0.065, 0.18, 0);
          moleG.add(body, head, nose);
          moleG.position.set(hx, 0.82, hz);
          cab.add(moleG);
          moleMeshes.push(moleG);
        }
      }

      // Toy Hammer resting on front-right edge
      const hammerHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
      );
      hammerHandle.rotation.z = Math.PI / 2;
      hammerHandle.position.set(0.52, 1.02, 0.38);
      const hammerHead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
      );
      hammerHead.rotation.x = Math.PI / 2;
      hammerHead.position.set(0.36, 1.04, 0.38);
      cab.add(hammerHandle, hammerHead);
    }
    interiorTarget.add(cab);
  }

  // ==========================================================
  // 3. CHAOS SKATE PLAZA & SKATEBOARDS (35, 0, -30)
  // ==========================================================
  const skateConcrete = new THREE.Mesh(
    new THREE.BoxGeometry(SKATE_PLAZA_POS.w, 0.06, SKATE_PLAZA_POS.d),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 })
  );
  skateConcrete.position.set(SKATE_PLAZA_POS.centerX, 0.03, SKATE_PLAZA_POS.centerZ);
  skateConcrete.receiveShadow = true;
  structTarget.add(skateConcrete);

  // Painted yellow coping stripes on skate pad
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
  for (const sz of [-23.4, -36.6]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.07, 0.22), stripeMat);
    line.position.set(SKATE_PLAZA_POS.centerX, 0.035, sz);
    detailTarget.add(line);
  }

  // Steel Grind Rails
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.88 });
  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 });
  for (const r of SKATE_RAILS) {
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const midX = (r.x1 + r.x2) * 0.5;
    const midZ = (r.z1 + r.z2) * 0.5;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 10), railMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(midX, r.y, midZ);
    bar.castShadow = true;
    detailTarget.add(bar);

    for (const px of [r.x1 + 0.3, r.x2 - 0.3]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, r.y, 8), stanchionMat);
      leg.position.set(px, r.y * 0.5, midZ);
      detailTarget.add(leg);
    }
  }

  // Skate Plaza Arch Sign
  const skateSignTex = createSignTexture('CHAOS SKATE PLAZA', 'OLLIE · FLIP · GRIND', '#0EA5E9', '#FFFFFF', '#FACC15', maxAniso);
  const skateSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.4, 0.22),
    new THREE.MeshStandardMaterial({ map: skateSignTex, roughness: 0.4 })
  );
  skateSign.position.set(35, 2.75, -36.8);
  const sPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.75, 8), stanchionMat);
  sPostL.position.set(32.5, 1.375, -36.8);
  const sPostR = sPostL.clone();
  sPostR.position.x = 37.5;
  detailTarget.add(skateSign, sPostL, sPostR);

  // Dynamic Skateboard Visuals Map
  const boardMeshMap = new Map<string, { group: THREE.Group; wheels: THREE.Mesh[] }>();

  return {
    update: (state, elapsedSec, dt, camX, camZ) => {
      // Update 3D Shop Items
      for (const item of state.shopItems) {
        let mesh = itemMeshMap.get(item.uid);
        if (!mesh) {
          mesh = createShopItemMesh(item.catalogId);
          itemMeshMap.set(item.uid, mesh);
          interiorTarget.add(mesh);
        }
        const bob = !item.holderId && Math.hypot(item.vx, item.vz) < 0.05 ? Math.sin(elapsedSec * 2.5 + item.homeX) * 0.03 : 0;
        mesh.position.set(item.x, item.y + bob, item.z);
        if (!item.holderId) {
          mesh.rotation.y += dt * 0.8;
        }
      }

      // Update 3D Skateboards
      for (const b of state.skateboards) {
        let entry = boardMeshMap.get(b.id);
        if (!entry) {
          entry = createSkateboardMesh(b.color, b.stripeColor);
          boardMeshMap.set(b.id, entry);
          detailTarget.add(entry.group);
        }
        entry.group.position.set(b.x, b.y, b.z);
        entry.group.rotation.order = 'YXZ';
        entry.group.rotation.y = b.yaw;
        entry.group.rotation.x = b.trickPitch || 0;
        entry.group.rotation.z = b.trickRoll || 0;

        const speed = Math.hypot(b.vx, b.vz);
        if (speed > 0.2) {
          for (const w of entry.wheels) {
            w.rotation.x += speed * dt * 3.5;
          }
        }
      }

      if (camX !== undefined && camZ !== undefined && Math.hypot(camX - 45, camZ - 13) > 75) {
        return;
      }

      // Update live 3D Air Hockey Paddles & Puck on the Arcade table (North-South aligned)
      const ah = state.arcade.airHockey;
      if (ahPuckMesh && ahPad0Mesh && ahPad1Mesh) {
        ahPuckMesh.position.set(ahOrigin.x + ah.puckX * 0.5, ahOrigin.y, ahOrigin.z + ah.puckY * 0.62);
        ahPad0Mesh.position.set(ahOrigin.x + ah.p0x * 0.5, ahOrigin.y, ahOrigin.z + ah.p0y * 0.62);
        ahPad1Mesh.position.set(ahOrigin.x + ah.p1x * 0.5, ahOrigin.y, ahOrigin.z + ah.p1y * 0.62);
      }

      // Animate 3D Basketball Arcade cabinet (arcing ball + return track + rim sway)
      if (hoopBallMesh && hoopReturnBallMesh && hoopRimMesh) {
        const hoops = state.arcade.hoops;
        const speed = hoops.active ? 2.4 : 0.95;
        const t = (elapsedSec * speed) % 1;
        // Ball arcs from +0.38 to hoop (-0.24) then drops to ramp
        if (t < 0.62) {
          const u = t / 0.62;
          hoopBallMesh.position.set(
            0.38 - u * 0.62,
            1.02 + Math.sin(u * Math.PI) * 0.85,
            0
          );
        } else {
          const u = (t - 0.62) / 0.38;
          hoopBallMesh.position.set(-0.24 + u * 0.62, 1.5 - u * 0.48, 0);
        }
        const rt = ((elapsedSec * speed + 0.5) % 1);
        hoopReturnBallMesh.position.set(-0.3 + rt * 0.65, 0.94 + rt * 0.1, 0.24);
        hoopRimMesh.position.z = hoops.active && hoops.timeRemaining < 25 ? Math.sin(elapsedSec * 2.1) * 0.22 : 0;
        if (hoopBackboardGlow) {
          (hoopBackboardGlow.material as THREE.MeshStandardMaterial).emissiveIntensity = hoops.active ? 0.65 : 0.25;
        }
      }

      // Animate 3D Whack-a-Mole cabinet (synced to active holes OR playful attract wave)
      const mole = state.arcade.whackamole;
      for (let i = 0; i < moleMeshes.length; i++) {
        const mg = moleMeshes[i];
        let targetY = 0.82;
        if (mole.active && mole.holes[i]) {
          const h = mole.holes[i];
          if (h.kind !== 'empty' && !h.whacked) {
            targetY = 1.01;
          } else if (h.whacked) {
            targetY = 0.88;
          }
        } else {
          // Cute idle attract peek
          const wave = Math.sin(elapsedSec * 2.6 + i * 1.15);
          targetY = wave > 0.65 ? 0.99 : 0.82;
        }
        mg.position.y += (targetY - mg.position.y) * Math.min(1, dt * 16);
      }
      if (moleHeaderMat) {
        moleHeaderMat.emissiveIntensity = mole.active ? 0.9 + Math.sin(elapsedSec * 8) * 0.25 : 0.45;
      }
    },
  };
}
