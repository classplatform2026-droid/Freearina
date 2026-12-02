import * as THREE from 'three';
import {
  DISTRICT_NAMES,
  DistrictId,
  GRAVITY,
  GraphicsQuality,
  JUMP_PADS,
  JUMP_VELOCITY,
  MOVE_SPEED,
  MOVING_PLATFORMS,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  PlayerSnapshot,
  SPAWN_POINTS,
  SPRINT_SPEED,
  TRAPS,
  VOID_DEATH_Y,
  WEAPON_CRATES,
  WEAPON_ORDER,
  WEAPONS,
  WeaponId,
  getDistrictAt,
  getMovingPlatformBox,
  getTerrainHeightAt,
  PARK_HOOP,
  PARK_SEATS,
  PARK_SLIDE,
  PARK_VENDING,
  ParkSeatDef,
  ParkStateSnapshot,
  createInitialParkState,
  getSeatWorldPos,
  stepParkSimulation,
  ARCADE_MACHINES,
  ArcadeGameId,
  CityFeaturesStateSnapshot,
  MINI_SHOP_POS,
  SHOP_CATALOG,
  cloneArcadeState,
  createInitialCityFeaturesState,
  findGrindRailSnap,
  getShopItemCatalog,
  recordArcadeLeaderboardScore,
  stepCityFeaturesSimulation,
  COASTER_BRAKE_START_S,
  COASTER_HAZARDS,
  COASTER_LIFT_END_S,
  COASTER_SEAT_COUNT,
  COASTER_STATION,
  COASTER_TRACK_LENGTH,
  RidesStateSnapshot,
  TOWER_POS,
  TOWER_SEAT_COUNT,
  createInitialRidesState,
  evaluateCoasterTrack,
  getCoasterCarPositions,
  getCoasterSeatTransform,
  getTowerSeatTransform,
  stepRidesSimulation,
  RAPIDS_SEAT_COUNT,
  RAPIDS_STATION,
  evaluateRapidsTrack,
  getRapidsSeatTransform,
  FERRIS_CABIN_COUNT,
  FERRIS_HUB,
  FERRIS_MAX_PER_CABIN,
  FERRIS_PLATFORM,
  FerrisPosture,
  TimeOfDayMode,
  findFreeSlotInCabin,
  getBottomFerrisCabin,
  getCabinOccupancy,
  getFerrisSlotTransform,
  getNextDockThetaForCabin,
  GameMode,
  KART_CHECKPOINT_COUNT,
  KART_COLOR_PRESETS,
  KART_MAX_COUNT,
  KART_MAX_SPEED,
  KART_RADIUS,
  KartInput,
  KartPhysicsBody,
  KartStateSnapshot,
  RacePlayerProgress,
  RaceStateSnapshot,
  TRACK_CHECKPOINTS,
  clampKartToCircuit,
  createInitialRaceState,
  queryTrackSurface,
  resolveKartPairCollision,
  stepKartPhysics,
  ActiveChallengeSnapshot,
  FREEROAM_WEAPON_ORDER,
  QUICK_EMOTES,
  TARGET_SHOOT_LAYOUT,
  WEAPON_SHOP_POS,
  getFreeRoamZoneInfo,
  isMeleeWeapon,
} from '../shared/gameConfig';
import { buildBuildingsAndDoors, DoorVisual } from '../world/buildings';
import { CityFeatures3DHandle, buildCityFeatures3D } from '../world/cityFeatures3D';
import { FreeRoamVisualRefs, buildFreeRoamVisuals } from '../world/freeroamVisuals';
import { WorldLightingRefs, buildWorldLighting } from '../world/lighting';
import { ParkVisualRefs, buildInteractivePark } from '../world/parkInteractive';
import { AnimatedWorldProps, buildPropsAndLandmarks } from '../world/props';
import { Rides3DHandle, buildRides3D } from '../world/rides3D';
import { Rapids3DHandle, buildRapids3D } from '../world/rapids3D';
import { Ferris3DHandle, buildFerrisWheel3D } from '../world/ferris3D';
import { KartCircuit3DHandle, buildKartCircuit3D } from '../world/kartTrack3D';
import { buildRoadNetwork } from '../world/roads';
import { buildTerrain } from '../world/terrain';
import { buildVegetation } from '../world/vegetation';
import {
  ActorCylinder,
  PhysicsState,
  checkWorldHitPoint,
  resolveStaticOverlap,
  stepPlayerSubstep,
} from '../shared/worldCollision';
import {
  PlayerVisualRefs,
  createPlayerModel,
  createProjectileMesh,
  createTargetDummy,
  createWeaponViewModel,
} from './models';
import { KartVisualRefs, createGoKartModel } from './kartModels';
import { sound } from './sound';
import { createContactShadowTexture, updateNameplateSprite } from './textures';

export interface LocalHudSnapshot {
  health: number;
  maxHealth: number;
  alive: boolean;
  weapon: WeaponId;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  unlockedWeapons: WeaponId[];
  soaked: boolean;
  stuckPlungers: number;
  pointerLocked: boolean;
  practiceScore: number;
  district: DistrictId;
  districtName: string;
  nearbyDoorLabel: string | null;
  nearbyDoorOpen: boolean;
  interactPrompt: string | null;
  interactActionLabel: string | null;
  holdingBall: boolean;
  seatedKind: string | null;
  sodaBoost: boolean;
  hoopScore: number;
  coins: number;
  heldItemId: string | null;
  heldItemName: string | null;
  heldItemCategory: 'snack' | 'drink' | 'funny' | null;
  ridingSkateboard: boolean;
  skateSpeed: number;
  trickLabel: string | null;
  jumpBoost: boolean;
  isRiding: boolean;
  rideName: string | null;
  ridePhase: string | null;
  rideSeatsOpen: number;
  rideCountdown: number;
  rideThirdPerson: boolean;
  rideCanExit: boolean;
  isFerrisRide: boolean;
  ferrisCabinNumber: number;
  ferrisCabinRiders: number;
  ferrisPosture: FerrisPosture;
  ferrisDoorOpen: boolean;
  ferrisExitRequested: boolean;
  ferrisAltitudeMeters: number;
  inKart: boolean;
  kartId: string | null;
  kartColorId: string | null;
  kartSpeedKmh: number;
  kartBoostFuel: number;
  kartBoosting: boolean;
  kartDrifting: boolean;
  kartWrongWay: boolean;
  isRaceMode: boolean;
  racePhase: 'lobby' | 'countdown' | 'playing' | 'results';
  raceLap: number;
  raceTotalLaps: number;
  racePosition: number;
  raceTotalRacers: number;
  raceElapsedMs: number;
  raceCurrentLapMs: number;
  raceBestLapMs: number | null;
  raceStandings: RacePlayerProgress[];
  pvpEnabled: boolean;
  activeChallengeId: string | null;
  currentZoneKind: 'safe' | 'open' | 'pvp';
  currentZoneLabel: string;
  playerX: number;
  playerZ: number;
  waypointLabel: string | null;
}

export interface ChaosEngineCallbacks {
  onMoveEmit: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    vx: number;
    vy: number;
    vz: number;
  }) => void;
  onShootEmit: (dir: { dx: number; dy: number; dz: number }, weapon: WeaponId) => void;
  onSwitchWeaponEmit: (weapon: WeaponId) => void;
  onReloadEmit: () => void;
  onPickupCrateEmit: (crateId: string) => void;
  onTrapHitEmit: (kind: 'bumper', dx: number, dz: number) => void;
  onDoorToggleEmit?: (doorId: string) => void;
  onParkInteractEmit?: (payload: Record<string, unknown>) => void;
  onCityInteractEmit?: (payload: Record<string, unknown>) => void;
  onRidesInteractEmit?: (payload: Record<string, unknown>) => void;
  onKartInteractEmit?: (payload: Record<string, unknown>) => void;
  onKartStateEmit?: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    roll: number;
    speed: number;
    vx: number;
    vz: number;
    steer: number;
    drifting: boolean;
    boosting: boolean;
    boostFuel: number;
    sampleIdx: number;
  }) => void;
  onOpenShop?: () => void;
  onOpenArmory?: () => void;
  onOpenArcade?: (gameId: ArcadeGameId) => void;
  onChallengeTargetHitEmit?: (targetIndex: number) => void;
  onHudUpdate: (hud: LocalHudSnapshot) => void;
}

interface PooledProjectile {
  active: boolean;
  id: string;
  weapon: WeaponId;
  ownerId: string;
  isLocalPractice: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  life: number;
  mesh: THREE.Group;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  mesh: THREE.Mesh;
}

interface RemoteInterpState {
  targetPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  targetYaw: number;
  currentYaw: number;
  alive: boolean;
  ragdollTime: number;
  ragdollVel: THREE.Vector3;
  visual: PlayerVisualRefs;
  color: string;
  name: string;
  health: number;
  maxHealth: number;
  stuckPlungers: number;
}

interface PracticeDummy {
  id: string;
  group: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  ampX: number;
  ampZ: number;
  speed: number;
  phase: number;
  downUntil: number;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qSeat = new THREE.Quaternion();
const _qLook = new THREE.Quaternion();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class ChaosEngine {
  private container: HTMLElement;
  private callbacks: ChaosEngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight!: THREE.DirectionalLight;

  private quality: GraphicsQuality = 'medium';
  private sensitivity = 1.0;

  private frameId = 0;
  private disposed = false;
  private lastFrameTime = performance.now();
  private elapsedTime = 0;

  private mode: 'menu' | 'multiplayer' | 'practice' | 'explore' = 'menu';
  private matchPhase: 'lobby' | 'countdown' | 'playing' | 'results' = 'lobby';
  private localPlayerId = '';
  private currentGameMode: GameMode = 'ffa';

  private playerPos = new THREE.Vector3(0, 0.2, 22);
  private playerVel = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private alive = true;
  private health = 100;
  private maxHealth = 100;
  private currentWeapon: WeaponId = 'banana';
  private unlockedWeapons: WeaponId[] = ['banana', 'water'];
  private ammo: Record<WeaponId, number> = {
    banana: WEAPONS.banana.maxAmmo,
    water: WEAPONS.water.maxAmmo,
    rocket: WEAPONS.rocket.maxAmmo,
    plunger: WEAPONS.plunger.maxAmmo,
    slipper: WEAPONS.slipper.maxAmmo,
    knife: WEAPONS.knife.maxAmmo,
    boxing: WEAPONS.boxing.maxAmmo,
  };
  private freeroamVisuals!: FreeRoamVisualRefs;
  private localPvpEnabled = false;
  private localActiveChallengeId: string | null = null;
  private activeChallengeRef: ActiveChallengeSnapshot | null = null;
  private waypointTarget: { x: number; z: number; label: string } | null = null;
  private lastFireAt = 0;
  private reloadEndAt = 0;
  private soakedUntil = 0;
  private stuckPlungers = 0;
  private trapCooldownUntil = 0;
  private hitstopUntil = 0;
  private cameraShake = 0;
  private practiceScore = 0;

  private keys: Record<string, boolean> = {};
  private joystick = { x: 0, y: 0 };
  private touchSprint = false;
  private touchShooting = false;
  private mouseDown = false;
  private pointerLocked = false;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private weaponMount = new THREE.Group();
  private viewModels: Partial<Record<WeaponId, THREE.Group>> = {};
  private weaponRecoil = 0;
  private walkBobTime = 0;

  // Modular Chaos City World Refs
  private waterTex!: THREE.CanvasTexture;
  private waterNormalTex!: THREE.CanvasTexture;
  private shadowTex!: THREE.CanvasTexture;
  private clouds!: THREE.Group;
  private exhaustFan!: THREE.Group;
  private doors: DoorVisual[] = [];
  private worldProps!: AnimatedWorldProps;
  private parkVisuals!: ParkVisualRefs;
  private parkState: ParkStateSnapshot = createInitialParkState();
  private localSeatId: string | null = null;
  private slidingActive = false;
  private slideProgress = 0;
  private sodaBoostUntil = 0;
  private lastPumpSent = 0;
  private lastPumpEmitAt = 0;
  private lastBallBounceSfxAt = 0;

  // Mini Shop, Arcade Room & Skateboard State
  private cityVisuals!: CityFeatures3DHandle;
  private cityState: CityFeaturesStateSnapshot = createInitialCityFeaturesState();
  private localCoins = 100;
  private localSkateboardId: string | null = null;
  private skateForwardVel = 0;
  private skateRoll = 0;
  private skateFlipTimer = 0;
  private skateFlipMode: 'kickflip' | 'shuvit' = 'kickflip';
  private grindingRailId: string | null = null;
  private lastGrindSfxAt = 0;
  private lastSkateEmitAt = 0;
  private trickLabel: string | null = null;
  private trickLabelUntil = 0;
  private jumpBoostUntil = 0;
  private overlayOpen = false;
  private wasGroundedPrev = true;
  private prevSkateSurfaceY = 0;

  // Extreme Amusement Park Rides (Mega Roller Coaster, Free Fall Tower, Extreme Water Rapids & Giant Ferris Wheel)
  private lightingRefs!: WorldLightingRefs;
  private ridesVisuals!: Rides3DHandle;
  private rapidsVisuals!: Rapids3DHandle;
  private ferrisVisuals!: Ferris3DHandle;
  private ridesState: RidesStateSnapshot = createInitialRidesState();
  private localRideSeat: {
    ride: 'coaster' | 'tower' | 'rapids' | 'ferris';
    seatIndex: number;
    cabinIndex?: number;
  } | null = null;
  private rideThirdPerson = false;
  private rideLookOffsetYaw = 0;
  private rideLookOffsetPitch = 0;
  private coasterSInterp = 0;
  private towerHeightInterp = TOWER_POS.minHeight;
  private ferrisThetaInterp = 0;
  private ferrisSwayInterp = 0;
  private ferrisDoorInterp = 0;
  private ferrisAutoDockCooldown = 0;
  private rapidsInterp = {
    x: RAPIDS_STATION.dockCenterX,
    y: RAPIDS_STATION.dockCenterY + 0.04,
    z: RAPIDS_STATION.dockCenterZ,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    vx: 0,
    vz: 0,
    inTunnel: false,
    inWaterfall: false,
    inWhirlpool: false,
    splashIntensity: 0,
    bumpIntensity: 0,
  };
  private localThirdPersonAvatar: PlayerVisualRefs | null = null;
  private lastLiftClickAt = 0;
  private lastWindSfxAt = 0;
  private lastScreamSfxAt = 0;
  private lastCoasterHazardId: string | null = null;
  private lastCoasterHitAt = 0;

  // Mega Go-Kart Racing Circuit & Karts
  private circuitVisuals!: KartCircuit3DHandle;
  private kartVisuals: KartVisualRefs[] = [];
  private raceState: RaceStateSnapshot = createInitialRaceState();
  private localKartId: string | null = null;
  private localKartBody: KartPhysicsBody = {
    x: 71,
    y: 0.08,
    z: -21,
    yaw: -Math.PI * 0.5,
    pitch: 0,
    roll: 0,
    vx: 0,
    vz: 0,
    speed: 0,
    steer: 0,
    drifting: false,
    boosting: false,
    boostFuel: 100,
    padBoostUntil: 0,
    lastSampleIdx: 0,
    wrongWay: false,
    hitWall: false,
    hitBoostPad: false,
    driftCharge: 0,
    onKerb: false,
    braking: false,
    accelPitch: 0,
  };
  private kartTouchInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
  private kartCamPos = new THREE.Vector3(78, 3.5, 10);
  private kartCamLook = new THREE.Vector3(78, 1.0, 0);
  private kartCamInitialized = false;
  private kartCamDistSmooth = 5.4;
  private kartCamHeightSmooth = 2.4;
  private kartLookOffsetYaw = 0;
  private kartVisualInterp: Array<{ x: number; y: number; z: number; yaw: number; pitch: number; roll: number; init: boolean }> = [];
  private lastKartEmitAt = 0;
  private lastKartBumpAt = 0;
  private lastKartBoostAt = 0;
  private wasBoostingPrev = false;
  private raceCountdownRemaining = 0;
  private prevReportedLap = 1;
  private prevReportedFinished = false;
  private localExploreLap = {
    active: false,
    lap: 1,
    nextCheckpoint: 0,
    passedInLap: 0,
    lapStartMs: 0,
    raceStartMs: 0,
    bestLapMs: null as number | null,
    prevS: 0,
  };

  private projectilePool: PooledProjectile[] = [];
  private particlePool: Particle[] = [];
  private stuckWallPlungers: THREE.Group[] = [];

  private remotePlayers = new Map<string, RemoteInterpState>();
  private practiceDummies: PracticeDummy[] = [];

  private lastMoveEmitAt = 0;
  private lastHudEmitAt = 0;
  private serverTimeOffsetMs = 0;

  constructor(container: HTMLElement, callbacks: ChaosEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      75,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      1100
    );
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.buildChaosCityWorld();
    this.buildViewModels();
    this.initPools();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastFrameTime = performance.now();
    this.tick();
  }

  private buildChaosCityWorld() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.shadowTex = createContactShadowTexture();

    const lightRefs = buildWorldLighting(this.scene, this.renderer, this.isSoftwareGl);
    this.lightingRefs = lightRefs;
    this.keyLight = lightRefs.keyLight;
    this.clouds = lightRefs.clouds;

    const terrainRefs = buildTerrain(this.scene, maxAniso);
    this.waterTex = terrainRefs.waterTex;
    this.waterNormalTex = terrainRefs.waterNormalTex;

