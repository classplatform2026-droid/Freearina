import type { BoxCollider, RampCollider } from './chaosCityData.ts';

export interface RapidsVec3 {
  x: number;
  y: number;
  z: number;
}

export interface RapidsObstacle {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  kind: 'boulder' | 'pillar';
}

export interface RapidsFeatureZone {
  id: string;
  kind: 'whirlpool' | 'waterfall' | 'wave' | 'tunnel' | 'drop';
  sStart: number;
  sEnd: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  strength: number;
  label: string;
}

export interface RapidsTrackSample {
  s: number;
  pos: RapidsVec3;
  tangent: RapidsVec3;
  right: RapidsVec3;
  halfWidth: number;
  flowSpeed: number;
  waveAmp: number;
  whirlpool: number;
  inTunnel: boolean;
  inWaterfall: boolean;
  inDrop: boolean;
  slope: number;
}

export type RapidsPhase = 'boarding' | 'running' | 'exiting';

export interface RapidsRaftState {
  phase: RapidsPhase;
  boardingRemaining: number;
  exitingRemaining: number;
  s: number;
  sampleIdx: number;
  lapArmed: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  angVelY: number;
  pitch: number;
  roll: number;
  speed: number;
  inTunnel: boolean;
  inWaterfall: boolean;
  inWhirlpool: boolean;
  inDrop: boolean;
  splashIntensity: number;
  bumpIntensity: number;
  stuckTimer: number;
  lastProgressS?: number;
  seats: Record<string, string>;
}

export interface RapidsStateSnapshot {
  simTime: number;
  raft: RapidsRaftState;
}

export const RAPIDS_SEAT_COUNT = 6;
export const RAPIDS_RAFT_RADIUS = 2.05;
export const RAPIDS_SEAT_RING_RADIUS = 1.26;
export const RAPIDS_GRAVITY = 22.0;

// West Rapids Boarding Station Plaza (immediately West of Chaos City West Gate x=-59, z=0)
export const RAPIDS_STATION = {
  dockCenterX: -85.0,
  dockCenterY: 0.25,
  dockCenterZ: 4.0,
  platformX: -76.8,
  platformY: 0.65,
  platformZ: 4.0,
  interactX: -80.4,
  interactY: 0.65,
  interactZ: 4.0,
  exitX: -75.8,
  exitY: 0.65,
  exitZ: 5.5,
};

// Pedestrian colliders on the West Rapids Plaza & Boarding Platform
export const RAPIDS_STATIC_BOXES: BoxCollider[] = [
  // Raised boarding platform deck (walk up via West ramp)
  { id: 'rapids-deck', x: -77.2, y: 0, z: 4.0, w: 8.6, h: 0.65, d: 13.0, kind: 'roof', color: '#92400E' },
  // Platform outer water-edge safety barriers (gap left next to raft berth z: 0.8..7.2)
  { id: 'rapids-rail-nw', x: -81.35, y: 0.65, z: -0.9, w: 0.28, h: 1.05, d: 3.2, kind: 'fence' },
  { id: 'rapids-rail-sw', x: -81.35, y: 0.65, z: 8.9, w: 0.28, h: 1.05, d: 3.2, kind: 'fence' },
  { id: 'rapids-rail-n', x: -77.2, y: 0.65, z: -2.35, w: 8.4, h: 1.05, d: 0.28, kind: 'fence' },
  { id: 'rapids-rail-s', x: -77.2, y: 0.65, z: 10.35, w: 8.4, h: 1.05, d: 0.28, kind: 'fence' },
  // Plaza North & South perimeter fences so pedestrians stay safely on the stone plaza
  { id: 'rapids-plaza-fence-n', x: -69.5, y: 0, z: -13.8, w: 21.0, h: 1.4, d: 0.5, kind: 'fence' },
  { id: 'rapids-plaza-fence-s', x: -69.5, y: 0, z: 13.8, w: 21.0, h: 1.4, d: 0.5, kind: 'fence' },
  { id: 'rapids-plaza-fence-wn', x: -80.2, y: 0, z: -8.2, w: 0.5, h: 1.4, d: 11.2, kind: 'fence' },
  { id: 'rapids-plaza-fence-ws', x: -80.2, y: 0, z: 12.1, w: 0.5, h: 1.4, d: 3.6, kind: 'fence' },
  // Ticket booth kiosk on plaza
  { id: 'rapids-kiosk', x: -68.5, y: 0, z: -8.2, w: 3.2, h: 2.8, d: 2.8, kind: 'cover', color: '#0EA5E9' },
  // Welcome Archway pillars at West Gate (x = -60, z = ±5.2)
  { id: 'rapids-gate-n', x: -60.0, y: 0, z: -5.2, w: 1.0, h: 6.2, d: 1.0, kind: 'cover', color: '#0284C7' },
  { id: 'rapids-gate-s', x: -60.0, y: 0, z: 5.2, w: 1.0, h: 6.2, d: 1.0, kind: 'cover', color: '#0284C7' },
];

export const RAPIDS_STATIC_RAMPS: RampCollider[] = [
  // Smooth access ramp going UP toward -x from West Plaza (x=-68.4, y=0) onto Boarding Deck (x=-72.9, y=0.65)
  { id: 'rapids-deck-ramp', x: -70.65, y: 0, z: 4.0, w: 4.5, d: 6.8, dir: '-x', height: 0.65, color: '#B45309' },
];

interface RapidsWaypoint {
  x: number;
  y: number;
  z: number;
  halfWidth: number;
  flowSpeed: number;
  waveAmp: number;
  whirlpool: number;
  inTunnel: number;
  inWaterfall: number;
  inDrop: number;
}

