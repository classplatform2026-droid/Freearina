import * as THREE from 'three';
import { WeaponId, WEAPONS } from '../shared/gameConfig';
import { createNameplateSprite } from './textures';

export interface PlayerVisualRefs {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Group;
  head: THREE.Group;
  nameplate: THREE.Sprite;
  emoteSprite: THREE.Sprite;
  plungerHolder: THREE.Group;
  shadowPlane: THREE.Mesh;
  setLod: (detailVisible: boolean, nameplateVisible: boolean) => void;
  setEmote: (badge: string | null, colorHex?: string) => void;
}

export function createPlayerModel(
  name: string,
  colorHex: string,
  shadowTex: THREE.Texture
): PlayerVisualRefs {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const mainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.42,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffd7b5,
    roughness: 0.65,
    metalness: 0.0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
    metalness: 0.55,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.3,
    metalness: 0.45,
  });

  // Boots & Legs (bottom pivot at y=0)
  const legGeo = new THREE.CapsuleGeometry(0.14, 0.35, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(-0.2, 0.32, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(0.2, 0.32, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.42, 6, 12), mainMat);
  torso.position.set(0, 0.96, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Belt accent
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 14), beltMat);
  belt.position.set(0, 0.72, 0);
  bodyGroup.add(belt);

  // Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.22), darkMat);
  pack.position.set(0, 0.98, 0.34);
  pack.castShadow = true;
  bodyGroup.add(pack);

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 1.54, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Helmet / Cap dome
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.31, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    mainMat
  );
  cap.position.y = 0.03;
  head.add(cap);

  // Cool sunglasses visor (faces -Z forward)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.14), darkMat);
  visor.position.set(0, 0.02, -0.25);
  head.add(visor);
  bodyGroup.add(head);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.1, 0.34, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, mainMat);
  leftArm.position.set(-0.46, 1.0, 0);
  leftArm.rotation.z = 0.18;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 1.04, -0.1);
  const rightArmMesh = new THREE.Mesh(armGeo, mainMat);
  rightArmMesh.rotation.x = Math.PI * 0.38;
  rightArm.add(rightArmMesh);

  // Tiny handheld blaster silhouette
  const gunMini = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.45), beltMat);
  gunMini.position.set(0, -0.08, -0.35);
  rightArm.add(gunMini);
  bodyGroup.add(rightArm);

  // Holder for stuck plungers
  const plungerHolder = new THREE.Group();
  plungerHolder.position.set(0, 1.05, 0);
  bodyGroup.add(plungerHolder);

  // Nameplate
  const nameplate = createNameplateSprite(name, colorHex, 1);
  nameplate.position.set(0, 2.25, 0);
  root.add(nameplate);

  // Overhead Emote Bubble Sprite (reuses one CanvasTexture, zero per-frame allocations)
  const emoteCanvas = document.createElement('canvas');
  emoteCanvas.width = 160;
  emoteCanvas.height = 72;
  const emoteTex = new THREE.CanvasTexture(emoteCanvas);
  emoteTex.colorSpace = THREE.SRGBColorSpace;
  const emoteMat = new THREE.SpriteMaterial({ map: emoteTex, transparent: true, depthTest: false });
  const emoteSprite = new THREE.Sprite(emoteMat);
  emoteSprite.scale.set(1.25, 0.56, 1);
  emoteSprite.position.set(0, 2.86, 0);
  emoteSprite.visible = false;
  root.add(emoteSprite);

  // Contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  const detailParts: THREE.Object3D[] = [belt, pack, cap, visor, gunMini];
  let lastDetail = true;
  let lastNameplate = true;
  let lastEmoteKey = '';

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    nameplate,
    emoteSprite,
    plungerHolder,
    shadowPlane,
    setLod: (detailVisible: boolean, nameplateVisible: boolean) => {
      if (lastDetail !== detailVisible) {
        lastDetail = detailVisible;
        for (let i = 0; i < detailParts.length; i++) {
          detailParts[i].visible = detailVisible;
        }
      }
      if (lastNameplate !== nameplateVisible) {
        lastNameplate = nameplateVisible;
        nameplate.visible = nameplateVisible;
      }
    },
    setEmote: (badge: string | null, emoteColor = '#FACC15') => {
      if (!badge) {
        if (emoteSprite.visible) {
          emoteSprite.visible = false;
          lastEmoteKey = '';
        }
        return;
      }
      emoteSprite.visible = true;
      const key = `${badge}:${emoteColor}`;
      if (lastEmoteKey === key) return;
      lastEmoteKey = key;
      const ctx = emoteCanvas.getContext('2d')!;
      ctx.clearRect(0, 0, 160, 72);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.roundRect(10, 6, 140, 56, 16);
      ctx.fill();
      ctx.strokeStyle = emoteColor;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = emoteColor;
      ctx.font = '900 28px "Fredoka", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, 80, 35);
      emoteTex.needsUpdate = true;
    },
  };
}

