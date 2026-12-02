import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GraphicsQuality, TimeOfDayMode } from '../shared/gameConfig';

export interface WorldLightingRefs {
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  skyDome: THREE.Mesh;
  sunHalo: THREE.Mesh;
  clouds: THREE.Group;
  envTexture: THREE.Texture;
  applyQuality: (tier: GraphicsQuality, isSoftwareGl: boolean) => void;
  setTimeOfDay: (mode: TimeOfDayMode) => void;
}

function createSkyGradientTexture(stops: Array<[number, string]>): THREE.CanvasTexture {
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 16;
  skyCanvas.height = 512;
  const sctx = skyCanvas.getContext('2d')!;
  const grad = sctx.createLinearGradient(0, 0, 0, 512);
  for (const [pos, col] of stops) {
    grad.addColorStop(pos, col);
  }
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(skyCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildWorldLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): WorldLightingRefs {
  const horizonColor = new THREE.Color(0xd4e8f9);
  scene.background = horizonColor;
  const fog = new THREE.FogExp2(0xd4e8f9, 0.00105);
  scene.fog = fog;

  // Studio environment reflection map
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  pmrem.dispose();

  const skyTextures: Record<TimeOfDayMode, THREE.CanvasTexture> = {
    day: createSkyGradientTexture([
      [0.0, '#1e40af'],
      [0.28, '#2563eb'],
      [0.55, '#60a5fa'],
      [0.76, '#bae6fd'],
      [0.9, '#d4e8f9'],
      [1.0, '#fef3c7'],
    ]),
    sunset: createSkyGradientTexture([
      [0.0, '#1e1b4b'],
      [0.28, '#4c1d95'],
      [0.52, '#be185d'],
      [0.72, '#f97316'],
      [0.88, '#fdba74'],
      [1.0, '#fef08a'],
    ]),
    night: createSkyGradientTexture([
      [0.0, '#020617'],
      [0.35, '#090d24'],
      [0.65, '#111936'],
      [0.88, '#1e293b'],
      [1.0, '#312e81'],
    ]),
  };

  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: skyTextures.day,
    side: THREE.BackSide,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(860, 32, 20), skyDomeMat);
  skyDome.position.set(165, 0, 0);
  scene.add(skyDome);

  // Lightweight twinkling starfield visible during nighttime mode
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const v = ((Math.sin(i * 78.233) * 24634.6345) % 1 + 1) % 1;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(0.12 + v * 0.88);
    const r = 770;
    starPos[i * 3] = 165 + r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 3.4,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.9,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.visible = false;
  scene.add(stars);

  // Warm afternoon sun / glowing night moon disc & atmospheric halo
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false });
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(20, 14, 12), sunDiscMat);
  sunDisc.position.set(420, 440, 260);
  scene.add(sunDisc);

  const sunHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    fog: false,
  });
  const sunHalo = new THREE.Mesh(new THREE.SphereGeometry(40, 14, 12), sunHaloMat);
  sunHalo.position.copy(sunDisc.position);
  scene.add(sunHalo);

  // Distant Mountain Range Ring framing the horizon around Chaos City & Go-Kart Circuit
  const mountainCount = 34;
  const mountainGeo = new THREE.ConeGeometry(1, 1, 6);
  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0x647d8c,
    roughness: 0.94,
    metalness: 0.0,
    flatShading: true,
  });
  const mountainInst = new THREE.InstancedMesh(mountainGeo, mountainMat, mountainCount);
  const mDummy = new THREE.Object3D();
  const mColor = new THREE.Color();
  for (let i = 0; i < mountainCount; i++) {
    const ang = (i / mountainCount) * Math.PI * 2;
    const rad = 520 + ((i * 37) % 70);
    const mx = 165 + Math.cos(ang) * rad;
    const mz = Math.sin(ang) * rad * 0.88;
    const mh = 55 + ((i * 29) % 58);
    const mw = 90 + ((i * 43) % 65);
    mDummy.position.set(mx, mh * 0.42 - 4, mz);
    mDummy.rotation.set(0, i * 0.85, 0);
    mDummy.scale.set(mw, mh, mw * 0.78);
    mDummy.updateMatrix();
    mountainInst.setMatrixAt(i, mDummy.matrix);
    mColor.setHSL(0.56, 0.16, 0.48 + ((i % 4) * 0.04));
    mountainInst.setColorAt(i, mColor);
  }
  mountainInst.computeBoundingSphere();
  scene.add(mountainInst);

  // Soft sunlit sky clouds spanning both Chaos City and Go-Kart Circuit
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
    emissive: 0xe2eef8,
    emissiveIntensity: 0.24,
  });
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  const cloudSpots: Array<[number, number, number, number]> = [
    [-70, 62, -65, 5.2],
    [25, 68, -95, 6.0],
    [120, 66, -155, 6.5],
    [245, 72, -230, 7.2],
    [350, 68, -80, 6.4],
    [310, 74, 140, 6.8],
    [160, 70, 210, 6.2],
    [-85, 64, 32, 5.0],
    [45, 70, 84, 5.4],
  ];
  for (const [cx, cy, cz, scale] of cloudSpots) {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);
    const offsets: Array<[number, number, number, number, number, number]> = [
      [0, 0, 0, 2.5, 0.95, 1.6],
      [-1.8, -0.22, 0.2, 1.65, 0.75, 1.3],
      [1.9, -0.18, -0.1, 1.75, 0.8, 1.4],
      [0.4, 0.48, 0.1, 1.45, 0.85, 1.2],
    ];
    for (const [ox, oy, oz, sx, sy, sz] of offsets) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(ox * scale, oy * scale, oz * scale);
      puff.scale.set(sx * scale, sy * scale, sz * scale);
      cGroup.add(puff);
    }
    clouds.add(cGroup);
  }
  scene.add(clouds);

  // Realistic Sky / Earth Hemisphere Bounce Fill
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3c5838, 0.85);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  // Warm Golden-Afternoon Directional Key Light (shadow frustum dynamically follows player in ChaosEngine)
  const keyLight = new THREE.DirectionalLight(0xfff5dc, 1.85);
  keyLight.position.set(48, 72, 38);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(isSoftwareGl ? 512 : 2048, isSoftwareGl ? 512 : 2048);
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 195;
  const d = 68;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.00045;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 2.5;
  scene.add(keyLight);
  scene.add(keyLight.target);

  // Cool Atmospheric Rim Light
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
  rimLight.position.set(-55, 32, -45);
  scene.add(rimLight);

  let currentLow = false;
  let currentMode: TimeOfDayMode = 'day';

  const applyTimeSettings = (mode: TimeOfDayMode) => {
    currentMode = mode;
    skyDomeMat.map = skyTextures[mode];
    skyDomeMat.needsUpdate = true;

    if (mode === 'day') {
      horizonColor.setHex(0xd4e8f9);
      fog.color.setHex(0xd4e8f9);
      hemiLight.color.setHex(0xdbeafe);
      hemiLight.groundColor.setHex(0x3c5838);
      hemiLight.intensity = 0.85;
      keyLight.color.setHex(0xfff5dc);
      keyLight.intensity = 1.85;
      rimLight.color.setHex(0x93c5fd);
      rimLight.intensity = 0.45;
      sunDisc.position.set(420, 440, 260);
      sunHalo.position.copy(sunDisc.position);
      sunDiscMat.color.setHex(0xfffbeb);
      sunHaloMat.color.setHex(0xfef3c7);
      sunHaloMat.opacity = 0.22;
      sunHalo.visible = !currentLow;
      stars.visible = false;
      cloudMat.color.setHex(0xffffff);
      cloudMat.emissive.setHex(0xe2eef8);
      cloudMat.emissiveIntensity = 0.24;
      mountainMat.color.setHex(0x647d8c);
    } else if (mode === 'sunset') {
      horizonColor.setHex(0xfdba74);
      fog.color.setHex(0xfed7aa);
      hemiLight.color.setHex(0xfdba74);
      hemiLight.groundColor.setHex(0x3b2f4a);
      hemiLight.intensity = 0.72;
      keyLight.color.setHex(0xffedd5);
      keyLight.intensity = 1.55;
      rimLight.color.setHex(0xc084fc);
      rimLight.intensity = 0.68;
      sunDisc.position.set(360, 145, -360);
      sunHalo.position.copy(sunDisc.position);
      sunDiscMat.color.setHex(0xfef08a);
      sunHaloMat.color.setHex(0xf97316);
      sunHaloMat.opacity = 0.32;
      sunHalo.visible = !currentLow;
      stars.visible = false;
      cloudMat.color.setHex(0xffedd5);
      cloudMat.emissive.setHex(0xfb923c);
      cloudMat.emissiveIntensity = 0.22;
      mountainMat.color.setHex(0x6b5b7b);
    } else {
      horizonColor.setHex(0x0b1026);
      fog.color.setHex(0x0b1026);
      hemiLight.color.setHex(0x60a5fa);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 0.62;
      keyLight.color.setHex(0x93c5fd);
      keyLight.intensity = 0.78;
      rimLight.color.setHex(0xa855f7);
      rimLight.intensity = 0.62;
      sunDisc.position.set(-220, 340, -320);
      sunHalo.position.copy(sunDisc.position);
      sunDiscMat.color.setHex(0xe2e8f0);
      sunHaloMat.color.setHex(0x93c5fd);
      sunHaloMat.opacity = 0.16;
      sunHalo.visible = !currentLow;
      stars.visible = true;
      cloudMat.color.setHex(0x334155);
      cloudMat.emissive.setHex(0x1e293b);
      cloudMat.emissiveIntensity = 0.28;
      mountainMat.color.setHex(0x1e293b);
    }
  };

  const applyQuality = (tier: GraphicsQuality, softGl: boolean) => {
    const isLow = tier === 'low';
    currentLow = isLow;
    scene.environment = isLow ? null : envTexture;
    rimLight.visible = !isLow;
    sunHalo.visible = !isLow;

    const enableShadow = !softGl && !isLow;
    keyLight.castShadow = enableShadow;

    const targetMapSize = softGl ? 512 : tier === 'medium' ? 1024 : 2048;
    if (keyLight.shadow.mapSize.x !== targetMapSize) {
      keyLight.shadow.mapSize.set(targetMapSize, targetMapSize);
      if (keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
    }

    const frustumHalf = tier === 'medium' ? 46 : tier === 'high' ? 68 : 80;
    if (keyLight.shadow.camera.right !== frustumHalf) {
      keyLight.shadow.camera.left = -frustumHalf;
      keyLight.shadow.camera.right = frustumHalf;
      keyLight.shadow.camera.top = frustumHalf;
      keyLight.shadow.camera.bottom = -frustumHalf;
      keyLight.shadow.camera.updateProjectionMatrix();
    }
    keyLight.shadow.radius = tier === 'medium' ? 1.5 : 2.5;
    fog.density = isLow ? 0.00145 : tier === 'medium' ? 0.00118 : 0.00105;
    applyTimeSettings(currentMode);
  };

  return {
    keyLight,
    hemiLight,
    rimLight,
    skyDome,
    sunHalo,
    clouds,
    envTexture,
    applyQuality,
    setTimeOfDay: applyTimeSettings,
  };
}