// Closed winding river circuit strictly West of Chaos City (x <= -85), ~650m total length
const RAPIDS_WAYPOINTS: RapidsWaypoint[] = [
  // 0: Station Berth (calm loading straight along x=-85, heading North -z)
  { x: -85.0, y: 0.25, z: 4.0, halfWidth: 3.9, flowSpeed: 5.5, waveAmp: 0.03, whirlpool: 0, inTunnel: 0, inWaterfall: 0, inDrop: 0 },
  // 1: Station Exit Chute -> accelerating current
  { x: -85.5, y: 0.20, z: -20.0, halfWidth: 4.2, flowSpeed: 8.8, waveAmp: 0.08, whirlpool: 0, inTunnel: 0, inWaterfall: 0, inDrop: 0 },
  // 2: Launch S-Bend & Artificial Wave Basin #1
  { x: -94.0, y: 0.00, z: -48.0, halfWidth: 4.6, flowSpeed: 10.6, waveAmp: 0.42, whirlpool: 0, inTunnel: 0, inWaterfall: 0, inDrop: 0 },
  // 3: Sharp Northwest Canyon Hairpin
  { x: -118.0, y: -0.25, z: -82.0, halfWidth: 4.5, flowSpeed: 11.4, waveAmp: 0.28, whirlpool: 0, inTunnel: 0, inWaterfall: 0, inDrop: 0 },
  // 4: Rotating Whirlpool Eddy Basin
  { x: -158.0, y: -0.55, z: -102.0, halfWidth: 5.8, flowSpeed: 9.6, waveAmp: 0.22, whirlpool: 1.0, inTunnel: 0, inWaterfall: 0, inDrop: 0 },
  // 5: Waterfall Gorge Passage #1
  { x: -202.0, y: -0.75, z: -84.0, halfWidth: 4.2, flowSpeed: 12.2, waveAmp: 0.34, whirlpool: 0.15, inTunnel: 0, inWaterfall: 1.0, inDrop: 0 },
  // 6: Dark Cavern Tunnel Entry & Conveyor Hydro-Lift
  { x: -234.0, y: 1.80, z: -46.0, halfWidth: 3.85, flowSpeed: 9.2, waveAmp: 0.06, whirlpool: 0, inTunnel: 1.0, inWaterfall: 0, inDrop: 0 },
  // 7: Deep Crystal Cavern Tunnel Ascent
  { x: -244.0, y: 9.20, z: 2.0, halfWidth: 3.85, flowSpeed: 8.8, waveAmp: 0.05, whirlpool: 0, inTunnel: 1.0, inWaterfall: 0, inDrop: 0 },
  // 8: Tunnel Exit Canyon Summit
  { x: -232.0, y: 15.20, z: 48.0, halfWidth: 4.1, flowSpeed: 9.4, waveAmp: 0.12, whirlpool: 0, inTunnel: 0.25, inWaterfall: 0, inDrop: 0 },
  // 9: High Canyon Rim Overlook Turn
  { x: -202.0, y: 14.80, z: 90.0, halfWidth: 4.4, flowSpeed: 11.2, waveAmp: 0.16, whirlpool: 0, inTunnel: 0, inWaterfall: 0, inDrop: 0.2 },
  // 10: STEEP MEGA WATER DROP CHUTE (-24 deg)
  { x: -164.0, y: 6.90, z: 108.0, halfWidth: 4.1, flowSpeed: 18.8, waveAmp: 0.24, whirlpool: 0, inTunnel: 0, inWaterfall: 0, inDrop: 1.0 },
  // 11: Bottom Splashdown & Artificial Wave Pool #2
  { x: -124.0, y: 0.48, z: 98.0, halfWidth: 5.5, flowSpeed: 12.4, waveAmp: 0.48, whirlpool: 0, inTunnel: 0, inWaterfall: 0.25, inDrop: 0.2 },
  // 12: Boulder Slalom Narrow Gorge & Waterfall #2
  { x: -102.0, y: 0.36, z: 62.0, halfWidth: 5.2, flowSpeed: 11.6, waveAmp: 0.22, whirlpool: 0, inTunnel: 0, inWaterfall: 0.85, inDrop: 0 },
  // 13: Return Swirling Eddy -> Straight into Station Berth
  { x: -88.0, y: 0.28, z: 28.0, halfWidth: 4.5, flowSpeed: 8.6, waveAmp: 0.12, whirlpool: 0.55, inTunnel: 0, inWaterfall: 0, inDrop: 0 },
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

function lerpScalar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const SAMPLE_COUNT = 240;

function buildRapidsSamples(): { samples: RapidsTrackSample[]; totalLength: number } {
  const n = RAPIDS_WAYPOINTS.length;
  const rawPts: Array<{
    pos: RapidsVec3;
    halfWidth: number;
    flowSpeed: number;
    waveAmp: number;
    whirlpool: number;
    inTunnel: boolean;
    inWaterfall: boolean;
    inDrop: boolean;
  }> = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = (i / SAMPLE_COUNT) * n;
    const idx = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const p0 = RAPIDS_WAYPOINTS[(idx - 1 + n) % n];
    const p1 = RAPIDS_WAYPOINTS[idx];
    const p2 = RAPIDS_WAYPOINTS[(idx + 1) % n];
    const p3 = RAPIDS_WAYPOINTS[(idx + 2) % n];

    rawPts.push({
      pos: {
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
        z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
      },
      halfWidth: lerpScalar(p1.halfWidth, p2.halfWidth, t),
      flowSpeed: lerpScalar(p1.flowSpeed, p2.flowSpeed, t),
      waveAmp: lerpScalar(p1.waveAmp, p2.waveAmp, t),
      whirlpool: lerpScalar(p1.whirlpool, p2.whirlpool, t),
      inTunnel: lerpScalar(p1.inTunnel, p2.inTunnel, t) > 0.48,
      inWaterfall: lerpScalar(p1.inWaterfall, p2.inWaterfall, t) > 0.48,
      inDrop: lerpScalar(p1.inDrop, p2.inDrop, t) > 0.45,
    });
  }

  // Arc-length parameterize cleanly
  const cumLen = new Float64Array(SAMPLE_COUNT + 1);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const a = rawPts[i].pos;
    const b = rawPts[(i + 1) % SAMPLE_COUNT].pos;
    cumLen[i + 1] = cumLen[i] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  const totalLength = cumLen[SAMPLE_COUNT];

  const samples: RapidsTrackSample[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const targetLen = (i / SAMPLE_COUNT) * totalLength;
    let seg = 0;
    while (seg < SAMPLE_COUNT - 1 && cumLen[seg + 1] < targetLen) seg++;
    const segLen = Math.max(1e-5, cumLen[seg + 1] - cumLen[seg]);
    const lt = (targetLen - cumLen[seg]) / segLen;
    const A = rawPts[seg];
    const B = rawPts[(seg + 1) % SAMPLE_COUNT];
    samples.push({
      s: i / SAMPLE_COUNT,
      pos: {
        x: lerpScalar(A.pos.x, B.pos.x, lt),
        y: lerpScalar(A.pos.y, B.pos.y, lt),
        z: lerpScalar(A.pos.z, B.pos.z, lt),
      },
      tangent: { x: 0, y: 0, z: -1 },
      right: { x: 1, y: 0, z: 0 },
      halfWidth: lerpScalar(A.halfWidth, B.halfWidth, lt),
      flowSpeed: lerpScalar(A.flowSpeed, B.flowSpeed, lt),
      waveAmp: lerpScalar(A.waveAmp, B.waveAmp, lt),
      whirlpool: lerpScalar(A.whirlpool, B.whirlpool, lt),
      inTunnel: lt < 0.5 ? A.inTunnel : B.inTunnel,
      inWaterfall: lt < 0.5 ? A.inWaterfall : B.inWaterfall,
      inDrop: lt < 0.5 ? A.inDrop : B.inDrop,
      slope: 0,
    });
  }

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT].pos;
    const next = samples[(i + 1) % SAMPLE_COUNT].pos;
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tz = next.z - prev.z;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const tnX = tx / tLen;
    const tnY = ty / tLen;
    const tnZ = tz / tLen;

    // Horizontal right = tangentXZ x up(0,1,0) = (-tz, 0, tx)
    const rLen = Math.hypot(tnX, tnZ) || 1;
    samples[i].tangent = { x: tnX, y: tnY, z: tnZ };
    samples[i].right = { x: -tnZ / rLen, y: 0, z: tnX / rLen };
    samples[i].slope = tnY;
  }

  return { samples, totalLength };
}