export function createWeaponViewModel(weaponId: WeaponId): THREE.Group {
  const group = new THREE.Group();

  if (weaponId === 'banana') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0.2),
      new THREE.Vector3(0, 0.06, -0.15),
      new THREE.Vector3(0, 0.02, -0.52),
    ]);
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.05 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.75 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.75 });

    const barrel = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.075, 10, false), yellowMat);
    group.add(barrel);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 8), tipMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 0.015, -0.57);
    group.add(tip);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.09), steelMat);
    grip.position.set(0, -0.11, 0.08);
    grip.rotation.x = 0.25;
    group.add(grip);

    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.05), tipMat);
    sight.position.set(0, 0.12, -0.18);
    group.add(sight);
  } else if (weaponId === 'water') {
    const blueTankMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
    });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.1 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.5), orangeMat);
    body.position.set(0, 0, -0.12);
    group.add(body);

    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 12), blueTankMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.14, -0.05);
    group.add(tank);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.2, 10), yellowMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.01, -0.45);
    group.add(nozzle);

    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10), yellowMat);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, -0.08, -0.25);
    group.add(pump);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.09), orangeMat);
    grip.position.set(0, -0.13, 0.06);
    grip.rotation.x = 0.22;
    group.add(grip);
  } else if (weaponId === 'rocket') {
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.5, metalness: 0.25 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.3 });
    const rocketRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.1 });

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.78, 14), tubeMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.03, -0.18);
    group.add(tube);

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.08, 14), stripeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.03, -0.46);
    group.add(ring);

    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.22, 12), rocketRedMat);
    warhead.rotation.x = -Math.PI / 2;
    warhead.position.set(0, 0.03, -0.62);
    group.add(warhead);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.09), stripeMat);
    grip.position.set(0, -0.12, -0.02);
    group.add(grip);
  } else if (weaponId === 'plunger') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.75 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.42), brassMat);
    frame.position.set(0, 0, -0.08);
    group.add(frame);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.42, 8), woodMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.02, -0.35);
    group.add(shaft);

    const cupPts = [
      new THREE.Vector2(0.02, 0),
      new THREE.Vector2(0.06, -0.02),
      new THREE.Vector2(0.13, -0.11),
      new THREE.Vector2(0.14, -0.14),
    ];
    const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 14), rubberMat);
    cup.rotation.x = Math.PI / 2;
    cup.position.set(0, 0.02, -0.55);
    group.add(cup);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.09), woodMat);
    grip.position.set(0, -0.12, 0.05);
    grip.rotation.x = 0.22;
    group.add(grip);
  } else if (weaponId === 'knife') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.2 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.4 });

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.2, 8), darkMat);
    handle.rotation.x = Math.PI * 0.42;
    handle.position.set(0, -0.05, 0.02);
    group.add(handle);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.04), accentMat);
    guard.position.set(0, 0.02, -0.08);
    guard.rotation.x = -0.22;
    group.add(guard);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.065, 0.36), steelMat);
    blade.position.set(0, 0.08, -0.26);
    blade.rotation.x = -0.18;
    group.add(blade);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 4), steelMat);
    tip.rotation.x = -Math.PI / 2 - 0.18;
    tip.rotation.z = Math.PI / 4;
    tip.position.set(0, 0.11, -0.49);
    group.add(tip);
  } else if (weaponId === 'boxing') {
    const redGloveMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38, metalness: 0.08 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 });

    // Right foreground boxing glove
    const gloveR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), redGloveMat);
    gloveR.scale.set(0.95, 0.88, 1.2);
    gloveR.position.set(0.04, 0.02, -0.22);
    group.add(gloveR);

    const thumbR = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), redGloveMat);
    thumbR.position.set(-0.08, 0.04, -0.16);
    group.add(thumbR);

    const cuffR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.12, 12), cuffMat);
    cuffR.rotation.x = Math.PI / 2;
    cuffR.position.set(0.04, -0.02, -0.03);
    group.add(cuffR);

    // Left guard boxing glove tucked across
    const gloveL = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), redGloveMat);
    gloveL.scale.set(0.95, 0.88, 1.18);
    gloveL.position.set(-0.46, 0.0, -0.28);
    group.add(gloveL);

    const cuffL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.11, 12), cuffMat);
    cuffL.rotation.x = Math.PI / 2;
    cuffL.position.set(-0.46, -0.03, -0.09);
    group.add(cuffL);
  } else {
    // Mega Slipper!
    const shape = new THREE.Shape();
    shape.moveTo(-0.11, -0.25);
    shape.quadraticCurveTo(-0.14, 0.1, -0.09, 0.28);
    shape.quadraticCurveTo(0, 0.34, 0.09, 0.28);
    shape.quadraticCurveTo(0.14, 0.1, 0.11, -0.25);
    shape.quadraticCurveTo(0, -0.3, -0.11, -0.25);

    const soleMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.65 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 });

    const sole = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }),
      soleMat
    );
    sole.rotation.x = -Math.PI * 0.35;
    sole.position.set(0, -0.02, -0.28);
    group.add(sole);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 14, Math.PI), strapMat);
    strap.rotation.x = -Math.PI * 0.35;
    strap.position.set(0, 0.04, -0.32);
    group.add(strap);
  }

  return group;
}

