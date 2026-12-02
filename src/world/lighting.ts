import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GraphicsQuality } from '../shared/gameConfig';

export interface WorldLightingRefs {
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  skyDome: THREE.Mesh;
  sunHalo: THREE.Mesh;
  clouds: THREE.Group;
  envTexture: THREE.Texture;
  applyQuality: (tier: GraphicsQuality, isSoftwareGl: boolean) => void;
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

  // Realistic atmospheric sky gradient dome with warm horizon scattering
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 16;
  skyCanvas.height = 512;
  const sctx = skyCanvas.getContext('2d')!;
  const grad = sctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1e40af');
  grad.addColorStop(0.28, '#2563eb');
  grad.addColorStop(0.55, '#60a5fa');
  grad.addColorStop(0.76, '#bae6fd');
  grad.addColorStop(0.90, '#d4e8f9');
  grad.addColorStop(1.0, '#fef3c7');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 16, 512);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(860, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  skyDome.position.set(165, 0, 0);
  scene.add(skyDome);

  // Warm afternoon sun disc & soft atmospheric glow aligned with key light
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(20, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false })
  );
  sunDisc.position.set(420, 440, 260);
  scene.add(sunDisc);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(40, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.22, depthWrite: false, fog: false })
  );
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

  const applyQuality = (tier: GraphicsQuality, softGl: boolean) => {
    const isLow = tier === 'low';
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
  };

  return { keyLight, hemiLight, rimLight, skyDome, sunHalo, clouds, envTexture, applyQuality };
}