const BUILT_TRACK = buildRapidsSamples();
export const RAPIDS_TRACK_SAMPLES = BUILT_TRACK.samples;
export const RAPIDS_TRACK_LENGTH = BUILT_TRACK.totalLength;

export function evaluateRapidsTrack(s: number): RapidsTrackSample {
  const n = RAPIDS_TRACK_SAMPLES.length;
  const wrapped = ((s % 1) + 1) % 1;
  const f = wrapped * n;
  const i0 = Math.floor(f) % n;
  const i1 = (i0 + 1) % n;
  const t = f - Math.floor(f);
  const a = RAPIDS_TRACK_SAMPLES[i0];
  const b = RAPIDS_TRACK_SAMPLES[i1];

  const tx = lerpScalar(a.tangent.x, b.tangent.x, t);
  const ty = lerpScalar(a.tangent.y, b.tangent.y, t);
  const tz = lerpScalar(a.tangent.z, b.tangent.z, t);
  const tl = Math.hypot(tx, ty, tz) || 1;
  const rl = Math.hypot(tx, tz) || 1;

  return {
    s: wrapped,
    pos: {
      x: lerpScalar(a.pos.x, b.pos.x, t),
      y: lerpScalar(a.pos.y, b.pos.y, t),
      z: lerpScalar(a.pos.z, b.pos.z, t),
    },
    tangent: { x: tx / tl, y: ty / tl, z: tz / tl },
    right: { x: -tz / rl, y: 0, z: tx / rl },
    halfWidth: lerpScalar(a.halfWidth, b.halfWidth, t),
    flowSpeed: lerpScalar(a.flowSpeed, b.flowSpeed, t),
    waveAmp: lerpScalar(a.waveAmp, b.waveAmp, t),
    whirlpool: lerpScalar(a.whirlpool, b.whirlpool, t),
    inTunnel: t < 0.5 ? a.inTunnel : b.inTunnel,
    inWaterfall: t < 0.5 ? a.inWaterfall : b.inWaterfall,
    inDrop: t < 0.5 ? a.inDrop : b.inDrop,
    slope: ty / tl,
  };
}

// Extract key feature landmarks & river obstacles straight from track samples so visuals and physics match 1:1
function findSForCondition(pred: (s: RapidsTrackSample) => boolean): Array<{ sMid: number; sStart: number; sEnd: number }> {
  const ranges: Array<{ sMid: number; sStart: number; sEnd: number }> = [];
  const n = RAPIDS_TRACK_SAMPLES.length;
  let inSeg = false;
  let start = 0;
  for (let i = 0; i < n; i++) {
    const ok = pred(RAPIDS_TRACK_SAMPLES[i]);
    if (ok && !inSeg) {
      inSeg = true;
      start = i;
    } else if (!ok && inSeg) {
      inSeg = false;
      const end = i - 1;
      ranges.push({
        sStart: start / n,
        sEnd: end / n,
        sMid: ((start + end) * 0.5) / n,
      });
    }
  }
  if (inSeg) {
    ranges.push({
      sStart: start / n,
      sEnd: (n - 1) / n,
      sMid: ((start + n - 1) * 0.5) / n,
    });
  }
  return ranges;
}