export function createProjectileMesh(weaponId: WeaponId): THREE.Group {
  const g = new THREE.Group();
  if (weaponId === 'banana') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.16, -0.04, 0),
      new THREE.Vector3(0, 0.09, 0),
      new THREE.Vector3(0.16, -0.04, 0),
    ]);
    const mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, emissive: 0x854d0e, emissiveIntensity: 0.25 });
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.065, 6, false), mat));
  } else if (weaponId === 'water') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
    });
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat);
    drop.scale.set(0.9, 0.9, 1.5);
    g.add(drop);
  } else if (weaponId === 'rocket') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.48, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, emissive: 0x991b1b, emissiveIntensity: 0.35 })
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.33;
    g.add(cone);
  } else {
    // Plunger
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 })
    );
    shaft.rotation.x = Math.PI / 2;
    g.add(shaft);
    const cup = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
    );
    cup.rotation.x = -Math.PI / 2;
    cup.position.z = 0.24;
    g.add(cup);
  }
  return g;
}

export function createCartoonTree(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.65 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 2.8, 8), trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  g.add(trunk);

  const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), leafMat1);
  canopy1.position.set(0, 3.2, 0);
  canopy1.castShadow = true;
  g.add(canopy1);

  const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), leafMat2);
  canopy2.position.set(0.7, 3.8, 0.4);
  g.add(canopy2);

  const canopy3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), leafMat2);
  canopy3.position.set(-0.65, 3.6, -0.35);
  g.add(canopy3);

  return g;
}

export function createJumpPad(hazardTex: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.65, 0.25, 12),
    new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.4, metalness: 0.3 })
  );
  base.position.y = 0.12;
  g.add(base);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.6, roughness: 0.25 })
  );
  pad.position.y = 0.28;
  g.add(pad);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.08, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  ring.name = 'ring';
  g.add(ring);

  return g;
}

export function createWeaponCrate(weapon: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const color = new THREE.Color(WEAPONS[weapon].color);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 1.0, 0.25, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.6 })
  );
  ped.position.y = 0.12;
  g.add(ped);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.05, 8, 20),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.0 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.32;
  g.add(halo);

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.68, 0.68),
    new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.2, emissive: color, emissiveIntensity: 0.25 })
  );
  box.position.y = 1.0;
  box.name = 'floating';
  g.add(box);

  return g;
}

export function createBananaPeelTrap(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  for (let i = 0; i < 4; i++) {
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.9), mat);
    petal.rotation.y = (i * Math.PI) / 2;
    petal.position.set(Math.sin((i * Math.PI) / 2) * 0.4, 0.06, Math.cos((i * Math.PI) / 2) * 0.4);
    g.add(petal);
  }
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.14, 0.25, 8),
    new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.7 })
  );
  stem.position.y = 0.16;
  g.add(stem);
  return g;
}

export function createBumperTotem(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.3, 0.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.5 })
  );
  base.position.y = 0.2;
  g.add(base);

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 1.4, 12),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 })
  );
  body.position.y = 1.1;
  body.castShadow = true;
  g.add(body);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.24, 10, 18),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, emissive: 0xca8a04, emissiveIntensity: 0.3 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.2;
  ring.name = 'bumperRing';
  g.add(ring);

  const topCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.76, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 })
  );
  topCap.position.y = 1.8;
  g.add(topCap);

  return g;
}

export function createRubberDuck(): THREE.Group {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), yellow);
  body.scale.set(1, 0.78, 1.25);
  body.position.y = 0.3;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), yellow);
  head.position.set(0, 0.72, 0.25);
  g.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 8), orange);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.7, 0.56);
  g.add(beak);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), dark);
  eyeL.position.set(-0.14, 0.8, 0.44);
  g.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.14;
  g.add(eyeR);

  return g;
}

export function createTargetDummy(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
  const red = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.18, 10), wood);
  base.position.y = 0.09;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 8), wood);
  pole.position.y = 0.7;
  g.add(pole);

  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.12, 16), red);
  outer.rotation.x = Math.PI / 2;
  outer.position.y = 1.35;
  outer.castShadow = true;
  g.add(outer);

  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 16), white);
  mid.rotation.x = Math.PI / 2;
  mid.position.y = 1.35;
  g.add(mid);

  const bullseye = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 16), red);
  bullseye.rotation.x = Math.PI / 2;
  bullseye.position.y = 1.35;
  g.add(bullseye);

  return g;
}
