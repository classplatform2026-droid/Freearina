import * as THREE from 'three';
import {
  ActiveChallengeSnapshot,
  BOXING_RING_CENTER,
  SKATE_RACE_CHECKPOINTS,
  TARGET_SHOOT_LAYOUT,
  WEAPON_SHOP_POS,
} from '../shared/freeroamData';

export interface FreeRoamVisualRefs {
  armoryGroup: THREE.Group;
  ringGroup: THREE.Group;
  targetGroup: THREE.Group;
  targetMeshes: THREE.Group[];
  skateRaceGroup: THREE.Group;
  skateRings: THREE.Mesh[];
  waypointBeacon: THREE.Group;
  update: (
    timeSec: number,
    activeChallenge: ActiveChallengeSnapshot | null,
    localPlayerId: string,
    waypoint: { x: number; z: number } | null
  ) => void;
}

function createSignSprite(title: string, subtitle: string, borderColor: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 80, 16);
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = borderColor;
  ctx.font = '900 28px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 44);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 128, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(2.8, 1.05, 1);
  return sprite;
}

export function buildFreeRoamVisuals(scene: THREE.Scene): FreeRoamVisualRefs {
  // 1. Weapon Armory Counter on Market Street (matches prop-armory-counter collider)
  const armoryGroup = new THREE.Group();
  armoryGroup.position.set(WEAPON_SHOP_POS.x, 0, WEAPON_SHOP_POS.z);

  const counterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.3,
    emissive: 0x9a3412,
    emissiveIntensity: 0.25,
  });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.2), counterMat);
  counter.position.y = 0.55;
  counter.castShadow = true;
  counter.receiveShadow = true;
  armoryGroup.add(counter);

  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.1, 1.32), trimMat);
  topSlab.position.y = 1.12;
  armoryGroup.add(topSlab);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.6 });
  for (const px of [-0.95, 0.95]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), poleMat);
    pole.position.set(px, 1.65, 0.48);
    armoryGroup.add(pole);
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.18, 1.45), trimMat);
  awning.position.set(0, 2.72, 0.05);
  awning.rotation.x = 0.12;
  armoryGroup.add(awning);

  const armorySign = createSignSprite('ARMORY SHOP', 'Buy Weapons [E]', '#F97316');
  armorySign.position.set(0, 3.35, 0);
  armoryGroup.add(armorySign);
  scene.add(armoryGroup);

  // 2. Industrial PvP / 1v1 Boxing & Knife Ring
  const ringGroup = new THREE.Group();
  ringGroup.position.set(BOXING_RING_CENTER.x, 0.03, BOXING_RING_CENTER.z);
  const hs = BOXING_RING_CENTER.halfSize;

  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(hs * 2, 0.08, hs * 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 })
  );
  matMesh.receiveShadow = true;
  ringGroup.add(matMesh);

  const centerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.7, 2.0, 24),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
  );
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.05;
  ringGroup.add(centerRing);

  const ropeColors = [0xef4444, 0xf8fafc, 0x38bdf8];
  const cornerCoords = [
    [-hs, -hs],
    [hs, -hs],
    [hs, hs],
    [-hs, hs],
  ];
  for (let i = 0; i < cornerCoords.length; i++) {
    const [cx, cz] = cornerCoords[i];
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 1.65, 8),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xef4444 : 0x38bdf8,
        roughness: 0.35,
        metalness: 0.4,
      })
    );
    post.position.set(cx, 0.82, cz);
    ringGroup.add(post);
  }
  // Perimeter ropes (3 tiers)
  for (let r = 0; r < 3; r++) {
    const ry = 0.55 + r * 0.42;
    const ropeMat = new THREE.MeshStandardMaterial({
      color: ropeColors[r],
      emissive: ropeColors[r],
      emissiveIntensity: 0.2,
      roughness: 0.4,
    });
    for (let s = 0; s < 4; s++) {
      const horiz = s % 2 === 0;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? hs * 2 : 0.07, 0.07, horiz ? 0.07 : hs * 2),
        ropeMat
      );
      if (s === 0) bar.position.set(0, ry, -hs);
      else if (s === 1) bar.position.set(hs, ry, 0);
      else if (s === 2) bar.position.set(0, ry, hs);
      else bar.position.set(-hs, ry, 0);
      ringGroup.add(bar);
    }
  }
  const ringSign = createSignSprite('DUEL RING', 'PvP & 1v1 Arena', '#EF4444');
  ringSign.position.set(0, 3.2, -hs);
  ringGroup.add(ringSign);
  scene.add(ringGroup);

  // 3. Target Shooting Pop-Up Range Targets
  const targetGroup = new THREE.Group();
  targetGroup.visible = false;
  const targetMeshes: THREE.Group[] = [];
  const tRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const tWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const tGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });
  for (const spec of TARGET_SHOOT_LAYOUT) {
    const tg = new THREE.Group();
    tg.position.set(spec.x, spec.y, spec.z);
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius, 0.14, 18), tRedMat);
    outer.rotation.x = Math.PI / 2;
    tg.add(outer);
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius * 0.65, spec.radius * 0.65, 0.16, 18), tWhiteMat);
    mid.rotation.x = Math.PI / 2;
    tg.add(mid);
    const center = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius * 0.3, spec.radius * 0.3, 0.18, 16), tGoldMat);
    center.rotation.x = Math.PI / 2;
    tg.add(center);
    targetGroup.add(tg);
    targetMeshes.push(tg);
  }
  scene.add(targetGroup);

  // 4. Skateboard Race Checkpoint Rings
  const skateRaceGroup = new THREE.Group();
  skateRaceGroup.visible = false;
  const skateRings: THREE.Mesh[] = [];
  for (const cp of SKATE_RACE_CHECKPOINTS) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 8, 24), ringMat);
    ring.position.set(cp.x, cp.y + 2.1, cp.z);
    skateRaceGroup.add(ring);
    skateRings.push(ring);
  }
  scene.add(skateRaceGroup);

  // 5. Activity / Friend Waypoint Sky Beacon
  const waypointBeacon = new THREE.Group();
  waypointBeacon.visible = false;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.9, 48, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 24;
  waypointBeacon.add(beam);

  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.85, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.08;
  waypointBeacon.add(groundRing);
  scene.add(waypointBeacon);

  return {
    armoryGroup,
    ringGroup,
    targetGroup,
    targetMeshes,
    skateRaceGroup,
    skateRings,
    waypointBeacon,
    update: (timeSec, activeChallenge, localPlayerId, waypoint) => {
      if (activeChallenge && activeChallenge.type === 'target_shoot' && activeChallenge.phase !== 'finished') {
        targetGroup.visible = true;
        for (let i = 0; i < targetMeshes.length; i++) {
          const isActive = activeChallenge.activeTargetIndices.includes(i);
          const tm = targetMeshes[i];
          tm.visible = true;
          const s = isActive ? 1.08 + Math.sin(timeSec * 8 + i) * 0.08 : 0.45;
          tm.scale.set(s, s, 1);
          tm.rotation.y = isActive ? Math.sin(timeSec * 2 + i) * 0.14 : 0;
        }
      } else {
        targetGroup.visible = false;
      }

      if (activeChallenge && activeChallenge.type === 'skateboard_race' && activeChallenge.phase !== 'finished') {
        skateRaceGroup.visible = true;
        const pIdx = activeChallenge.playerIds.indexOf(localPlayerId);
        const nextCp = pIdx >= 0 ? activeChallenge.skateProgress[pIdx] : 0;
        for (let i = 0; i < skateRings.length; i++) {
          const rm = skateRings[i];
          rm.visible = i >= nextCp;
          const isCurrent = i === nextCp;
          const mat = rm.material as THREE.MeshBasicMaterial;
          mat.color.setHex(isCurrent ? 0xfacc15 : 0x2dd4bf);
          mat.opacity = isCurrent ? 0.92 : 0.35;
          rm.rotation.y = timeSec * (isCurrent ? 1.8 : 0.6);
        }
      } else {
        skateRaceGroup.visible = false;
      }

      if (waypoint) {
        waypointBeacon.visible = true;
        waypointBeacon.position.set(waypoint.x, 0, waypoint.z);
        groundRing.rotation.z = timeSec * 1.6;
      } else {
        waypointBeacon.visible = false;
      }
    },
  };
}
