import * as THREE from 'three';
import { createNameplateSprite, updateNameplateSprite } from './textures';

export interface KartVisualRefs {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheelMeshes: THREE.Mesh[];
  steeringWheel: THREE.Group;
  boostFlameLeft: THREE.Mesh;
  boostFlameRight: THREE.Mesh;
  driverGroup: THREE.Group;
  driverHead: THREE.Mesh;
  driverTorso: THREE.Mesh;
  nameplate: THREE.Sprite;
  setColor: (bodyHex: string, accentHex: string) => void;
  setDriver: (driverName: string | null, driverColor: string | null) => void;
  setBraking: (braking: boolean) => void;
  setDetailVisible: (visible: boolean) => void;
}

function createTireTreadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#0e1116';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(10, y, 42, 7);
    ctx.fillRect(76, y + 8, 42, 7);
  }
  ctx.fillStyle = '#2a303a';
  ctx.fillRect(58, 0, 12, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#11161f';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = ((x / 8 + y / 8) % 2 === 0) ? '#1e2633' : '#0c1018';
      ctx.fillRect(x, y, 8, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 6);
  return tex;
}

function createNumberPlateTexture(num: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(10, 10, 108, 108, 22);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedTireTex: THREE.CanvasTexture | null = null;
let sharedCarbonTex: THREE.CanvasTexture | null = null;

export function createGoKartModel(
  bodyHex: string,
  accentHex: string,
  shadowTex?: THREE.CanvasTexture,
  kartNumber = 1
): KartVisualRefs {
  if (!sharedTireTex) sharedTireTex = createTireTreadTexture();
  if (!sharedCarbonTex) sharedCarbonTex = createCarbonWeaveTexture();

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  // Gloss automotive clearcoat paint
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyHex,
    roughness: 0.24,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    roughness: 0.3,
    metalness: 0.18,
    clearcoat: 0.7,
    clearcoatRoughness: 0.15,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    map: sharedCarbonTex,
    roughness: 0.42,
    metalness: 0.35,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.82,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    map: sharedTireTex,
    roughness: 0.86,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.16,
    metalness: 0.94,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.78,
  });
  const brakeCaliperMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.35,
    metalness: 0.45,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.3,
    roughness: 0.25,
  });

  // Ground contact shadow
  if (shadowTex) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.45, 3.15),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    root.add(shadow);
  }

  // Carbon-fiber floor tray + tubular steel perimeter frame rails
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.09, 2.08), carbonMat);
  floorPan.position.set(0, 0.2, 0);
  floorPan.castShadow = true;
  floorPan.receiveShadow = true;
  chassisGroup.add(floorPan);

  const railGeo = new THREE.CylinderGeometry(0.036, 0.036, 2.18, 8);
  railGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.54, 0.54]) {
    const rail = new THREE.Mesh(railGeo, frameMat);
    rail.position.set(sx, 0.23, 0);
    chassisGroup.add(rail);
  }
  // Front & rear axle tubes
  const axleGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.38, 8);
  axleGeo.rotateZ(Math.PI / 2);
  const frontAxle = new THREE.Mesh(axleGeo, frameMat);
  frontAxle.position.set(0, 0.24, -0.78);
  const rearAxle = new THREE.Mesh(axleGeo, chromeMat);
  rearAxle.position.set(0, 0.28, 0.72);
  chassisGroup.add(frontAxle, rearAxle);

  const detailParts: THREE.Object3D[] = [];

  // Rear ventilated brake disc + red caliper on axle
  const brakeDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.035, 14), chromeMat);
  brakeDisc.rotation.z = Math.PI / 2;
  brakeDisc.position.set(-0.28, 0.28, 0.72);
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.12), brakeCaliperMat);
  caliper.position.set(-0.28, 0.36, 0.64);
  chassisGroup.add(brakeDisc, caliper);
  detailParts.push(brakeDisc, caliper);

  // Sculpted Aerodynamic Nose Cone & Front Wing Splitter (faces -Z forward)
  const noseUpper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.78), bodyMat);
  noseUpper.position.set(0, 0.35, -0.82);
  noseUpper.rotation.x = 0.18;
  noseUpper.castShadow = true;
  chassisGroup.add(noseUpper);

  const noseTip = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.34), accentMat);
  noseTip.position.set(0, 0.27, -1.12);
  noseTip.rotation.x = 0.08;
  noseTip.castShadow = true;
  chassisGroup.add(noseTip);

  // Front racing number plate decal
  const numPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.34),
    new THREE.MeshStandardMaterial({ map: createNumberPlateTexture(kartNumber), roughness: 0.35 })
  );
  numPlate.rotation.x = -Math.PI / 2 + 0.22;
  numPlate.position.set(0, 0.46, -0.82);
  chassisGroup.add(numPlate);
  detailParts.push(numPlate);

  // Full-width curved front aero bumper + LED headlights
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.13, 0.22), carbonMat);
  frontBumper.position.set(0, 0.22, -1.19);
  frontBumper.castShadow = true;
  chassisGroup.add(frontBumper);
  for (const hx of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.08), headlightMat);
    hl.position.set(hx, 0.3, -1.14);
    chassisGroup.add(hl);
    detailParts.push(hl);
  }

  // Sculpted Sidepods with air intake scoops & nerf bars
  for (const sx of [-0.61, 0.61]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 1.06), bodyMat);
    pod.position.set(sx, 0.31, 0.06);
    pod.castShadow = true;
    chassisGroup.add(pod);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.94), accentMat);
    stripe.position.set(sx, 0.38, 0.06);
    chassisGroup.add(stripe);

    // Side radiator grille intake facing forward
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.08), carbonMat);
    intake.position.set(sx, 0.31, -0.46);
    chassisGroup.add(intake);
  }

  // Bucket Racing Seat with side bolsters
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.11, 0.48), seatMat);
  seatBase.position.set(0, 0.32, 0.14);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.13), seatMat);
  seatBack.position.set(0, 0.6, 0.36);
  seatBack.rotation.x = -0.2;
  seatBack.castShadow = true;
  chassisGroup.add(seatBase, seatBack);

  // Rear Engine Block, Cooling Cylinder Head, Airbox & Dual Chrome Exhausts
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.46), frameMat);
  engineBlock.position.set(0, 0.42, 0.78);
  engineBlock.castShadow = true;
  const engineHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.32), chromeMat);
  engineHead.position.set(0.06, 0.62, 0.76);
  const airbox = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 10), carbonMat);
  airbox.rotation.x = Math.PI / 2;
  airbox.position.set(-0.16, 0.6, 0.76);
  chassisGroup.add(engineBlock, engineHead, airbox);

  // Rear Dual-Element Wing with Endplates
  const rearSpoilerPylonL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.18), carbonMat);
  rearSpoilerPylonL.position.set(-0.42, 0.64, 0.96);
  const rearSpoilerPylonR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.18), carbonMat);
  rearSpoilerPylonR.position.set(0.42, 0.64, 0.96);
  const rearWing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.32), bodyMat);
  rearWing.position.set(0, 0.84, 0.99);
  rearWing.rotation.x = 0.14;
  rearWing.castShadow = true;
  const wingFlap = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.04, 0.14), accentMat);
  wingFlap.position.set(0, 0.91, 1.09);
  wingFlap.rotation.x = 0.32;
  const endPlateGeo = new THREE.BoxGeometry(0.05, 0.24, 0.4);
  const endL = new THREE.Mesh(endPlateGeo, carbonMat);
  endL.position.set(-0.66, 0.86, 1.0);
  const endR = new THREE.Mesh(endPlateGeo, carbonMat);
  endR.position.set(0.66, 0.86, 1.0);
  chassisGroup.add(rearSpoilerPylonL, rearSpoilerPylonR, rearWing, wingFlap, endL, endR);

  // Rear Bumper & Glowing LED Rain/Brake Light Bar
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.12, 0.14), carbonMat);
  rearBumper.position.set(0, 0.24, 1.08);
  const brakeBar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.08), brakeLightMat);
  brakeBar.position.set(0, 0.36, 1.06);
  chassisGroup.add(rearBumper, brakeBar);

  const exhaustGeo = new THREE.CylinderGeometry(0.06, 0.075, 0.38, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustL = new THREE.Mesh(exhaustGeo, chromeMat);
  exhaustL.position.set(-0.22, 0.35, 1.06);
  const exhaustR = new THREE.Mesh(exhaustGeo, chromeMat);
  exhaustR.position.set(0.22, 0.35, 1.06);
  chassisGroup.add(exhaustL, exhaustR);

  // Boost Jet Flames (hidden unless boosting)
  const flameGeo = new THREE.ConeGeometry(0.11, 0.62, 8);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const boostFlameLeft = new THREE.Mesh(flameGeo, flameMat);
  boostFlameLeft.position.set(-0.22, 0.35, 1.48);
  boostFlameLeft.visible = false;
  const boostFlameRight = new THREE.Mesh(flameGeo, flameMat);
  boostFlameRight.position.set(0.22, 0.35, 1.48);
  boostFlameRight.visible = false;
  chassisGroup.add(boostFlameLeft, boostFlameRight);

  // Steering Column + F1-style Racing Steering Wheel with LED Dash
  const steeringCol = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.48, 8), frameMat);
  steeringCol.position.set(0, 0.56, -0.46);
  steeringCol.rotation.x = 0.52;
  chassisGroup.add(steeringCol);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 0.72, -0.34);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 8, 18), seatMat);
  const wheelCross = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.03), accentMat);
  const dashLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.025, 0.035),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  dashLed.position.set(0, 0.04, 0.01);
  steeringWheel.add(wheelRim, wheelCross, dashLed);
  chassisGroup.add(steeringWheel);
  detailParts.push(steeringWheel);

  // 4 Racing Wheels with 5-spoke metallic hubs & treaded tires
  const wheelMeshes: THREE.Mesh[] = [];
  const makeWheel = (radius: number, width: number) => {
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;

    const rimGeo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);

    // 5-spoke star hub detail visible as wheel spins!
    const spokeGeo = new THREE.BoxGeometry(width + 0.035, radius * 1.05, 0.035);
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, frameMat);
      spoke.rotation.x = (s / 3) * Math.PI;
      tire.add(spoke);
      detailParts.push(spoke);
    }

    const nutGeo = new THREE.CylinderGeometry(0.04, 0.04, width + 0.05, 6);
    nutGeo.rotateZ(Math.PI / 2);
    const nut = new THREE.Mesh(nutGeo, accentMat);
    tire.add(nut);
    detailParts.push(nut);

    wheelMeshes.push(tire);
    return tire;
  };

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-0.69, 0.24, -0.78);
  frontLeftPivot.add(makeWheel(0.24, 0.24));

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(0.69, 0.24, -0.78);
  frontRightPivot.add(makeWheel(0.24, 0.24));

  const rearLeft = makeWheel(0.28, 0.34);
  rearLeft.position.set(-0.73, 0.28, 0.72);

  const rearRight = makeWheel(0.28, 0.34);
  rearRight.position.set(0.73, 0.28, 0.72);

  chassisGroup.add(frontLeftPivot, frontRightPivot, rearLeft, rearRight);

  // Driver Avatar (visible whenever kart has an occupant)
  const driverGroup = new THREE.Group();
  driverGroup.visible = false;
  const torsoMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.6 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.7 });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.9,
    clearcoat: 1.0,
  });

  const driverTorso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.3), torsoMat);
  driverTorso.position.set(0, 0.64, 0.14);
  driverTorso.rotation.x = 0.08;
  driverTorso.castShadow = true;

  // Racing suit chest stripe
  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.31), accentMat);
  driverTorso.add(chestStripe);

  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), skinMat);
  driverHead.position.set(0, 1.05, 0.11);
  driverHead.castShadow = true;

  // Full-face aerodynamic Racing Helmet + Reflective Visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), bodyMat);
  helmet.position.set(0, 0.02, 0.0);
  const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.22), accentMat);
  chinGuard.position.set(0, -0.1, -0.16);
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.13, 12, 1, false, -Math.PI * 0.32, Math.PI * 0.64), visorMat);
  visor.rotation.y = Math.PI;
  visor.position.set(0, 0.02, -0.02);
  driverHead.add(helmet, chinGuard, visor);

  const armGeo = new THREE.BoxGeometry(0.11, 0.4, 0.11);
  const gloveGeo = new THREE.BoxGeometry(0.12, 0.1, 0.12);
  const armL = new THREE.Mesh(armGeo, torsoMat);
  armL.position.set(-0.26, 0.74, -0.08);
  armL.rotation.set(1.18, 0, -0.18);
  const gloveL = new THREE.Mesh(gloveGeo, gloveMat);
  gloveL.position.set(0, -0.22, 0);
  armL.add(gloveL);

  const armR = new THREE.Mesh(armGeo, torsoMat);
  armR.position.set(0.26, 0.74, -0.08);
  armR.rotation.set(1.18, 0, 0.18);
  const gloveR = new THREE.Mesh(gloveGeo, gloveMat);
  gloveR.position.set(0, -0.22, 0);
  armR.add(gloveR);

  driverGroup.add(driverTorso, driverHead, armL, armR);
  chassisGroup.add(driverGroup);

  // Floating Nameplate above kart
  const nameplate = createNameplateSprite('Kart', bodyHex);
  nameplate.position.set(0, 2.05, 0);
  nameplate.visible = false;
  root.add(nameplate);

  let lastBody = bodyHex;
  let lastAccent = accentHex;
  let lastDriverName: string | null = null;
  let lastDriverColor: string | null = null;
  let lastBraking: boolean | null = null;
  let lastDetailVisible = true;

  return {
    root,
    chassisGroup,
    frontLeftPivot,
    frontRightPivot,
    wheelMeshes,
    steeringWheel,
    boostFlameLeft,
    boostFlameRight,
    driverGroup,
    driverHead,
    driverTorso,
    nameplate,
    setColor: (newBody: string, newAccent: string) => {
      if (lastBody !== newBody) {
        lastBody = newBody;
        bodyMat.color.set(newBody);
      }
      if (lastAccent !== newAccent) {
        lastAccent = newAccent;
        accentMat.color.set(newAccent);
      }
    },
    setDriver: (driverName: string | null, driverColor: string | null) => {
      if (lastDriverName === driverName && lastDriverColor === driverColor) return;
      lastDriverName = driverName;
      lastDriverColor = driverColor;
      if (driverName) {
        driverGroup.visible = true;
        torsoMat.color.set(driverColor || bodyHex);
        nameplate.visible = true;
        updateNameplateLabel(nameplate, driverName, driverColor || bodyHex);
      } else {
        driverGroup.visible = false;
        nameplate.visible = false;
      }
    },
    setBraking: (braking: boolean) => {
      if (lastBraking === braking) return;
      lastBraking = braking;
      brakeLightMat.emissiveIntensity = braking ? 2.4 : 0.28;
      brakeLightMat.color.setHex(braking ? 0xff3b30 : 0x991b1b);
    },
    setDetailVisible: (visible: boolean) => {
      if (lastDetailVisible === visible) return;
      lastDetailVisible = visible;
      for (let i = 0; i < detailParts.length; i++) {
        detailParts[i].visible = visible;
      }
    },
  };
}

function updateNameplateLabel(sprite: THREE.Sprite, name: string, color: string) {
  updateNameplateSprite(sprite, name, color, 1.0);
}
