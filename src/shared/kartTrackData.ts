import type { BoxCollider } from './chaosCityData.ts';

export interface KartColorPreset {
  id: string;
  name: string;
  body: string;
  accent: string;
}

export const KART_COLOR_PRESETS: KartColorPreset[] = [
  { id: 'red', name: 'Crimson Blaze', body: '#EF4444', accent: '#FEF08A' },
  { id: 'cyan', name: 'Electric Cyan', body: '#06B6D4', accent: '#E0F2FE' },
  { id: 'yellow', name: 'Sunburst Gold', body: '#FACC15', accent: '#1E293B' },
  { id: 'lime', name: 'Nitro Lime', body: '#22C55E', accent: '#ECFCCB' },
  { id: 'violet', name: 'Hyper Violet', body: '#8B5CF6', accent: '#FDE047' },
  { id: 'orange', name: 'Apex Tangerine', body: '#F97316', accent: '#FFFFFF' },
  { id: 'pink', name: 'Neon Berry', body: '#EC4899', accent: '#F8FAFC' },
  { id: 'carbon', name: 'Midnight Carbon', body: '#334155', accent: '#38BDF8' },
];

export const KART_TRACK_HALF_WIDTH = 8.0; // 16m wide drivable asphalt (fits 8 karts)
export const KART_BARRIER_HALF_WIDTH = 9.4; // Barrier walls outside kerbs
export const KART_RADIUS = 1.05;
export const KART_MAX_COUNT = 8;
export const KART_CHECKPOINT_COUNT = 16;

export const KART_PADDOCK_CENTER = { x: 78, y: 0.06, z: 0 };
export const KART_PADDOCK_GATE = { x: 58.6, z: 0, width: 10 };

export interface TrackControlPoint {
  x: number;
  y: number;
  z: number;
  bankDeg: number; // Positive tilts right side down / left side up, or inward banking
  isBridge?: boolean;
  isTunnel?: boolean;
}

export interface KartTrackSample {
  idx: number;
  s: number; // [0, 1)
  distM: number; // meters from start/finish
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number; // lateral right vector (horizontal + banked)
  ry: number;
  rz: number;
  ux: number; // surface normal up vector
  uy: number;
  uz: number;
  yaw: number; // heading angle for kart facing forward (-sin(yaw), -cos(yaw))
  bankRad: number;
  isBridge: boolean;
  isTunnel: boolean;
}

export interface TrackCheckpoint {
  index: number;
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  yaw: number;
  radius: number;
}

export interface BoostPadDef {
  id: string;
  s: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  ux: number;
  uy: number;
  uz: number;
  lateralOffset: number;
}