function buildFeatureZones(): RapidsFeatureZone[] {
  const zones: RapidsFeatureZone[] = [];
  findSForCondition((smp) => smp.whirlpool >= 0.65).forEach((r, idx) => {
    const mid = evaluateRapidsTrack(r.sMid);
    zones.push({
      id: `whirlpool-${idx}`,
      kind: 'whirlpool',
      ...r,
      x: mid.pos.x,
      y: mid.pos.y,
      z: mid.pos.z,
      radius: mid.halfWidth * 0.9,
      strength: 1.0,
      label: 'Whirlpool Vortex',
    });
  });
  findSForCondition((smp) => smp.inWaterfall).forEach((r, idx) => {
    const mid = evaluateRapidsTrack(r.sMid);
    zones.push({
      id: `waterfall-${idx}`,
      kind: 'waterfall',
      ...r,
      x: mid.pos.x,
      y: mid.pos.y,
      z: mid.pos.z,
      radius: mid.halfWidth + 0.8,
      strength: 1.0,
      label: idx === 0 ? 'Thunder Falls' : 'Mist Canyon Falls',
    });
  });
  findSForCondition((smp) => smp.waveAmp >= 0.34).forEach((r, idx) => {
    const mid = evaluateRapidsTrack(r.sMid);
    zones.push({
      id: `wave-${idx}`,
      kind: 'wave',
      ...r,
      x: mid.pos.x,
      y: mid.pos.y,
      z: mid.pos.z,
      radius: mid.halfWidth,
      strength: mid.waveAmp,
      label: 'Tidal Wave Basin',
    });
  });
  findSForCondition((smp) => smp.inTunnel).forEach((r, idx) => {
    const mid = evaluateRapidsTrack(r.sMid);
    zones.push({
      id: `tunnel-${idx}`,
      kind: 'tunnel',
      ...r,
      x: mid.pos.x,
      y: mid.pos.y,
      z: mid.pos.z,
      radius: mid.halfWidth,
      strength: 1.0,
      label: 'Crystal Cavern Tunnel',
    });
  });
  findSForCondition((smp) => smp.inDrop).forEach((r, idx) => {
    const mid = evaluateRapidsTrack(r.sMid);
    zones.push({
      id: `drop-${idx}`,
      kind: 'drop',
      ...r,
      x: mid.pos.x,
      y: mid.pos.y,
      z: mid.pos.z,
      radius: mid.halfWidth,
      strength: 1.0,
      label: 'Mega Plunge Chute',
    });
  });
  return zones;
}

export const RAPIDS_ZONES: RapidsFeatureZone[] = buildFeatureZones();

// Solid physical river obstacles (boulders & bridge piers) placed cleanly against outer/inner banks
// or wide basins so there is NEVER a narrow wedge gap between an obstacle and a wall
function buildRapidsObstacles(): RapidsObstacle[] {
  const specs: Array<{ s: number; lateralFraction: number; radius: number; height: number; kind: 'boulder' | 'pillar' }> = [
    // Sharp NW canyon bend bank rocks (protrude from wall into stream -> bounce raft cleanly into channel!)
    { s: 0.16, lateralFraction: -0.78, radius: 1.05, height: 2.2, kind: 'boulder' },
    { s: 0.21, lateralFraction: 0.78, radius: 1.1, height: 2.4, kind: 'boulder' },
    // Waterfall passage #1 rock outcrop on left bank
    { s: 0.36, lateralFraction: -0.80, radius: 0.95, height: 2.4, kind: 'boulder' },
    // Wide Splashdown basin center-right boulder (halfWidth ~5.5 -> huge room on left, slight bump on right)
    { s: 0.78, lateralFraction: 0.76, radius: 1.15, height: 2.5, kind: 'boulder' },
    // Boulder Slalom Gorge (alternating protruding bank boulders & canyon bridge pier)
    { s: 0.825, lateralFraction: -0.78, radius: 1.05, height: 2.4, kind: 'boulder' },
    { s: 0.86, lateralFraction: 0.78, radius: 1.1, height: 2.6, kind: 'boulder' },
    { s: 0.895, lateralFraction: -0.80, radius: 0.9, height: 4.5, kind: 'pillar' },
  ];
  return specs.map((sp, i) => {
    const smp = evaluateRapidsTrack(sp.s);
    const lat = sp.lateralFraction * Math.max(2.2, smp.halfWidth - sp.radius * 0.15);
    return {
      id: `rapids-obs-${i}`,
      x: smp.pos.x + smp.right.x * lat,
      y: smp.pos.y - 0.6,
      z: smp.pos.z + smp.right.z * lat,
      radius: sp.radius,
      height: sp.height,
      kind: sp.kind,
    };
  });
}

export const RAPIDS_OBSTACLES: RapidsObstacle[] = buildRapidsObstacles();

export interface RapidsChannelQuery {
  sampleIdx: number;
  s: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  tangentX: number;
  tangentY: number;
  tangentZ: number;
  rightX: number;
  rightZ: number;
  lateralOffset: number;
  halfWidth: number;
  flowSpeed: number;
  waveAmp: number;
  whirlpool: number;
  inTunnel: boolean;
  inWaterfall: boolean;
  inDrop: boolean;
  slope: number;
  distSq: number;
}