    buildRoadNetwork(this.scene, maxAniso);
    const bldRefs = buildBuildingsAndDoors(this.scene, maxAniso);
    this.doors = bldRefs.doors;
    this.exhaustFan = bldRefs.exhaustFan;
    buildVegetation(this.scene, maxAniso);
    this.worldProps = buildPropsAndLandmarks(this.scene, maxAniso, this.shadowTex);
    this.parkVisuals = buildInteractivePark(this.scene, maxAniso);
    this.cityVisuals = buildCityFeatures3D(this.scene, maxAniso);
    this.ridesVisuals = buildRides3D(this.scene, maxAniso);
    this.rapidsVisuals = buildRapids3D(this.scene, maxAniso, this.isSoftwareGl);
    this.ferrisVisuals = buildFerrisWheel3D(this.scene, maxAniso);
    this.circuitVisuals = buildKartCircuit3D(this.scene, maxAniso);
    this.freeroamVisuals = buildFreeRoamVisuals(this.scene);
    this.kartVisuals = [];
    for (let i = 0; i < KART_MAX_COUNT; i++) {
      const preset = KART_COLOR_PRESETS[i % KART_COLOR_PRESETS.length];
      const kv = createGoKartModel(preset.body, preset.accent, this.shadowTex, i + 1);
      const initK = this.raceState.karts[i];
      if (initK) {
        kv.root.position.set(initK.x, initK.y, initK.z);
        kv.root.rotation.set(0, initK.yaw, 0);
      }
      this.scene.add(kv.root);
      this.kartVisuals.push(kv);
    }
    this.camera.add(this.ridesVisuals.windGroup);
    this.camera.add(this.rapidsVisuals.dropletGroup);
    this.localThirdPersonAvatar = createPlayerModel('You', '#FACC15', this.shadowTex);
    this.localThirdPersonAvatar.root.visible = false;
    this.scene.add(this.localThirdPersonAvatar.root);
  }

  private buildViewModels() {
    this.weaponMount.position.set(0.32, -0.28, -0.45);
    this.camera.add(this.weaponMount);

    const allIds: WeaponId[] = ['banana', 'water', 'rocket', 'plunger', 'slipper', 'knife', 'boxing'];
    for (const id of allIds) {
      const vm = createWeaponViewModel(id);
      vm.visible = id === this.currentWeapon;
      this.weaponMount.add(vm);
      this.viewModels[id] = vm;
    }
    this.weaponMount.visible = false;
  }

  private initPools() {
    const projectileTypes: WeaponId[] = ['banana', 'water', 'rocket', 'plunger'];
    for (let i = 0; i < 48; i++) {
      const w = projectileTypes[i % projectileTypes.length];
      const mesh = createProjectileMesh(w);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectilePool.push({
        active: false,
        id: '',
        weapon: w,
        ownerId: '',
        isLocalPractice: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        gravity: 9.5,
        life: 0,
        mesh,
      });
    }

    const pGeo = new THREE.DodecahedronGeometry(0.16, 0);
    for (let i = 0; i < 72; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        scale: 1,
        mesh,
      });
    }
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count: number, speed = 8) {
    const budget = this.quality === 'low' ? Math.ceil(count * 0.4) : this.quality === 'medium' ? Math.ceil(count * 0.75) : count;
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.active) continue;
      p.active = true;
      p.pos.set(x, y, z);
      p.vel.set((Math.random() - 0.5) * speed * 2, Math.random() * speed * 1.2 + 2, (Math.random() - 0.5) * speed * 2);
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.scale = 0.7 + Math.random() * 0.9;
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      p.mesh.position.copy(p.pos);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= budget) break;
    }
  }

  public spawnRemoteProjectile(data: {
    id: string;
    ownerId: string;
    weapon: WeaponId;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    gravity: number;
  }) {
    if (data.ownerId === this.localPlayerId) return;
    this.allocateProjectile(data, false);
    sound.playShoot(data.weapon);
  }

  private allocateProjectile(
    data: {
      id: string;
      ownerId: string;
      weapon: WeaponId;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      gravity: number;
    },
    isLocalPractice: boolean
  ) {
    let slot = this.projectilePool.find((p) => !p.active && p.weapon === data.weapon);
    if (!slot) slot = this.projectilePool.find((p) => !p.active);
    if (!slot) return;

    if (slot.weapon !== data.weapon) {
      this.scene.remove(slot.mesh);
      slot.mesh = createProjectileMesh(data.weapon);
      this.scene.add(slot.mesh);
      slot.weapon = data.weapon;
    }

    slot.active = true;
    slot.id = data.id;
    slot.ownerId = data.ownerId;
    slot.isLocalPractice = isLocalPractice;
    slot.pos.set(data.x, data.y, data.z);
    slot.vel.set(data.vx, data.vy, data.vz);
    slot.gravity = data.gravity;
    slot.life = 3.2;
    slot.mesh.position.copy(slot.pos);
    slot.mesh.visible = true;
  }

  public handleProjectileImpact(data: { id: string; weapon: WeaponId; x: number; y: number; z: number; hitPlayerId?: string | null }) {
    for (const p of this.projectilePool) {
      if (p.active && p.id === data.id) {
        p.active = false;
        p.mesh.visible = false;
        break;
      }
    }
    this.triggerImpactFX(data.weapon, data.x, data.y, data.z, Boolean(data.hitPlayerId));
  }

  private triggerImpactFX(weapon: WeaponId, x: number, y: number, z: number, hitPlayer: boolean) {
    sound.playImpact(weapon);
    if (weapon === 'rocket') {
      this.spawnParticles(x, y, z, 0xf97316, 18, 12);
      this.spawnParticles(x, y, z, 0xfacc15, 12, 10);
      const dist = Math.hypot(x - this.playerPos.x, y - this.playerPos.y, z - this.playerPos.z);
      if (dist < 14) {
        this.cameraShake = Math.max(this.cameraShake, (1 - dist / 14) * 0.45);
      }
    } else if (weapon === 'water') {
      this.spawnParticles(x, y, z, 0x38bdf8, 10, 7);
    } else if (weapon === 'banana') {
      this.spawnParticles(x, y, z, 0xfacc15, 8, 6);
    } else if (weapon === 'plunger') {
      this.spawnParticles(x, y, z, 0xef4444, 6, 5);
      if (!hitPlayer) {
        const stuck = createProjectileMesh('plunger');
        stuck.position.set(x, y, z);
        stuck.lookAt(this.camera.position);
        this.scene.add(stuck);
        this.stuckWallPlungers.push(stuck);
        if (this.stuckWallPlungers.length > 24) {
          const old = this.stuckWallPlungers.shift();
          if (old) this.scene.remove(old);
        }
      }
    }
  }

  public applyServerKnockback(data: { vx: number; vy: number; vz: number; weapon: WeaponId; damage: number }) {
    this.playerVel.x += data.vx;
    this.playerVel.y = Math.max(this.playerVel.y, data.vy);
    this.playerVel.z += data.vz;
    this.grounded = false;
    this.cameraShake = Math.max(this.cameraShake, Math.min(0.45, data.damage * 0.009));
    if (data.damage >= 35) {
      this.hitstopUntil = performance.now() + 45;
    }
  }

  public applyServerRespawn(x: number, y: number, z: number, yaw: number) {
    this.playerPos.set(x, Math.max(y, getTerrainHeightAt(x, z)), z);
    this.playerVel.set(0, 0, 0);
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.yaw = yaw;
    this.pitch = 0;
    this.alive = true;
    this.health = 100;
    this.stuckPlungers = 0;
    this.soakedUntil = 0;
    this.reloadEndAt = 0;
    this.localSeatId = null;
    this.slidingActive = false;
    this.sodaBoostUntil = 0;
    this.jumpBoostUntil = 0;
    this.localSkateboardId = null;
    this.skateForwardVel = 0;
    this.grindingRailId = null;
    this.localRideSeat = null;
    this.rideThirdPerson = false;
    this.rideLookOffsetYaw = 0;
    this.rideLookOffsetPitch = 0;
    this.localKartId = null;
    this.kartCamInitialized = false;
    this.kartLookOffsetYaw = 0;
    this.kartTouchInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
    sound.updateKartEngine(false, 0, false, false);
    sound.updateRapidsAudio(false, 0, false, false);
    sound.updateFerrisAudio(false, 0, 0, false);
    if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
    if (this.parkState.ball.holderId === this.localPlayerId) {
      this.parkState.ball.holderId = null;
    }
    for (const item of this.cityState.shopItems) {
      if (item.holderId === this.localPlayerId) item.holderId = null;
    }
    for (const b of this.cityState.skateboards) {
      if (b.riderId === this.localPlayerId) b.riderId = null;
    }
    for (const k of this.raceState.karts) {
      if (k.driverId === this.localPlayerId) {
        k.driverId = null;
        k.driverName = null;
      }
    }
    for (const w of WEAPON_ORDER) {
      this.ammo[w] = WEAPONS[w].maxAmmo;
    }
  }

  public setModeMenu() {
    this.mode = 'menu';
    this.matchPhase = 'lobby';
    this.localSeatId = null;
    this.slidingActive = false;
    this.localSkateboardId = null;
    this.localRideSeat = null;
    this.rideThirdPerson = false;
    this.localKartId = null;
    this.kartCamInitialized = false;
    this.kartTouchInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
    sound.updateKartEngine(false, 0, false, false);
    sound.updateRapidsAudio(false, 0, false, false);
    sound.updateFerrisAudio(false, 0, 0, false);
    this.overlayOpen = false;
    if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
    this.clearPracticeDummies();
    this.clearRemotePlayers();
    this.weaponMount.visible = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  public startExploreMode() {
    this.mode = 'explore';
    this.matchPhase = 'playing';
    this.currentGameMode = 'ffa';
    this.localPlayerId = 'local-explorer';
    this.weaponMount.visible = false;
    this.clearRemotePlayers();
    this.clearPracticeDummies();
    this.parkState = createInitialParkState();
    this.cityState = createInitialCityFeaturesState();
    this.ridesState = createInitialRidesState();
    this.raceState = createInitialRaceState(3);
    this.localExploreLap = {
      active: false,
      lap: 1,
      nextCheckpoint: 0,
      passedInLap: 0,
      lapStartMs: 0,
      raceStartMs: 0,
      bestLapMs: null,
      prevS: 0,
    };
    this.coasterSInterp = 0;
    this.towerHeightInterp = TOWER_POS.minHeight;
    this.ferrisThetaInterp = this.ridesState.ferris.theta;
    this.ferrisSwayInterp = 0;
    this.ferrisDoorInterp = 0;
    this.rapidsInterp.x = this.ridesState.rapids.raft.x;
    this.rapidsInterp.y = this.ridesState.rapids.raft.y;
    this.rapidsInterp.z = this.ridesState.rapids.raft.z;
    this.rapidsInterp.yaw = this.ridesState.rapids.raft.yaw;
    this.rapidsInterp.pitch = 0;
    this.rapidsInterp.roll = 0;
    this.localCoins = 100;
    this.localSeatId = null;
    this.localSkateboardId = null;
    this.localRideSeat = null;
    this.rideThirdPerson = false;
    this.slidingActive = false;
    this.overlayOpen = false;
    for (const d of this.doors) {
      d.isOpen = false;
      d.openProgress = 0;
    }
    this.applyServerRespawn(0, 0.3, 21, 0);
  }

  public startPracticeMode() {
    this.mode = 'practice';
    this.matchPhase = 'playing';
    this.localPlayerId = 'local-practice';
    this.currentGameMode = 'ffa';
    this.unlockedWeapons = ['banana', 'water', 'rocket', 'plunger'];
    this.currentWeapon = 'banana';
    this.selectViewModel('banana');
    this.weaponMount.visible = true;
    this.parkState = createInitialParkState();
    this.cityState = createInitialCityFeaturesState();
    this.ridesState = createInitialRidesState();
    this.raceState = createInitialRaceState(3);
    this.localExploreLap = {
      active: false,
      lap: 1,
      nextCheckpoint: 0,
      passedInLap: 0,
      lapStartMs: 0,
      raceStartMs: 0,
      bestLapMs: null,
      prevS: 0,
    };
    this.coasterSInterp = 0;
    this.towerHeightInterp = TOWER_POS.minHeight;
    this.ferrisThetaInterp = this.ridesState.ferris.theta;
    this.ferrisSwayInterp = 0;
    this.ferrisDoorInterp = 0;
    this.rapidsInterp.x = this.ridesState.rapids.raft.x;
    this.rapidsInterp.y = this.ridesState.rapids.raft.y;
    this.rapidsInterp.z = this.ridesState.rapids.raft.z;
    this.rapidsInterp.yaw = this.ridesState.rapids.raft.yaw;
    this.rapidsInterp.pitch = 0;
    this.rapidsInterp.roll = 0;
    this.localCoins = 100;
    this.localSeatId = null;
    this.localSkateboardId = null;
    this.localRideSeat = null;
    this.rideThirdPerson = false;
    this.slidingActive = false;
    this.overlayOpen = false;
    this.applyServerRespawn(0, 0.3, 22, 0);
    this.practiceScore = 0;
    this.clearRemotePlayers();
    this.spawnPracticeDummies();
  }

  private clearPracticeDummies() {
    for (const d of this.practiceDummies) {
      this.scene.remove(d.group);
    }
    this.practiceDummies = [];
  }

  private spawnPracticeDummies() {
    this.clearPracticeDummies();
    const spots = [
      { x: 0, y: 0, z: -22, ax: 3, az: 0, sp: 1.3 },
      { x: -24, y: 0, z: 0, ax: 0, az: 3, sp: 1.2 },
      { x: 24, y: 0, z: 0, ax: 0, az: 3, sp: 1.4 },
      { x: -45, y: 4.65, z: -14, ax: 2.5, az: 0, sp: 1.1 },
      { x: 29, y: 4.85, z: -13, ax: 2.5, az: 0, sp: 1.1 },
      { x: 29, y: 4.85, z: 13, ax: 2.5, az: 0, sp: 1.2 },
      { x: -12, y: 5.65, z: 38, ax: 3, az: 0, sp: 1.3 },
      { x: 13, y: 0.3, z: -35, ax: 4, az: 0, sp: 1.5 },
    ];
    spots.forEach((s, idx) => {
      const group = createTargetDummy();
      group.position.set(s.x, s.y, s.z);
      this.scene.add(group);
      this.practiceDummies.push({
        id: `dummy-${idx}`,
        group,
        baseX: s.x,
        baseY: s.y,
        baseZ: s.z,
        ampX: s.ax,
        ampZ: s.az,
        speed: s.sp,
        phase: idx * 0.9,
        downUntil: 0,
      });
    });
  }

  private clearRemotePlayers() {
    for (const r of this.remotePlayers.values()) {
      this.scene.remove(r.visual.root);
    }
    this.remotePlayers.clear();
  }

  public reconcileServerPosition(x: number, y: number, z: number, yaw?: number) {
    this.playerPos.set(x, y, z);
    this.playerVel.set(0, Math.max(0, this.playerVel.y), 0);
    if (typeof yaw === 'number' && Number.isFinite(yaw)) {
      this.yaw = yaw;
    }
  }

  public setWaypoint(x: number, z: number, label: string) {
    this.waypointTarget = { x, z, label };
    this.showTrickBanner(`Waypoint Set: ${label}`);
  }

  public clearWaypoint() {
    this.waypointTarget = null;
  }

  public syncMultiplayerState(
    localId: string,
    phase: 'lobby' | 'countdown' | 'playing' | 'results',
    gameMode: GameMode,
    players: PlayerSnapshot[],
    serverTime: number,
    doorsState?: Record<string, boolean>,
    parkState?: ParkStateSnapshot,
    cityState?: CityFeaturesStateSnapshot,
    ridesState?: RidesStateSnapshot,
    raceState?: RaceStateSnapshot,
    countdownRemaining = 0,
    challenges: ActiveChallengeSnapshot[] = []
  ) {
    this.mode = 'multiplayer';
    this.matchPhase = phase;
    this.localPlayerId = localId;
    this.currentGameMode = gameMode;
    this.raceCountdownRemaining = countdownRemaining;
    this.serverTimeOffsetMs = serverTime - Date.now();
    this.activeChallengeRef = challenges.find((c) => c.playerIds.includes(localId)) ?? null;
    this.weaponMount.visible =
      gameMode !== 'race' && !this.localKartId && (phase === 'playing' || phase === 'countdown');
    this.clearPracticeDummies();

    if (doorsState) {
      for (const d of this.doors) {
        d.isOpen = Boolean(doorsState[d.def.id]);
      }
    }

    if (parkState) {
      this.parkState = {
        ...parkState,
        seats: { ...parkState.seats },
        swingAngles: [...parkState.swingAngles] as [number, number],
        swingVels: [...parkState.swingVels] as [number, number],
        ball: { ...parkState.ball },
        bins: parkState.bins.map((b) => ({ ...b })),
      };
      let foundSeat: string | null = null;
      for (const [sid, pid] of Object.entries(this.parkState.seats)) {
        if (pid === localId) {
          foundSeat = sid;
          break;
        }
      }
      this.localSeatId = foundSeat;
    }

    if (cityState) {
      const localPrevBoard = this.localSkateboardId
        ? this.cityState.skateboards.find((b) => b.id === this.localSkateboardId)
        : undefined;
      this.cityState = {
        shopItems: cityState.shopItems.map((i) => ({ ...i })),
        arcade: cloneArcadeState(cityState.arcade),
        skateboards: cityState.skateboards.map((b) => {
          if (b.riderId === localId && localPrevBoard) {
            return {
              ...b,
              x: localPrevBoard.x,
              y: localPrevBoard.y,
              z: localPrevBoard.z,
              yaw: localPrevBoard.yaw,
              trickPitch: localPrevBoard.trickPitch,
              trickRoll: localPrevBoard.trickRoll,
            };
          }
          return { ...b };
        }),
      };
      const mounted = this.cityState.skateboards.find((b) => b.riderId === localId);
      this.localSkateboardId = mounted ? mounted.id : null;
    }

    if (ridesState) {
      const prevRapids = this.ridesState.rapids;
      const prevFerris = this.ridesState.ferris;
      this.ridesState = {
        coaster: {
          ...ridesState.coaster,
          seats: { ...ridesState.coaster.seats },
        },
        tower: {
          ...ridesState.tower,
          seats: { ...ridesState.tower.seats },
        },
        rapids: ridesState.rapids
          ? {
              simTime: ridesState.rapids.simTime,
              raft: {
                ...ridesState.rapids.raft,
                seats: { ...ridesState.rapids.raft.seats },
              },
            }
          : prevRapids,
        ferris: ridesState.ferris
          ? {
              ...ridesState.ferris,
              occupants: Object.fromEntries(
                Object.entries(ridesState.ferris.occupants || {}).map(([k, v]) => [k, { ...v }])
              ),
            }
          : prevFerris,
      };
      let foundRide: {
        ride: 'coaster' | 'tower' | 'rapids' | 'ferris';
        seatIndex: number;
        cabinIndex?: number;
      } | null = null;
      for (const [sid, pid] of Object.entries(this.ridesState.coaster.seats)) {
        if (pid === localId) {
          foundRide = { ride: 'coaster', seatIndex: Number(sid.split('-')[1]) || 0 };
          break;
        }
      }
      if (!foundRide) {
        for (const [sid, pid] of Object.entries(this.ridesState.tower.seats)) {
          if (pid === localId) {
            foundRide = { ride: 'tower', seatIndex: Number(sid.split('-')[1]) || 0 };
            break;
          }
        }
      }
      if (!foundRide) {
        for (const [sid, pid] of Object.entries(this.ridesState.rapids.raft.seats)) {
          if (pid === localId) {
            foundRide = { ride: 'rapids', seatIndex: Number(sid.split('-')[1]) || 0 };
            break;
          }
        }
      }
      if (!foundRide && this.ridesState.ferris?.occupants) {
        const fOcc = this.ridesState.ferris.occupants[localId];
        if (fOcc) {
          foundRide = { ride: 'ferris', seatIndex: fOcc.slotIndex, cabinIndex: fOcc.cabinIndex };
        }
      }
      if (!foundRide && this.localRideSeat) {
        this.rideThirdPerson = false;
      }
      this.localRideSeat = foundRide;
    }

    if (raceState) {
      const prevKartId = this.localKartId;
      const driven = raceState.karts.find((k) => k.driverId === localId) ?? null;
      const nextKartId = driven ? driven.id : null;

      this.raceState = {
        ...raceState,
        karts: raceState.karts.map((k) => {
          if (nextKartId && k.id === nextKartId && prevKartId === nextKartId && phase === 'playing') {
            return {
              ...k,
              x: this.localKartBody.x,
              y: this.localKartBody.y,
              z: this.localKartBody.z,
              yaw: this.localKartBody.yaw,
              pitch: this.localKartBody.pitch,
              roll: this.localKartBody.roll,
              speed: this.localKartBody.speed,
              vx: this.localKartBody.vx,
              vz: this.localKartBody.vz,
              steer: this.localKartBody.steer,
              drifting: this.localKartBody.drifting,
              boosting: this.localKartBody.boosting,
              boostFuel: this.localKartBody.boostFuel,
            };
          }
          return { ...k };
        }),
        standings: raceState.standings.map((s) => ({ ...s, lapTimesMs: [...s.lapTimesMs] })),
      };

      if (driven && (prevKartId !== nextKartId || phase === 'countdown')) {
        const q = queryTrackSurface(driven.x, driven.y, driven.z);
        this.localKartBody = {
          x: driven.x,
          y: driven.y,
          z: driven.z,
          yaw: driven.yaw,
          pitch: driven.pitch,
          roll: driven.roll,
          vx: driven.vx,
          vz: driven.vz,
          speed: driven.speed,
          steer: driven.steer,
          drifting: driven.drifting,
          boosting: driven.boosting,
          boostFuel: driven.boostFuel,
          padBoostUntil: 0,
          lastSampleIdx: q.sample.idx,
          wrongWay: false,
          hitWall: false,
          hitBoostPad: false,
          driftCharge: 0,
          onKerb: false,
          braking: false,
          accelPitch: 0,
        };
        if (prevKartId !== nextKartId) {
          this.kartCamInitialized = false;
          this.kartCamDistSmooth = 5.4;
          this.kartCamHeightSmooth = 2.4;
          this.kartLookOffsetYaw = 0;
        }
        if (phase === 'countdown') {
          this.prevReportedLap = 1;
          this.prevReportedFinished = false;
        }
      }
      this.localKartId = nextKartId;

      const myProg = raceState.standings.find((s) => s.playerId === localId);
      if (myProg) {
        if (myProg.lap > this.prevReportedLap && !myProg.finished) {
          this.prevReportedLap = myProg.lap;
          const isFinal = myProg.lap === raceState.totalLaps;
          sound.playKartLap(isFinal);
          this.showTrickBanner(isFinal ? 'FINAL LAP!' : `LAP ${myProg.lap} / ${raceState.totalLaps}`);
        }
        if (myProg.finished && !this.prevReportedFinished) {
          this.prevReportedFinished = true;
          sound.playRaceFinish();
          this.showTrickBanner(`FINISH! P${myProg.rank}`);
        }
      }
    }

    const activeIds = new Set<string>();
    for (const p of players) {
      if (p.id === localId) {
        const wasAlive = this.alive;
        this.alive = p.alive;
        this.health = p.health;
        this.maxHealth = p.maxHealth;
        this.localCoins = p.coins ?? this.localCoins;
        this.localPvpEnabled = Boolean(p.pvpEnabled);
        this.localActiveChallengeId = p.activeChallengeId ?? null;
        this.unlockedWeapons = p.unlockedWeapons;
        this.stuckPlungers = p.stuckPlungers;
        this.soakedUntil = p.soakedUntil;
        if (!p.unlockedWeapons.includes(this.currentWeapon)) {
          this.currentWeapon = p.weapon;
          this.selectViewModel(this.currentWeapon);
        }
        if (this.reloadEndAt === 0) {
          this.ammo[this.currentWeapon] = p.ammo[this.currentWeapon] ?? this.ammo[this.currentWeapon];
        }
        if ((phase === 'countdown' && !this.localKartId) || (!wasAlive && p.alive)) {
          this.playerPos.set(p.x, Math.max(p.y, getTerrainHeightAt(p.x, p.z)), p.z);
          this.playerVel.set(0, 0, 0);
          this.grounded = false;
          this.coyoteTimer = 0;
          this.yaw = p.yaw;
        }
        continue;
      }

      activeIds.add(p.id);
      const displayColor = gameMode === 'team' ? (p.team === 0 ? '#FB7185' : '#38BDF8') : p.color;
      let remote = this.remotePlayers.get(p.id);
      if (!remote) {
        const visual = createPlayerModel(p.name, displayColor, this.shadowTex);
        visual.root.position.set(p.x, p.y, p.z);
        this.scene.add(visual.root);
        remote = {
          targetPos: new THREE.Vector3(p.x, p.y, p.z),
          currentPos: new THREE.Vector3(p.x, p.y, p.z),
          targetYaw: p.yaw,
          currentYaw: p.yaw,
          alive: p.alive,
          ragdollTime: 0,
          ragdollVel: new THREE.Vector3(),
          visual,
          color: displayColor,
          name: p.name,
          health: p.health,
          maxHealth: p.maxHealth,
          stuckPlungers: p.stuckPlungers,
        };
        this.remotePlayers.set(p.id, remote);
      }

      remote.targetPos.set(p.x, p.y, p.z);
      remote.targetYaw = p.yaw;
      if (remote.alive && !p.alive) {
        remote.ragdollTime = 2.6;
        remote.ragdollVel.set((Math.random() - 0.5) * 10, 7, (Math.random() - 0.5) * 10);
        this.spawnParticles(p.x, p.y + 1, p.z, 0xfacc15, 14, 9);
      } else if (!remote.alive && p.alive) {
        remote.ragdollTime = 0;
        remote.visual.bodyGroup.rotation.set(0, 0, 0);
        remote.visual.bodyGroup.position.set(0, 0, 0);
        remote.currentPos.set(p.x, p.y, p.z);
        remote.currentYaw = p.yaw;
        remote.visual.root.position.copy(remote.currentPos);
      }
      remote.alive = p.alive;
      remote.health = p.health;
      remote.maxHealth = p.maxHealth;

      updateNameplateSprite(remote.visual.nameplate, p.name, displayColor, p.health / Math.max(1, p.maxHealth));
      if (p.emote && Date.now() < p.emote.until) {
        const emDef = QUICK_EMOTES.find((e) => e.id === p.emote!.id);
        remote.visual.setEmote(emDef?.badge ?? null, emDef?.color ?? '#FACC15');
      } else {
        remote.visual.setEmote(null);
      }

      if (remote.stuckPlungers !== p.stuckPlungers) {
        remote.stuckPlungers = p.stuckPlungers;
        while (remote.visual.plungerHolder.children.length > 0) {
          remote.visual.plungerHolder.remove(remote.visual.plungerHolder.children[0]);
        }
        for (let k = 0; k < p.stuckPlungers; k++) {
          const pl = createProjectileMesh('plunger');
          pl.scale.setScalar(0.85);
          pl.position.set(Math.cos(k * 2.1) * 0.35, (k % 3) * 0.25 - 0.2, Math.sin(k * 2.1) * 0.35);
          pl.lookAt(0, pl.position.y, 0);
          remote.visual.plungerHolder.add(pl);
        }
      }
    }

    for (const [id, r] of this.remotePlayers.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(r.visual.root);
        this.remotePlayers.delete(id);
      }
    }
  }

  public setQuality(q: GraphicsQuality) {
    this.quality = q;
    this.lightingRefs?.applyQuality(q, this.isSoftwareGl);
    if (this.isSoftwareGl) return;
    if (q === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
    }
  }

  public setTimeOfDay(mode: TimeOfDayMode) {
    this.lightingRefs?.setTimeOfDay(mode);
  }

  public setSensitivity(sens: number) {
    this.sensitivity = sens;
  }

  public setJoystick(x: number, y: number) {
    this.joystick.x = x;
    this.joystick.y = y;
  }

  public addLookDelta(dx: number, dy: number) {
    const scale = 0.0042 * this.sensitivity;
    if (this.localRideSeat) {
      if (this.localRideSeat.ride === 'ferris') {
        this.rideLookOffsetYaw -= dx * scale;
        this.rideLookOffsetPitch = THREE.MathUtils.clamp(this.rideLookOffsetPitch - dy * scale, -1.22, 1.25);
      } else {
        this.rideLookOffsetYaw = THREE.MathUtils.clamp(this.rideLookOffsetYaw - dx * scale, -1.35, 1.35);
        this.rideLookOffsetPitch = THREE.MathUtils.clamp(this.rideLookOffsetPitch - dy * scale, -0.95, 0.95);
      }
      return;
    }
    if (this.localKartId) {
      this.kartLookOffsetYaw = THREE.MathUtils.clamp(this.kartLookOffsetYaw - dx * scale, -1.5, 1.5);
      return;
    }
    this.yaw -= dx * scale;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * scale, -1.42, 1.42);
  }

  public setKartTouchInput(
    patch: Partial<{ steer: number; throttle: number; brake: number; handbrake: boolean; boost: boolean }>
  ) {
    this.kartTouchInput = { ...this.kartTouchInput, ...patch };
  }

  public enterKart(kartId: string) {
    const kart = this.raceState.karts.find((k) => k.id === kartId);
    if (!kart) return;
    if (kart.driverId && kart.driverId !== this.localPlayerId) return;
    if (this.localSkateboardId) this.dismountSkateboard();
    if (this.localSeatId) this.exitSeat(false);

    this.localKartId = kart.id;
    kart.driverId = this.localPlayerId;
    kart.driverName = 'You';
    const q = queryTrackSurface(kart.x, kart.y, kart.z);
    this.localKartBody = {
      x: kart.x,
      y: kart.y,
      z: kart.z,
      yaw: kart.yaw,
      pitch: kart.pitch,
      roll: kart.roll,
      vx: kart.vx,
      vz: kart.vz,
      speed: kart.speed,
      steer: kart.steer,
      drifting: kart.drifting,
      boosting: kart.boosting,
      boostFuel: kart.boostFuel,
      padBoostUntil: 0,
      lastSampleIdx: q.sample.idx,
      wrongWay: false,
      hitWall: false,
      hitBoostPad: false,
      driftCharge: 0,
      onKerb: false,
      braking: false,
      accelPitch: 0,
    };
    this.kartCamInitialized = false;
    this.kartCamDistSmooth = 5.4;
    this.kartCamHeightSmooth = 2.4;
    this.kartLookOffsetYaw = 0;
    this.kartTouchInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
    this.weaponMount.visible = false;

    if (this.mode !== 'multiplayer') {
      const now = Date.now();
      this.localExploreLap = {
        active: true,
        lap: 1,
        nextCheckpoint: 0,
        passedInLap: 0,
        lapStartMs: now,
        raceStartMs: now,
        bestLapMs: this.localExploreLap.bestLapMs,
        prevS: q.sample.s,
      };
    }

    sound.playKartEnter();
    this.showTrickBanner('Go-Kart Ready!');
    if (this.mode === 'multiplayer') {
      this.callbacks.onKartInteractEmit?.({ kind: 'enter', kartId: kart.id });
    }
  }

  public exitKart() {
    if (!this.localKartId) return;
    if (this.mode === 'multiplayer' && this.currentGameMode === 'race') return;

    const kart = this.raceState.karts.find((k) => k.id === this.localKartId);
    if (kart) {
      kart.driverId = null;
      kart.driverName = null;
      kart.speed = 0;
      kart.vx = 0;
      kart.vz = 0;
      kart.drifting = false;
      kart.boosting = false;
      const sideX = Math.cos(kart.yaw);
      const sideZ = -Math.sin(kart.yaw);
      const worldTimeSec = (Date.now() + this.serverTimeOffsetMs) / 1000;
      const resolved = resolveStaticOverlap(
        kart.x - sideX * 1.9,
        kart.y,
        kart.z - sideZ * 1.9,
        worldTimeSec,
        this.buildDoorClosedMask(),
        true
      );
      this.playerPos.set(resolved.x, resolved.y, resolved.z);
    }

    this.localKartId = null;
    this.kartCamInitialized = false;
    this.kartCamDistSmooth = 5.4;
    this.kartCamHeightSmooth = 2.4;
    this.kartLookOffsetYaw = 0;
    this.kartTouchInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
    this.playerVel.set(0, 0, 0);
    this.grounded = true;
    sound.updateKartEngine(false, 0, false, false);
    sound.playSit();

    if (this.mode === 'multiplayer') {
      this.callbacks.onKartInteractEmit?.({ kind: 'exit' });
    }
  }

  public triggerJump() {
    this.jumpBufferTimer = 0.14;
  }

  public setTouchSprint(s: boolean) {
    this.touchSprint = s;
  }

  public setTouchShooting(s: boolean) {
    this.touchShooting = s;
  }

  public setOverlayOpen(open: boolean) {
    this.overlayOpen = open;
    if (open) {
      this.keys = {};
      this.mouseDown = false;
      this.touchShooting = false;
      this.draggingLook = false;
      this.kartTouchInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
      if (document.pointerLockElement === this.renderer.domElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
    }
  }

  public getCityState(): CityFeaturesStateSnapshot {
    return this.cityState;
  }

  public getLocalHeldItem() {
    return this.cityState.shopItems.find((i) => i.holderId === this.localPlayerId) ?? null;
  }

  public purchaseShopItem(catalogId: string): { ok: boolean; msg: string } {
    const cat = SHOP_CATALOG.find((c) => c.id === catalogId);
    if (!cat) return { ok: false, msg: 'Unknown item.' };
    if (this.localCoins < cat.price) {
      return { ok: false, msg: `Need ${cat.price} Chaos Coins!` };
    }
    if (this.mode === 'multiplayer') {
      this.callbacks.onCityInteractEmit?.({ kind: 'shop_buy', catalogId });
      return { ok: true, msg: `Purchased ${cat.name}!` };
    }
    this.localCoins -= cat.price;
    if (cat.heal > 0) {
      this.health = Math.min(this.maxHealth, this.health + cat.heal);
    }
    if (cat.speedSec > 0) {
      this.sodaBoostUntil = Date.now() + cat.speedSec * 1000;
    }
    if (cat.jumpBoostSec > 0) {
      this.jumpBoostUntil = Date.now() + cat.jumpBoostSec * 1000;
    }
    const held = this.getLocalHeldItem();
    if (held && held.catalogId === cat.id) {
      held.purchasedBy = this.localPlayerId;
      if (cat.category !== 'funny') {
        held.holderId = null;
        held.purchasedBy = null;
        held.x = held.homeX;
        held.y = held.homeY;
        held.z = held.homeZ;
      }
    } else if (cat.category === 'funny' && !held) {
      const avail = this.cityState.shopItems.find((i) => i.catalogId === cat.id && !i.holderId);
      if (avail) {
        avail.holderId = this.localPlayerId;
        avail.purchasedBy = this.localPlayerId;
      }
    }
    this.handleCitySfx({
      kind: 'cash',
      catalogId: cat.id,
      x: MINI_SHOP_POS.registerX,
      y: MINI_SHOP_POS.registerY,
      z: MINI_SHOP_POS.registerZ,
      playerId: this.localPlayerId,
    });
    return { ok: true, msg: `Purchased ${cat.name}!` };
  }

  public useHeldItem() {
    const held = this.getLocalHeldItem();
    if (!held) return;
    const cat = getShopItemCatalog(held.catalogId);
    if (!cat) return;

    if (this.mode === 'multiplayer') {
      this.callbacks.onCityInteractEmit?.({ kind: 'item_use' });
      return;
    }

    if (cat.category === 'funny') {
      this.handleCitySfx({
        kind: 'squeak',
        x: this.playerPos.x - Math.sin(this.yaw) * 0.8,
        y: this.playerPos.y + 1.3,
        z: this.playerPos.z - Math.cos(this.yaw) * 0.8,
        playerId: this.localPlayerId,
      });
    } else {
      if (held.purchasedBy !== this.localPlayerId) {
        if (this.localCoins < cat.price) {
          this.showTrickBanner(`Need ${cat.price} Coins!`);
          return;
        }
        this.localCoins -= cat.price;
        sound.playCashRegister();
      }
      if (cat.heal > 0) this.health = Math.min(this.maxHealth, this.health + cat.heal);
      if (cat.speedSec > 0) this.sodaBoostUntil = Date.now() + cat.speedSec * 1000;
      if (cat.jumpBoostSec > 0) this.jumpBoostUntil = Date.now() + cat.jumpBoostSec * 1000;
      held.holderId = null;
      held.purchasedBy = null;
      held.x = held.homeX;
      held.y = held.homeY;
      held.z = held.homeZ;
      held.vx = 0;
      held.vy = 0;
      held.vz = 0;
      sound.playVending();
      this.showTrickBanner(`${cat.name} Used!`);
    }
  }

  public dropHeldItem(power = 5.5) {
    const held = this.getLocalHeldItem();
    if (!held) return;
    _v1.set(0, 0, -1).applyEuler(_euler.set(this.pitch, this.yaw, 0, 'YXZ')).normalize();
    const cat = getShopItemCatalog(held.catalogId);
    if (this.mode === 'multiplayer') {
      this.callbacks.onCityInteractEmit?.({
        kind: 'item_drop',
        dx: _v1.x,
        dy: _v1.y,
        dz: _v1.z,
        power,
      });
      return;
    }
    held.holderId = null;
    held.x = this.playerPos.x + _v1.x * 0.7;
    held.y = this.playerPos.y + 1.25;
    held.z = this.playerPos.z + _v1.z * 0.7;
    held.vx = _v1.x * power;
    held.vy = _v1.y * power + 2.0;
    held.vz = _v1.z * power;
    if (cat?.category === 'funny') {
      this.handleCitySfx({ kind: 'squeak', x: held.x, y: held.y, z: held.z, playerId: this.localPlayerId });
    }
  }

  public submitLocalArcadeScore(gameId: ArcadeGameId, score: number) {
    if (this.mode === 'multiplayer') {
      this.callbacks.onCityInteractEmit?.({ kind: 'arcade_score', gameId, score });
      return;
    }
    const isRecord = recordArcadeLeaderboardScore(this.cityState.arcade, gameId, this.localPlayerId, 'You', score);
    if (isRecord) {
      this.localCoins += 15;
      sound.playArcadeGoal();
    } else if (score > 0) {
      this.localCoins += 5;
      sound.playArcadeCoin();
    }
  }

  private showTrickBanner(text: string) {
    this.trickLabel = text;
    this.trickLabelUntil = performance.now() + 1800;
  }

  public triggerSkateTrick() {
    if (!this.localSkateboardId) return;
    if (this.skateFlipTimer > 0) return;

    const airborne = !this.grounded && !this.grindingRailId;
    this.skateFlipMode = this.skateFlipMode === 'kickflip' ? 'shuvit' : 'kickflip';
    this.skateFlipTimer = 0.42;

    if (!airborne) {
      this.playerVel.y = Math.max(this.playerVel.y, 7.6);
      this.grounded = false;
      this.grindingRailId = null;
    }

    const label = this.skateFlipMode === 'kickflip' ? 'Kickflip! +5 Coins' : '360 Pop Shuvit! +5 Coins';
    this.showTrickBanner(label);
    sound.playSkateOllie();
    this.spawnParticles(this.playerPos.x, this.playerPos.y + 0.25, this.playerPos.z, 0xfacc15, 8, 5);

    if (this.mode === 'multiplayer') {
      this.callbacks.onCityInteractEmit?.({ kind: 'skate_trick', trickType: this.skateFlipMode });
    } else {
      this.localCoins += 5;
    }
  }

  public dismountSkateboard() {
    if (!this.localSkateboardId) return;
    const board = this.cityState.skateboards.find((b) => b.id === this.localSkateboardId);
    if (board) {
      board.riderId = null;
      board.vx = this.playerVel.x * 0.7;
      board.vz = this.playerVel.z * 0.7;
      board.trickPitch = 0;
      board.trickRoll = 0;
    }
    this.localSkateboardId = null;
    this.grindingRailId = null;
    this.skateFlipTimer = 0;
    sound.playSkateLand();
    if (this.mode === 'multiplayer') {
      this.callbacks.onCityInteractEmit?.({ kind: 'skate_dismount' });
    }
  }

  public handleCitySfx(data: { kind: string; catalogId?: string; x?: number; y?: number; z?: number; playerId?: string }) {
    const x = data.x ?? this.playerPos.x;
    const y = data.y ?? this.playerPos.y + 1;
    const z = data.z ?? this.playerPos.z;

    if (data.kind === 'cash') {
      sound.playCashRegister();
      this.spawnParticles(x, y + 0.3, z, 0xfacc15, 12, 5);
    } else if (data.kind === 'shop_consume') {
      sound.playVending();
      if (data.playerId === this.localPlayerId && data.catalogId) {
        const cat = getShopItemCatalog(data.catalogId);
        if (cat) {
          if (cat.speedSec > 0) this.sodaBoostUntil = Date.now() + cat.speedSec * 1000;
          if (cat.jumpBoostSec > 0) this.jumpBoostUntil = Date.now() + cat.jumpBoostSec * 1000;
          this.showTrickBanner(`${cat.name} Boost!`);
        }
      }
    } else if (data.kind === 'squeak') {
      sound.playItemSqueak();
      this.spawnParticles(x, y, z, 0xa855f7, 10, 6);
      this.spawnParticles(x, y, z, 0xfacc15, 8, 6);
    } else if (data.kind === 'ollie' || data.kind === 'kickflip' || data.kind === 'shuvit') {
      sound.playSkateOllie();
      this.spawnParticles(x, y + 0.2, z, 0xfacc15, 6, 4);
    } else if (data.kind === 'grind' || data.kind === 'rail-grind') {
      sound.playSkateGrind();
      this.spawnParticles(x, y + 0.1, z, 0xf97316, 6, 5);
    } else if (data.kind === 'coin') {
      sound.playArcadeCoin();
    } else if (data.kind === 'goal') {
      sound.playArcadeGoal();
      this.spawnParticles(47.7, 1.3, 13.4, 0x38bdf8, 12, 6);
    } else if (data.kind === 'swish') {
      sound.playSwish();
      this.spawnParticles(41.7, 1.8, 11.6, 0xf97316, 10, 5);
    } else if (data.kind === 'mole_hit') {
      sound.playMoleWhack(false);
    } else if (data.kind === 'mole_gold') {
      sound.playMoleWhack(true);
      this.spawnParticles(41.7, 1.2, 15.0, 0xfacc15, 10, 5);
    } else if (data.kind === 'mole_bomb') {
      sound.playMoleBomb();
      this.spawnParticles(41.7, 1.2, 15.0, 0xef4444, 10, 5);
    } else if (data.kind === 'buzzer') {
      sound.playArcadeBuzzer();
    }
  }

  public handleParkSfx(data: { kind: string; x?: number; y?: number; z?: number; playerId?: string }) {
    const x = data.x ?? 0;
    const y = data.y ?? 1;
    const z = data.z ?? 0;
    if (data.kind === 'swish') {
      sound.playSwish();
      this.spawnParticles(PARK_HOOP.rimX, PARK_HOOP.rimY, PARK_HOOP.rimZ, 0xfacc15, 16, 7);
    } else if (data.kind === 'bounce') {
      const now = performance.now();
      if (now - this.lastBallBounceSfxAt > 90) {
        this.lastBallBounceSfxAt = now;
        sound.playBounce(1);
      }
    } else if (data.kind === 'splash') {
      sound.playSplash();
      this.spawnParticles(0, 2.2, 0, 0x38bdf8, 22, 9);
    } else if (data.kind === 'vending') {
      sound.playVending();
      this.spawnParticles(PARK_VENDING.x, 1.0, PARK_VENDING.z + 0.6, 0xfacc15, 10, 5);
      if (data.playerId === this.localPlayerId) {
        this.sodaBoostUntil = Date.now() + 6000;
      }
    } else if (data.kind === 'bin') {
      sound.playBinClatter();
      this.spawnParticles(x, y + 0.4, z, 0x10b981, 6, 4);
    } else if (data.kind === 'slide') {
      sound.playSlideWhoosh();
    }
  }

  public toggleRideCamera() {
    if (!this.localRideSeat) return;
    this.rideThirdPerson = !this.rideThirdPerson;
    this.showTrickBanner(this.rideThirdPerson ? '3rd Person View' : '1st Person View');
  }

  public toggleFerrisPosture() {
    if (this.localRideSeat?.ride !== 'ferris') return;
    const occ = this.ridesState.ferris.occupants[this.localPlayerId];
    if (!occ) return;
    occ.posture = occ.posture === 'sit' ? 'stand' : 'sit';
    sound.playSit();
    this.showTrickBanner(occ.posture === 'sit' ? 'Seated in Cabin' : 'Standing at Panoramic Rail');
    if (this.mode === 'multiplayer') {
      this.callbacks.onRidesInteractEmit?.({ kind: 'ferris_posture' });
    }
  }

  public requestFerrisNextCabin() {
    if (this.localRideSeat || this.localKartId) return;
    const f = this.ridesState.ferris;
    if (f.phase !== 'boarding') return;
    sound.playFerrisChime('lock');
    if (this.mode === 'multiplayer') {
      this.callbacks.onRidesInteractEmit?.({ kind: 'ferris_next_cabin' });
    } else {
      const nextIdx = (f.dockedCabinIndex + FERRIS_CABIN_COUNT - 1) % FERRIS_CABIN_COUNT;
      f.targetTheta = getNextDockThetaForCabin(f.theta, nextIdx, 0.02);
      f.phase = 'decelerating';
      f.phaseTimer = 0;
      f.doorOpen = 0;
      this.showTrickBanner(`Advancing to Cabin #${nextIdx + 1}`);
    }
  }

  public launchCurrentRide() {
    if (!this.localRideSeat) return;
    if (this.localRideSeat.ride === 'coaster' && this.ridesState.coaster.phase === 'boarding') {
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'coaster_launch' });
      } else {
        this.ridesState.coaster.phase = 'running';
        this.ridesState.coaster.boardingRemaining = 0;
        this.ridesState.coaster.speed = 6.5;
        this.handleRidesSfx({ kind: 'coaster_launch' });
      }
    } else if (this.localRideSeat.ride === 'tower' && this.ridesState.tower.phase === 'boarding') {
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'tower_launch' });
      } else {
        this.ridesState.tower.phase = 'locking';
        this.ridesState.tower.phaseTimer = 0.95;
        this.handleRidesSfx({ kind: 'tower_lock' });
      }
    } else if (this.localRideSeat.ride === 'rapids' && this.ridesState.rapids.raft.phase === 'boarding') {
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'rapids_launch' });
      } else {
        const start = evaluateRapidsTrack(0);
        const r = this.ridesState.rapids.raft;
        r.phase = 'running';
        r.boardingRemaining = 0;
        r.vx = start.tangent.x * 6.5;
        r.vy = start.tangent.y * 6.5;
        r.vz = start.tangent.z * 6.5;
        this.handleRidesSfx({ kind: 'rapids_launch' });
      }
    } else if (this.localRideSeat.ride === 'ferris' && this.ridesState.ferris.phase === 'boarding') {
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'ferris_launch' });
      } else {
        const f = this.ridesState.ferris;
        f.phase = 'accelerating';
        f.phaseTimer = 0.85;
        this.handleRidesSfx({ kind: 'ferris_lock' });
      }
    }
  }

  public handleRidesSfx(data: { kind: string; ride?: string; playerId?: string }) {
    if (data.kind === 'latch') {
      sound.playRideLatch();
    } else if (data.kind === 'ferris_open') {
      sound.playFerrisChime('open');
      if (this.localRideSeat?.ride === 'ferris') {
        this.showTrickBanner('Station Reached — Doors Unlocked');
      }
    } else if (data.kind === 'ferris_board') {
      sound.playFerrisChime('board');
    } else if (data.kind === 'ferris_exit') {
      sound.playSit();
    } else if (data.kind === 'ferris_lock') {
      sound.playFerrisChime('lock');
      if (this.localRideSeat?.ride === 'ferris') {
        this.showTrickBanner('Cabin Doors Locked — Enjoy the Skyline!');
      }
    } else if (data.kind === 'ferris_depart') {
      sound.playFerrisChime('depart');
    } else if (data.kind === 'ferris_arrive') {
      sound.playFerrisChime('arrive');
    } else if (data.kind === 'coaster_launch') {
      sound.playRideLatch();
      if (this.localRideSeat?.ride === 'coaster') {
        this.showTrickBanner('MEGA COASTER DEPARTING!');
      }
    } else if (data.kind === 'coaster_brake') {
      sound.playRideBrake();
    } else if (data.kind === 'coaster_finish') {
      sound.playRideLatch();
      if (this.localRideSeat?.ride === 'coaster') {
        this.showTrickBanner('WOOO! Coaster Complete!');
      }
    } else if (data.kind === 'tower_lock') {
      sound.playRideLatch();
      if (this.localRideSeat?.ride === 'tower') {
        this.showTrickBanner('Restraints Locked!');
      }
    } else if (data.kind === 'tower_ascend') {
      sound.playCoasterLiftClick();
    } else if (data.kind === 'tower_top') {
      sound.playTowerAlarm();
      if (this.localRideSeat?.ride === 'tower') {
        this.showTrickBanner('LOOK DOWN... 28M!');
      }
    } else if (data.kind === 'tower_drop') {
      sound.playRideWindBurst(1.0);
      sound.playFunnyScream(1.08);
      if (this.localRideSeat?.ride === 'tower') {
        this.cameraShake = Math.max(this.cameraShake, 0.25);
        this.showTrickBanner('AAAAAH!! FREE FALL!');
      }
    } else if (data.kind === 'tower_brake') {
      sound.playRideBrake();
    } else if (data.kind === 'tower_finish') {
      sound.playRideLatch();
      if (this.localRideSeat?.ride === 'tower') {
        this.showTrickBanner('Survived Chaos Drop!');
      }
    } else if (data.kind === 'rapids_launch') {
      sound.playRapidsSplash(0.9);
      if (this.localRideSeat?.ride === 'rapids') {
        this.showTrickBanner('EXTREME RAPIDS LAUNCHED!');
      }
    } else if (data.kind === 'rapids_drop') {
      sound.playRapidsSplash(1.2);
      sound.playFunnyScream(1.12);
      if (this.localRideSeat?.ride === 'rapids') {
        this.cameraShake = Math.max(this.cameraShake, 0.24);
        this.showTrickBanner('MEGA PLUNGE CHUTE!!');
      }
    } else if (data.kind === 'rapids_waterfall') {
      sound.playRapidsSplash(1.0);
      if (this.localRideSeat?.ride === 'rapids') {
        this.showTrickBanner('SPLASH ZONE WATERFALL!');
      }
    } else if (data.kind === 'rapids_bump') {
      sound.playRapidsBump(0.85);
      if (this.localRideSeat?.ride === 'rapids') {
        this.cameraShake = Math.max(this.cameraShake, 0.14);
      }
    } else if (data.kind === 'rapids_finish') {
      sound.playRapidsSplash(0.75);
      sound.playRideLatch();
      if (this.localRideSeat?.ride === 'rapids') {
        this.showTrickBanner('Rapids Run Complete! Safely Docked');
      }
    }
  }

  private getNearestDoor(): DoorVisual | null {
    let best: DoorVisual | null = null;
    let bestDist = 4.0;
    for (const d of this.doors) {
      const dist = Math.hypot(this.playerPos.x - d.def.x, this.playerPos.y - d.def.y, this.playerPos.z - d.def.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  private getNearestParkSeat(): { seat: ParkSeatDef; occupiedByOther: boolean } | null {
    let best: { seat: ParkSeatDef; occupiedByOther: boolean } | null = null;
    let bestDist = 2.7;
    for (const seat of PARK_SEATS) {
      const wp = getSeatWorldPos(seat, this.parkState);
      const dist = Math.hypot(this.playerPos.x - wp.x, this.playerPos.z - wp.z);
      if (dist < bestDist && Math.abs(this.playerPos.y - wp.y) < 2.2) {
        bestDist = dist;
        const occ = this.parkState.seats[seat.id];
        best = { seat, occupiedByOther: Boolean(occ && occ !== this.localPlayerId) };
      }
    }
    return best;
  }

  private getContextInteraction(): {
    kind: string;
    prompt: string;
    actionLabel: string | null;
    seatId?: string;
    binId?: string;
    itemUid?: string;
    boardId?: string;
    arcadeId?: ArcadeGameId;
    kartId?: string;
  } | null {
    if (this.slidingActive || this.overlayOpen) return null;

    if (this.localKartId) {
      if ((this.mode === 'multiplayer' && this.currentGameMode === 'race') || this.localActiveChallengeId) {
        return {
          kind: 'occupied',
          prompt: 'WASD Drive · Space Drift · Shift Nitro Boost',
          actionLabel: null,
        };
      }
      return {
        kind: 'kart_exit',
        prompt: 'WASD Drive · Space Drift · Shift Boost · Press E Exit Kart',
        actionLabel: 'Exit Kart',
      };
    }

    if (this.localRideSeat) {
      if (this.localRideSeat.ride === 'coaster') {
        const ph = this.ridesState.coaster.phase;
        if (ph === 'boarding') {
          return {
            kind: 'coaster_exit',
            prompt: 'Press E Exit · F Launch Now · V Camera',
            actionLabel: 'Exit Ride',
          };
        }
        if (ph === 'exiting') {
          return {
            kind: 'coaster_exit',
            prompt: 'Ride Finished! Press E to Exit · V Camera',
            actionLabel: 'Exit Ride',
          };
        }
        return {
          kind: 'occupied',
          prompt: 'Hang On! Press V to Switch Camera',
          actionLabel: null,
        };
      } else if (this.localRideSeat.ride === 'tower') {
        const ph = this.ridesState.tower.phase;
        if (ph === 'boarding') {
          return {
            kind: 'tower_exit',
            prompt: 'Press E Exit · F Launch Now · V Camera',
            actionLabel: 'Exit Ride',
          };
        }
        if (ph === 'exiting') {
          return {
            kind: 'tower_exit',
            prompt: 'Safe Landing! Press E to Exit · V Camera',
            actionLabel: 'Exit Ride',
          };
        }
        return {
          kind: 'occupied',
          prompt: 'Hold Tight! Press V to Switch Camera',
          actionLabel: null,
        };
      } else if (this.localRideSeat.ride === 'rapids') {
        const ph = this.ridesState.rapids.raft.phase;
        if (ph === 'boarding') {
          return {
            kind: 'rapids_exit',
            prompt: 'Press E Exit · F Launch Now · V Camera',
            actionLabel: 'Exit Raft',
          };
        }
        if (ph === 'exiting') {
          return {
            kind: 'rapids_exit',
            prompt: 'Docked Safely! Press E to Exit · V Camera',
            actionLabel: 'Exit Raft',
          };
        }
        return {
          kind: 'occupied',
          prompt: 'Riding Rapids! Press V to Switch Camera',
          actionLabel: null,
        };
      } else if (this.localRideSeat.ride === 'ferris') {
        const f = this.ridesState.ferris;
        const occ = f.occupants[this.localPlayerId];
        const cabinNum = (occ?.cabinIndex ?? this.localRideSeat.cabinIndex ?? 0) + 1;
        if (f.phase === 'boarding' && f.doorOpen >= 0.45 && occ && occ.cabinIndex === f.dockedCabinIndex) {
          return {
            kind: 'ferris_exit',
            prompt: `Cabin #${cabinNum} Docked · Press E Exit · C Sit/Stand · V View`,
            actionLabel: 'Exit Cabin',
          };
        }
        if (occ?.exitRequested) {
          return {
            kind: 'ferris_exit',
            prompt: 'Stop Requested at Station · E Cancel · C Sit/Stand · V View',
            actionLabel: 'Cancel Stop',
          };
        }
        return {
          kind: 'ferris_exit',
          prompt: `Cabin #${cabinNum} · E Stop at Station · C Sit/Stand · V View`,
          actionLabel: 'Stop & Exit',
        };
      }
    }

    if (this.localSeatId) {
      const seat = PARK_SEATS.find((s) => s.id === this.localSeatId);
      if (seat?.kind === 'swing') {
        return { kind: 'stand', prompt: 'W/S to Swing · Press E or Space to Jump Off', actionLabel: 'Jump Off' };
      }
      if (seat?.kind === 'seesaw') {
        return { kind: 'stand', prompt: 'W/S to Bounce · Press E or Space to Exit', actionLabel: 'Exit' };
      }
      return { kind: 'stand', prompt: 'Press E or Space to Stand Up', actionLabel: 'Stand' };
    }

    // Go-Kart Mount in Paddock or Track
    let nearestKart: { id: string; occupiedBy: string | null; dist: number } | null = null;
    for (const k of this.raceState.karts) {
      const dist = Math.hypot(this.playerPos.x - k.x, this.playerPos.z - k.z);
      if (dist < 3.8 && Math.abs(this.playerPos.y - k.y) < 2.4) {
        if (!nearestKart || dist < nearestKart.dist) {
          nearestKart = {
            id: k.id,
            occupiedBy: k.driverId && k.driverId !== this.localPlayerId ? (k.driverName || 'Racer') : null,
            dist,
          };
        }
      }
    }
    if (nearestKart) {
      if (nearestKart.occupiedBy) {
        return {
          kind: 'occupied',
          prompt: `Go-Kart Driven by ${nearestKart.occupiedBy}`,
          actionLabel: null,
        };
      }
      return {
        kind: 'kart_enter',
        kartId: nearestKart.id,
        prompt: 'Press E to Drive Go-Kart',
        actionLabel: 'Drive',
      };
    }

    // Mega Roller Coaster Station Boarding
    if (
      Math.hypot(this.playerPos.x - COASTER_STATION.x, this.playerPos.z - COASTER_STATION.z) < 5.6 &&
      Math.abs(this.playerPos.y - COASTER_STATION.y) < 2.4
    ) {
      const c = this.ridesState.coaster;
      const openSeats = COASTER_SEAT_COUNT - Object.keys(c.seats).length;
      if (c.phase === 'running') {
        return {
          kind: 'occupied',
          prompt: 'Mega Coaster Running — Wait at Station',
          actionLabel: null,
        };
      }
      if (openSeats <= 0) {
        return {
          kind: 'occupied',
          prompt: `Mega Coaster Full (${COASTER_SEAT_COUNT}/${COASTER_SEAT_COUNT})`,
          actionLabel: null,
        };
      }
      return {
        kind: 'coaster_board',
        prompt: `Press E to Board Mega Coaster (${openSeats}/${COASTER_SEAT_COUNT} seats free)`,
        actionLabel: 'Board Coaster',
      };
    }

    // Free Fall Tower Boarding Deck
    if (
      Math.hypot(this.playerPos.x - TOWER_POS.x, this.playerPos.z - TOWER_POS.z) < 5.0 &&
      Math.abs(this.playerPos.y - TOWER_POS.deckY) < 2.4
    ) {
      const t = this.ridesState.tower;
      const openSeats = TOWER_SEAT_COUNT - Object.keys(t.seats).length;
      if (t.phase !== 'boarding' && t.phase !== 'exiting') {
        return {
          kind: 'occupied',
          prompt: 'Chaos Drop Cycling — Wait on Deck',
          actionLabel: null,
        };
      }
      if (openSeats <= 0) {
        return {
          kind: 'occupied',
          prompt: 'Chaos Drop Full (6/6)',
          actionLabel: null,
        };
      }
      return {
        kind: 'tower_board',
        prompt: `Press E to Board Chaos Drop Tower (${openSeats}/${TOWER_SEAT_COUNT} seats free)`,
        actionLabel: 'Board Tower',
      };
    }

    // Extreme Water Rapids Boarding Dock (West Canyon Plaza)
    if (
      Math.hypot(this.playerPos.x - RAPIDS_STATION.interactX, this.playerPos.z - RAPIDS_STATION.interactZ) < 6.4 &&
      Math.abs(this.playerPos.y - RAPIDS_STATION.interactY) < 2.6
    ) {
      const r = this.ridesState.rapids.raft;
      const openSeats = RAPIDS_SEAT_COUNT - Object.keys(r.seats).length;
      if (r.phase === 'running') {
        return {
          kind: 'occupied',
          prompt: 'Rapids Raft on River — Wait at Dock',
          actionLabel: null,
        };
      }
      if (openSeats <= 0) {
        return {
          kind: 'occupied',
          prompt: `Rapids Raft Full (${RAPIDS_SEAT_COUNT}/${RAPIDS_SEAT_COUNT})`,
          actionLabel: null,
        };
      }
      return {
        kind: 'rapids_board',
        prompt: `Press E to Board Water Rapids Raft (${openSeats}/${RAPIDS_SEAT_COUNT} seats free)`,
        actionLabel: 'Board Raft',
      };
    }

    // Giant Ferris Wheel Boarding Platform (North Plaza)
    if (
      Math.hypot(this.playerPos.x - FERRIS_PLATFORM.x, this.playerPos.z - -71.5) < 7.6 &&
      Math.abs(this.playerPos.y - FERRIS_PLATFORM.y) < 2.6
    ) {
      const f = this.ridesState.ferris;
      const occCount = getCabinOccupancy(f, f.dockedCabinIndex).length;
      const freeSlot = findFreeSlotInCabin(f, f.dockedCabinIndex);
      if (f.phase === 'boarding' && f.doorOpen >= 0.45) {
        if (freeSlot >= 0) {
          return {
            kind: 'ferris_board',
            prompt: `Cabin #${f.dockedCabinIndex + 1} (${occCount}/${FERRIS_MAX_PER_CABIN}) · E Board · R Next Cabin`,
            actionLabel: 'Board Cabin',
          };
        }
        return {
          kind: 'ferris_next_cabin',
          prompt: `Cabin #${f.dockedCabinIndex + 1} Full (${FERRIS_MAX_PER_CABIN}/${FERRIS_MAX_PER_CABIN}) · Press E or R for Next Cabin`,
          actionLabel: 'Next Cabin',
        };
      }
      if (f.phase === 'decelerating') {
        return {
          kind: 'occupied',
          prompt: `Docking Cabin #${f.dockedCabinIndex + 1} — Please Wait`,
          actionLabel: null,
        };
      }
      return {
        kind: 'ferris_dock',
        prompt: 'Chaos Sky Wheel Rotating — Press E to Dock Next Cabin',
        actionLabel: 'Dock Cabin',
      };
    }

    if (this.parkState.ball.holderId === this.localPlayerId) {
      return {
        kind: 'ball_drop',
        prompt: 'Click / Fire to Shoot · Press E to Toss Ball',
        actionLabel: 'Toss',
      };
    }

    if (this.localSkateboardId) {
      return {
        kind: 'skate_dismount',
        prompt: 'WASD Ride · Space Ollie · F Flip · E Dismount',
        actionLabel: 'Dismount',
      };
    }

    const door = this.getNearestDoor();
    if (door) {
      return {
        kind: 'door',
        prompt: `Press E to ${door.isOpen ? 'Close' : 'Open'} ${door.def.label}`,
        actionLabel: 'Door',
      };
    }

    // Mini Shop Cash Register / Checkout Counter
    if (
      Math.hypot(this.playerPos.x - MINI_SHOP_POS.registerX, this.playerPos.z - MINI_SHOP_POS.registerZ) < 3.0 &&
      Math.abs(this.playerPos.y) < 2.2
    ) {
      return {
        kind: 'open_shop',
        prompt: 'Press E to Open Mini Shop Counter',
        actionLabel: 'Shop',
      };
    }

    // Free Roam Weapon Armory Counter
    if (
      this.mode === 'multiplayer' &&
      this.currentGameMode === 'freeroam' &&
      Math.hypot(this.playerPos.x - WEAPON_SHOP_POS.x, this.playerPos.z - WEAPON_SHOP_POS.z) < 3.5 &&
      Math.abs(this.playerPos.y) < 2.2
    ) {
      return {
        kind: 'open_armory',
        prompt: 'Press E to Open Weapon Armory',
        actionLabel: 'Armory',
      };
    }

    // Holding a Shop Item (outside register range)
    const heldItem = this.getLocalHeldItem();
    if (heldItem) {
      const cat = getShopItemCatalog(heldItem.catalogId);
      return {
        kind: 'item_drop',
        prompt: `Holding ${cat?.name ?? 'Item'} · F to Use · E to Toss`,
        actionLabel: 'Toss',
      };
    }

    // Loose / Shelf Shop Item Pickup
    let nearestItem: { uid: string; name: string; price: number; dist: number } | null = null;
    for (const item of this.cityState.shopItems) {
      if (item.holderId) continue;
      const dist = Math.hypot(this.playerPos.x - item.x, this.playerPos.z - item.z);
      if (dist < 2.6 && Math.abs(this.playerPos.y - item.y) < 2.2) {
        if (!nearestItem || dist < nearestItem.dist) {
          const cat = getShopItemCatalog(item.catalogId);
          nearestItem = {
            uid: item.uid,
            name: cat?.name || 'Item',
            price: cat?.price || 10,
            dist,
          };
        }
      }
    }
    if (nearestItem) {
      return {
        kind: 'item_pickup',
        itemUid: nearestItem.uid,
        prompt: `Press E to Pick Up ${nearestItem.name} (${nearestItem.price} Coins)`,
        actionLabel: 'Grab',
      };
    }

    // Arcade Room Machines & Air Hockey Table
    let nearestArc: { id: ArcadeGameId; title: string; dist: number } | null = null;
    for (const m of ARCADE_MACHINES) {
      const dist = Math.hypot(this.playerPos.x - m.x, this.playerPos.z - m.z);
      if (dist < 2.9 && Math.abs(this.playerPos.y) < 2.2) {
        if (!nearestArc || dist < nearestArc.dist) {
          nearestArc = { id: m.id, title: m.title, dist };
        }
      }
    }
    if (nearestArc) {
      const arc = this.cityState.arcade;
      let prompt = `Press E to Play ${nearestArc.title}`;
      let actionLabel = 'Play';
      if (nearestArc.id === 'airhockey') {
        const ah = arc.airHockey;
        const openSeats = (ah.seat0 ? 0 : 1) + (ah.seat1 ? 0 : 1);
        if (openSeats === 0) {
          prompt = `${nearestArc.title} (2/2 Full) — Press E to Spectate`;
          actionLabel = 'Watch';
        } else {
          prompt = `Press E to Play ${nearestArc.title} (${openSeats}/2 Seats Open)`;
        }
      } else if (nearestArc.id === 'hoops') {
        const h = arc.hoops;
        if (h.playerId && h.playerId !== this.localPlayerId) {
          prompt = `${nearestArc.title} (Occupied by ${h.playerName || 'Player'}) — Press E to Watch`;
          actionLabel = 'Watch';
        } else {
          prompt = `Press E to Play ${nearestArc.title} (1/1 Open)`;
        }
      } else if (nearestArc.id === 'whackamole') {
        const wm = arc.whackamole;
        if (wm.playerId && wm.playerId !== this.localPlayerId) {
          prompt = `${nearestArc.title} (Occupied by ${wm.playerName || 'Player'}) — Press E to Watch`;
          actionLabel = 'Watch';
        } else {
          prompt = `Press E to Play ${nearestArc.title} (1/1 Open)`;
        }
      }
      return {
        kind: 'open_arcade',
        arcadeId: nearestArc.id,
        prompt,
        actionLabel,
      };
    }

    // Skateboard Mount
    let nearestBoard: { id: string; occupied: boolean; dist: number } | null = null;
    for (const b of this.cityState.skateboards) {
      const dist = Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z);
      if (dist < 2.8 && Math.abs(this.playerPos.y - b.y) < 2.2) {
        if (!nearestBoard || dist < nearestBoard.dist) {
          nearestBoard = { id: b.id, occupied: Boolean(b.riderId && b.riderId !== this.localPlayerId), dist };
        }
      }
    }
    if (nearestBoard) {
      if (nearestBoard.occupied) {
        return {
          kind: 'occupied',
          prompt: 'Skateboard in Use',
          actionLabel: null,
        };
      }
      return {
        kind: 'skate_mount',
        boardId: nearestBoard.id,
        prompt: 'Press E to Ride Skateboard',
        actionLabel: 'Skate',
      };
    }

    // Loose Basketball pickup
    if (!this.parkState.ball.holderId) {
      const ballDist = Math.hypot(
        this.playerPos.x - this.parkState.ball.x,
        this.playerPos.z - this.parkState.ball.z
      );
      if (ballDist < 2.8 && Math.abs(this.playerPos.y - this.parkState.ball.y) < 2.2) {
        return {
          kind: 'ball_pickup',
          prompt: 'Press E to Pick Up Basketball',
          actionLabel: 'Grab Ball',
        };
      }
    }

    // Nearest Park Seat (Swing, Seesaw, Bench, Picnic Table)
    const seatHit = this.getNearestParkSeat();
    if (seatHit) {
      if (seatHit.occupiedByOther) {
        return {
          kind: 'occupied',
          prompt: `${seatHit.seat.label} is Occupied`,
          actionLabel: null,
        };
      }
      return {
        kind: 'sit',
        seatId: seatHit.seat.id,
        prompt: `Press E to Sit on ${seatHit.seat.label}`,
        actionLabel: seatHit.seat.kind === 'swing' ? 'Swing' : 'Sit',
      };
    }

    // Central Square Fountain Splash
    if (Math.hypot(this.playerPos.x, this.playerPos.z) < 5.3 && this.playerPos.y < 2.2) {
      return {
        kind: 'fountain_splash',
        prompt: 'Press E to Trigger Fountain Splash',
        actionLabel: 'Splash',
      };
    }

    // Park Vending Machine
    if (Math.hypot(this.playerPos.x - PARK_VENDING.x, this.playerPos.z - PARK_VENDING.z) < 3.2) {
      return {
        kind: 'vending',
        prompt: 'Press E for Chaos Soda (+20 HP & Speed)',
        actionLabel: 'Soda',
      };
    }

    // Playground Slide (top platform or chute entrance)
    const nearSlideTop = Math.hypot(this.playerPos.x - PARK_SLIDE.topX, this.playerPos.z - PARK_SLIDE.topZ) < 2.6;
    const nearSlideBase = Math.hypot(this.playerPos.x - PARK_SLIDE.climbX, this.playerPos.z - PARK_SLIDE.climbZ) < 2.6;
    if (nearSlideTop || nearSlideBase) {
      return {
        kind: 'slide',
        prompt: 'Press E to Ride the Slide',
        actionLabel: 'Slide',
      };
    }

    // Park Garbage Bins
    for (const bin of this.parkState.bins) {
      if (Math.hypot(this.playerPos.x - bin.x, this.playerPos.z - bin.z) < 2.4) {
        return {
          kind: 'bin_kick',
          binId: bin.id,
          prompt: bin.knocked ? 'Press E to Upright Trash Bin' : 'Press E to Kick Trash Bin',
          actionLabel: bin.knocked ? 'Reset' : 'Kick',
        };
      }
    }

    return null;
  }

  public shootBasketball(power = 13.5) {
    if (this.parkState.ball.holderId !== this.localPlayerId) return;
    _v1.set(0, 0, -1).applyEuler(_euler.set(this.pitch, this.yaw, 0, 'YXZ')).normalize();
    sound.playBounce(1.1);

    if (this.mode === 'multiplayer') {
      this.parkState.ball.holderId = null;
      this.callbacks.onParkInteractEmit?.({
        kind: 'ball_throw',
        dx: _v1.x,
        dy: _v1.y,
        dz: _v1.z,
        power,
      });
    } else {
      const b = this.parkState.ball;
      b.holderId = null;
      b.x = this.playerPos.x + _v1.x * 0.7;
      b.y = this.playerPos.y + PLAYER_EYE_HEIGHT - 0.05 + _v1.y * 0.7;
      b.z = this.playerPos.z + _v1.z * 0.7;
      b.vx = _v1.x * power;
      b.vy = _v1.y * power + 2.8;
      b.vz = _v1.z * power;
    }
  }

  private exitSeat(jumpLaunch = false) {
    if (!this.localSeatId) return;
    const seat = PARK_SEATS.find((s) => s.id === this.localSeatId);
    const prevSeatId = this.localSeatId;
    delete this.parkState.seats[prevSeatId];
    this.localSeatId = null;
    this.lastPumpSent = 0;

    if (seat?.kind === 'swing') {
      const idx = seat.seatIndex ?? 0;
      const angle = this.parkState.swingAngles[idx] || 0;
      const vel = this.parkState.swingVels[idx] || 0;
      if (jumpLaunch) {
        this.playerVel.set(0, 6.2 + Math.abs(vel) * 2.5, Math.cos(angle) * vel * 3.8);
        this.grounded = false;
        sound.playJump();
      } else {
        this.playerPos.set(seat.exitX, Math.max(0.05, this.playerPos.y), seat.exitZ);
        this.playerVel.set(0, 0, 0);
      }
    } else if (seat) {
      this.playerPos.set(seat.exitX, Math.max(0.05, seat.y - 0.3), seat.exitZ);
      this.playerVel.set(0, jumpLaunch ? JUMP_VELOCITY * 0.8 : 0, 0);
      this.grounded = !jumpLaunch;
      if (jumpLaunch) sound.playJump();
    }

    if (this.mode === 'multiplayer') {
      this.callbacks.onParkInteractEmit?.({ kind: 'stand' });
    }
  }

  public triggerInteractDoor() {
    const ctx = this.getContextInteraction();
    if (!ctx || ctx.kind === 'occupied') return;

    if (ctx.kind === 'kart_enter' && ctx.kartId) {
      this.enterKart(ctx.kartId);
      return;
    }

    if (ctx.kind === 'kart_exit') {
      this.exitKart();
      return;
    }

    if (ctx.kind === 'coaster_board') {
      if (this.localSkateboardId) this.dismountSkateboard();
      const c = this.ridesState.coaster;
      if (c.phase !== 'boarding' && c.phase !== 'exiting') return;
      let chosenIdx = -1;
      for (let i = 0; i < COASTER_SEAT_COUNT; i++) {
        if (!c.seats[`coaster-${i}`]) {
          chosenIdx = i;
          break;
        }
      }
      if (chosenIdx < 0) return;
      this.localRideSeat = { ride: 'coaster', seatIndex: chosenIdx };
      this.rideThirdPerson = false;
      this.rideLookOffsetYaw = 0;
      this.rideLookOffsetPitch = 0;
      c.seats[`coaster-${chosenIdx}`] = this.localPlayerId;
      if (c.phase === 'exiting') {
        c.phase = 'boarding';
        c.exitingRemaining = 0;
        c.boardingRemaining = 4.5;
      } else if (c.boardingRemaining <= 0) {
        c.boardingRemaining = 4.5;
      }
      const tf = getCoasterSeatTransform(chosenIdx, c.s);
      this.playerPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
      this.playerVel.set(0, 0, 0);
      sound.playRideLatch();
      this.showTrickBanner(`Coaster Seat #${chosenIdx + 1} Ready!`);
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'coaster_board' });
      }
      return;
    }

    if (ctx.kind === 'coaster_exit') {
      const c = this.ridesState.coaster;
      if (c.phase !== 'boarding' && c.phase !== 'exiting') return;
      for (const [sid, pid] of Object.entries(c.seats)) {
        if (pid === this.localPlayerId) delete c.seats[sid];
      }
      this.localRideSeat = null;
      this.rideThirdPerson = false;
      if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
      this.playerPos.set(COASTER_STATION.exitX, COASTER_STATION.exitY, COASTER_STATION.exitZ);
      this.playerVel.set(0, 0, 0);
      this.grounded = true;
      sound.playSit();
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'coaster_exit' });
      }
      return;
    }

    if (ctx.kind === 'tower_board') {
      if (this.localSkateboardId) this.dismountSkateboard();
      const t = this.ridesState.tower;
      if (t.phase !== 'boarding' && t.phase !== 'exiting') return;
      let chosenIdx = -1;
      for (let i = 0; i < TOWER_SEAT_COUNT; i++) {
        if (!t.seats[`tower-${i}`]) {
          chosenIdx = i;
          break;
        }
      }
      if (chosenIdx < 0) return;
      this.localRideSeat = { ride: 'tower', seatIndex: chosenIdx };
      this.rideThirdPerson = false;
      this.rideLookOffsetYaw = 0;
      this.rideLookOffsetPitch = 0;
      t.seats[`tower-${chosenIdx}`] = this.localPlayerId;
      if (t.phase === 'exiting') {
        t.phase = 'boarding';
        t.phaseTimer = 4.5;
      } else if (t.phaseTimer <= 0) {
        t.phaseTimer = 4.5;
      }
      const tf = getTowerSeatTransform(chosenIdx, t.height);
      this.playerPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
      this.playerVel.set(0, 0, 0);
      sound.playRideLatch();
      this.showTrickBanner(`Chaos Drop Seat #${chosenIdx + 1}!`);
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'tower_board' });
      }
      return;
    }

    if (ctx.kind === 'tower_exit') {
      const t = this.ridesState.tower;
      if (t.phase !== 'boarding' && t.phase !== 'exiting') return;
      for (const [sid, pid] of Object.entries(t.seats)) {
        if (pid === this.localPlayerId) delete t.seats[sid];
      }
      this.localRideSeat = null;
      this.rideThirdPerson = false;
      if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
      this.playerPos.set(TOWER_POS.exitX, TOWER_POS.exitY, TOWER_POS.exitZ);
      this.playerVel.set(0, 0, 0);
      this.grounded = true;
      sound.playSit();
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'tower_exit' });
      }
      return;
    }

    if (ctx.kind === 'rapids_board') {
      if (this.localSkateboardId) this.dismountSkateboard();
      const r = this.ridesState.rapids.raft;
      if (r.phase !== 'boarding' && r.phase !== 'exiting') return;
      let chosenIdx = -1;
      for (let i = 0; i < RAPIDS_SEAT_COUNT; i++) {
        if (!r.seats[`rapids-${i}`]) {
          chosenIdx = i;
          break;
        }
      }
      if (chosenIdx < 0) return;
      this.localRideSeat = { ride: 'rapids', seatIndex: chosenIdx };
      this.rideThirdPerson = false;
      this.rideLookOffsetYaw = 0;
      this.rideLookOffsetPitch = 0;
      r.seats[`rapids-${chosenIdx}`] = this.localPlayerId;
      if (r.phase === 'exiting') {
        r.phase = 'boarding';
        r.exitingRemaining = 0;
        r.boardingRemaining = 6.0;
      } else if (r.boardingRemaining <= 0) {
        r.boardingRemaining = 6.0;
      }
      const tf = getRapidsSeatTransform(chosenIdx, this.rapidsInterp);
      this.playerPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
      this.playerVel.set(0, 0, 0);
      sound.playRideLatch();
      this.showTrickBanner(`Rapids Seat #${chosenIdx + 1} Ready!`);
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'rapids_board' });
      }
      return;
    }

    if (ctx.kind === 'rapids_exit') {
      const r = this.ridesState.rapids.raft;
      if (r.phase !== 'boarding' && r.phase !== 'exiting') return;
      for (const [sid, pid] of Object.entries(r.seats)) {
        if (pid === this.localPlayerId) delete r.seats[sid];
      }
      this.localRideSeat = null;
      this.rideThirdPerson = false;
      sound.updateRapidsAudio(false, 0, false, false);
      if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
      this.playerPos.set(RAPIDS_STATION.exitX, RAPIDS_STATION.exitY, RAPIDS_STATION.exitZ);
      this.playerVel.set(0, 0, 0);
      this.grounded = true;
      sound.playSit();
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'rapids_exit' });
      }
      return;
    }

    if (ctx.kind === 'ferris_dock') {
      const f = this.ridesState.ferris;
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'ferris_dock' });
        this.showTrickBanner('Docking Next Cabin...');
      } else if (f.phase === 'cruising' || f.phase === 'accelerating') {
        const bottom = getBottomFerrisCabin(f.theta);
        let chosenCabin = bottom.cabinIndex;
        for (let step = 0; step < FERRIS_CABIN_COUNT; step++) {
          const cand = (bottom.cabinIndex - step + FERRIS_CABIN_COUNT) % FERRIS_CABIN_COUNT;
          if (findFreeSlotInCabin(f, cand) >= 0) {
            chosenCabin = cand;
            break;
          }
        }
        f.targetTheta = getNextDockThetaForCabin(f.theta, chosenCabin, 0.04);
        f.phase = 'decelerating';
        f.phaseTimer = 0;
        sound.playFerrisChime('lock');
        this.showTrickBanner(`Docking Cabin #${chosenCabin + 1}...`);
      }
      return;
    }

    if (ctx.kind === 'ferris_next_cabin') {
      this.requestFerrisNextCabin();
      return;
    }

    if (ctx.kind === 'ferris_board') {
      if (this.localSkateboardId) this.dismountSkateboard();
      const f = this.ridesState.ferris;
      if (f.phase !== 'boarding' || f.doorOpen < 0.45) return;
      const freeSlot = findFreeSlotInCabin(f, f.dockedCabinIndex);
      if (freeSlot < 0) return;

      const cabinIdx = f.dockedCabinIndex;
      f.occupants[this.localPlayerId] = {
        playerId: this.localPlayerId,
        cabinIndex: cabinIdx,
        slotIndex: freeSlot,
        posture: 'sit',
        exitRequested: false,
        boardedTheta: f.theta,
      };
      f.boardingsTotal += 1;
      f.phaseTimer = Math.max(f.phaseTimer, 6.5);
      this.localRideSeat = { ride: 'ferris', seatIndex: freeSlot, cabinIndex: cabinIdx };
      this.rideThirdPerson = false;
      this.rideLookOffsetYaw = 0;
      this.rideLookOffsetPitch = 0;

      const tf = getFerrisSlotTransform(cabinIdx, freeSlot, 'sit', this.ferrisThetaInterp, this.ferrisSwayInterp);
      this.playerPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
      this.playerVel.set(0, 0, 0);
      sound.playFerrisChime('board');
      this.showTrickBanner(`Boarded Cabin #${cabinIdx + 1} · Enjoy the Skyline!`);
      if (this.mode === 'multiplayer') {
        this.callbacks.onRidesInteractEmit?.({ kind: 'ferris_board' });
      }
      return;
    }

    if (ctx.kind === 'ferris_exit') {
      const f = this.ridesState.ferris;
      const occ = f.occupants[this.localPlayerId];
      if (occ && f.phase === 'boarding' && f.doorOpen >= 0.45 && occ.cabinIndex === f.dockedCabinIndex) {
        delete f.occupants[this.localPlayerId];
        this.localRideSeat = null;
        this.rideThirdPerson = false;
        this.rideLookOffsetYaw = 0;
        this.rideLookOffsetPitch = 0;
        if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
        this.playerPos.set(FERRIS_PLATFORM.exitX, FERRIS_PLATFORM.exitY, FERRIS_PLATFORM.exitZ);
        this.playerVel.set(0, 0, 0);
        this.grounded = true;
        sound.playSit();
        this.showTrickBanner('Exited Sky Wheel Safely');
        if (this.mode === 'multiplayer') {
          this.callbacks.onRidesInteractEmit?.({ kind: 'ferris_exit' });
        }
      } else if (occ) {
        occ.exitRequested = !occ.exitRequested;
        sound.playFerrisChime('lock');
        this.showTrickBanner(
          occ.exitRequested ? 'Stop Requested — Docking at Station' : 'Stop Request Cancelled'
        );
        if (this.mode === 'multiplayer') {
          this.callbacks.onRidesInteractEmit?.({ kind: 'ferris_exit' });
        }
      }
      return;
    }

    if (ctx.kind === 'skate_dismount') {
      this.dismountSkateboard();
      return;
    }

    if (ctx.kind === 'open_shop') {
      this.callbacks.onOpenShop?.();
      return;
    }

    if (ctx.kind === 'open_armory') {
      this.callbacks.onOpenArmory?.();
      return;
    }

    if (ctx.kind === 'open_arcade' && ctx.arcadeId) {
      this.callbacks.onOpenArcade?.(ctx.arcadeId);
      return;
    }

    if (ctx.kind === 'item_pickup' && ctx.itemUid) {
      const item = this.cityState.shopItems.find((i) => i.uid === ctx.itemUid);
      if (!item || item.holderId) return;
      item.holderId = this.localPlayerId;
      sound.playBounce(0.6);
      if (this.mode === 'multiplayer') {
        this.callbacks.onCityInteractEmit?.({ kind: 'item_pickup', uid: item.uid });
      }
      return;
    }

    if (ctx.kind === 'item_drop') {
      this.dropHeldItem(5.5);
      return;
    }

    if (ctx.kind === 'skate_mount' && ctx.boardId) {
      const board = this.cityState.skateboards.find((b) => b.id === ctx.boardId);
      if (!board || board.riderId) return;
      this.localSkateboardId = board.id;
      board.riderId = this.localPlayerId;
      this.skateForwardVel = Math.hypot(board.vx, board.vz);
      this.playerPos.set(board.x, Math.max(board.y, this.playerPos.y), board.z);
      this.yaw = board.yaw;
      this.grindingRailId = null;
      sound.playSkateOllie();
      this.showTrickBanner('Skateboard Mounted!');
      if (this.mode === 'multiplayer') {
        this.callbacks.onCityInteractEmit?.({ kind: 'skate_mount', boardId: board.id });
      }
      return;
    }

    if (ctx.kind === 'door') {
      const door = this.getNearestDoor();
      if (!door) return;
      door.isOpen = !door.isOpen;
      sound.playJump();
      if (this.mode === 'multiplayer') {
        this.callbacks.onDoorToggleEmit?.(door.def.id);
      }
      if (!door.isOpen) {
        const worldTimeSec = (Date.now() + this.serverTimeOffsetMs) / 1000;
        const mask = this.buildDoorClosedMask();
        mask[door.def.id] = true;
        const pushed = resolveStaticOverlap(this.playerPos.x, this.playerPos.y, this.playerPos.z, worldTimeSec, mask, true);
        this.playerPos.set(pushed.x, pushed.y, pushed.z);
      }
      return;
    }

    if (ctx.kind === 'stand') {
      this.exitSeat(false);
      sound.playSit();
      return;
    }

    if (ctx.kind === 'sit' && ctx.seatId) {
      const seat = PARK_SEATS.find((s) => s.id === ctx.seatId);
      if (!seat) return;
      if (this.parkState.seats[seat.id] && this.parkState.seats[seat.id] !== this.localPlayerId) return;
      this.localSeatId = seat.id;
      this.parkState.seats[seat.id] = this.localPlayerId;
      this.playerVel.set(0, 0, 0);
      this.yaw = seat.lookYaw;
      this.pitch = 0;
      const wp = getSeatWorldPos(seat, this.parkState);
      this.playerPos.set(wp.x, wp.y, wp.z);
      sound.playSit();
      if (this.mode === 'multiplayer') {
        this.callbacks.onParkInteractEmit?.({ kind: 'sit', seatId: seat.id });
      }
      return;
    }

    if (ctx.kind === 'ball_pickup') {
      this.parkState.ball.holderId = this.localPlayerId;
      sound.playBounce(0.7);
      if (this.mode === 'multiplayer') {
        this.callbacks.onParkInteractEmit?.({ kind: 'ball_pickup' });
      }
      return;
    }

    if (ctx.kind === 'ball_drop') {
      this.shootBasketball(8.0);
      return;
    }

    if (ctx.kind === 'fountain_splash') {
      this.parkState.fountainBurstUntil = Date.now() + 3500;
      sound.playSplash();
      this.spawnParticles(0, 2.2, 0, 0x38bdf8, 22, 9);
      if (this.mode === 'multiplayer') {
        this.callbacks.onParkInteractEmit?.({ kind: 'fountain_splash' });
      }
      return;
    }

    if (ctx.kind === 'vending') {
      const now = Date.now();
      if (now - this.parkState.vendingLastAt < 1600) return;
      this.parkState.vendingLastAt = now;
      this.health = Math.min(this.maxHealth, this.health + 20);
      this.sodaBoostUntil = now + 6000;
      sound.playVending();
      this.spawnParticles(PARK_VENDING.x, 1.0, PARK_VENDING.z + 0.6, 0xfacc15, 10, 5);
      if (this.mode === 'multiplayer') {
        this.callbacks.onParkInteractEmit?.({ kind: 'vending' });
      }
      return;
    }

    if (ctx.kind === 'slide') {
      this.slidingActive = true;
      this.slideProgress = 0;
      this.playerVel.set(0, 0, 0);
      this.playerPos.set(PARK_SLIDE.topX, PARK_SLIDE.topY, PARK_SLIDE.topZ);
      this.yaw = 0; // face -z down the chute!
      sound.playSlideWhoosh();
      if (this.mode === 'multiplayer') {
        this.callbacks.onParkInteractEmit?.({ kind: 'slide' });
      }
      return;
    }

    if (ctx.kind === 'bin_kick' && ctx.binId) {
      const bin = this.parkState.bins.find((b) => b.id === ctx.binId);
      if (!bin) return;
      if (bin.knocked) {
        bin.knocked = false;
        bin.rotX = 0;
        bin.rotZ = 0;
        bin.vx = 0;
        bin.vz = 0;
      } else {
        const dx = bin.x - this.playerPos.x;
        const dz = bin.z - this.playerPos.z;
        const len = Math.hypot(dx, dz) || 1;
        bin.vx = (dx / len) * 7.5;
        bin.vz = (dz / len) * 7.5;
        bin.knocked = true;
        bin.rotX = (dz / len) * 1.48;
        bin.rotZ = -(dx / len) * 1.48;
      }
      sound.playBinClatter();
      if (this.mode === 'multiplayer') {
        this.callbacks.onParkInteractEmit?.({ kind: 'bin_kick', binId: bin.id });
      }
    }
  }

  public triggerReload() {
    if (this.mode === 'explore' || this.matchPhase !== 'playing' || !this.alive) return;
    const spec = WEAPONS[this.currentWeapon];
    if (this.ammo[this.currentWeapon] >= spec.maxAmmo || this.reloadEndAt > performance.now()) return;
    this.reloadEndAt = performance.now() + spec.reloadTimeMs;
    sound.playReload();
    if (this.mode === 'multiplayer') {
      this.callbacks.onReloadEmit();
    }
  }

  public switchWeapon(weapon: WeaponId) {
    if (this.mode === 'explore') return;
    if (!this.unlockedWeapons.includes(weapon)) return;
    if (this.currentWeapon === weapon) return;
    this.currentWeapon = weapon;
    this.reloadEndAt = 0;
    this.selectViewModel(weapon);
    if (this.mode === 'multiplayer') {
      this.callbacks.onSwitchWeaponEmit(weapon);
    }
  }

  public cycleWeapon() {
    if (this.mode === 'explore' || this.unlockedWeapons.length <= 1) return;
    const idx = this.unlockedWeapons.indexOf(this.currentWeapon);
    const next = this.unlockedWeapons[(idx + 1) % this.unlockedWeapons.length];
    this.switchWeapon(next);
  }

  private selectViewModel(weapon: WeaponId) {
    for (const key of Object.keys(this.viewModels) as WeaponId[]) {
      const vm = this.viewModels[key];
      if (vm) vm.visible = key === weapon;
    }
  }

  public requestPointerLock() {
    if (this.mode === 'menu') return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Mobile browsers use touch look
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onBlur = () => {
    this.keys = {};
    this.mouseDown = false;
    this.touchShooting = false;
    this.draggingLook = false;
    this.kartTouchInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onMouseDown = (e: MouseEvent) => {
    sound.unlock();
    if (this.mode === 'menu' || this.matchPhase !== 'playing' || this.overlayOpen) return;
    if (e.button === 0) {
      this.mouseDown = true;
      if (!this.pointerLocked && !('ontouchstart' in window)) {
        this.requestPointerLock();
        this.draggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    }
  };

  private onMouseUp = () => {
    this.mouseDown = false;
    this.draggingLook = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.mode === 'menu' || this.overlayOpen) return;
    if (this.pointerLocked) {
      const scale = 0.0022 * this.sensitivity;
      if (this.localRideSeat) {
        if (this.localRideSeat.ride === 'ferris') {
          this.rideLookOffsetYaw -= e.movementX * scale;
          this.rideLookOffsetPitch = THREE.MathUtils.clamp(this.rideLookOffsetPitch - e.movementY * scale, -1.22, 1.25);
        } else {
          this.rideLookOffsetYaw = THREE.MathUtils.clamp(this.rideLookOffsetYaw - e.movementX * scale, -1.35, 1.35);
          this.rideLookOffsetPitch = THREE.MathUtils.clamp(this.rideLookOffsetPitch - e.movementY * scale, -0.95, 0.95);
        }
        return;
      }
      if (this.localKartId) {
        this.kartLookOffsetYaw = THREE.MathUtils.clamp(this.kartLookOffsetYaw - e.movementX * scale, -1.5, 1.5);
        return;
      }
      this.yaw -= e.movementX * scale;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * scale, -1.42, 1.42);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.addLookDelta(dx, dy);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (this.overlayOpen) return;
    this.keys[e.code] = true;
    if (this.mode === 'menu') return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (!this.localKartId) {
        this.jumpBufferTimer = 0.14;
      }
    } else if (e.code === 'KeyE') {
      this.triggerInteractDoor();
    } else if (e.code === 'KeyV') {
      this.toggleRideCamera();
    } else if (e.code === 'KeyC') {
      if (this.localRideSeat?.ride === 'ferris') {
        this.toggleFerrisPosture();
      }
    } else if (e.code === 'KeyF') {
      if (this.localRideSeat) {
        this.launchCurrentRide();
      } else if (this.localSkateboardId) {
        this.triggerSkateTrick();
      } else if (this.getLocalHeldItem()) {
        this.useHeldItem();
      }
    } else if (e.code === 'KeyR') {
      if (
        !this.localRideSeat &&
        !this.localKartId &&
        this.ridesState.ferris.phase === 'boarding' &&
        Math.hypot(this.playerPos.x - FERRIS_PLATFORM.x, this.playerPos.z - -71.5) < 7.6 &&
        Math.abs(this.playerPos.y - FERRIS_PLATFORM.y) < 2.6
      ) {
        this.requestFerrisNextCabin();
      } else {
        this.triggerReload();
      }
    } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4' || e.code === 'Digit5' || e.code === 'Digit6' || e.code === 'Digit7') {
      const slotIdx = Number(e.code.replace('Digit', '')) - 1;
      const order = this.currentGameMode === 'freeroam' ? FREEROAM_WEAPON_ORDER : WEAPON_ORDER;
      if (order[slotIdx]) {
        this.switchWeapon(order[slotIdx]);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private tryShoot(now: number) {
    if (this.matchPhase !== 'playing' || !this.alive || this.overlayOpen || this.localKartId) return;
    if (this.parkState.ball.holderId === this.localPlayerId) {
      if (now - this.lastFireAt > 350) {
        this.lastFireAt = now;
        this.shootBasketball(13.5);
      }
      return;
    }
    if (this.mode === 'explore') {
      if (now - this.lastFireAt > 380) {
        this.lastFireAt = now;
        if (this.localSkateboardId) {
          this.triggerSkateTrick();
        } else if (this.getLocalHeldItem()) {
          this.useHeldItem();
        }
      }
      return;
    }
    if (this.reloadEndAt > now) return;

    const spec = WEAPONS[this.currentWeapon];
    if (now - this.lastFireAt < spec.fireRateMs) return;

    if (!isMeleeWeapon(this.currentWeapon) && this.ammo[this.currentWeapon] <= 0) {
      this.triggerReload();
      return;
    }

    this.lastFireAt = now;
    if (!isMeleeWeapon(this.currentWeapon)) {
      this.ammo[this.currentWeapon] -= 1;
    }

    this.weaponRecoil = 1.0;
    this.cameraShake = Math.max(this.cameraShake, this.currentWeapon === 'rocket' ? 0.14 : 0.045);
    sound.playShoot(this.currentWeapon);

    _v1.set(0, 0, -1).applyEuler(_euler.set(this.pitch, this.yaw, 0, 'YXZ')).normalize();

    if (this.mode === 'multiplayer') {
      this.callbacks.onShootEmit({ dx: _v1.x, dy: _v1.y, dz: _v1.z }, this.currentWeapon);
    }

    if (!isMeleeWeapon(this.currentWeapon)) {
      const ox = this.playerPos.x + _v1.x * 0.65;
      const oy = this.playerPos.y + PLAYER_EYE_HEIGHT - 0.1 + _v1.y * 0.65;
      const oz = this.playerPos.z + _v1.z * 0.65;
      this.allocateProjectile(
        {
          id: `local-${now}`,
          ownerId: this.localPlayerId,
          weapon: this.currentWeapon,
          x: ox,
          y: oy,
          z: oz,
          vx: _v1.x * spec.projectileSpeed,
          vy: _v1.y * spec.projectileSpeed + (this.currentWeapon === 'banana' ? 2.2 : 0),
          vz: _v1.z * spec.projectileSpeed,
          gravity: spec.gravity,
        },
        this.mode === 'practice'
      );
    }
  }

  private buildDoorClosedMask(): Record<string, boolean> {
    const mask: Record<string, boolean> = {};
    for (const d of this.doors) {
      mask[d.def.id] = d.openProgress < 0.68;
    }
    return mask;
  }

  private collectActorColliders(): ActorCylinder[] {
    const actors: ActorCylinder[] = [];
    for (const r of this.remotePlayers.values()) {
      if (!r.alive) continue;
      actors.push({
        x: r.currentPos.x,
        y: r.currentPos.y,
        z: r.currentPos.z,
        r: PLAYER_RADIUS,
        h: PLAYER_HEIGHT,
      });
    }
    const now = performance.now();
    for (const dm of this.practiceDummies) {
      if (now < dm.downUntil) continue;
      actors.push({
        x: dm.group.position.x,
        y: dm.group.position.y,
        z: dm.group.position.z,
        r: 0.55,
        h: 1.85,
      });
    }
    for (const bin of this.parkState.bins) {
      if (!bin.knocked) {
        actors.push({
          x: bin.x,
          y: 0,
          z: bin.z,
          r: 0.36,
          h: 0.9,
        });
      }
    }
    for (const k of this.raceState.karts) {
      if (k.id === this.localKartId) continue;
      actors.push({
        x: k.x,
        y: k.y,
        z: k.z,
        r: KART_RADIUS + 0.06,
        h: 1.25,
      });
    }
    return actors;
  }

  private buildKartInput(): KartInput {
    if (this.overlayOpen) {
      return { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
    }
    const kbThrottle = this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0;
    const kbBrake = this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0;
    const kbSteer =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
    const kbHandbrake = Boolean(this.keys['Space']);
    const kbBoost = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    return {
      throttle: THREE.MathUtils.clamp(kbThrottle + this.kartTouchInput.throttle, 0, 1),
      brake: THREE.MathUtils.clamp(kbBrake + this.kartTouchInput.brake, 0, 1),
      steer: THREE.MathUtils.clamp(kbSteer + this.kartTouchInput.steer, -1, 1),
      handbrake: kbHandbrake || this.kartTouchInput.handbrake,
      boost: kbBoost || this.kartTouchInput.boost,
    };
  }

  private stepLocalExploreLap(kart: KartStateSnapshot, nowMs: number) {
    const q = queryTrackSurface(kart.x, kart.y, kart.z, this.localKartBody.lastSampleIdx);
    const lapState = this.localExploreLap;
    if (!lapState.active) return;

    const cp = TRACK_CHECKPOINTS[lapState.nextCheckpoint];
    if (cp && Math.hypot(kart.x - cp.x, kart.z - cp.z) <= cp.radius + 3.5 && Math.abs(kart.y - cp.y) < 5.0) {
      lapState.nextCheckpoint = (lapState.nextCheckpoint + 1) % KART_CHECKPOINT_COUNT;
      lapState.passedInLap += 1;
    }

    const wrappedFinish = lapState.prevS > 0.88 && q.sample.s < 0.14;
    lapState.prevS = q.sample.s;

    if (lapState.passedInLap >= KART_CHECKPOINT_COUNT && wrappedFinish) {
      const lapMs = nowMs - lapState.lapStartMs;
      if (lapState.bestLapMs === null || lapMs < lapState.bestLapMs) {
        lapState.bestLapMs = lapMs;
      }
      lapState.lap += 1;
      lapState.nextCheckpoint = 0;
      lapState.passedInLap = 0;
      lapState.lapStartMs = nowMs;
      this.localCoins += 15;
      sound.playKartLap(false);
      this.showTrickBanner(`LAP COMPLETE! ${(lapMs / 1000).toFixed(2)}s (+15 Coins)`);
    }
  }

  private resolvePhysics(dt: number, worldTimeSec: number) {
    if (this.matchPhase === 'countdown' && this.localKartId && this.alive) {
      const kart = this.raceState.karts.find((k) => k.id === this.localKartId);
      if (kart) {
        const input = this.buildKartInput();
        stepKartPhysics(this.localKartBody, input, dt, Date.now(), false);
        kart.steer = this.localKartBody.steer;
        kart.y = this.localKartBody.y;
        this.playerPos.set(kart.x, kart.y + 0.15, kart.z);
        this.yaw = kart.yaw;
      }
      sound.updateKartEngine(true, 0.05, false, false);
      return;
    }

    if (this.matchPhase !== 'playing' || !this.alive) {
      sound.updateKartEngine(false, 0, false, false);
      return;
    }

    // 0a. Driving a Go-Kart
    if (this.localKartId) {
      const kart = this.raceState.karts.find((k) => k.id === this.localKartId);
      if (!kart) {
        this.localKartId = null;
        sound.updateKartEngine(false, 0, false, false);
      } else {
        const nowMs = Date.now();
        const perfNow = performance.now();
        const input = this.buildKartInput();
        stepKartPhysics(this.localKartBody, input, dt, nowMs, true);

        // Kart-to-kart collisions against other karts + post-impact circuit clamp
        let anyKartBumped = false;
        for (const other of this.raceState.karts) {
          if (other.id === kart.id) continue;
          const bumped = resolveKartPairCollision(this.localKartBody, other);
          const distAfter = Math.hypot(this.localKartBody.x - other.x, this.localKartBody.z - other.z);
          if (bumped || distAfter < KART_RADIUS * 2.15) {
            anyKartBumped = true;
            if (this.mode !== 'multiplayer' && !other.driverId) {
              const qOther = clampKartToCircuit(other, dt, false);
              other.y = qOther.groundY + 0.02;
            }
          }
          if (bumped && perfNow - this.lastKartBumpAt > 240) {
            this.lastKartBumpAt = perfNow;
            sound.playKartBump(1.0);
            this.cameraShake = Math.max(this.cameraShake, 0.16);
            this.spawnParticles(
              (this.localKartBody.x + other.x) * 0.5,
              this.localKartBody.y + 0.45,
              (this.localKartBody.z + other.z) * 0.5,
              0xfacc15,
              7,
              6
            );
          }
        }
        if (anyKartBumped) {
          const postBumpQ = clampKartToCircuit(this.localKartBody, dt, false);
          this.localKartBody.lastSampleIdx = postBumpQ.sample.idx;
          this.localKartBody.y = Math.max(this.localKartBody.y, postBumpQ.groundY + 0.015);
        }

        if (this.localKartBody.hitWall && perfNow - this.lastKartBumpAt > 260) {
          this.lastKartBumpAt = perfNow;
          sound.playKartBump(0.65);
          this.cameraShake = Math.max(this.cameraShake, 0.09);
        }

        if (this.localKartBody.onKerb && Math.abs(this.localKartBody.speed) > 9) {
          this.cameraShake = Math.max(this.cameraShake, 0.025);
        }

        if (this.localKartBody.drifting && (this.localKartBody.driftCharge ?? 0) > 0.65 && Math.random() < 0.55) {
          const sparkColor = (this.localKartBody.driftCharge ?? 0) > 1.2 ? 0x38bdf8 : 0xf97316;
          const backX = Math.sin(this.localKartBody.yaw) * 0.85;
          const backZ = Math.cos(this.localKartBody.yaw) * 0.85;
          this.spawnParticles(
            this.localKartBody.x + backX,
            this.localKartBody.y + 0.14,
            this.localKartBody.z + backZ,
            sparkColor,
            1,
            3.2
          );
        }

        if (this.localKartBody.hitBoostPad || (this.localKartBody.boosting && !this.wasBoostingPrev)) {
          if (perfNow - this.lastKartBoostAt > 350) {
            this.lastKartBoostAt = perfNow;
            sound.playKartBoost();
            this.spawnParticles(this.localKartBody.x, this.localKartBody.y + 0.35, this.localKartBody.z, 0x38bdf8, 8, 7);
          }
        }
        this.wasBoostingPrev = this.localKartBody.boosting;

        sound.updateKartEngine(
          true,
          Math.abs(this.localKartBody.speed) / KART_MAX_SPEED,
          this.localKartBody.boosting,
          this.localKartBody.drifting
        );

        kart.x = this.localKartBody.x;
        kart.y = this.localKartBody.y;
        kart.z = this.localKartBody.z;
        kart.yaw = this.localKartBody.yaw;
        kart.pitch = this.localKartBody.pitch;
        kart.roll = this.localKartBody.roll;
        kart.speed = this.localKartBody.speed;
        kart.vx = this.localKartBody.vx;
        kart.vz = this.localKartBody.vz;
        kart.steer = this.localKartBody.steer;
        kart.drifting = this.localKartBody.drifting;
        kart.boosting = this.localKartBody.boosting;
        kart.boostFuel = this.localKartBody.boostFuel;

        this.playerPos.set(kart.x, kart.y + 0.15, kart.z);
        this.playerVel.set(kart.vx, 0, kart.vz);
        this.yaw = kart.yaw;
        this.grounded = true;

        if (this.mode !== 'multiplayer') {
          this.stepLocalExploreLap(kart, nowMs);
        } else if (perfNow - this.lastKartEmitAt >= 50) {
          this.lastKartEmitAt = perfNow;
          this.callbacks.onKartStateEmit?.({
            x: kart.x,
            y: kart.y,
            z: kart.z,
            yaw: kart.yaw,
            pitch: kart.pitch,
            roll: kart.roll,
            speed: kart.speed,
            vx: kart.vx,
            vz: kart.vz,
            steer: kart.steer,
            drifting: kart.drifting,
            boosting: kart.boosting,
            boostFuel: kart.boostFuel,
            sampleIdx: this.localKartBody.lastSampleIdx,
          });
        }
        return;
      }
    }

    // 0b. Seated on Mega Roller Coaster, Free Fall Tower, Extreme Water Rapids, or Giant Ferris Wheel
    if (this.localRideSeat) {
      if (this.localRideSeat.ride === 'coaster') {
        const tf = getCoasterSeatTransform(this.localRideSeat.seatIndex, this.coasterSInterp);
        this.playerPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
        this.yaw = tf.yaw + this.rideLookOffsetYaw;
      } else if (this.localRideSeat.ride === 'tower') {
        const tf = getTowerSeatTransform(this.localRideSeat.seatIndex, this.towerHeightInterp);
        this.playerPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
        this.yaw = tf.yaw + this.rideLookOffsetYaw;
      } else if (this.localRideSeat.ride === 'rapids') {
        const tf = getRapidsSeatTransform(this.localRideSeat.seatIndex, this.rapidsInterp);
        this.playerPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
        this.yaw = tf.yaw + this.rideLookOffsetYaw;
      } else if (this.localRideSeat.ride === 'ferris') {
        const occ = this.ridesState.ferris.occupants[this.localPlayerId];
        const cabinIdx = occ?.cabinIndex ?? this.localRideSeat.cabinIndex ?? 0;
        const slotIdx = occ?.slotIndex ?? this.localRideSeat.seatIndex;
        const posture = occ?.posture ?? 'sit';
        const tf = getFerrisSlotTransform(cabinIdx, slotIdx, posture, this.ferrisThetaInterp, this.ferrisSwayInterp);
        this.playerPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
        this.yaw = tf.yaw + this.rideLookOffsetYaw;
      }
      this.playerVel.set(0, 0, 0);
      this.grounded = true;
      return;
    }

    // 1. Sliding down the Playground Slide Chute
    if (this.slidingActive) {
      this.slideProgress += dt * 1.15;
      const t = Math.min(1, this.slideProgress);
      const ease = t * t * (1.8 - 0.8 * t);
      this.playerPos.set(
        PARK_SLIDE.topX,
        THREE.MathUtils.lerp(PARK_SLIDE.topY, PARK_SLIDE.bottomY, ease),
        THREE.MathUtils.lerp(PARK_SLIDE.topZ, PARK_SLIDE.bottomZ, ease)
      );
      if (t >= 1) {
        this.slidingActive = false;
        this.playerVel.set(0, 1.5, -7.2);
        this.grounded = false;
      }
      return;
    }

    // 2. Seated on Swing / Seesaw / Bench / Picnic Table
    if (this.localSeatId) {
      const seat = PARK_SEATS.find((s) => s.id === this.localSeatId);
      if (seat) {
        let pumpForward = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
        pumpForward += -this.joystick.y;
        pumpForward = THREE.MathUtils.clamp(pumpForward, -1, 1);

        if (this.mode === 'multiplayer') {
          const perfNow = performance.now();
          if (Math.abs(pumpForward - this.lastPumpSent) > 0.1 || perfNow - this.lastPumpEmitAt > 120) {
            this.lastPumpSent = pumpForward;
            this.lastPumpEmitAt = perfNow;
            this.callbacks.onParkInteractEmit?.({ kind: 'pump', input: pumpForward });
          }
        } else {
          // Local pump input directly feeds parkState simulation
          this.lastPumpSent = pumpForward;
        }

        if (this.jumpBufferTimer > 0) {
          this.jumpBufferTimer = 0;
          this.exitSeat(true);
          return;
        }

        const wp = getSeatWorldPos(seat, this.parkState);
        this.playerPos.set(wp.x, wp.y, wp.z);
        this.playerVel.set(0, 0, 0);
        this.grounded = true;
        return;
      } else {
        this.localSeatId = null;
      }
    }

    const now = Date.now();
    const isSoaked = now < this.soakedUntil;
    const hasSodaBoost = now < this.sodaBoostUntil;
    const hasJumpBoost = now < this.jumpBoostUntil;
    const inPond =
      this.playerPos.x >= 6 &&
      this.playerPos.x <= 20 &&
      this.playerPos.z >= -42 &&
      this.playerPos.z <= -28 &&
      this.playerPos.y < 0.1;

    const sprintHeld = this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint;
    const plungerSlow = Math.max(0.65, 1 - this.stuckPlungers * 0.08);
    const speedMult = (isSoaked ? 0.8 : 1) * (inPond ? 0.78 : 1) * (hasSodaBoost ? 1.32 : 1) * plungerSlow;

    let moveForward = this.overlayOpen
      ? 0
      : (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    let moveRight = this.overlayOpen
      ? 0
      : (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    if (!this.overlayOpen) {
      moveRight += this.joystick.x;
      moveForward += -this.joystick.y;
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    if (inputLen > 1) {
      moveForward /= inputLen;
      moveRight /= inputLen;
    }

    const activeBoard = this.localSkateboardId
      ? this.cityState.skateboards.find((b) => b.id === this.localSkateboardId) ?? null
      : null;

    if (activeBoard) {
      // SKATEBOARD PHYSICS: steering, throttle, coasting momentum, braking, ollie, ramp launch, rail grinding
      const steerInput = moveRight;
      const speedMag = Math.abs(this.skateForwardVel);
      const turnRate = speedMag > 1.2 ? 2.35 : 1.35;
      this.yaw -= steerInput * turnRate * dt;
      this.skateRoll = THREE.MathUtils.damp(this.skateRoll, -steerInput * 0.18, 10, dt);

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const fwdX = -sinY;
      const fwdZ = -cosY;

      const maxForward = (sprintHeld || hasSodaBoost ? 21.5 : 17.5) * (isSoaked ? 0.82 : 1);
      if (this.grindingRailId) {
        // Locked onto steel rail: glide smoothly along rail axis
        this.skateForwardVel = Math.max(12.0, this.skateForwardVel * (1 - 0.15 * dt));
      } else if (moveForward > 0.05) {
        this.skateForwardVel = THREE.MathUtils.damp(this.skateForwardVel, maxForward * moveForward, 3.6, dt);
      } else if (moveForward < -0.05) {
        if (this.skateForwardVel > 0.6) {
          // Braking
          this.skateForwardVel = Math.max(0, this.skateForwardVel - 26 * dt);
        } else {
          // Slow reverse push
          this.skateForwardVel = THREE.MathUtils.damp(this.skateForwardVel, -7.5 * Math.abs(moveForward), 4.5, dt);
        }
      } else {
        // Low rolling friction coasting
        this.skateForwardVel *= Math.max(0, 1 - (this.grounded ? 1.15 : 0.25) * dt);
      }

      if (this.grindingRailId) {
        const snap = findGrindRailSnap(this.playerPos.x, this.playerPos.y, this.playerPos.z, 0);
        if (!snap || this.jumpBufferTimer > 0) {
          if (this.jumpBufferTimer > 0) {
            this.playerVel.y = JUMP_VELOCITY * (hasJumpBoost ? 1.45 : 1.18);
            this.jumpBufferTimer = 0;
            sound.playSkateOllie();
            this.showTrickBanner('Rail Ollie!');
          }
          this.grindingRailId = null;
          this.grounded = false;
        } else {
          const dotDir = fwdX * snap.dirX + fwdZ * snap.dirZ;
          const sign = dotDir >= 0 ? 1 : -1;
          this.playerVel.x = snap.dirX * sign * Math.max(11.5, Math.abs(this.skateForwardVel));
          this.playerVel.z = snap.dirZ * sign * Math.max(11.5, Math.abs(this.skateForwardVel));
          this.playerVel.y = 0;
          this.playerPos.x += this.playerVel.x * dt;
          this.playerPos.z += this.playerVel.z * dt;
          this.playerPos.y = snap.snapY + 0.08;
          this.grounded = true;
          this.coyoteTimer = 0.15;

          const pNow = performance.now();
          if (pNow - this.lastGrindSfxAt > 150) {
            this.lastGrindSfxAt = pNow;
            sound.playSkateGrind();
            this.spawnParticles(this.playerPos.x, snap.snapY, this.playerPos.z, 0xf97316, 4, 4);
          }

          activeBoard.x = this.playerPos.x;
          activeBoard.y = this.playerPos.y - 0.04;
          activeBoard.z = this.playerPos.z;
          activeBoard.yaw = this.yaw;
          activeBoard.vx = this.playerVel.x;
          activeBoard.vz = this.playerVel.z;
          return;
        }
      }

      this.playerVel.x = fwdX * this.skateForwardVel;
      this.playerVel.z = fwdZ * this.skateForwardVel;

      if (this.grounded) {
        this.coyoteTimer = 0.14;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.playerVel.y = JUMP_VELOCITY * (hasJumpBoost ? 1.48 : 1.18);
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        sound.playSkateOllie();
        this.showTrickBanner('Ollie!');
      }
    } else {
      const targetSpeed = (sprintHeld ? SPRINT_SPEED : MOVE_SPEED) * speedMult;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const wishX = -sinY * moveForward + cosY * moveRight;
      const wishZ = -cosY * moveForward - sinY * moveRight;

      const accel = this.grounded ? 14 : 5.5;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX * targetSpeed, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ * targetSpeed, accel, dt);

      if (this.grounded) {
        this.coyoteTimer = 0.12;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.playerVel.y = JUMP_VELOCITY * (hasJumpBoost ? 1.42 : 1.0);
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        sound.playJump();
      }
    }

    // Explore/Practice pedestrian berth assist: walking onto the Ferris berth auto-docks the next cabin
    if (
      this.mode !== 'multiplayer' &&
      !this.localRideSeat &&
      !this.localKartId &&
      this.ridesState.ferris.phase === 'cruising' &&
      Math.abs(this.playerPos.x) < 3.4 &&
      this.playerPos.z <= -71.6 &&
      this.playerPos.z >= -74.6 &&
      this.playerPos.y > 1.1 &&
      performance.now() > this.ferrisAutoDockCooldown
    ) {
      this.ferrisAutoDockCooldown = performance.now() + 9000;
      const f = this.ridesState.ferris;
      const bottom = getBottomFerrisCabin(f.theta);
      f.targetTheta = getNextDockThetaForCabin(f.theta, bottom.cabinIndex, 0.04);
      f.phase = 'decelerating';
      f.phaseTimer = 0;
      this.showTrickBanner(`Docking Cabin #${bottom.cabinIndex + 1}...`);
    }

    const doorClosedMask = this.buildDoorClosedMask();
    const actors = this.collectActorColliders();

    // Sub-step physics so fast movement, knockback, or lag spikes never tunnel through 0.25m-0.6m walls/doors
    const speedEst = Math.max(Math.hypot(this.playerVel.x, this.playerVel.z), Math.abs(this.playerVel.y), 10);
    const subSteps = THREE.MathUtils.clamp(Math.ceil((speedEst * dt) / 0.18), 1, 10);
    const subDt = dt / subSteps;

    const prevY = this.playerPos.y;
    const state: PhysicsState = {
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      vx: this.playerVel.x,
      vy: this.playerVel.y,
      vz: this.playerVel.z,
      grounded: this.grounded,
    };

    for (let s = 0; s < subSteps; s++) {
      state.vy -= GRAVITY * subDt;
      const subWorldTime = worldTimeSec - dt + (s + 1) * subDt;
      stepPlayerSubstep(state, {
        worldTimeSec: subWorldTime,
        dt: subDt,
        doorClosedMask,
        actors,
        allowCircuitAccess: true,
      });
    }

    this.playerPos.set(state.x, state.y, state.z);
    this.playerVel.set(state.vx, state.vy, state.vz);
    this.grounded = state.grounded;

    if (activeBoard) {
      // Ramp lip boost when climbing steeply at speed
      const dy = this.playerPos.y - prevY;
      if (this.wasGroundedPrev && !this.grounded && dy > 0.04 && Math.abs(this.skateForwardVel) > 6) {
        this.playerVel.y = Math.max(this.playerVel.y, Math.abs(this.skateForwardVel) * 0.44);
      }

      // Snap onto Grind Rails when descending onto rail
      if (!this.grounded && this.playerVel.y <= 3.5) {
        const snap = findGrindRailSnap(this.playerPos.x, this.playerPos.y, this.playerPos.z, this.playerVel.y);
        if (snap) {
          this.grindingRailId = snap.rail.id;
          this.playerPos.set(snap.snapX, snap.snapY + 0.08, snap.snapZ);
          this.playerVel.y = 0;
          this.grounded = true;
          this.skateForwardVel = Math.max(12.5, Math.abs(this.skateForwardVel));
          sound.playSkateGrind();
          this.showTrickBanner('50-50 Rail Grind! +5 Coins');
          if (this.mode === 'multiplayer') {
            this.callbacks.onCityInteractEmit?.({ kind: 'skate_trick', trickType: 'rail-grind' });
          } else {
            this.localCoins += 5;
          }
        }
      }

      // Landing thud
      if (!this.wasGroundedPrev && this.grounded && !this.grindingRailId) {
        sound.playSkateLand();
      }

      // Update trick flip progress & board transform
      if (this.skateFlipTimer > 0) {
        this.skateFlipTimer = Math.max(0, this.skateFlipTimer - dt);
      }
      const flipFrac = this.skateFlipTimer > 0 ? 1 - this.skateFlipTimer / 0.42 : 0;
      const trickRoll = this.skateFlipTimer > 0 && this.skateFlipMode === 'kickflip' ? flipFrac * Math.PI * 2 : this.skateRoll;
      const trickYawOffset = this.skateFlipTimer > 0 && this.skateFlipMode === 'shuvit' ? flipFrac * Math.PI * 2 : 0;
      const slopePitch = THREE.MathUtils.clamp((this.playerPos.y - this.prevSkateSurfaceY) * 2.2, -0.35, 0.35);
      this.prevSkateSurfaceY = this.playerPos.y;

      activeBoard.x = this.playerPos.x;
      activeBoard.y = this.playerPos.y + 0.02;
      activeBoard.z = this.playerPos.z;
      activeBoard.yaw = this.yaw + trickYawOffset;
      activeBoard.vx = this.playerVel.x;
      activeBoard.vz = this.playerVel.z;
      activeBoard.trickPitch = slopePitch;
      activeBoard.trickRoll = trickRoll;

      const pNow = performance.now();
      if (this.mode === 'multiplayer' && pNow - this.lastSkateEmitAt >= 50) {
        this.lastSkateEmitAt = pNow;
        this.callbacks.onCityInteractEmit?.({
          kind: 'skate_update',
          x: activeBoard.x,
          y: activeBoard.y,
          z: activeBoard.z,
          yaw: activeBoard.yaw,
          trickPitch: activeBoard.trickPitch,
          trickRoll: activeBoard.trickRoll,
        });
      }
    }
    this.wasGroundedPrev = this.grounded;

    // Jump Pads (only trigger when not already soaring upward from pad)
    for (const jp of JUMP_PADS) {
      if (
        this.playerVel.y < jp.boostY * 0.6 &&
        Math.hypot(this.playerPos.x - jp.x, this.playerPos.z - jp.z) <= jp.radius + 0.35 &&
        Math.abs(this.playerPos.y - jp.y) < 1.2
      ) {
        this.playerVel.y = jp.boostY;
        this.grounded = false;
        this.coyoteTimer = 0;
        sound.playJumpPad();
        this.spawnParticles(jp.x, jp.y + 0.4, jp.z, 0xfacc15, 8, 6);
      }
    }

    // Traps
    const perfNow = performance.now();
    if (perfNow > this.trapCooldownUntil) {
      for (const trap of TRAPS) {
        const distXZ = Math.hypot(this.playerPos.x - trap.x, this.playerPos.z - trap.z);
        if (distXZ <= trap.radius + 0.3 && Math.abs(this.playerPos.y - trap.y) < 1.8) {
          this.trapCooldownUntil = perfNow + 900;
          if (trap.kind === 'banana_peel') {
            this.playerVel.x += (Math.random() - 0.5) * 14;
            this.playerVel.z += (Math.random() - 0.5) * 14;
            this.playerVel.y = 5.5;
            this.grounded = false;
            this.coyoteTimer = 0;
            sound.playSlip();
          } else if (trap.kind === 'bumper') {
            const dx = this.playerPos.x - trap.x;
            const dz = this.playerPos.z - trap.z;
            const len = Math.hypot(dx, dz) || 1;
            this.playerVel.x = (dx / len) * 18;
            this.playerVel.z = (dz / len) * 18;
            this.playerVel.y = 8;
            this.grounded = false;
            this.coyoteTimer = 0;
            sound.playJumpPad();
            if (this.mode === 'multiplayer') {
              this.callbacks.onTrapHitEmit('bumper', dx, dz);
            }
          } else if (trap.kind === 'geyser') {
            this.playerVel.y = 17.5;
            this.grounded = false;
            this.coyoteTimer = 0;
            sound.playJumpPad();
            this.spawnParticles(trap.x, trap.y + 0.5, trap.z, 0x38bdf8, 10, 7);
          }
        }
      }
    }

    // Weapon Crate Pickups (combat modes)
    if (this.mode !== 'explore' && this.currentGameMode !== 'slipper') {
      for (const crate of WEAPON_CRATES) {
        const dist = Math.hypot(this.playerPos.x - crate.x, this.playerPos.y - crate.y, this.playerPos.z - crate.z);
        if (dist < 1.9) {
          if (!this.unlockedWeapons.includes(crate.weapon)) {
            this.unlockedWeapons = [...this.unlockedWeapons, crate.weapon];
            this.ammo[crate.weapon] = WEAPONS[crate.weapon].maxAmmo;
            this.switchWeapon(crate.weapon);
            sound.playCountdownBeep(true);
            this.spawnParticles(crate.x, crate.y + 0.8, crate.z, 0xfacc15, 10, 6);
          }
          if (this.mode === 'multiplayer') {
            this.callbacks.onPickupCrateEmit(crate.id);
          }
        }
      }
    }

    // Dangerous Track Collision for Pedestrians (Explore/Practice local hazard)
    if (
      this.mode !== 'multiplayer' &&
      !this.localRideSeat &&
      this.ridesState.coaster.phase === 'running' &&
      this.ridesState.coaster.speed > 13
    ) {
      const nowHitMs = performance.now();
      if (nowHitMs - this.lastCoasterHitAt > 1200) {
        const cars = getCoasterCarPositions(this.coasterSInterp);
        for (const car of cars) {
          const dx = this.playerPos.x - car.x;
          const dz = this.playerPos.z - car.z;
          const distXZ = Math.hypot(dx, dz);
          if (distXZ < 1.65 && Math.abs(this.playerPos.y + 0.9 - car.y) < 1.75) {
            this.lastCoasterHitAt = nowHitMs;
            const len = distXZ || 1;
            const kx = dx / len;
            const kz = dz / len;
            this.playerVel.set(kx * 22, 11.5, kz * 22);
            this.grounded = false;
            this.coyoteTimer = 0;
            this.cameraShake = 0.36;
            sound.playBounce(1.5);
            this.spawnParticles(this.playerPos.x, this.playerPos.y + 1, this.playerPos.z, 0xef4444, 14, 9);
            this.showTrickBanner('WATCH OUT!! COASTER HIT!');
            break;
          }
        }
      }
    }

    if ((this.mode === 'practice' || this.mode === 'explore') && this.playerPos.y < VOID_DEATH_Y) {
      const sp = SPAWN_POINTS[0];
      this.applyServerRespawn(sp.x, sp.y, sp.z, sp.yaw);
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && horizSpeed > 0.8) {
      this.walkBobTime += dt * horizSpeed * 1.1;
    }
    const targetFov = sprintHeld && horizSpeed > 6 ? 82 : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private stepWorldProps(dt: number, worldTimeSec: number) {
    this.waterTex.offset.x = (worldTimeSec * 0.04) % 1;
    this.waterTex.offset.y = (worldTimeSec * 0.03) % 1;
    if (this.waterNormalTex) {
      this.waterNormalTex.offset.x = (-worldTimeSec * 0.032) % 1;
      this.waterNormalTex.offset.y = (worldTimeSec * 0.045) % 1;
    }

    // Animate Openable Doors smoothly
    for (const d of this.doors) {
      const target = d.isOpen ? 1 : 0;
      d.openProgress = THREE.MathUtils.damp(d.openProgress, target, 10, dt);
      const offset = d.openProgress * d.def.slideAmount;
      d.mesh.position.set(
        d.def.x + (d.def.slideAxis === 'x' ? offset : 0),
        d.def.y + (d.def.slideAxis === 'y' ? offset : 0),
        d.def.z + (d.def.slideAxis === 'z' ? offset : 0)
      );
    }

    for (const item of this.worldProps.movingPlatformMeshes) {
      const box = getMovingPlatformBox(item.def, worldTimeSec);
      item.mesh.position.set(box.x, box.y + box.h * 0.5, box.z);
    }

    for (const jp of this.worldProps.jumpPadMeshes) {
      const ring = jp.getObjectByName('ring');
      if (ring) {
        const s = 1 + Math.sin(this.elapsedTime * 5) * 0.08;
        ring.scale.set(s, s, 1);
      }
    }

    for (const c of this.worldProps.crateMeshes) {
      const fl = c.group.getObjectByName('floating');
      if (fl) {
        fl.rotation.y += dt * 1.8;
        fl.position.y = 1.0 + Math.sin(this.elapsedTime * 3) * 0.16;
      }
    }

    for (const b of this.worldProps.bumperMeshes) {
      const ring = b.getObjectByName('bumperRing');
      if (ring) ring.rotation.z += dt * 3;
    }

    for (const d of this.worldProps.duckMeshes) {
      d.group.position.y = -0.2 + Math.sin(this.elapsedTime * 2.4 + d.phase) * 0.07;
      d.group.rotation.z = Math.sin(this.elapsedTime * 2 + d.phase) * 0.08;
    }

    this.worldProps.updateFountain(this.elapsedTime, dt, Date.now() < this.parkState.fountainBurstUntil);
    this.worldProps.roundabout.rotation.y += dt * 0.9;
    this.worldProps.statueTop.rotation.y += dt * 0.35;
    if (this.exhaustFan) {
      this.exhaustFan.rotation.y += dt * 6.0;
    }
    if (this.clouds) {
      for (const c of this.clouds.children) {
        c.position.x += dt * 1.1;
        if (c.position.x > 420) c.position.x = -120;
      }
    }

    if (this.waypointTarget && Math.hypot(this.playerPos.x - this.waypointTarget.x, this.playerPos.z - this.waypointTarget.z) < 4.5) {
      this.showTrickBanner(`Arrived at ${this.waypointTarget.label}!`);
      this.waypointTarget = null;
    }
    this.freeroamVisuals?.update(this.elapsedTime, this.activeChallengeRef, this.localPlayerId, this.waypointTarget);

    // Step Interactive Park Physics (local authoritative in Explore/Practice, smooth prediction in MP)
    if (this.parkVisuals) {
      const nowMs = Date.now();
      const parkActors = [
        {
          id: this.localPlayerId || 'local',
          x: this.playerPos.x,
          y: this.playerPos.y,
          z: this.playerPos.z,
          alive: this.alive,
        },
        ...Array.from(this.remotePlayers.entries()).map(([id, r]) => ({
          id,
          x: r.currentPos.x,
          y: r.currentPos.y,
          z: r.currentPos.z,
          alive: r.alive,
        })),
      ];
      const seatInputs: Record<string, number> = {};
      if (this.localSeatId && this.localPlayerId) {
        seatInputs[this.localPlayerId] = this.lastPumpSent;
      }
      const events = stepParkSimulation(this.parkState, dt, parkActors, seatInputs, nowMs);
      if (this.parkState.ball.holderId === this.localPlayerId) {
        this.parkState.ball.x = this.playerPos.x - Math.sin(this.yaw) * 0.85;
        this.parkState.ball.y = this.playerPos.y + 1.25;
        this.parkState.ball.z = this.playerPos.z - Math.cos(this.yaw) * 0.85;
      }
      if (this.mode !== 'multiplayer') {
        if (events.scored) {
          this.handleParkSfx({ kind: 'swish' });
        } else if (events.bounced) {
          this.handleParkSfx({ kind: 'bounce' });
        }
        if (events.binKnockedIds.length > 0) {
          this.handleParkSfx({ kind: 'bin', x: this.playerPos.x, y: 0.4, z: this.playerPos.z });
        }
      }
      this.parkVisuals.update(this.parkState, this.elapsedTime, dt, nowMs);
    }

    // Step Mini Shop Items, Arcade Air Hockey, and Skateboards 3D visuals
    if (this.cityVisuals) {
      const nowMs = Date.now();
      const cityActors = [
        {
          id: this.localPlayerId || 'local',
          x: this.playerPos.x,
          y: this.playerPos.y,
          z: this.playerPos.z,
          alive: this.alive,
        },
        ...Array.from(this.remotePlayers.entries()).map(([id, r]) => ({
          id,
          x: r.currentPos.x,
          y: r.currentPos.y,
          z: r.currentPos.z,
          alive: r.alive,
        })),
      ];
      if (this.mode !== 'multiplayer') {
        stepCityFeaturesSimulation(this.cityState, dt, cityActors, {}, nowMs);
      }
      // Position held shop items in holders' hands
      for (const item of this.cityState.shopItems) {
        if (!item.holderId) continue;
        if (item.holderId === this.localPlayerId) {
          item.x = this.playerPos.x - Math.sin(this.yaw + 0.35) * 0.68;
          item.y = this.playerPos.y + 1.15;
          item.z = this.playerPos.z - Math.cos(this.yaw + 0.35) * 0.68;
        } else {
          const rp = this.remotePlayers.get(item.holderId);
          if (rp) {
            item.x = rp.currentPos.x - Math.sin(rp.currentYaw + 0.35) * 0.65;
            item.y = rp.currentPos.y + 1.15;
            item.z = rp.currentPos.z - Math.cos(rp.currentYaw + 0.35) * 0.65;
          }
        }
      }
      this.cityVisuals.update(this.cityState, this.elapsedTime, dt);
    }

    // Step Extreme Amusement Park Rides (local sim in Explore/Practice, smooth interpolation in MP)
    if (this.ridesVisuals) {
      if (this.mode !== 'multiplayer') {
        const activeIds = new Set<string>([this.localPlayerId || 'local']);
        const ev = stepRidesSimulation(this.ridesState, dt, activeIds);
        if (ev.coasterLaunched) this.handleRidesSfx({ kind: 'coaster_launch' });
        if (ev.coasterBraked) this.handleRidesSfx({ kind: 'coaster_brake' });
        if (ev.coasterFinished) this.handleRidesSfx({ kind: 'coaster_finish' });
        if (ev.towerLocked) this.handleRidesSfx({ kind: 'tower_lock' });
        if (ev.towerAscending) this.handleRidesSfx({ kind: 'tower_ascend' });
        if (ev.towerTopPause) this.handleRidesSfx({ kind: 'tower_top' });
        if (ev.towerDrop) this.handleRidesSfx({ kind: 'tower_drop' });
        if (ev.towerBraked) this.handleRidesSfx({ kind: 'tower_brake' });
        if (ev.towerFinished) this.handleRidesSfx({ kind: 'tower_finish' });
        if (ev.rapidsLaunched) this.handleRidesSfx({ kind: 'rapids_launch' });
        if (ev.rapidsDrop) this.handleRidesSfx({ kind: 'rapids_drop' });
        if (ev.rapidsWaterfall) this.handleRidesSfx({ kind: 'rapids_waterfall' });
        if (ev.rapidsBumped) this.handleRidesSfx({ kind: 'rapids_bump' });
        if (ev.rapidsFinished) this.handleRidesSfx({ kind: 'rapids_finish' });
        if (ev.ferrisDoorOpened) this.handleRidesSfx({ kind: 'ferris_open' });
        if (ev.ferrisDoorLocked) this.handleRidesSfx({ kind: 'ferris_lock' });
        if (ev.ferrisDeparted) this.handleRidesSfx({ kind: 'ferris_depart' });
        if (ev.ferrisArrived) this.handleRidesSfx({ kind: 'ferris_arrive' });
      }

      // Smooth wrap-around interpolation + dead-reckoning for coaster S, tower height, rapids raft, and ferris wheel
      const rState = this.ridesState.rapids.raft;
      const fState = this.ridesState.ferris;
      if (this.mode !== 'multiplayer') {
        this.coasterSInterp = this.ridesState.coaster.s;
        this.towerHeightInterp = this.ridesState.tower.height;
        this.ferrisThetaInterp = fState.theta;
        this.ferrisSwayInterp = fState.cabinSway;
        this.ferrisDoorInterp = fState.doorOpen;
        this.rapidsInterp.x = rState.x;
        this.rapidsInterp.y = rState.y;
        this.rapidsInterp.z = rState.z;
        this.rapidsInterp.yaw = rState.yaw;
        this.rapidsInterp.pitch = rState.pitch;
        this.rapidsInterp.roll = rState.roll;
        this.rapidsInterp.speed = rState.speed;
        this.rapidsInterp.vx = rState.vx;
        this.rapidsInterp.vz = rState.vz;
        this.rapidsInterp.inTunnel = rState.inTunnel;
        this.rapidsInterp.inWaterfall = rState.inWaterfall;
        this.rapidsInterp.inWhirlpool = rState.inWhirlpool;
        this.rapidsInterp.splashIntensity = rState.splashIntensity;
        this.rapidsInterp.bumpIntensity = rState.bumpIntensity;
      } else {
        if (this.ridesState.coaster.phase === 'running') {
          this.coasterSInterp =
            (((this.coasterSInterp + (this.ridesState.coaster.speed * dt) / COASTER_TRACK_LENGTH) % 1) + 1) % 1;
        }
        let diffS = this.ridesState.coaster.s - this.coasterSInterp;
        if (diffS < -0.5) diffS += 1.0;
        if (diffS > 0.5) diffS -= 1.0;
        if (Math.abs(diffS) > 0.12) {
          this.coasterSInterp = this.ridesState.coaster.s;
        } else {
          const blendRate = this.ridesState.coaster.phase === 'running' ? 8 : 15;
          this.coasterSInterp = (((this.coasterSInterp + diffS * Math.min(1, dt * blendRate)) % 1) + 1) % 1;
        }

        const tPhase = this.ridesState.tower.phase;
        if (tPhase === 'ascending' || tPhase === 'dropping' || tPhase === 'braking') {
          this.towerHeightInterp = THREE.MathUtils.clamp(
            this.towerHeightInterp + this.ridesState.tower.velY * dt,
            0,
            28
          );
          this.towerHeightInterp = THREE.MathUtils.damp(this.towerHeightInterp, this.ridesState.tower.height, 9, dt);
        } else {
          this.towerHeightInterp = THREE.MathUtils.damp(this.towerHeightInterp, this.ridesState.tower.height, 15, dt);
        }

        // Smooth dead-reckoning + error correction for circular Water Rapids raft
        if (rState.phase === 'running') {
          this.rapidsInterp.x += rState.vx * dt;
          this.rapidsInterp.y += rState.vy * dt;
          this.rapidsInterp.z += rState.vz * dt;
          this.rapidsInterp.yaw += rState.angVelY * dt;
        }
        const snapDist = Math.hypot(rState.x - this.rapidsInterp.x, rState.z - this.rapidsInterp.z);
        if (snapDist > 9.0) {
          this.rapidsInterp.x = rState.x;
          this.rapidsInterp.y = rState.y;
          this.rapidsInterp.z = rState.z;
          this.rapidsInterp.yaw = rState.yaw;
        } else {
          const blend = rState.phase === 'running' ? 11 : 14;
          this.rapidsInterp.x = THREE.MathUtils.damp(this.rapidsInterp.x, rState.x, blend, dt);
          this.rapidsInterp.y = THREE.MathUtils.damp(this.rapidsInterp.y, rState.y, blend, dt);
          this.rapidsInterp.z = THREE.MathUtils.damp(this.rapidsInterp.z, rState.z, blend, dt);
          let dyaw = rState.yaw - this.rapidsInterp.yaw;
          while (dyaw > Math.PI) dyaw -= Math.PI * 2;
          while (dyaw < -Math.PI) dyaw += Math.PI * 2;
          this.rapidsInterp.yaw += dyaw * Math.min(1, dt * blend);
        }
        this.rapidsInterp.pitch = THREE.MathUtils.damp(this.rapidsInterp.pitch, rState.pitch, 12, dt);
        this.rapidsInterp.roll = THREE.MathUtils.damp(this.rapidsInterp.roll, rState.roll, 12, dt);
        this.rapidsInterp.speed = rState.speed;
        this.rapidsInterp.vx = rState.vx;
        this.rapidsInterp.vz = rState.vz;
        this.rapidsInterp.inTunnel = rState.inTunnel;
        this.rapidsInterp.inWaterfall = rState.inWaterfall;
        this.rapidsInterp.inWhirlpool = rState.inWhirlpool;
        this.rapidsInterp.splashIntensity = rState.splashIntensity;
        this.rapidsInterp.bumpIntensity = rState.bumpIntensity;

        // Smooth dead-reckoning + error correction for Giant Ferris Wheel rotation
        if (fState.phase !== 'boarding') {
          this.ferrisThetaInterp += fState.omega * dt;
        }
        const thetaDiff = fState.theta - this.ferrisThetaInterp;
        if (Math.abs(thetaDiff) > 1.8) {
          this.ferrisThetaInterp = fState.theta;
        } else {
          const fBlend = fState.phase === 'boarding' ? 14 : 9;
          this.ferrisThetaInterp += thetaDiff * Math.min(1, dt * fBlend);
        }
        this.ferrisSwayInterp = THREE.MathUtils.damp(this.ferrisSwayInterp, fState.cabinSway, 10, dt);
        this.ferrisDoorInterp = THREE.MathUtils.damp(this.ferrisDoorInterp, fState.doorOpen, 12, dt);
      }

      // Wind intensity & ride audio loop while riding
      let windIntensity = 0;
      const nowMs = performance.now();
      if (this.localRideSeat?.ride === 'coaster' && this.ridesState.coaster.phase === 'running') {
        const spd = this.ridesState.coaster.speed;
        if (this.ridesState.coaster.s < COASTER_LIFT_END_S && nowMs - this.lastLiftClickAt > 230) {
          this.lastLiftClickAt = nowMs;
          sound.playCoasterLiftClick();
        }
        if (spd > 15) {
          windIntensity = Math.min(1, (spd - 15) / 22);
          if (nowMs - this.lastWindSfxAt > 220) {
            this.lastWindSfxAt = nowMs;
            sound.playRideWindBurst(windIntensity);
          }
          if (spd > 28) {
            this.cameraShake = Math.max(this.cameraShake, Math.min(0.08, (spd - 28) * 0.0045));
          }

          // Check Track Danger Hazards (Fire Rings, Sawblade Gates, Laser Portals)
          let activeHazardId: string | null = null;
          for (const haz of COASTER_HAZARDS) {
            const ds = Math.abs(this.coasterSInterp - haz.s);
            const wrapDs = Math.min(ds, 1 - ds);
            if (wrapDs < 0.018) {
              activeHazardId = haz.id;
              if (this.lastCoasterHazardId !== haz.id) {
                this.lastCoasterHazardId = haz.id;
                sound.playCoasterHazardWhoosh(haz.kind);
                this.cameraShake = Math.max(this.cameraShake, 0.22);
                const msg = this.mode !== 'multiplayer' ? `${haz.label} +5 Coins` : haz.label;
                this.showTrickBanner(msg);
                if (this.mode !== 'multiplayer') {
                  this.localCoins += 5;
                }
                if (haz.kind === 'fire_ring') {
                  this.spawnParticles(haz.pos.x, haz.pos.y + 0.8, haz.pos.z, 0xf97316, 12, 9);
                }
              }
              break;
            }
          }
          if (!activeHazardId && this.lastCoasterHazardId) {
            // Clear once we leave the gate radius
            const prevHaz = COASTER_HAZARDS.find((h) => h.id === this.lastCoasterHazardId);
            if (prevHaz) {
              const ds = Math.abs(this.coasterSInterp - prevHaz.s);
              if (Math.min(ds, 1 - ds) > 0.03) {
                this.lastCoasterHazardId = null;
              }
            }
          }

          const sample = evaluateCoasterTrack(this.coasterSInterp);
          if ((sample.inLoop || spd > 30) && nowMs - this.lastScreamSfxAt > 2900) {
            this.lastScreamSfxAt = nowMs;
            sound.playFunnyScream(sample.inLoop ? 1.22 : 1.0);
          }
        }
      } else if (this.localRideSeat?.ride === 'tower') {
        const tp = this.ridesState.tower.phase;
        if (tp === 'ascending' && nowMs - this.lastLiftClickAt > 360) {
          this.lastLiftClickAt = nowMs;
          sound.playCoasterLiftClick();
        } else if (tp === 'dropping') {
          windIntensity = Math.min(1, Math.abs(this.ridesState.tower.velY) / 24);
          if (nowMs - this.lastWindSfxAt > 200) {
            this.lastWindSfxAt = nowMs;
            sound.playRideWindBurst(1.0);
          }
        }
      }

      if (this.localRideSeat?.ride === 'rapids') {
        const activeRapids = this.ridesState.rapids.raft.phase === 'running';
        sound.updateRapidsAudio(
          activeRapids,
          Math.min(1.4, this.rapidsInterp.speed / 14.0),
          this.rapidsInterp.inWaterfall,
          this.rapidsInterp.inTunnel
        );
        if (activeRapids && this.rapidsInterp.speed > 13.5) {
          windIntensity = Math.min(0.65, (this.rapidsInterp.speed - 13.5) / 10);
          this.cameraShake = Math.max(this.cameraShake, Math.min(0.06, (this.rapidsInterp.speed - 13.5) * 0.004));
        }
      } else {
        sound.updateRapidsAudio(false, 0, false, false);
      }

      this.ridesVisuals.update(
        this.ridesState,
        this.elapsedTime,
        dt,
        this.coasterSInterp,
        this.towerHeightInterp,
        windIntensity
      );
      if (this.rapidsVisuals) {
        this.rapidsVisuals.update(
          this.rapidsInterp,
          this.elapsedTime,
          dt,
          this.localRideSeat?.ride === 'rapids'
        );
      }
      if (this.ferrisVisuals) {
        this.ferrisVisuals.update(
          fState,
          this.elapsedTime,
          this.ferrisThetaInterp,
          this.ferrisSwayInterp,
          this.ferrisDoorInterp,
          this.quality === 'low'
        );
      }
      const insideFerris = this.localRideSeat?.ride === 'ferris';
      const distToFerrisHub = Math.hypot(this.playerPos.x - FERRIS_HUB.x, this.playerPos.z - FERRIS_HUB.z);
      sound.updateFerrisAudio(
        insideFerris || distToFerrisHub < 55,
        Math.abs(fState.omega) / FERRIS_HUB.cruiseOmega,
        insideFerris ? THREE.MathUtils.clamp((this.playerPos.y - 2) / 52, 0, 1) : 0,
        insideFerris
      );
    }

    const now = performance.now();
    for (const dm of this.practiceDummies) {
      if (now < dm.downUntil) {
        dm.group.rotation.x = THREE.MathUtils.damp(dm.group.rotation.x, Math.PI * 0.48, 12, dt);
      } else {
        dm.group.rotation.x = THREE.MathUtils.damp(dm.group.rotation.x, 0, 10, dt);
        dm.group.position.x = dm.baseX + Math.sin(this.elapsedTime * dm.speed + dm.phase) * dm.ampX;
        dm.group.position.z = dm.baseZ + Math.cos(this.elapsedTime * dm.speed + dm.phase) * dm.ampZ;
      }
    }

    // Update Mega Go-Kart Racing Circuit Lights
    if (this.circuitVisuals) {
      this.circuitVisuals.update(this.matchPhase, this.raceCountdownRemaining, this.elapsedTime);
    }
    if (this.mode === 'menu') {
      this.stepKartVisualsAndParked(dt);
    }
  }

  private stepKartVisualsAndParked(dt: number) {
    for (let i = 0; i < this.kartVisuals.length; i++) {
      const kv = this.kartVisuals[i];
      const k = this.raceState.karts[i];
      if (!k) {
        kv.root.visible = false;
        continue;
      }

      // Smoothly glide & damp knocked unmanned karts in Explore/Practice
      if (this.mode !== 'multiplayer' && !k.driverId && (Math.abs(k.vx) > 0.04 || Math.abs(k.vz) > 0.04)) {
        k.x += k.vx * dt;
        k.z += k.vz * dt;
        const damp = Math.max(0, 1 - 5.5 * dt);
        k.vx *= damp;
        k.vz *= damp;
        const qUnmanned = clampKartToCircuit(k, dt, false);
        k.y += (qUnmanned.groundY + 0.02 - k.y) * Math.min(1, dt * 20);
        k.speed = k.vx * (-Math.sin(k.yaw)) + k.vz * (-Math.cos(k.yaw));
        if (Math.hypot(k.vx, k.vz) < 0.05) {
          k.vx = 0;
          k.vz = 0;
          k.speed = 0;
        }
      }

      let interp = this.kartVisualInterp[i];
      if (!interp) {
        interp = { x: k.x, y: k.y, z: k.z, yaw: k.yaw, pitch: k.pitch, roll: k.roll, init: false };
        this.kartVisualInterp[i] = interp;
      }

      const isLocal = k.id === this.localKartId;
      if (isLocal || !interp.init || Math.hypot(k.x - interp.x, k.z - interp.z) > 16) {
        interp.x = k.x;
        interp.y = k.y;
        interp.z = k.z;
        interp.yaw = k.yaw;
        interp.pitch = k.pitch;
        interp.roll = k.roll;
        interp.init = true;
      } else {
        // Dead-reckon remote karts slightly and damp cleanly to remove 20Hz network stutter
        const isRemoteDriven = this.mode === 'multiplayer' && Boolean(k.driverId);
        const alpha = 1 - Math.exp(-(isRemoteDriven ? 16 : 26) * dt);
        const predX = isRemoteDriven ? k.x + k.vx * Math.min(0.04, dt) : k.x;
        const predZ = isRemoteDriven ? k.z + k.vz * Math.min(0.04, dt) : k.z;
        interp.x += (predX - interp.x) * alpha;
        interp.y += (k.y - interp.y) * alpha;
        interp.z += (predZ - interp.z) * alpha;
        interp.pitch += (k.pitch - interp.pitch) * alpha;
        interp.roll += (k.roll - interp.roll) * alpha;
        let dyaw = k.yaw - interp.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        interp.yaw += dyaw * alpha;
      }

      kv.root.visible = true;
      kv.root.position.set(interp.x, interp.y, interp.z);
      kv.root.rotation.set(interp.pitch, interp.yaw, interp.roll, 'YXZ');
      kv.frontLeftPivot.rotation.y = -k.steer * 0.44;
      kv.frontRightPivot.rotation.y = -k.steer * 0.44;
      kv.steeringWheel.rotation.z = -k.steer * 0.55;

      const wheelSpin = k.speed * dt * 3.8;
      for (let w = 0; w < kv.wheelMeshes.length; w++) {
        kv.wheelMeshes[w].rotation.x -= wheelSpin;
      }

      kv.boostFlameLeft.visible = k.boosting;
      kv.boostFlameRight.visible = k.boosting;
      if (k.boosting) {
        const flicker = 0.85 + Math.sin(this.elapsedTime * 38 + i) * 0.25;
        kv.boostFlameLeft.scale.set(1, 1, flicker);
        kv.boostFlameRight.scale.set(1, 1, flicker);
      }

      kv.setColor(k.bodyColor, k.accentColor);
      kv.setBraking(isLocal ? Boolean(this.localKartBody.braking) : k.speed < -0.5);
      kv.driverHead.rotation.z = k.steer * 0.18;
      kv.driverTorso.rotation.z = k.steer * 0.1;

      if (k.driverId) {
        let driverColor = k.bodyColor;
        let driverName = k.driverName || 'Racer';
        if (k.driverId === this.localPlayerId) {
          driverName = 'You';
          driverColor = k.bodyColor;
        } else {
          const rp = this.remotePlayers.get(k.driverId);
          if (rp) {
            driverColor = rp.color;
            driverName = rp.name;
          }
        }
        kv.setDriver(driverName, driverColor);
        if (k.driverId === this.localPlayerId) {
          kv.nameplate.visible = false;
        }
      } else {
        kv.setDriver(null, null);
      }

      if (k.drifting && Math.abs(k.speed) > 6 && Math.random() < 0.35) {
        const backX = Math.sin(interp.yaw) * 0.85;
        const backZ = Math.cos(interp.yaw) * 0.85;
        this.spawnParticles(interp.x + backX, interp.y + 0.16, interp.z + backZ, 0xe2e8f0, 1, 2.2);
      }
    }
  }

  private stepProjectilesAndParticles(dt: number, worldTimeSec: number) {
    const doorClosedMask = this.buildDoorClosedMask();

    for (const p of this.projectilePool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const subSteps = 3;
      const subDt = dt / subSteps;
      let hit = false;

      for (let s = 0; s < subSteps; s++) {
        p.vel.y -= p.gravity * subDt;
        p.pos.addScaledVector(p.vel, subDt);

        if (p.isLocalPractice) {
          for (const dm of this.practiceDummies) {
            if (performance.now() < dm.downUntil) continue;
            const dist = Math.hypot(
              p.pos.x - dm.group.position.x,
              p.pos.y - (dm.group.position.y + 1.3),
              p.pos.z - dm.group.position.z
            );
            if (dist < 0.95) {
              p.active = false;
              p.mesh.visible = false;
              dm.downUntil = performance.now() + 2200;
              this.practiceScore += 1;
              sound.playHitmarker(true);
              this.triggerImpactFX(p.weapon, p.pos.x, p.pos.y, p.pos.z, true);
              hit = true;
              break;
            }
          }
          if (hit) break;
        }

        if (
          p.ownerId === this.localPlayerId &&
          this.activeChallengeRef?.type === 'target_shoot' &&
          this.activeChallengeRef.phase === 'active'
        ) {
          for (const tIdx of this.activeChallengeRef.activeTargetIndices) {
            const tSpec = TARGET_SHOOT_LAYOUT[tIdx];
            if (!tSpec) continue;
            if (Math.hypot(p.pos.x - tSpec.x, p.pos.y - tSpec.y, p.pos.z - tSpec.z) <= tSpec.radius + 0.35) {
              p.active = false;
              p.mesh.visible = false;
              sound.playHitmarker(true);
              this.spawnParticles(tSpec.x, tSpec.y, tSpec.z, 0xfacc15, 12, 7);
              this.callbacks.onChallengeTargetHitEmit?.(tIdx);
              hit = true;
              break;
            }
          }
          if (hit) break;
        }

        if (checkWorldHitPoint(p.pos.x, p.pos.y, p.pos.z, worldTimeSec, doorClosedMask)) {
          p.active = false;
          p.mesh.visible = false;
          if (p.isLocalPractice || p.ownerId === this.localPlayerId) {
            this.triggerImpactFX(p.weapon, p.pos.x, p.pos.y, p.pos.z, false);
          }
          hit = true;
          break;
        }
      }

      if (!hit) {
        p.mesh.position.copy(p.pos);
        if (p.weapon === 'banana') {
          p.mesh.rotation.x += dt * 12;
          p.mesh.rotation.z += dt * 9;
        } else {
          _v2.copy(p.pos).add(p.vel);
          p.mesh.lookAt(_v2);
        }
      }
    }

    for (const pt of this.particlePool) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.vel.y -= 18 * dt;
      pt.pos.addScaledVector(pt.vel, dt);
      pt.mesh.position.copy(pt.pos);
      const s = pt.scale * (pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(Math.max(0.01, s));
    }
  }

  private stepRemotePlayers(dt: number) {
    for (const [id, r] of this.remotePlayers.entries()) {
      const drivingKart = this.raceState.karts.some((k) => k.driverId === id);
      if (drivingKart) {
        r.visual.root.visible = false;
        continue;
      }
      r.visual.root.visible = r.alive || r.ragdollTime > 0;

      if (r.alive) {
        // Check if remote player is seated in Roller Coaster or Free Fall Tower
        let coasterSeatIdx = -1;
        for (const [sid, pid] of Object.entries(this.ridesState.coaster.seats)) {
          if (pid === id) {
            coasterSeatIdx = Number(sid.split('-')[1]) || 0;
            break;
          }
        }
        let towerSeatIdx = -1;
        if (coasterSeatIdx < 0) {
          for (const [sid, pid] of Object.entries(this.ridesState.tower.seats)) {
            if (pid === id) {
              towerSeatIdx = Number(sid.split('-')[1]) || 0;
              break;
            }
          }
        }
        let rapidsSeatIdx = -1;
        if (coasterSeatIdx < 0 && towerSeatIdx < 0) {
          for (const [sid, pid] of Object.entries(this.ridesState.rapids.raft.seats)) {
            if (pid === id) {
              rapidsSeatIdx = Number(sid.split('-')[1]) || 0;
              break;
            }
          }
        }
        const ferrisOcc =
          coasterSeatIdx < 0 && towerSeatIdx < 0 && rapidsSeatIdx < 0
            ? this.ridesState.ferris?.occupants?.[id]
            : undefined;

        if (coasterSeatIdx >= 0) {
          const tf = getCoasterSeatTransform(coasterSeatIdx, this.coasterSInterp);
          r.currentPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
          r.visual.root.position.copy(r.currentPos);
          r.visual.root.quaternion.set(tf.quat.x, tf.quat.y, tf.quat.z, tf.quat.w);
          const thrilling = this.ridesState.coaster.phase === 'running' && this.ridesState.coaster.speed > 15;
          const flail = thrilling ? Math.sin(this.elapsedTime * 16 + coasterSeatIdx) * 0.38 : 0;
          r.visual.leftLeg.rotation.x = -1.25;
          r.visual.rightLeg.rotation.x = -1.25;
          r.visual.leftArm.rotation.x = thrilling ? -2.6 + flail : -0.3;
          r.visual.rightArm.rotation.x = thrilling ? -2.6 - flail : -0.3;
        } else if (towerSeatIdx >= 0) {
          const tf = getTowerSeatTransform(towerSeatIdx, this.towerHeightInterp);
          r.currentPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
          r.visual.root.position.copy(r.currentPos);
          r.visual.root.rotation.set(0, tf.yaw, 0);
          const dropping = this.ridesState.tower.phase === 'dropping';
          const flail = dropping ? Math.sin(this.elapsedTime * 20 + towerSeatIdx) * 0.45 : 0;
          r.visual.leftLeg.rotation.x = -1.2;
          r.visual.rightLeg.rotation.x = -1.2;
          r.visual.leftArm.rotation.x = dropping ? -2.75 + flail : -0.25;
          r.visual.rightArm.rotation.x = dropping ? -2.75 - flail : -0.25;
        } else if (rapidsSeatIdx >= 0) {
          const tf = getRapidsSeatTransform(rapidsSeatIdx, this.rapidsInterp);
          r.currentPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
          r.visual.root.position.copy(r.currentPos);
          r.visual.root.rotation.set(tf.pitch * 0.65, tf.yaw, tf.roll * 0.65, 'YXZ');
          const rushing = this.ridesState.rapids.raft.phase === 'running' && this.rapidsInterp.speed > 11;
          const sway = rushing ? Math.sin(this.elapsedTime * 12 + rapidsSeatIdx) * 0.3 : 0;
          r.visual.leftLeg.rotation.x = -1.18;
          r.visual.rightLeg.rotation.x = -1.18;
          r.visual.leftArm.rotation.x = rushing ? -2.1 + sway : -0.45;
          r.visual.rightArm.rotation.x = rushing ? -2.1 - sway : -0.45;
        } else if (ferrisOcc) {
          const tf = getFerrisSlotTransform(
            ferrisOcc.cabinIndex,
            ferrisOcc.slotIndex,
            ferrisOcc.posture,
            this.ferrisThetaInterp,
            this.ferrisSwayInterp
          );
          r.currentPos.set(tf.pos.x, tf.pos.y, tf.pos.z);
          r.visual.root.position.copy(r.currentPos);
          r.visual.root.rotation.set(0, tf.yaw, 0);
          const sitLeg = ferrisOcc.posture === 'sit' ? -1.22 : 0;
          r.visual.leftLeg.rotation.x = sitLeg;
          r.visual.rightLeg.rotation.x = sitLeg;
          r.visual.leftArm.rotation.x = ferrisOcc.posture === 'sit' ? -0.28 : -0.15;
          r.visual.rightArm.rotation.x = ferrisOcc.posture === 'sit' ? -0.28 : -0.15;
        } else {
          r.visual.root.rotation.set(0, r.currentYaw, 0);
          const alpha = 1 - Math.exp(-15 * dt);
          _v3.copy(r.currentPos);
          r.currentPos.lerp(r.targetPos, alpha);
          r.visual.root.position.copy(r.currentPos);

          let diff = r.targetYaw - r.currentYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          r.currentYaw += diff * alpha;
          r.visual.root.rotation.y = r.currentYaw;

          const speed = r.currentPos.distanceTo(_v3) / Math.max(dt, 0.001);
          const swing = speed > 0.6 ? Math.sin(this.elapsedTime * 11) * 0.55 : 0;
          r.visual.leftLeg.rotation.x = swing;
          r.visual.rightLeg.rotation.x = -swing;
          r.visual.leftArm.rotation.x = -swing * 0.7;
          r.visual.rightArm.rotation.x = 0;
        }
      } else if (r.ragdollTime > 0) {
        r.ragdollTime -= dt;
        r.ragdollVel.y -= 20 * dt;
        r.visual.bodyGroup.position.addScaledVector(r.ragdollVel, dt);
        if (r.visual.bodyGroup.position.y < 0.35) {
          r.visual.bodyGroup.position.y = 0.35;
          r.ragdollVel.y = Math.abs(r.ragdollVel.y) * 0.4;
          r.ragdollVel.multiplyScalar(0.8);
        }
        r.visual.bodyGroup.rotation.x += dt * 7;
        r.visual.bodyGroup.rotation.z += dt * 5;
      }
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(rawDt, 0.05);

    if (now < this.hitstopUntil) {
      this.scheduleNextFrame();
      return;
    }

    this.elapsedTime += dt;
    const worldTimeSec = (Date.now() + this.serverTimeOffsetMs) / 1000;

    this.stepWorldProps(dt, worldTimeSec);

    if (this.mode === 'menu') {
      const angle = this.elapsedTime * 0.14;
      this.camera.position.set(Math.cos(angle) * 46, 20 + Math.sin(this.elapsedTime * 0.35) * 3, Math.sin(angle) * 46);
      this.camera.lookAt(0, 2.5, 0);
    } else {
      if (this.reloadEndAt > 0 && now >= this.reloadEndAt) {
        this.ammo[this.currentWeapon] = WEAPONS[this.currentWeapon].maxAmmo;
        this.reloadEndAt = 0;
      }

      if (this.mouseDown || this.touchShooting) {
        this.tryShoot(now);
      }

      this.resolvePhysics(dt, worldTimeSec);
      this.stepKartVisualsAndParked(dt);
      this.stepProjectilesAndParticles(dt, worldTimeSec);
      this.stepRemotePlayers(dt);

      const bobY = Math.sin(this.walkBobTime * 2) * 0.045;
      const bobX = Math.cos(this.walkBobTime) * 0.03;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 12, dt);
      const shakeX = (Math.random() - 0.5) * this.cameraShake;
      const shakeY = (Math.random() - 0.5) * this.cameraShake;

      if (this.alive) {
        if (this.localKartId) {
          const kart = this.raceState.karts.find((k) => k.id === this.localKartId);
          if (kart) {
            if (!this.draggingLook) {
              this.kartLookOffsetYaw = THREE.MathUtils.damp(this.kartLookOffsetYaw, 0, 2.2, dt);
            }
            const lookBack = Boolean(this.keys['KeyC']);
            const viewYaw = kart.yaw + this.kartLookOffsetYaw + (lookBack ? Math.PI : 0);
            const fwdX = -Math.sin(viewYaw);
            const fwdZ = -Math.cos(viewYaw);
            const rightX = Math.cos(viewYaw);
            const rightZ = -Math.sin(viewYaw);
            const speedNorm = Math.min(1.2, Math.abs(kart.speed) / KART_MAX_SPEED);
            const targetCamDist = 5.3 + speedNorm * 0.8 + (kart.boosting ? 0.55 : 0);
            const slopePitchOnly = kart.pitch - (this.localKartBody.accelPitch ?? 0);
            const targetCamHeight = 2.42 - Math.sin(slopePitchOnly) * 1.25;
            this.kartCamDistSmooth = THREE.MathUtils.damp(this.kartCamDistSmooth, targetCamDist, 7, dt);
            this.kartCamHeightSmooth = THREE.MathUtils.damp(this.kartCamHeightSmooth, targetCamHeight, 9, dt);

            const apexLead = lookBack ? 0 : kart.steer * 0.55;
            const desiredX = kart.x - fwdX * this.kartCamDistSmooth + rightX * (apexLead * 0.3);
            const desiredY = kart.y + this.kartCamHeightSmooth;
            const desiredZ = kart.z - fwdZ * this.kartCamDistSmooth + rightZ * (apexLead * 0.3);
            const lookX = kart.x + fwdX * 3.4 + rightX * apexLead;
            const lookY = kart.y + 1.0 + Math.sin(slopePitchOnly) * 0.7;
            const lookZ = kart.z + fwdZ * 3.4 + rightZ * apexLead;

            if (!this.kartCamInitialized) {
              this.kartCamDistSmooth = targetCamDist;
              this.kartCamHeightSmooth = targetCamHeight;
              this.kartCamPos.set(
                kart.x - fwdX * targetCamDist + rightX * (apexLead * 0.3),
                kart.y + targetCamHeight,
                kart.z - fwdZ * targetCamDist + rightZ * (apexLead * 0.3)
              );
              this.kartCamLook.set(lookX, lookY, lookZ);
              this.kartCamInitialized = true;
            } else {
              this.kartCamPos.x = THREE.MathUtils.damp(this.kartCamPos.x, desiredX, 14, dt);
              this.kartCamPos.y = THREE.MathUtils.damp(this.kartCamPos.y, desiredY, 11, dt);
              this.kartCamPos.z = THREE.MathUtils.damp(this.kartCamPos.z, desiredZ, 14, dt);
              this.kartCamLook.x = THREE.MathUtils.damp(this.kartCamLook.x, lookX, 17, dt);
              this.kartCamLook.y = THREE.MathUtils.damp(this.kartCamLook.y, lookY, 14, dt);
              this.kartCamLook.z = THREE.MathUtils.damp(this.kartCamLook.z, lookZ, 17, dt);
            }

            if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
            this.camera.position.set(this.kartCamPos.x + shakeX, this.kartCamPos.y + shakeY, this.kartCamPos.z);
            this.camera.lookAt(this.kartCamLook);

            const targetKartFov = 76 + speedNorm * 13 + (kart.boosting ? 5 : 0);
            if (Math.abs(this.camera.fov - targetKartFov) > 0.1) {
              this.camera.fov = THREE.MathUtils.damp(this.camera.fov, Math.min(94, targetKartFov), 7, dt);
              this.camera.updateProjectionMatrix();
            }
          }
        } else if (this.localRideSeat) {
          if (this.localRideSeat.ride === 'coaster') {
            const tf = getCoasterSeatTransform(this.localRideSeat.seatIndex, this.coasterSInterp);
            _qSeat.set(tf.quat.x, tf.quat.y, tf.quat.z, tf.quat.w);

            if (this.rideThirdPerson) {
              // 3rd Person Chase Camera behind & above coaster train
              this.camera.position.set(
                tf.pos.x - tf.forward.x * 5.8 + tf.up.x * 2.5 + shakeX,
                tf.pos.y - tf.forward.y * 5.8 + tf.up.y * 2.5 + shakeY,
                tf.pos.z - tf.forward.z * 5.8 + tf.up.z * 2.5
              );
              this.camera.up.set(tf.up.x, tf.up.y, tf.up.z);
              this.camera.lookAt(
                tf.pos.x + tf.forward.x * 2.2 + tf.up.x * 0.6,
                tf.pos.y + tf.forward.y * 2.2 + tf.up.y * 0.6,
                tf.pos.z + tf.forward.z * 2.2 + tf.up.z * 0.6
              );
              this.camera.up.set(0, 1, 0);
            } else {
              // 1st Person Coaster POV aligned to loops & banking + free look
              this.camera.position.set(tf.eyePos.x + shakeX, tf.eyePos.y + shakeY, tf.eyePos.z);
              _euler.set(this.rideLookOffsetPitch, this.rideLookOffsetYaw, 0, 'YXZ');
              _qLook.setFromEuler(_euler);
              this.camera.quaternion.copy(_qSeat).multiply(_qLook);
            }

            if (this.localThirdPersonAvatar) {
              this.localThirdPersonAvatar.root.visible = this.rideThirdPerson;
              if (this.rideThirdPerson) {
                this.localThirdPersonAvatar.root.position.set(tf.pos.x, tf.pos.y, tf.pos.z);
                this.localThirdPersonAvatar.root.quaternion.copy(_qSeat);
                const thrilling = this.ridesState.coaster.phase === 'running' && this.ridesState.coaster.speed > 15;
                const flail = thrilling ? Math.sin(this.elapsedTime * 16) * 0.38 : 0;
                this.localThirdPersonAvatar.leftLeg.rotation.x = -1.25;
                this.localThirdPersonAvatar.rightLeg.rotation.x = -1.25;
                this.localThirdPersonAvatar.leftArm.rotation.x = thrilling ? -2.6 + flail : -0.3;
                this.localThirdPersonAvatar.rightArm.rotation.x = thrilling ? -2.6 - flail : -0.3;
              }
            }

            const targetRideFov =
              this.ridesState.coaster.phase === 'running'
                ? 75 + Math.max(0, (this.ridesState.coaster.speed - 12) * 0.72)
                : 75;
            if (Math.abs(this.camera.fov - targetRideFov) > 0.1) {
              this.camera.fov = THREE.MathUtils.damp(this.camera.fov, Math.min(98, targetRideFov), 6, dt);
              this.camera.updateProjectionMatrix();
            }
          } else if (this.localRideSeat.ride === 'tower') {
            // Free Fall Tower Camera (1st-person or 3rd-person outside view)
            const tf = getTowerSeatTransform(this.localRideSeat.seatIndex, this.towerHeightInterp);
            const dropJitter = this.ridesState.tower.phase === 'dropping' ? (Math.random() - 0.5) * 0.09 : 0;

            if (this.rideThirdPerson) {
              const ang = (this.localRideSeat.seatIndex / TOWER_SEAT_COUNT) * Math.PI * 2 + this.rideLookOffsetYaw;
              this.camera.position.set(
                TOWER_POS.x + Math.cos(ang) * 9.5,
                Math.max(2.2, this.towerHeightInterp + 3.2 + this.rideLookOffsetPitch * 4.0),
                TOWER_POS.z + Math.sin(ang) * 9.5
              );
              this.camera.lookAt(TOWER_POS.x, this.towerHeightInterp + 0.8, TOWER_POS.z);
            } else {
              this.camera.position.set(
                tf.eyePos.x + shakeX + dropJitter,
                tf.eyePos.y + shakeY + dropJitter,
                tf.eyePos.z
              );
              this.camera.rotation.set(
                this.rideLookOffsetPitch,
                tf.yaw + this.rideLookOffsetYaw,
                0,
                'YXZ'
              );
            }

            if (this.localThirdPersonAvatar) {
              this.localThirdPersonAvatar.root.visible = this.rideThirdPerson;
              if (this.rideThirdPerson) {
                this.localThirdPersonAvatar.root.position.set(tf.pos.x, tf.pos.y, tf.pos.z);
                this.localThirdPersonAvatar.root.rotation.set(0, tf.yaw, 0);
                const dropping = this.ridesState.tower.phase === 'dropping';
                const flail = dropping ? Math.sin(this.elapsedTime * 20) * 0.45 : 0;
                this.localThirdPersonAvatar.leftLeg.rotation.x = -1.2;
                this.localThirdPersonAvatar.rightLeg.rotation.x = -1.2;
                this.localThirdPersonAvatar.leftArm.rotation.x = dropping ? -2.75 + flail : -0.25;
                this.localThirdPersonAvatar.rightArm.rotation.x = dropping ? -2.75 - flail : -0.25;
              }
            }

            const dropFov = this.ridesState.tower.phase === 'dropping' ? 88 : 75;
            if (Math.abs(this.camera.fov - dropFov) > 0.1) {
              this.camera.fov = THREE.MathUtils.damp(this.camera.fov, dropFov, 7, dt);
              this.camera.updateProjectionMatrix();
            }
          } else if (this.localRideSeat.ride === 'rapids') {
            // Extreme Water Rapids Camera (1st-person raft seat POV or 3rd-person chase cam)
            const tf = getRapidsSeatTransform(this.localRideSeat.seatIndex, this.rapidsInterp);
            const spd = this.rapidsInterp.speed;
            const waterJitter = this.ridesState.rapids.raft.phase === 'running' && spd > 12 ? (Math.random() - 0.5) * 0.045 : 0;

            if (this.rideThirdPerson) {
              const chaseAng = this.rapidsInterp.yaw + this.rideLookOffsetYaw;
              this.camera.position.set(
                this.rapidsInterp.x + Math.sin(chaseAng) * 7.8,
                Math.max(this.rapidsInterp.y + 1.8, this.rapidsInterp.y + 3.6 + this.rideLookOffsetPitch * 3.5),
                this.rapidsInterp.z + Math.cos(chaseAng) * 7.8
              );
              this.camera.lookAt(this.rapidsInterp.x, this.rapidsInterp.y + 0.85, this.rapidsInterp.z);
            } else {
              this.camera.position.set(
                tf.eyePos.x + shakeX + waterJitter,
                tf.eyePos.y + shakeY + waterJitter,
                tf.eyePos.z
              );
              this.camera.rotation.set(
                this.rideLookOffsetPitch + tf.pitch * 0.45,
                tf.yaw + this.rideLookOffsetYaw,
                tf.roll * 0.45,
                'YXZ'
              );
            }

            if (this.localThirdPersonAvatar) {
              this.localThirdPersonAvatar.root.visible = this.rideThirdPerson;
              if (this.rideThirdPerson) {
                this.localThirdPersonAvatar.root.position.set(tf.pos.x, tf.pos.y, tf.pos.z);
                this.localThirdPersonAvatar.root.rotation.set(tf.pitch * 0.65, tf.yaw, tf.roll * 0.65, 'YXZ');
                const rushing = this.ridesState.rapids.raft.phase === 'running' && spd > 11;
                const sway = rushing ? Math.sin(this.elapsedTime * 12) * 0.3 : 0;
                this.localThirdPersonAvatar.leftLeg.rotation.x = -1.18;
                this.localThirdPersonAvatar.rightLeg.rotation.x = -1.18;
                this.localThirdPersonAvatar.leftArm.rotation.x = rushing ? -2.1 + sway : -0.45;
                this.localThirdPersonAvatar.rightArm.rotation.x = rushing ? -2.1 - sway : -0.45;
              }
            }

            const rapidsFov =
              this.ridesState.rapids.raft.phase === 'running'
                ? 75 + Math.max(0, (spd - 8) * 0.85)
                : 75;
            if (Math.abs(this.camera.fov - rapidsFov) > 0.1) {
              this.camera.fov = THREE.MathUtils.damp(this.camera.fov, Math.min(92, rapidsFov), 6, dt);
              this.camera.updateProjectionMatrix();
            }
          } else if (this.localRideSeat.ride === 'ferris') {
            const occ = this.ridesState.ferris.occupants[this.localPlayerId];
            const cabinIdx = occ?.cabinIndex ?? this.localRideSeat.cabinIndex ?? 0;
            const slotIdx = occ?.slotIndex ?? this.localRideSeat.seatIndex;
            const posture = occ?.posture ?? 'sit';
            const tf = getFerrisSlotTransform(cabinIdx, slotIdx, posture, this.ferrisThetaInterp, this.ferrisSwayInterp);

            if (this.rideThirdPerson) {
              const orbitYaw = tf.yaw + this.rideLookOffsetYaw;
              const camX = tf.cabinCenterX + Math.sin(orbitYaw) * 6.8;
              let camZ = tf.cabinCenterZ + Math.cos(orbitYaw) * 6.8;
              if (Math.abs(camZ - FERRIS_HUB.z) < 2.8) {
                camZ = FERRIS_HUB.z + (camZ >= FERRIS_HUB.z ? 2.8 : -2.8);
              }
              const camY = Math.max(2.0, tf.cabinFloorY + 1.35 + this.rideLookOffsetPitch * 3.8);
              this.camera.position.set(camX + shakeX, camY + shakeY, camZ);
              this.camera.lookAt(tf.cabinCenterX, tf.cabinFloorY + 1.15, tf.cabinCenterZ);
            } else {
              const cx = THREE.MathUtils.clamp(tf.eyePos.x + shakeX, tf.cabinCenterX - 0.72, tf.cabinCenterX + 0.72);
              const cy = THREE.MathUtils.clamp(tf.eyePos.y + shakeY, tf.cabinFloorY + 0.36, tf.cabinFloorY + 1.96);
              const cz = THREE.MathUtils.clamp(tf.eyePos.z, tf.cabinCenterZ - 0.56, tf.cabinCenterZ + 0.56);
              this.camera.position.set(cx, cy, cz);
              this.camera.rotation.set(this.rideLookOffsetPitch, tf.yaw + this.rideLookOffsetYaw, 0, 'YXZ');
            }

            if (this.localThirdPersonAvatar) {
              this.localThirdPersonAvatar.root.visible = this.rideThirdPerson;
              if (this.rideThirdPerson) {
                this.localThirdPersonAvatar.root.position.set(tf.pos.x, tf.pos.y, tf.pos.z);
                this.localThirdPersonAvatar.root.rotation.set(0, tf.yaw, 0);
                const sitLeg = posture === 'sit' ? -1.22 : 0;
                this.localThirdPersonAvatar.leftLeg.rotation.x = sitLeg;
                this.localThirdPersonAvatar.rightLeg.rotation.x = sitLeg;
                this.localThirdPersonAvatar.leftArm.rotation.x = posture === 'sit' ? -0.28 : -0.15;
                this.localThirdPersonAvatar.rightArm.rotation.x = posture === 'sit' ? -0.28 : -0.15;
              }
            }

            if (Math.abs(this.camera.fov - 75) > 0.1) {
              this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 75, 6, dt);
              this.camera.updateProjectionMatrix();
            }
          }
        } else {
          if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
          const skateBobSuppress = this.localSkateboardId ? 0 : bobY;
          const skateEyeBump = this.localSkateboardId ? 0.14 : 0;
          const rollAngle = this.localSkateboardId ? this.skateRoll * 0.35 : 0;
          this.camera.position.set(
            this.playerPos.x + shakeX,
            this.playerPos.y + PLAYER_EYE_HEIGHT + skateBobSuppress + skateEyeBump + shakeY,
            this.playerPos.z
          );
          this.camera.rotation.set(this.pitch, this.yaw, rollAngle, 'YXZ');
        }
      } else {
        if (this.localThirdPersonAvatar) this.localThirdPersonAvatar.root.visible = false;
        this.camera.position.set(this.playerPos.x, Math.max(2, this.playerPos.y + 4.5), this.playerPos.z + 3.5);
        this.camera.lookAt(this.playerPos.x, Math.max(0, this.playerPos.y), this.playerPos.z);
      }

      const isCombatActive =
        this.mode === 'practice' ||
        (this.mode === 'multiplayer' &&
          this.currentGameMode !== 'race' &&
          (this.matchPhase === 'playing' || this.matchPhase === 'countdown'));
      const holdingBall = this.parkState.ball.holderId === this.localPlayerId;
      this.weaponMount.visible =
        isCombatActive && !holdingBall && !this.localSeatId && !this.slidingActive && !this.localRideSeat && !this.localKartId;

      this.weaponRecoil = THREE.MathUtils.damp(this.weaponRecoil, 0, 16, dt);
      const reloadTilt = this.reloadEndAt > now ? Math.sin(((this.reloadEndAt - now) / 300) * Math.PI) * 0.6 : 0;
      this.weaponMount.position.set(0.32 + bobX * 0.35, -0.28 + bobY * 0.35 - reloadTilt * 0.12, -0.45 + this.weaponRecoil * 0.12);
      this.weaponMount.rotation.set(this.weaponRecoil * 0.25 - reloadTilt * 0.7, 0, 0);

      if (this.mode === 'multiplayer' && !this.localKartId && now - this.lastMoveEmitAt >= 50) {
        this.lastMoveEmitAt = now;
        this.callbacks.onMoveEmit({
          x: this.playerPos.x,
          y: this.playerPos.y,
          z: this.playerPos.z,
          yaw: this.yaw,
          pitch: this.pitch,
          vx: this.playerVel.x,
          vy: this.playerVel.y,
          vz: this.playerVel.z,
        });
      }

      if (now - this.lastHudEmitAt >= 50) {
        this.lastHudEmitAt = now;
        const spec = WEAPONS[this.currentWeapon];
        const reloading = this.reloadEndAt > now;
        const reloadProgress = reloading ? 1 - (this.reloadEndAt - now) / spec.reloadTimeMs : 0;
        const district = getDistrictAt(this.playerPos.x, this.playerPos.z);
        const nearDoor = this.getNearestDoor();
        const interactCtx = this.getContextInteraction();
        const heldItem = this.getLocalHeldItem();
        const heldCat = heldItem ? getShopItemCatalog(heldItem.catalogId) : undefined;

        let rideName: string | null = null;
        let ridePhase: string | null = null;
        let rideSeatsOpen = 0;
        let rideCountdown = 0;
        let rideCanExit = false;
        let isFerrisRide = false;
        let ferrisCabinNumber = 1;
        let ferrisCabinRiders = 0;
        let ferrisPosture: FerrisPosture = 'sit';
        let ferrisDoorOpen = false;
        let ferrisExitRequested = false;
        let ferrisAltitudeMeters = 0;
        if (this.localRideSeat?.ride === 'coaster') {
          const c = this.ridesState.coaster;
          rideName = 'Mega Roller Coaster';
          ridePhase = c.phase;
          rideSeatsOpen = COASTER_SEAT_COUNT - Object.keys(c.seats).length;
          rideCountdown = c.phase === 'boarding' ? c.boardingRemaining : c.exitingRemaining;
          rideCanExit = c.phase === 'boarding' || c.phase === 'exiting';
        } else if (this.localRideSeat?.ride === 'tower') {
          const t = this.ridesState.tower;
          rideName = 'Chaos Drop Tower';
          ridePhase = t.phase;
          rideSeatsOpen = TOWER_SEAT_COUNT - Object.keys(t.seats).length;
          rideCountdown = t.phaseTimer;
          rideCanExit = t.phase === 'boarding' || t.phase === 'exiting';
        } else if (this.localRideSeat?.ride === 'rapids') {
          const r = this.ridesState.rapids.raft;
          rideName = 'Extreme Water Rapids';
          ridePhase = r.phase;
          rideSeatsOpen = RAPIDS_SEAT_COUNT - Object.keys(r.seats).length;
          rideCountdown = r.phase === 'boarding' ? r.boardingRemaining : r.exitingRemaining;
          rideCanExit = r.phase === 'boarding' || r.phase === 'exiting';
        } else if (this.localRideSeat?.ride === 'ferris') {
          const f = this.ridesState.ferris;
          const occ = f.occupants[this.localPlayerId];
          const cabinIdx = occ?.cabinIndex ?? this.localRideSeat.cabinIndex ?? 0;
          isFerrisRide = true;
          rideName = 'Chaos Sky Wheel';
          ridePhase = f.phase;
          ferrisCabinNumber = cabinIdx + 1;
          ferrisCabinRiders = getCabinOccupancy(f, cabinIdx).length;
          rideSeatsOpen = FERRIS_MAX_PER_CABIN - ferrisCabinRiders;
          rideCountdown = f.phase === 'boarding' ? f.phaseTimer : 0;
          ferrisPosture = occ?.posture ?? 'sit';
          ferrisDoorOpen = f.phase === 'boarding' && f.doorOpen >= 0.45;
          ferrisExitRequested = Boolean(occ?.exitRequested);
          ferrisAltitudeMeters = Math.max(0, this.playerPos.y);
          rideCanExit = true;
        }

        const activeKart = this.localKartId
          ? this.raceState.karts.find((k) => k.id === this.localKartId) ?? null
          : null;
        const isRaceMode = this.mode === 'multiplayer' && this.currentGameMode === 'race';
        const myRaceProg = isRaceMode
          ? this.raceState.standings.find((s) => s.playerId === this.localPlayerId) ?? null
          : null;
        const nowWallMs = Date.now();

        const zoneInfo = getFreeRoamZoneInfo(this.playerPos.x, this.playerPos.z);
        this.callbacks.onHudUpdate({
          health: this.health,
          maxHealth: this.maxHealth,
          alive: this.alive,
          weapon: this.currentWeapon,
          ammo: this.ammo[this.currentWeapon],
          maxAmmo: spec.maxAmmo,
          reloading,
          reloadProgress: THREE.MathUtils.clamp(reloadProgress, 0, 1),
          unlockedWeapons: this.unlockedWeapons,
          soaked: Date.now() < this.soakedUntil,
          stuckPlungers: this.stuckPlungers,
          pointerLocked: this.pointerLocked,
          practiceScore: this.practiceScore,
          district,
          districtName: DISTRICT_NAMES[district],
          nearbyDoorLabel: nearDoor ? nearDoor.def.label : null,
          nearbyDoorOpen: nearDoor ? nearDoor.isOpen : false,
          interactPrompt: interactCtx ? interactCtx.prompt : null,
          interactActionLabel: interactCtx ? interactCtx.actionLabel : null,
          holdingBall: this.parkState.ball.holderId === this.localPlayerId,
          seatedKind: this.localSeatId ? (PARK_SEATS.find((s) => s.id === this.localSeatId)?.kind ?? null) : null,
          sodaBoost: Date.now() < this.sodaBoostUntil,
          hoopScore: this.parkState.ball.score,
          coins: this.localCoins,
          heldItemId: heldCat?.id ?? null,
          heldItemName: heldCat?.name ?? null,
          heldItemCategory: heldCat?.category ?? null,
          ridingSkateboard: Boolean(this.localSkateboardId),
          skateSpeed: this.localSkateboardId ? Math.abs(this.skateForwardVel) : 0,
          trickLabel: now < this.trickLabelUntil ? this.trickLabel : null,
          jumpBoost: Date.now() < this.jumpBoostUntil,
          isRiding: Boolean(this.localRideSeat),
          rideName,
          ridePhase,
          rideSeatsOpen,
          rideCountdown,
          rideThirdPerson: this.rideThirdPerson,
          rideCanExit,
          isFerrisRide,
          ferrisCabinNumber,
          ferrisCabinRiders,
          ferrisPosture,
          ferrisDoorOpen,
          ferrisExitRequested,
          ferrisAltitudeMeters,
          inKart: Boolean(activeKart),
          kartId: activeKart?.id ?? null,
          kartColorId: activeKart?.colorId ?? null,
          kartSpeedKmh: activeKart ? Math.round(Math.abs(this.localKartBody.speed) * 3.6) : 0,
          kartBoostFuel: activeKart ? Math.round(this.localKartBody.boostFuel) : 100,
          kartBoosting: Boolean(activeKart && this.localKartBody.boosting),
          kartDrifting: Boolean(activeKart && this.localKartBody.drifting),
          kartWrongWay: Boolean(activeKart && this.localKartBody.wrongWay),
          isRaceMode,
          racePhase: this.matchPhase,
          raceLap: myRaceProg
            ? Math.min(this.raceState.totalLaps, myRaceProg.lap)
            : this.localExploreLap.active
              ? this.localExploreLap.lap
              : 1,
          raceTotalLaps: isRaceMode ? this.raceState.totalLaps : 3,
          racePosition: myRaceProg ? myRaceProg.rank : 1,
          raceTotalRacers: isRaceMode ? Math.max(1, this.raceState.standings.length) : 1,
          raceElapsedMs:
            isRaceMode && this.raceState.startedAt > 0
              ? Math.max(0, nowWallMs - this.raceState.startedAt)
              : this.localExploreLap.active
                ? Math.max(0, nowWallMs - this.localExploreLap.raceStartMs)
                : 0,
          raceCurrentLapMs: myRaceProg
            ? myRaceProg.currentLapMs
            : this.localExploreLap.active
              ? Math.max(0, nowWallMs - this.localExploreLap.lapStartMs)
              : 0,
          raceBestLapMs: myRaceProg ? myRaceProg.bestLapMs : this.localExploreLap.bestLapMs,
          raceStandings: this.raceState.standings,
          pvpEnabled: this.localPvpEnabled,
          activeChallengeId: this.localActiveChallengeId,
          currentZoneKind: zoneInfo.kind,
          currentZoneLabel: zoneInfo.label,
          playerX: this.playerPos.x,
          playerZ: this.playerPos.z,
          waypointLabel: this.waypointTarget?.label ?? null,
        });
      }
    }

    if (this.keyLight && !this.isSoftwareGl) {
      const fx = this.mode === 'menu' ? 0 : this.playerPos.x;
      const fz = this.mode === 'menu' ? 0 : this.playerPos.z;
      const sx = Math.round(fx * 0.5) * 2;
      const sz = Math.round(fz * 0.5) * 2;
      this.keyLight.target.position.set(sx, 0, sz);
      this.keyLight.position.set(sx + 48, 72, sz + 38);
      this.keyLight.target.updateMatrixWorld();
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose() {
    this.disposed = true;
    sound.updateKartEngine(false, 0, false, false);
    sound.updateRapidsAudio(false, 0, false, false);
    sound.updateFerrisAudio(false, 0, 0, false);
    this.rapidsVisuals?.dispose();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