export interface StartingGridSlot {
  slot: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface KartStateSnapshot {
  id: string;
  slot: number;
  colorId: string;
  bodyColor: string;
  accentColor: string;
  driverId: string | null;
  driverName: string | null;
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
  parkedX: number;
  parkedY: number;
  parkedZ: number;
  parkedYaw: number;
}

export interface RacePlayerProgress {
  playerId: string;
  name: string;
  color: string;
  kartColorId: string;
  slot: number;
  lap: number; // 1-indexed during race
  nextCheckpoint: number; // 0..KART_CHECKPOINT_COUNT-1
  passedCheckpointsInLap: number;
  progressS: number; // 0..1 within current lap
  totalProgress: number; // (lap - 1) + progressS
  lapStartAt: number;
  currentLapMs: number;
  bestLapMs: number | null;
  lapTimesMs: number[];
  finished: boolean;
  finishTimeMs: number | null;
  rank: number;
}

export interface RaceStateSnapshot {
  active: boolean;
  totalLaps: number;
  startedAt: number;
  finishedGraceEndsAt: number;
  karts: KartStateSnapshot[];
  standings: RacePlayerProgress[];
}

// Carefully engineered closed circuit east of Chaos City (x >= 90, keeping |x|<=58.5 completely clear):
// Includes:
// 1. Long 230m Start/Finish Straight (x=96, z=110 -> -120) with Paddock/Pit Lane at x=72..86
// 2. Turn 1 Fast Sweeper & Uphill Climb (up to y=+14m)
// 3. High-Speed Banked Carousel (bankDeg=14)
// 4. Elevated Overpass Bridge crossing cleanly over the tunnel exit straight (vertical gap ~10m!)
// 5. Technical S-Curves & Chicane descending to y=2m
// 6. Enclosed Neon Tunnel section (~125m long)
// 7. Twin Hairpins + Technical Switchback
// 8. Long 260m Back Straight + Final Sweeping Chicane back to Start/Finish
const RAW_CONTROL_POINTS: TrackControlPoint[] = [
  // Start/Finish Straight (heading North: -Z along x=96)
  { x: 96, y: 0.08, z: 95, bankDeg: 0 },
  { x: 96, y: 0.08, z: 0, bankDeg: 0 }, // Start/Finish Line at s ≈ 0
  { x: 96, y: 0.08, z: -105, bankDeg: 0 },

  // Turn 1 Sweeper + Uphill Climb
  { x: 102, y: 2.8, z: -185, bankDeg: -8 },
  { x: 132, y: 8.2, z: -248, bankDeg: -12 },

  // High-Speed Banked Carousel (sweeping East & South)
  { x: 196, y: 12.6, z: -282, bankDeg: -14 },
  { x: 268, y: 14.0, z: -272, bankDeg: -14 },
  { x: 326, y: 13.5, z: -226, bankDeg: -12 },

  // Braking Zone & Hairpin 1 turning West toward Overpass
  { x: 344, y: 12.4, z: -162, bankDeg: -6 },
  { x: 318, y: 11.8, z: -122, bankDeg: 6 },

  // Elevated Overpass Bridge (crossing above lower straight at x≈242, z≈-130)
  { x: 274, y: 12.2, z: -128, bankDeg: 0, isBridge: true },
  { x: 222, y: 12.4, z: -134, bankDeg: 0, isBridge: true },
  { x: 174, y: 10.6, z: -126, bankDeg: 0, isBridge: true },

  // Downhill S-Curves & Technical Chicane
  { x: 144, y: 6.4, z: -86, bankDeg: 7 },
  { x: 162, y: 3.8, z: -34, bankDeg: -8 },
  { x: 204, y: 2.2, z: -14, bankDeg: 7 },
  { x: 232, y: 1.8, z: -48, bankDeg: 6 },

  // Underpass Straight (passes cleanly underneath the Elevated Overpass at y=1.2m vs y=12.3m!)
  { x: 244, y: 1.2, z: -96, bankDeg: 0 },
  { x: 248, y: 1.2, z: -166, bankDeg: 0 },
  { x: 266, y: 1.6, z: -206, bankDeg: -9 },

  // Sweeping North-East Drop into Enclosed Tunnel Section
  { x: 332, y: 2.0, z: -194, bankDeg: -7 },
  { x: 378, y: 1.5, z: -142, bankDeg: -4 },
  { x: 388, y: 1.4, z: -64, bankDeg: 0, isTunnel: true },
  { x: 386, y: 1.4, z: 22, bankDeg: 0, isTunnel: true },
  { x: 382, y: 1.5, z: 98, bankDeg: 0, isTunnel: true },

  // Twin Hairpins & Uphill Kicker
  { x: 368, y: 2.4, z: 166, bankDeg: -8 },
  { x: 320, y: 4.5, z: 196, bankDeg: -10 },
  { x: 288, y: 6.0, z: 152, bankDeg: 9 },
  { x: 256, y: 6.5, z: 108, bankDeg: 8 },
  { x: 222, y: 5.2, z: 148, bankDeg: -8 },
  { x: 228, y: 3.4, z: 214, bankDeg: -9 },

  // Long Back Straight heading West
  { x: 198, y: 1.6, z: 254, bankDeg: -4 },
  { x: 132, y: 0.8, z: 246, bankDeg: 0 },

  // Final Sweeping Chicane onto Start/Finish Straight
  { x: 92, y: 0.5, z: 204, bankDeg: -7 },
  { x: 112, y: 0.3, z: 154, bankDeg: 6 },
  { x: 96, y: 0.08, z: 128, bankDeg: 0 },
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function normalize3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

interface RawEval {
  x: number;
  y: number;
  z: number;
  bankDeg: number;
  isBridge: boolean;
  isTunnel: boolean;
}

function evalRawControlCurve(u: number): RawEval {
  const n = RAW_CONTROL_POINTS.length;
  const wrapped = ((u % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i1 = Math.floor(scaled) % n;
  const t = scaled - Math.floor(scaled);
  const i0 = (i1 - 1 + n) % n;
  const i2 = (i1 + 1) % n;
  const i3 = (i1 + 2) % n;

  const p0 = RAW_CONTROL_POINTS[i0];
  const p1 = RAW_CONTROL_POINTS[i1];
  const p2 = RAW_CONTROL_POINTS[i2];
  const p3 = RAW_CONTROL_POINTS[i3];

  const x = catmullRom(p0.x, p1.x, p2.x, p3.x, t);
  const y = catmullRom(p0.y, p1.y, p2.y, p3.y, t);
  const z = catmullRom(p0.z, p1.z, p2.z, p3.z, t);
  const bankDeg = catmullRom(p0.bankDeg, p1.bankDeg, p2.bankDeg, p3.bankDeg, t);
  const isBridge = Boolean((t < 0.5 ? p1.isBridge : p2.isBridge) || (p1.isBridge && p2.isBridge));
  const isTunnel = Boolean((t < 0.5 ? p1.isTunnel : p2.isTunnel) || (p1.isTunnel && p2.isTunnel));
  return { x, y, z, bankDeg, isBridge, isTunnel };
}

export const TRACK_SAMPLE_COUNT = 1000;

interface BuiltTrackData {
  samples: KartTrackSample[];
  totalLength: number;
  startIndex: number;
  checkpoints: TrackCheckpoint[];
  boostPads: BoostPadDef[];
  startingGrid: StartingGridSlot[];
  gridCells: Map<string, number[]>;
  cellSize: number;
}

function buildTrackData(): BuiltTrackData {
  const denseCount = 6000;
  const densePts: RawEval[] = new Array(denseCount);
  const cumLen = new Float64Array(denseCount + 1);

  for (let i = 0; i < denseCount; i++) {
    densePts[i] = evalRawControlCurve(i / denseCount);
  }
  for (let i = 0; i < denseCount; i++) {
    const a = densePts[i];
    const b = densePts[(i + 1) % denseCount];
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    cumLen[i + 1] = cumLen[i] + d;
  }
  const totalLength = cumLen[denseCount];

  // Shift so sample[0] aligns cleanly with Start/Finish line at (96, y, ~0)
  // Find dense index closest to (96, 0, 0) on the start straight (x < 110, z around 0)
  let bestStartDense = 0;
  let bestStartDist = Infinity;
  for (let i = 0; i < denseCount; i++) {
    const p = densePts[i];
    if (p.x > 110 || p.z < -20 || p.z > 20) continue;
    const d = Math.hypot(p.x - 96, p.z);
    if (d < bestStartDist) {
      bestStartDist = d;
      bestStartDense = i;
    }
  }
  const startDistOffset = cumLen[bestStartDense];

  const samples: KartTrackSample[] = [];
  let cursor = 0;
  for (let k = 0; k < TRACK_SAMPLE_COUNT; k++) {
    const targetDist = ((k / TRACK_SAMPLE_COUNT) * totalLength + startDistOffset) % totalLength;
    if (k === 0 || targetDist < cumLen[cursor]) cursor = 0;
    while (cursor < denseCount - 1 && cumLen[cursor + 1] < targetDist) {
      cursor++;
    }
    const segStart = cumLen[cursor];
    const segEnd = cumLen[cursor + 1];
    const alpha = segEnd > segStart ? (targetDist - segStart) / (segEnd - segStart) : 0;
    const pA = densePts[cursor];
    const pB = densePts[(cursor + 1) % denseCount];

    const x = pA.x + (pB.x - pA.x) * alpha;
    const y = pA.y + (pB.y - pA.y) * alpha;
    const z = pA.z + (pB.z - pA.z) * alpha;
    const bankDeg = pA.bankDeg + (pB.bankDeg - pA.bankDeg) * alpha;
    const isBridge = pA.isBridge || pB.isBridge;
    const isTunnel = pA.isTunnel || pB.isTunnel;

    samples.push({
      idx: k,
      s: k / TRACK_SAMPLE_COUNT,
      distM: (k / TRACK_SAMPLE_COUNT) * totalLength,
      x,
      y,
      z,
      tx: 0,
      ty: 0,
      tz: -1,
      rx: 1,
      ry: 0,
      rz: 0,
      ux: 0,
      uy: 1,
      uz: 0,
      yaw: 0,
      bankRad: (bankDeg * Math.PI) / 180,
      isBridge,
      isTunnel,
    });
  }

  // Compute tangents, banked right & up vectors, and headings
  for (let k = 0; k < TRACK_SAMPLE_COUNT; k++) {
    const prev = samples[(k - 1 + TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT];
    const next = samples[(k + 1) % TRACK_SAMPLE_COUNT];
    const curr = samples[k];
    const [tx, ty, tz] = normalize3(next.x - prev.x, next.y - prev.y, next.z - prev.z);
    curr.tx = tx;
    curr.ty = ty;
    curr.tz = tz;

    // Horizontal right = T x (0, 1, 0) = (-tz, 0, tx) normalized
    const [hrx, , hrz] = normalize3(-tz, 0, tx);
    // Flat up = right x T
    const [fux, fuy, fuz] = normalize3(
      0 * tz - hrz * ty,
      hrz * tx - hrx * tz,
      hrx * ty - 0 * tx
    );

    const cosB = Math.cos(curr.bankRad);
    const sinB = Math.sin(curr.bankRad);
    // Rotate right & flatUp around tangent T by bankRad
    curr.rx = hrx * cosB + fux * sinB;
    curr.ry = fuy * sinB;
    curr.rz = hrz * cosB + fuz * sinB;

    curr.ux = fux * cosB - hrx * sinB;
    curr.uy = fuy * cosB;
    curr.uz = fuz * cosB - hrz * sinB;

    // Engine heading convention: forward = (-sin(yaw), 0, -cos(yaw))
    curr.yaw = Math.atan2(-tx, -tz);
  }

  // Build spatial hash grid (24m cells)
  const cellSize = 24;
  const gridCells = new Map<string, number[]>();
  for (let k = 0; k < TRACK_SAMPLE_COUNT; k++) {
    const smp = samples[k];
    const cx = Math.floor(smp.x / cellSize);
    const cz = Math.floor(smp.z / cellSize);
    const key = `${cx},${cz}`;
    let arr = gridCells.get(key);
    if (!arr) {
      arr = [];
      gridCells.set(key, arr);
    }
    arr.push(k);
  }

  // 16 Ordered Checkpoints evenly spaced around the circuit
  const checkpoints: TrackCheckpoint[] = [];
  for (let c = 0; c < KART_CHECKPOINT_COUNT; c++) {
    const s = (c + 1) / (KART_CHECKPOINT_COUNT + 1);
    const smpIdx = Math.floor(s * TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT;
    const smp = samples[smpIdx];
    checkpoints.push({
      index: c,
      s: smp.s,
      x: smp.x,
      y: smp.y,
      z: smp.z,
      tx: smp.tx,
      tz: smp.tz,
      yaw: smp.yaw,
      radius: KART_BARRIER_HALF_WIDTH + 2.5,
    });
  }

  // Boost pads placed on straights & corner exits
  const boostPadSpecs: Array<{ s: number; lat: number }> = [
    { s: 0.045, lat: -2.6 },
    { s: 0.21, lat: 2.2 },
    { s: 0.36, lat: 0 },
    { s: 0.57, lat: -2.4 },
    { s: 0.68, lat: 2.4 },
    { s: 0.88, lat: -2.0 },
    { s: 0.93, lat: 2.2 },
  ];
  const boostPads: BoostPadDef[] = boostPadSpecs.map((bp, i) => {
    const idx = Math.floor(bp.s * TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT;
    const smp = samples[idx];
    return {
      id: `boost-${i}`,
      s: smp.s,
      x: smp.x + smp.rx * bp.lat,
      y: smp.y + smp.ry * bp.lat,
      z: smp.z + smp.rz * bp.lat,
      yaw: smp.yaw,
      ux: smp.ux,
      uy: smp.uy,
      uz: smp.uz,
      lateralOffset: bp.lat,
    };
  });

  // 8-slot Staggered F1/Kart Starting Grid right behind Start/Finish Line (s < 1.0)
  const startingGrid: StartingGridSlot[] = [];
  for (let slot = 0; slot < KART_MAX_COUNT; slot++) {
    const row = Math.floor(slot / 2);
    const col = slot % 2; // 0 left, 1 right
    const metersBehind = 6 + row * 6.5 + col * 2.5;
    const sBack = 1 - metersBehind / totalLength;
    const idx = Math.floor(((sBack % 1) + 1) % 1 * TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT;
    const smp = samples[idx];
    const lat = col === 0 ? -3.1 : 3.1;
    startingGrid.push({
      slot,
      x: smp.x + smp.rx * lat,
      y: smp.y + 0.06,
      z: smp.z + smp.rz * lat,
      yaw: smp.yaw,
    });
  }

  return {
    samples,
    totalLength,
    startIndex: 0,
    checkpoints,
    boostPads,
    startingGrid,
    gridCells,
    cellSize,
  };
}

const TRACK_DATA = buildTrackData();

export const TRACK_SAMPLES = TRACK_DATA.samples;
export const TRACK_TOTAL_LENGTH = TRACK_DATA.totalLength;
export const TRACK_CHECKPOINTS = TRACK_DATA.checkpoints;
export const TRACK_BOOST_PADS = TRACK_DATA.boostPads;
export const STARTING_GRID_SLOTS = TRACK_DATA.startingGrid;

// Solid static colliders in Paddock & Circuit (Garages, Gate Pillars, Start Gantry Pillars, Race Control, Grandstands)
export const KART_STATIC_OBSTACLES: BoxCollider[] = (() => {
  const s0 = TRACK_SAMPLES[0];
  const gHalf = KART_BARRIER_HALF_WIDTH - 0.4;
  return [
    // 4 Pit Garages along West side of Paddock (x=64, z=-42,-22,22,42)
    { id: 'kart-garage-0', x: 64, y: 0, z: -42, w: 7.4, h: 4.8, d: 13.7, kind: 'building' },
    { id: 'kart-garage-1', x: 64, y: 0, z: -22, w: 7.4, h: 4.8, d: 13.7, kind: 'building' },
    { id: 'kart-garage-2', x: 64, y: 0, z: 22, w: 7.4, h: 4.8, d: 13.7, kind: 'building' },
    { id: 'kart-garage-3', x: 64, y: 0, z: 42, w: 7.4, h: 4.8, d: 13.7, kind: 'building' },
    // Paddock Entry Archway Pillars (x=60, z=±5.2)
    { id: 'kart-gate-l', x: 60, y: 0, z: -5.2, w: 1.05, h: 6.2, d: 1.05, kind: 'building' },
    { id: 'kart-gate-r', x: 60, y: 0, z: 5.2, w: 1.05, h: 6.2, d: 1.05, kind: 'building' },
    // Start/Finish Gantry Pillars
    {
      id: 'kart-gantry-l',
      x: s0.x - s0.rx * gHalf,
      y: s0.y,
      z: s0.z - s0.rz * gHalf,
      w: 1.05,
      h: 7.8,
      d: 1.05,
      kind: 'building',
    },
    {
      id: 'kart-gantry-r',
      x: s0.x + s0.rx * gHalf,
      y: s0.y,
      z: s0.z + s0.rz * gHalf,
      w: 1.05,
      h: 7.8,
      d: 1.05,
      kind: 'building',
    },
    // Multi-story Race Control Timing Tower (x=114, z=-2)
    { id: 'kart-race-control', x: 114, y: 0, z: -2, w: 6.4, h: 14.0, d: 6.4, kind: 'building' },
    // 4 Spectator Grandstands
    { id: 'kart-stand-0', x: 114.6, y: 0, z: -22, w: 7.2, h: 5.6, d: 28.4, kind: 'building' },
    { id: 'kart-stand-1', x: 114.6, y: 0, z: 24, w: 7.2, h: 5.6, d: 28.4, kind: 'building' },
    { id: 'kart-stand-2', x: 225, y: 12.0, z: -300.4, w: 28.4, h: 5.6, d: 7.2, kind: 'building' },
    { id: 'kart-stand-3', x: 215, y: 0.5, z: 270.4, w: 28.4, h: 5.6, d: 7.2, kind: 'building' },
  ];
})();

export function getTrackSampleByS(s: number): KartTrackSample {
  const wrapped = ((s % 1) + 1) % 1;
  const idx = Math.floor(wrapped * TRACK_SAMPLE_COUNT) % TRACK_SAMPLE_COUNT;
  return TRACK_SAMPLES[idx];
}

export function isInKartPaddock(x: number, z: number): boolean {
  // Paddock & Pit Lane apron West of Start/Finish straight: x ∈ [58, 90], z ∈ [-72, 72]
  return x >= 57.5 && x <= 90.0 && z >= -72 && z <= 72;
}

export function getParkedKartsInitial(): KartStateSnapshot[] {
  const karts: KartStateSnapshot[] = [];
  for (let i = 0; i < KART_MAX_COUNT; i++) {
    const preset = KART_COLOR_PRESETS[i % KART_COLOR_PRESETS.length];
    const row = i % 4;
    const col = Math.floor(i / 4); // two neat rows of 4 karts in paddock
    const px = 71 + col * 7.5;
    const pz = -21 + row * 14;
    const py = 0.08;
    const pYaw = -Math.PI * 0.5; // Facing east toward pit exit / track
    karts.push({
      id: `kart-${i}`,
      slot: i,
      colorId: preset.id,
      bodyColor: preset.body,
      accentColor: preset.accent,
      driverId: null,
      driverName: null,
      x: px,
      y: py,
      z: pz,
      yaw: pYaw,
      pitch: 0,
      roll: 0,
      speed: 0,
      vx: 0,
      vz: 0,
      steer: 0,
      drifting: false,
      boosting: false,
      boostFuel: 100,
      parkedX: px,
      parkedY: py,
      parkedZ: pz,
      parkedYaw: pYaw,
    });
  }
  return karts;
}

export function createInitialRaceState(totalLaps = 3): RaceStateSnapshot {
  return {
    active: false,
    totalLaps,
    startedAt: 0,
    finishedGraceEndsAt: 0,
    karts: getParkedKartsInitial(),
    standings: [],
  };
}

export interface TrackSurfaceQuery {
  sample: KartTrackSample;
  lateralOffset: number; // + right, - left
  distFromCenter: number;
  inPaddock: boolean;
  onTrack: boolean;
  groundY: number;
}

/**
 * O(1) spatial query for closest track sample, bank angle, lateral offset, and ground elevation.
 * Disambiguates overlapping bridge vs underpass via hintIdx or current Y height.
 */
export function queryTrackSurface(
  x: number,
  y: number,
  z: number,
  hintIdx = -1
): TrackSurfaceQuery {
  const n = TRACK_SAMPLE_COUNT;
  let bestIdx = 0;
  let bestScore = Infinity;

  if (hintIdx >= 0 && hintIdx < n) {
    const win = 34;
    for (let offset = -win; offset <= win; offset++) {
      const idx = (hintIdx + offset + n) % n;
      const smp = TRACK_SAMPLES[idx];
      const dx = x - smp.x;
      const dz = z - smp.z;
      const dy = y - smp.y;
      const score = dx * dx + dz * dz + dy * dy * 1.8;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
  }

  // Fallback / broad search via 3x3 spatial hash cells if hint wasn't close
  if (bestScore > 26 * 26 || hintIdx < 0) {
    const cs = TRACK_DATA.cellSize;
    const gx = Math.floor(x / cs);
    const gz = Math.floor(z / cs);
    let foundAny = false;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const list = TRACK_DATA.gridCells.get(`${gx + ox},${gz + oz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const idx = list[i];
          const smp = TRACK_SAMPLES[idx];
          const dx = x - smp.x;
          const dz = z - smp.z;
          const dy = y - smp.y;
          const score = dx * dx + dz * dz + dy * dy * 2.2;
          if (score < bestScore) {
            bestScore = score;
            bestIdx = idx;
            foundAny = true;
          }
        }
      }
    }
    // Ultimate full scan only if very far away from circuit
    if (!foundAny) {
      for (let idx = 0; idx < n; idx += 4) {
        const smp = TRACK_SAMPLES[idx];
        const dx = x - smp.x;
        const dz = z - smp.z;
        const dy = y - smp.y;
        const score = dx * dx + dz * dz + dy * dy * 2.2;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      }
    }
  }

  const sample = TRACK_SAMPLES[bestIdx];
  const dx = x - sample.x;
  const dz = z - sample.z;
  const lateralOffset = dx * sample.rx + dz * sample.rz;
  const distFromCenter = Math.abs(lateralOffset);
  const inPaddock = isInKartPaddock(x, z) && Math.abs(y) < 3.5;
  const onTrack = distFromCenter <= KART_BARRIER_HALF_WIDTH + 1.0 && Math.abs(y - sample.y) < 5.5;
  const groundY = inPaddock && (!onTrack || distFromCenter > KART_TRACK_HALF_WIDTH)
    ? 0.06
    : sample.y + lateralOffset * sample.ry;

  return {
    sample,
    lateralOffset,
    distFromCenter,
    inPaddock,
    onTrack,
    groundY,
  };
}

/**
 * Returns approximate ground height for terrain sculpting / grass clearance around circuit & paddock.
 */
export function getCircuitTerrainBlend(x: number, z: number): {
  nearTrack: boolean;
  nearBridge: boolean;
  isTunnel: boolean;
  trackY: number;
  safeClearY: number;
  dist: number;
} {
  if (isInKartPaddock(x, z) || (x >= 54.5 && x <= 98.5 && Math.abs(z) <= 74)) {
    // Check if near Start/Finish straight vs Paddock apron
    const onGate = x >= 54 && x <= 90 && Math.abs(z) <= 14;
    if (x <= 88 || onGate) {
      return { nearTrack: true, nearBridge: false, isTunnel: false, trackY: 0.04, safeClearY: -0.45, dist: 0 };
    }
  }
  const cs = TRACK_DATA.cellSize;
  const gx = Math.floor(x / cs);
  const gz = Math.floor(z / cs);
  let minD2 = Infinity;
  let bestSample: KartTrackSample | null = null;
  for (let ox = -2; ox <= 2; ox++) {
    for (let oz = -2; oz <= 2; oz++) {
      const list = TRACK_DATA.gridCells.get(`${gx + ox},${gz + oz}`);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const smp = TRACK_SAMPLES[list[i]];
        // Pick lower surface when bridge overlaps underpass so terrain follows lower track
        const d2 = (x - smp.x) * (x - smp.x) + (z - smp.z) * (z - smp.z);
        if (d2 < minD2 - 1.0 || (Math.abs(d2 - minD2) < 4.0 && bestSample && smp.y < bestSample.y)) {
          minD2 = d2;
          bestSample = smp;
        }
      }
    }
  }
  const dist = Math.sqrt(minD2);
  if (!bestSample || dist > 34) {
    return { nearTrack: false, nearBridge: false, isTunnel: false, trackY: 0, safeClearY: 0, dist };
  }
  const bankDrop = Math.abs(bestSample.ry) * (KART_BARRIER_HALF_WIDTH + 1.8);
  const safeClearY = bestSample.y - bankDrop - 0.65;
  return {
    nearTrack: true,
    nearBridge: bestSample.isBridge,
    isTunnel: bestSample.isTunnel,
    trackY: bestSample.y,
    safeClearY,
    dist,
  };
}

export interface KartInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  handbrake: boolean;
  boost: boolean;
}

export interface KartPhysicsBody {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  vx: number;
  vz: number;
  speed: number; // signed forward speed m/s
  steer: number;
  drifting: boolean;
  boosting: boolean;
  boostFuel: number; // 0..100
  padBoostUntil: number;
  lastSampleIdx: number;
  wrongWay: boolean;
  hitWall: boolean;
  hitBoostPad: boolean;
  driftCharge?: number;
  onKerb?: boolean;
  braking?: boolean;
  accelPitch?: number;
}

// Tuned so 2,300m lap takes ~2:05 - 3:30 depending on skill (avg 13-19 m/s, max base ~25 m/s, boost ~32.5 m/s)
export const KART_MAX_SPEED = 24.8; // ~89 km/h
export const KART_BOOST_SPEED = 32.5; // ~117 km/h
export const KART_REVERSE_MAX = -9.5;

function resolveKartCircleVsBoxXZ(
  body: { x: number; y: number; z: number; vx: number; vz: number; hitWall?: boolean },
  box: BoxCollider,
  radius: number
): boolean {
  const minX = box.x - box.w * 0.5;
  const maxX = box.x + box.w * 0.5;
  const minZ = box.z - box.d * 0.5;
  const maxZ = box.z + box.d * 0.5;
  const cx = clamp(body.x, minX, maxX);
  const cz = clamp(body.z, minZ, maxZ);
  const dx = body.x - cx;
  const dz = body.z - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return false;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const push = radius - dist;
    body.x += nx * push;
    body.z += nz * push;
    const vn = body.vx * nx + body.vz * nz;
    if (vn < 0) {
      const bounce = Math.abs(vn) > 6.5 ? 1.15 : 1.0;
      body.vx -= vn * nx * bounce;
      body.vz -= vn * nz * bounce;
      body.vx *= 0.96;
      body.vz *= 0.96;
      if (Math.abs(vn) > 2.2) body.hitWall = true;
    }
  } else {
    const leftPen = body.x - minX;
    const rightPen = maxX - body.x;
    const topPen = body.z - minZ;
    const bottomPen = maxZ - body.z;
    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
    if (minPen === leftPen) {
      body.x = minX - radius;
      if (body.vx > 0) body.vx = 0;
    } else if (minPen === rightPen) {
      body.x = maxX + radius;
      if (body.vx < 0) body.vx = 0;
    } else if (minPen === topPen) {
      body.z = minZ - radius;
      if (body.vz > 0) body.vz = 0;
    } else {
      body.z = maxZ + radius;
      if (body.vz < 0) body.vz = 0;
    }
    body.hitWall = true;
  }
  return true;
}

export function clampKartToCircuit(
  body: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    yaw: number;
    speed: number;
    lastSampleIdx?: number;
    hitWall?: boolean;
  },
  dt = 0.016,
  alignYawOnWall = true
): TrackSurfaceQuery {
  let posChanged = false;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < KART_STATIC_OBSTACLES.length; i++) {
      const obs = KART_STATIC_OBSTACLES[i];
      if (body.y >= obs.y + obs.h - 0.1 || body.y + 1.2 <= obs.y + 0.05) continue;
      if (
        Math.abs(body.x - obs.x) > obs.w * 0.5 + KART_RADIUS ||
        Math.abs(body.z - obs.z) > obs.d * 0.5 + KART_RADIUS
      ) {
        continue;
      }
      if (resolveKartCircleVsBoxXZ(body, obs, KART_RADIUS)) {
        posChanged = true;
      }
    }
  }

  const postQ = queryTrackSurface(body.x, body.y, body.z, body.lastSampleIdx ?? -1);
  if (body.lastSampleIdx !== undefined) {
    body.lastSampleIdx = postQ.sample.idx;
  }

  if (postQ.inPaddock) {
    if (body.x < 59.5) {
      body.x = 59.5;
      posChanged = true;
      if (body.vx < 0) {
        if (Math.abs(body.vx) > 2.2) body.hitWall = true;
        body.vx = Math.abs(body.vx) > 6 ? -body.vx * 0.15 : 0;
      }
    }
    if (body.z < -70) {
      body.z = -70;
      posChanged = true;
      if (body.vz < 0) {
        if (Math.abs(body.vz) > 2.2) body.hitWall = true;
        body.vz = Math.abs(body.vz) > 6 ? -body.vz * 0.15 : 0;
      }
    } else if (body.z > 70) {
      body.z = 70;
      posChanged = true;
      if (body.vz > 0) {
        if (Math.abs(body.vz) > 2.2) body.hitWall = true;
        body.vz = Math.abs(body.vz) > 6 ? -body.vz * 0.15 : 0;
      }
    }
  } else {
    const maxLat = KART_BARRIER_HALF_WIDTH - 0.25 - KART_RADIUS;
    const pitOpening = postQ.sample.s < 0.045 || postQ.sample.s > 0.955;
    const leftLimit = pitOpening && postQ.lateralOffset < 0 && body.x >= 59.5 ? 38.0 : maxLat;
    const rightLimit = maxLat;

    const applyBarrierSlide = (wallSide: 1 | -1, excess: number) => {
      posChanged = true;
      body.x -= postQ.sample.rx * excess * wallSide;
      body.z -= postQ.sample.rz * excess * wallSide;
      const vn = body.vx * postQ.sample.rx + body.vz * postQ.sample.rz;
      if (vn * wallSide > 0) {
        const bounce = Math.abs(vn) > 6.5 ? 1.12 : 1.0;
        body.vx -= postQ.sample.rx * vn * bounce;
        body.vz -= postQ.sample.rz * vn * bounce;
        const skimDrag = Math.max(0.92, 1 - 1.4 * dt);
        body.vx *= skimDrag;
        body.vz *= skimDrag;

        let nForwardX = -Math.sin(body.yaw);
        let nForwardZ = -Math.cos(body.yaw);
        if (alignYawOnWall && body.speed > 3.5) {
          const forwardAlign = nForwardX * postQ.sample.tx + nForwardZ * postQ.sample.tz;
          const wallSign = forwardAlign >= 0 ? 1 : -1;
          const targetYaw = Math.atan2(-(postQ.sample.tx * wallSign), -(postQ.sample.tz * wallSign));
          let dyaw = targetYaw - body.yaw;
          while (dyaw > Math.PI) dyaw -= Math.PI * 2;
          while (dyaw < -Math.PI) dyaw += Math.PI * 2;
          body.yaw += dyaw * Math.min(1, dt * 5.2);
          nForwardX = -Math.sin(body.yaw);
          nForwardZ = -Math.cos(body.yaw);
        }
        body.speed = body.vx * nForwardX + body.vz * nForwardZ;
        if (Math.abs(vn) > 2.2) body.hitWall = true;
      }
    };

    if (postQ.lateralOffset > rightLimit) {
      applyBarrierSlide(1, postQ.lateralOffset - rightLimit);
    } else if (postQ.lateralOffset < -leftLimit) {
      applyBarrierSlide(-1, -leftLimit - postQ.lateralOffset);
    }
  }

  return posChanged
    ? queryTrackSurface(body.x, body.y, body.z, body.lastSampleIdx ?? postQ.sample.idx)
    : postQ;
}

function stepKartPhysicsSubstep(
  body: KartPhysicsBody,
  input: KartInput,
  dt: number,
  nowMs: number
): void {
  const q = queryTrackSurface(body.x, body.y, body.z, body.lastSampleIdx);
  body.lastSampleIdx = q.sample.idx;

  const forwardX = -Math.sin(body.yaw);
  const forwardZ = -Math.cos(body.yaw);
  const rightX = Math.cos(body.yaw);
  const rightZ = -Math.sin(body.yaw);

  let forwardVel = body.vx * forwardX + body.vz * forwardZ;
  let lateralVel = body.vx * rightX + body.vz * rightZ;

  // Drift engagement & Mini-Turbo charge on release (counter-steering briefly through 0 does not break drift)
  const wasDrifting = body.drifting;
  let driftCharge = body.driftCharge ?? 0;
  const canKeepDrift =
    input.handbrake &&
    Math.abs(forwardVel) > 5.5 &&
    (wasDrifting || Math.abs(input.steer) > 0.14);
  const isDrifting = canKeepDrift;
  body.drifting = isDrifting;

  if (isDrifting) {
    driftCharge = Math.min(1.6, driftCharge + dt * (0.78 + Math.abs(input.steer) * 0.45));
    body.boostFuel = Math.min(100, body.boostFuel + 26 * dt);
  } else {
    if (wasDrifting && driftCharge >= 0.65 && forwardVel > 6.0) {
      const mtDuration = driftCharge >= 1.25 ? 1150 : 780;
      body.padBoostUntil = Math.max(body.padBoostUntil, nowMs + mtDuration);
      forwardVel = Math.min(KART_BOOST_SPEED, Math.max(forwardVel, 20) + 4.2);
      body.hitBoostPad = true;
    }
    driftCharge = 0;
  }
  body.driftCharge = driftCharge;

  const hasPadBoost = nowMs < body.padBoostUntil;
  const canManualBoost = input.boost && body.boostFuel > 3 && (input.throttle > 0.1 || forwardVel > 6);
  const isBoosting = hasPadBoost || canManualBoost;
  body.boosting = isBoosting;

  if (canManualBoost && !hasPadBoost) {
    body.boostFuel = Math.max(0, body.boostFuel - 32 * dt);
  } else {
    body.boostFuel = Math.min(100, body.boostFuel + 6.0 * dt);
  }

  // Smooth steering response
  const targetSteer = clamp(input.steer, -1, 1);
  const steerResp = Math.abs(targetSteer) > Math.abs(body.steer) ? 14 : 11;
  body.steer += (targetSteer - body.steer) * Math.min(1, dt * steerResp);

  const absSpeed = Math.abs(forwardVel);
  const speedRatio = clamp(absSpeed / KART_MAX_SPEED, 0, 1);
  const dirSign = forwardVel >= -0.4 ? 1 : -1;
  const baseTurn = (2.32 - speedRatio * 0.66) * (isDrifting ? 1.24 : 1.0);
  const lowSpeedCurve = clamp(absSpeed / 2.4, 0, 1);
  const turnAmount = body.steer * baseTurn * lowSpeedCurve * dirSign;
  body.yaw -= turnAmount * dt;

  // Recompute basis after yaw update
  let nForwardX = -Math.sin(body.yaw);
  let nForwardZ = -Math.cos(body.yaw);
  let nRightX = Math.cos(body.yaw);
  let nRightZ = -Math.sin(body.yaw);

  // Longitudinal acceleration / braking / rolling drag
  const prevForwardVel = forwardVel;
  const topSpeed = isBoosting ? KART_BOOST_SPEED : KART_MAX_SPEED;
  if (input.throttle > 0.05) {
    const torqueCurve = 1.18 - speedRatio * 0.28;
    const accel = (isBoosting ? 26.5 : 17.0 * torqueCurve) * input.throttle;
    if (forwardVel < topSpeed) {
      forwardVel = Math.min(topSpeed, forwardVel + accel * dt);
    }
  }
  if (input.brake > 0.05) {
    if (forwardVel > 0.6) {
      forwardVel = Math.max(0, forwardVel - 28.0 * input.brake * dt);
    } else {
      forwardVel = Math.max(KART_REVERSE_MAX, forwardVel - 13.0 * input.brake * dt);
    }
  }
  if (input.handbrake && !isDrifting) {
    forwardVel *= Math.max(0, 1 - 4.2 * dt);
  }

  // Slope gravity contribution along kart forward vector
  const slopeDot = nForwardX * q.sample.tx + nForwardZ * q.sample.tz;
  const slopeGrade = q.sample.ty * slopeDot;
  forwardVel -= slopeGrade * 11.0 * dt;

  // Natural aerodynamic + tire rolling drag
  const drag = input.throttle > 0.05 ? 0.2 : 0.92;
  forwardVel *= Math.max(0, 1 - drag * dt);
  if (forwardVel > topSpeed) {
    forwardVel += (topSpeed - forwardVel) * Math.min(1, dt * 3.0);
  }

  // Lateral tire grip (planted crisp cornering normally, predictable slide during drift)
  const lateralGrip = isDrifting ? 3.1 : 11.8;
  lateralVel *= Math.max(0, 1 - lateralGrip * dt);

  body.vx = nForwardX * forwardVel + nRightX * lateralVel;
  body.vz = nForwardZ * forwardVel + nRightZ * lateralVel;
  body.speed = forwardVel;

  // Integrate position
  body.x += body.vx * dt;
  body.z += body.vz * dt;

  // Check boost pads
  for (let i = 0; i < TRACK_BOOST_PADS.length; i++) {
    const bp = TRACK_BOOST_PADS[i];
    if (Math.hypot(body.x - bp.x, body.z - bp.z) < 3.5 && Math.abs(body.y - bp.y) < 2.2) {
      if (nowMs > body.padBoostUntil - 300) {
        body.hitBoostPad = true;
      }
      body.padBoostUntil = Math.max(body.padBoostUntil, nowMs + 1700);
      body.boostFuel = Math.min(100, body.boostFuel + 32);
    }
  }

  // Solid static obstacles + track/paddock barrier wall-gliding
  const finalQ = clampKartToCircuit(body, dt, true);
  body.lastSampleIdx = finalQ.sample.idx;
  nForwardX = -Math.sin(body.yaw);
  nForwardZ = -Math.cos(body.yaw);
  const onKerbNow =
    !finalQ.inPaddock &&
    finalQ.distFromCenter > KART_TRACK_HALF_WIDTH - 0.12 &&
    finalQ.distFromCenter < KART_BARRIER_HALF_WIDTH - 0.35;
  if (onKerbNow) body.onKerb = true;

  const kerbBump = onKerbNow && absSpeed > 8 ? Math.sin(nowMs * 0.055) * 0.01 : 0;
  const targetY = finalQ.groundY + 0.02 + Math.max(0, kerbBump);
  body.y += (targetY - body.y) * Math.min(1, dt * 24);
  if (body.y < finalQ.groundY + 0.015) {
    body.y = finalQ.groundY + 0.015;
  }

  const longAccel = clamp((forwardVel - prevForwardVel) / Math.max(0.005, dt), -28, 28);
  const targetSquat = clamp(longAccel * 0.0015, -0.044, 0.036);
  body.accelPitch = (body.accelPitch ?? 0) + (targetSquat - (body.accelPitch ?? 0)) * Math.min(1, dt * 11);

  const finalSlopeDot = nForwardX * finalQ.sample.tx + nForwardZ * finalQ.sample.tz;
  const slopePitch = Math.atan2(finalQ.sample.ty, Math.hypot(finalQ.sample.tx, finalQ.sample.tz)) * finalSlopeDot;
  const targetPitch = slopePitch + (body.accelPitch ?? 0);
  const driftRoll = isDrifting ? -body.steer * 0.08 : -body.steer * 0.035 * speedRatio;
  const targetRoll = (finalQ.inPaddock ? 0 : finalQ.sample.bankRad) + driftRoll;
  body.pitch += (targetPitch - body.pitch) * Math.min(1, dt * 14);
  body.roll += (targetRoll - body.roll) * Math.min(1, dt * 14);

  if (!finalQ.inPaddock && forwardVel > 3.5) {
    const align = nForwardX * finalQ.sample.tx + nForwardZ * finalQ.sample.tz;
    body.wrongWay = align < -0.35;
  } else {
    body.wrongWay = false;
  }
}

export function stepKartPhysics(
  body: KartPhysicsBody,
  input: KartInput,
  dt: number,
  nowMs: number,
  allowMove: boolean
): void {
  body.hitWall = false;
  body.hitBoostPad = false;
  body.onKerb = false;
  body.braking = input.brake > 0.1 || (input.handbrake && body.speed > 1.5 && !body.drifting);

  if (!allowMove) {
    const q = queryTrackSurface(body.x, body.y, body.z, body.lastSampleIdx);
    body.lastSampleIdx = q.sample.idx;
    body.vx = 0;
    body.vz = 0;
    body.speed = 0;
    body.drifting = false;
    body.boosting = false;
    body.driftCharge = 0;
    body.steer = input.steer * 0.4;
    body.y = q.groundY + 0.02;
    return;
  }

  const subSteps = Math.max(1, Math.min(4, Math.ceil(dt / 0.014)));
  const subDt = dt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    stepKartPhysicsSubstep(body, input, subDt, nowMs);
  }
}

export function resolveKartPairCollision(
  a: { x: number; y: number; z: number; vx: number; vz: number; speed?: number; yaw?: number },
  b: { x: number; y: number; z: number; vx: number; vz: number; speed?: number; yaw?: number }
): boolean {
  if (Math.abs(a.y - b.y) > 2.2) return false;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const distSq = dx * dx + dz * dz;
  const minDist = KART_RADIUS * 2.05;
  if (distSq >= minDist * minDist) return false;

  const dist = Math.sqrt(distSq) || 0.01;
  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = (minDist - dist) * 0.5;
  a.x -= nx * overlap;
  a.z -= nz * overlap;
  b.x += nx * overlap;
  b.z += nz * overlap;

  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const relAlongNormal = rvx * nx + rvz * nz;
  if (relAlongNormal < 0) {
    const impulse = -(1 + 0.42) * relAlongNormal * 0.5;
    a.vx -= impulse * nx;
    a.vz -= impulse * nz;
    b.vx += impulse * nx;
    b.vz += impulse * nz;
    if (a.yaw !== undefined && a.speed !== undefined) {
      a.speed = a.vx * (-Math.sin(a.yaw)) + a.vz * (-Math.cos(a.yaw));
    }
    if (b.yaw !== undefined && b.speed !== undefined) {
      b.speed = b.vx * (-Math.sin(b.yaw)) + b.vz * (-Math.cos(b.yaw));
    }
    return Math.abs(relAlongNormal) > 2.0;
  }
  return false;
}