export function queryRapidsChannel(x: number, z: number, hintIdx?: number): RapidsChannelQuery {
  const n = RAPIDS_TRACK_SAMPLES.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIdx !== undefined && hintIdx >= 0 && hintIdx < n) {
    for (let offset = -14; offset <= 14; offset++) {
      const idx = (hintIdx + offset + n) % n;
      const p = RAPIDS_TRACK_SAMPLES[idx].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
  }

  if (bestDistSq > 160) {
    for (let i = 0; i < n; i++) {
      const p = RAPIDS_TRACK_SAMPLES[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  // Refine continuously along closest adjacent segment (bestIdx-1..bestIdx or bestIdx..bestIdx+1)
  const prevIdx = (bestIdx - 1 + n) % n;
  const nextIdx = (bestIdx + 1) % n;

  const projectOnSeg = (idxA: number, idxB: number) => {
    const A = RAPIDS_TRACK_SAMPLES[idxA];
    const B = RAPIDS_TRACK_SAMPLES[idxB];
    const sx = B.pos.x - A.pos.x;
    const sz = B.pos.z - A.pos.z;
    const lenSq = sx * sx + sz * sz || 1;
    const tRaw = ((x - A.pos.x) * sx + (z - A.pos.z) * sz) / lenSq;
    const t = Math.max(0, Math.min(1, tRaw));
    const cx = A.pos.x + sx * t;
    const cz = A.pos.z + sz * t;
    const dx = x - cx;
    const dz = z - cz;
    return { idxA, idxB, t, cx, cz, d2: dx * dx + dz * dz };
  };

  const candFwd = projectOnSeg(bestIdx, nextIdx);
  const candBwd = projectOnSeg(prevIdx, bestIdx);
  const chosen = candFwd.d2 <= candBwd.d2 ? candFwd : candBwd;

  const A = RAPIDS_TRACK_SAMPLES[chosen.idxA];
  const B = RAPIDS_TRACK_SAMPLES[chosen.idxB];
  const t = chosen.t;

  const tx = lerpScalar(A.tangent.x, B.tangent.x, t);
  const ty = lerpScalar(A.tangent.y, B.tangent.y, t);
  const tz = lerpScalar(A.tangent.z, B.tangent.z, t);
  const tl = Math.hypot(tx, ty, tz) || 1;
  const tnX = tx / tl;
  const tnY = ty / tl;
  const tnZ = tz / tl;
  const rl = Math.hypot(tnX, tnZ) || 1;
  const rX = -tnZ / rl;
  const rZ = tnX / rl;

  const cy = lerpScalar(A.pos.y, B.pos.y, t);
  const lateralOffset = (x - chosen.cx) * rX + (z - chosen.cz) * rZ;
  const s = (((chosen.idxA + t) / n) % 1 + 1) % 1;

  return {
    sampleIdx: chosen.idxA,
    s,
    centerX: chosen.cx,
    centerY: cy,
    centerZ: chosen.cz,
    tangentX: tnX,
    tangentY: tnY,
    tangentZ: tnZ,
    rightX: rX,
    rightZ: rZ,
    lateralOffset,
    halfWidth: lerpScalar(A.halfWidth, B.halfWidth, t),
    flowSpeed: lerpScalar(A.flowSpeed, B.flowSpeed, t),
    waveAmp: lerpScalar(A.waveAmp, B.waveAmp, t),
    whirlpool: lerpScalar(A.whirlpool, B.whirlpool, t),
    inTunnel: t < 0.5 ? A.inTunnel : B.inTunnel,
    inWaterfall: t < 0.5 ? A.inWaterfall : B.inWaterfall,
    inDrop: t < 0.5 ? A.inDrop : B.inDrop,
    slope: tnY,
    distSq: chosen.d2,
  };
}

export function getRapidsWaterSurfaceY(
  centerY: number,
  s: number,
  lateralOffset: number,
  waveAmp: number,
  timeSec: number
): number {
  const ambientChop = 0.045 * Math.sin(s * 160 - timeSec * 4.4) * Math.cos(lateralOffset * 0.9 + timeSec * 2.5);
  const hydraulicWave =
    waveAmp *
    (0.62 * Math.sin(s * 95 - timeSec * 5.6) + 0.38 * Math.sin(lateralOffset * 1.35 + timeSec * 4.2));
  return centerY + ambientChop + hydraulicWave;
}

// Smooth terrain depression around river trough & flat West Rapids Boarding Plaza
export function getRapidsTerrainBlend(
  x: number,
  z: number
): { nearRapids: boolean; safeClearY: number; dist: number; inPlaza: boolean } | null {
  if (x > -54 || x < -275 || Math.abs(z) > 155) return null;

  // Flat stone West Rapids Plaza apron (x: -80.5..-56, z: -15..15)
  const plazaDx = Math.max(0, x < -80 ? -80 - x : x > -56 ? x - -56 : 0);
  const plazaDz = Math.max(0, Math.abs(z) - 14.5);
  const plazaDist = Math.hypot(plazaDx, plazaDz);
  if (plazaDist < 6.0) {
    return {
      nearRapids: true,
      safeClearY: 0.04,
      dist: plazaDist,
      inPlaza: plazaDist < 0.5,
    };
  }

  let minD = Infinity;
  let nearestSample = RAPIDS_TRACK_SAMPLES[0];
  for (let i = 0; i < RAPIDS_TRACK_SAMPLES.length; i++) {
    const smp = RAPIDS_TRACK_SAMPLES[i];
    const d = Math.hypot(x - smp.pos.x, z - smp.pos.z);
    if (d < minD) {
      minD = d;
      nearestSample = smp;
    }
  }

  if (minD > 26) return null;

  // Inside trough & embankments (dist <= halfWidth + 4.4): keep terrain cleanly depressed beneath trough bed
  const troughFloorY = nearestSample.pos.y - 2.35;
  return {
    nearRapids: true,
    safeClearY: troughFloorY,
    dist: minD,
    inPlaza: false,
  };
}

export function createInitialRapidsState(): RapidsStateSnapshot {
  const start = evaluateRapidsTrack(0);
  return {
    simTime: 0,
    raft: {
      phase: 'boarding',
      boardingRemaining: 0,
      exitingRemaining: 0,
      s: 0,
      sampleIdx: 0,
      lapArmed: false,
      x: start.pos.x,
      y: start.pos.y + 0.04,
      z: start.pos.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.atan2(-start.tangent.x, -start.tangent.z),
      angVelY: 0,
      pitch: 0,
      roll: 0,
      speed: 0,
      inTunnel: false,
      inWaterfall: false,
      inWhirlpool: false,
      inDrop: false,
      splashIntensity: 0,
      bumpIntensity: 0,
      stuckTimer: 0,
      seats: {},
    },
  };
}

export interface RapidsSeatTransform {
  pos: RapidsVec3;
  eyePos: RapidsVec3;
  yaw: number;
  pitch: number;
  roll: number;
}

// Compute 6 passenger seat positions arranged radially on the circular inflatable raft
export function getRapidsSeatTransform(
  seatIndex: number,
  raft: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }
): RapidsSeatTransform {
  const localAngle = (seatIndex / RAPIDS_SEAT_COUNT) * Math.PI * 2;
  // Local offset around raft rim (facing slightly inward-forward around circular ring)
  const lx = Math.sin(localAngle) * RAPIDS_SEAT_RING_RADIUS;
  const ly = 0.42;
  const lz = Math.cos(localAngle) * RAPIDS_SEAT_RING_RADIUS;

  // Apply YXZ Euler (pitch around X, yaw around Y, roll around Z) matching THREE.Euler('YXZ')
  const cy = Math.cos(raft.yaw);
  const sy = Math.sin(raft.yaw);
  const cp = Math.cos(raft.pitch);
  const sp = Math.sin(raft.pitch);
  const cr = Math.cos(raft.roll);
  const sr = Math.sin(raft.roll);

  // R = Ry * Rx * Rz applied to (lx, ly, lz)
  const rzX = lx * cr - ly * sr;
  const rzY = lx * sr + ly * cr;
  const rzZ = lz;

  const rxX = rzX;
  const rxY = rzY * cp - rzZ * sp;
  const rxZ = rzY * sp + rzZ * cp;

  const wx = raft.x + (rxX * cy + rxZ * sy);
  const wy = raft.y + rxY;
  const wz = raft.z + (-rxX * sy + rxZ * cy);

  // Up vector rotated by Ry * Rx * Rz (0, 1, 0)
  const uRzX = -sr;
  const uRzY = cr;
  const uRxX = uRzX;
  const uRxY = uRzY * cp;
  const uRxZ = uRzY * sp;
  const upX = uRxX * cy + uRxZ * sy;
  const upY = uRxY;
  const upZ = -uRxX * sy + uRxZ * cy;

  // Seat passenger faces radially outward-slash-forward along raft perimeter (look out over rapids!)
  const seatYaw = raft.yaw + localAngle + Math.PI;

  return {
    pos: { x: wx, y: wy, z: wz },
    eyePos: {
      x: wx + upX * 0.92,
      y: wy + upY * 0.92,
      z: wz + upZ * 0.92,
    },
    yaw: seatYaw,
    pitch: raft.pitch,
    roll: raft.roll,
  };
}

export interface RapidsStepEvents {
  launched: boolean;
  dropped: boolean;
  waterfall: boolean;
  bumped: boolean;
  finished: boolean;
  splashIntensity: number;
}

export function stepRapidsSimulation(
  state: RapidsStateSnapshot,
  dt: number,
  activePlayerIds?: Set<string>
): RapidsStepEvents {
  const events: RapidsStepEvents = {
    launched: false,
    dropped: false,
    waterfall: false,
    bumped: false,
    finished: false,
    splashIntensity: 0,
  };

  const raft = state.raft;
  if (activePlayerIds) {
    for (const [sid, pid] of Object.entries(raft.seats)) {
      if (!activePlayerIds.has(pid)) delete raft.seats[sid];
    }
  }

  const riderCount = Object.keys(raft.seats).length;
  const safeDt = Math.min(0.06, Math.max(0.001, dt));
  state.simTime = (state.simTime ?? 0) + safeDt;
  const elapsedSec = state.simTime;
  const station = evaluateRapidsTrack(0);

  if (raft.phase === 'boarding') {
    // Gently hold raft aligned at boarding berth with realistic gentle water bob
    const dockBob = getRapidsWaterSurfaceY(station.pos.y, 0, 0, 0.05, elapsedSec) + 0.04;
    const pull = Math.min(1, safeDt * 6.5);
    raft.x += (station.pos.x - raft.x) * pull;
    raft.y += (dockBob - raft.y) * pull;
    raft.z += (station.pos.z - raft.z) * pull;
    raft.vx *= Math.max(0, 1 - safeDt * 8);
    raft.vy *= Math.max(0, 1 - safeDt * 8);
    raft.vz *= Math.max(0, 1 - safeDt * 8);
    raft.angVelY *= Math.max(0, 1 - safeDt * 6);
    raft.pitch += (0 - raft.pitch) * pull;
    raft.roll += (0 - raft.roll) * pull;
    raft.speed = 0;
    raft.s = 0;
    raft.sampleIdx = 0;
    raft.lapArmed = false;
    raft.inTunnel = false;
    raft.inWaterfall = false;
    raft.inWhirlpool = false;
    raft.splashIntensity = Math.max(0, raft.splashIntensity - safeDt * 2.5);
    raft.bumpIntensity = Math.max(0, raft.bumpIntensity - safeDt * 3.0);
    raft.stuckTimer = 0;

    if (riderCount > 0) {
      if (raft.boardingRemaining <= 0) {
        raft.boardingRemaining = 6.0;
      } else {
        raft.boardingRemaining -= safeDt;
        if (raft.boardingRemaining <= 0) {
          raft.phase = 'running';
          raft.boardingRemaining = 0;
          raft.vx = station.tangent.x * 6.5;
          raft.vy = station.tangent.y * 6.5;
          raft.vz = station.tangent.z * 6.5;
          events.launched = true;
        }
      }
    } else {
      raft.boardingRemaining = 0;
    }
    return events;
  }

  if (raft.phase === 'exiting') {
    const dockBob = getRapidsWaterSurfaceY(station.pos.y, 0, 0, 0.04, elapsedSec) + 0.04;
    const pull = Math.min(1, safeDt * 4.5);
    raft.x += (station.pos.x - raft.x) * pull;
    raft.y += (dockBob - raft.y) * pull;
    raft.z += (station.pos.z - raft.z) * pull;
    raft.vx *= Math.max(0, 1 - safeDt * 6);
    raft.vy *= Math.max(0, 1 - safeDt * 6);
    raft.vz *= Math.max(0, 1 - safeDt * 6);
    raft.angVelY *= Math.max(0, 1 - safeDt * 5);
    raft.pitch += (0 - raft.pitch) * pull;
    raft.roll += (0 - raft.roll) * pull;
    raft.speed = Math.hypot(raft.vx, raft.vy, raft.vz);
    raft.inTunnel = false;
    raft.inWaterfall = false;
    raft.inWhirlpool = false;
    raft.splashIntensity = Math.max(0, raft.splashIntensity - safeDt * 2.0);
    raft.bumpIntensity = Math.max(0, raft.bumpIntensity - safeDt * 2.5);

    raft.exitingRemaining -= safeDt;
    if (raft.exitingRemaining <= 0 || riderCount === 0) {
      raft.phase = 'boarding';
      raft.exitingRemaining = 0;
      raft.boardingRemaining = riderCount > 0 ? 6.0 : 0;
    }
    return events;
  }

  // === PHASE: RUNNING (Sub-stepped 3D Buoyancy, Fluid Current & Primitive Collisions) ===
  const subSteps = Math.max(1, Math.min(4, Math.ceil(safeDt / 0.015)));
  const h = safeDt / subSteps;

  const prevInDrop = raft.inDrop ?? false;
  const prevInWaterfall = raft.inWaterfall;
  const prevBumpIntensity = raft.bumpIntensity;
  const startStepS = raft.s;
  let maxSplashThisTick = 0;
  let bumpedThisTick = false;

  for (let step = 0; step < subSteps; step++) {
    const ch = queryRapidsChannel(raft.x, raft.z, raft.sampleIdx);
    raft.sampleIdx = ch.sampleIdx;
    raft.s = ch.s;
    if (ch.s > 0.70) raft.lapArmed = true;

    const waterY = getRapidsWaterSurfaceY(ch.centerY, ch.s, ch.lateralOffset, ch.waveAmp, elapsedSec);

    // 1. Buoyancy & Gravity (submersion depth of inflatable pontoon bottom)
    const draftEquilibrium = 0.25;
    const submersion = Math.max(0, Math.min(1.85, (waterY - (raft.y - draftEquilibrium)) / 0.48));
    // Equilibrium at submersion ~ 0.50 -> 44 * 0.50 = 22 == RAPIDS_GRAVITY
    const buoyancyAccel = 44.0 * submersion - 7.4 * raft.vy - RAPIDS_GRAVITY;
    raft.vy += buoyancyAccel * h;

    // 2. Water Current + Steep Slope Gravity + Rotating Whirlpool Vortex + Hydrodynamic Drag
    let flowVx = ch.tangentX * ch.flowSpeed;
    let flowVy = ch.tangentY * ch.flowSpeed;
    let flowVz = ch.tangentZ * ch.flowSpeed;

    // Whirlpool rotational swirl & gentle inward centripetal eddy
    let whirlTorque = 0;
    if (ch.whirlpool > 0.15) {
      const swirlSpd = ch.whirlpool * 5.2;
      // Rotate around channel center laterally & pull gently toward inner vortex side
      flowVx += ch.rightX * Math.sin(elapsedSec * 2.2 + ch.s * 30) * swirlSpd - ch.rightX * ch.lateralOffset * 0.75 * ch.whirlpool;
      flowVz += ch.rightZ * Math.sin(elapsedSec * 2.2 + ch.s * 30) * swirlSpd - ch.rightZ * ch.lateralOffset * 0.75 * ch.whirlpool;
      whirlTorque = ch.whirlpool * 2.35;
    }

    // Centerline gentle self-centering hydro current in narrow chutes
    const centerPull = -ch.lateralOffset * (ch.inDrop || ch.inTunnel ? 1.15 : 0.42);
    flowVx += ch.rightX * centerPull;
    flowVz += ch.rightZ * centerPull;

    // Relative water drag & quadratic resistance
    const relVx = flowVx - raft.vx;
    const relVy = flowVy - raft.vy;
    const relVz = flowVz - raft.vz;
    const relSpeed = Math.hypot(relVx, relVz);
    const dragGain = (2.8 + 0.14 * relSpeed) * (submersion > 0.05 ? 1.0 : 0.18);

    raft.vx += relVx * dragGain * h;
    raft.vy += relVy * (ch.slope < -0.1 ? 3.2 : 1.1) * h;
    raft.vz += relVz * dragGain * h;

    // Steep slope downhill gravity acceleration projection along tangent
    if (ch.slope < -0.05) {
      const slopeBoost = -ch.slope * RAPIDS_GRAVITY * 0.88;
      raft.vx += ch.tangentX * slopeBoost * h;
      raft.vz += ch.tangentZ * slopeBoost * h;
    }

    // Integrate 3D position
    raft.x += raft.vx * h;
    raft.y += raft.vy * h;
    raft.z += raft.vz * h;

    // Hard primitive floor & tunnel ceiling containment (no falling through chute!)
    const chAfter = queryRapidsChannel(raft.x, raft.z, raft.sampleIdx);
    const bedY = chAfter.centerY - 0.34;
    if (raft.y < bedY) {
      if (raft.vy < -2.4) {
        maxSplashThisTick = Math.max(maxSplashThisTick, Math.min(1, Math.abs(raft.vy) / 8.0));
      }
      raft.y = bedY;
      if (raft.vy < 0) raft.vy = 0;
    }
    if (chAfter.inTunnel) {
      const ceilingY = chAfter.centerY + 3.15;
      if (raft.y > ceilingY) {
        raft.y = ceilingY;
        if (raft.vy > 0) raft.vy *= -0.2;
      }
    }

    // 3. Primitive Collision: River Channel Left & Right Walls
    const maxLat = Math.max(0.6, chAfter.halfWidth - RAPIDS_RAFT_RADIUS);
    if (Math.abs(chAfter.lateralOffset) > maxLat) {
      const sign = chAfter.lateralOffset > 0 ? 1 : -1;
      const pen = Math.abs(chAfter.lateralOffset) - maxLat;
      // Push cleanly back inside channel walls along normal (-sign * right)
      const nx = -sign * chAfter.rightX;
      const nz = -sign * chAfter.rightZ;
      raft.x += nx * pen;
      raft.z += nz * pen;

      // Velocity dot inward normal
      const vn = raft.vx * nx + raft.vz * nz;
      if (vn < 0) {
        const restitution = 0.32;
        raft.vx -= (1 + restitution) * vn * nx;
        raft.vz -= (1 + restitution) * vn * nz;
        // Tangential speed induces circular raft spin!
        const vt = raft.vx * chAfter.tangentX + raft.vz * chAfter.tangentZ;
        raft.angVelY += sign * vt * 0.16;
        const impact = Math.min(1, Math.abs(vn) / 6.5);
        if (impact > 0.28) {
          bumpedThisTick = true;
          maxSplashThisTick = Math.max(maxSplashThisTick, impact * 0.85);
          raft.bumpIntensity = Math.max(raft.bumpIntensity, impact);
        }
      }
    }

    // 4. Primitive Collision: River Boulders & Bridge Piers (circle vs circle)
    for (let oi = 0; oi < RAPIDS_OBSTACLES.length; oi++) {
      const obs = RAPIDS_OBSTACLES[oi];
      if (raft.y > obs.y + obs.height + 0.5 || raft.y + 1.0 < obs.y) continue;
      const dx = raft.x - obs.x;
      const dz = raft.z - obs.z;
      const dist = Math.hypot(dx, dz);
      const minD = RAPIDS_RAFT_RADIUS + obs.radius;
      if (dist < minD) {
        let nx = 1;
        let nz = 0;
        if (dist > 1e-4) {
          nx = dx / dist;
          nz = dz / dist;
        } else {
          nx = chAfter.rightX;
          nz = chAfter.rightZ;
        }
        const pen = minD - dist;
        raft.x += nx * pen;
        raft.z += nz * pen;

        const vn = raft.vx * nx + raft.vz * nz;
        if (vn < 0) {
          const restitution = 0.45;
          raft.vx -= (1 + restitution) * vn * nx;
          raft.vz -= (1 + restitution) * vn * nz;
          // Grazing cross-product adds realistic spin momentum
          const crossY = nx * raft.vz - nz * raft.vx;
          raft.angVelY += crossY * 0.28;
          const impact = Math.min(1, Math.abs(vn) / 5.5);
          bumpedThisTick = true;
          maxSplashThisTick = Math.max(maxSplashThisTick, Math.max(0.35, impact));
          raft.bumpIntensity = Math.max(raft.bumpIntensity, Math.max(0.35, impact));
        }
      }
    }

    // 5. Angular Momentum & Attitude Tilt (buoyant pitch/roll spring without flipping)
    const naturalTurbulenceSpin = Math.sin(elapsedSec * 1.4 + chAfter.s * 24) * 0.45 * (chAfter.waveAmp + 0.15);
    raft.angVelY += (whirlTorque + naturalTurbulenceSpin - 1.95 * raft.angVelY) * h;
    raft.angVelY = Math.max(-3.6, Math.min(3.6, raft.angVelY));
    raft.yaw = raft.yaw + raft.angVelY * h;

    // Target pitch & roll in raft's local axes from water slope & lateral motion
    const horizSpeed = Math.hypot(raft.vx, raft.vz);
    const velPitch = Math.atan2(chAfter.tangentY, Math.max(0.5, Math.hypot(chAfter.tangentX, chAfter.tangentZ)));
    // Project world tilt along raft's rotated forward/right axes so circular spinning tilts naturally over waves!
    const fX = -Math.sin(raft.yaw);
    const fZ = -Math.cos(raft.yaw);
    const alignDot = fX * chAfter.tangentX + fZ * chAfter.tangentZ;
    const perpDot = fX * chAfter.rightX + fZ * chAfter.rightZ;
    const waveTilt = chAfter.waveAmp * 0.35 * Math.cos(elapsedSec * 5.6 - chAfter.s * 95);
    const targetPitch = Math.max(-0.38, Math.min(0.38, -velPitch * alignDot + waveTilt * alignDot));
    const targetRoll = Math.max(-0.34, Math.min(0.34, velPitch * perpDot - raft.angVelY * 0.055));

    const attPull = Math.min(1, h * 9.0);
    raft.pitch += (targetPitch - raft.pitch) * attPull;
    raft.roll += (targetRoll - raft.roll) * attPull;
    raft.speed = Math.hypot(raft.vx, raft.vy, raft.vz);

    // 6. Stuck Recovery Watchdog (only in running phase, checks forward progress & low speed)
    let dsProg = chAfter.s - (raft.lastProgressS ?? chAfter.s);
    if (dsProg < -0.5) dsProg += 1.0;
    if (horizSpeed < 2.2 && Math.abs(dsProg) < 0.0025) {
      raft.stuckTimer += h;
      if (raft.stuckTimer > 1.25) {
        raft.stuckTimer = 0;
        raft.x += (chAfter.centerX - raft.x) * 0.45;
        raft.z += (chAfter.centerZ - raft.z) * 0.45;
        raft.vx = chAfter.tangentX * 9.5;
        raft.vz = chAfter.tangentZ * 9.5;
      }
    } else {
      raft.stuckTimer = Math.max(0, raft.stuckTimer - h * 2.5);
      if (Math.abs(dsProg) >= 0.0025) {
        raft.lastProgressS = chAfter.s;
      }
    }

    // Update live zone flags & drop/waterfall triggers
    raft.inTunnel = chAfter.inTunnel;
    raft.inWaterfall = chAfter.inWaterfall;
    raft.inWhirlpool = chAfter.whirlpool >= 0.65;
    raft.inDrop = chAfter.inDrop;

    if (chAfter.inDrop && !prevInDrop) {
      events.dropped = true;
    }
    if (chAfter.inWaterfall && !prevInWaterfall) {
      events.waterfall = true;
    }
    if (chAfter.inDrop || chAfter.waveAmp > 0.32 || chAfter.inWaterfall) {
      const surgeSplash = Math.min(1, raft.speed / 19.0) * (chAfter.inWaterfall ? 0.95 : 0.65);
      maxSplashThisTick = Math.max(maxSplashThisTick, surgeSplash);
    }

    // Check lap completion smoothly upon returning into Station approach
    if (raft.lapArmed && (chAfter.s >= 0.985 || chAfter.s <= 0.06)) {
      raft.phase = 'exiting';
      raft.exitingRemaining = 5.5;
      raft.lapArmed = false;
      events.finished = true;
      break;
    }
  }

  // Decay splash & bump intensities smoothly and debounce bump SFX events
  raft.splashIntensity = Math.max(maxSplashThisTick, raft.splashIntensity - safeDt * 1.4);
  if (!bumpedThisTick) {
    raft.bumpIntensity = Math.max(0, raft.bumpIntensity - safeDt * 2.8);
  } else if (prevBumpIntensity < 0.32 && raft.bumpIntensity >= 0.28) {
    events.bumped = true;
  }
  if (Math.abs(raft.s - startStepS) > 0.0005 && raft.lastProgressS === undefined) {
    raft.lastProgressS = raft.s;
  }
  events.splashIntensity = raft.splashIntensity;

  return events;
}
