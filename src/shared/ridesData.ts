import type { BoxCollider, CylinderCollider, RampCollider } from './chaosCityData.ts';
import {
  createInitialRapidsState,
  stepRapidsSimulation,
  type RapidsStateSnapshot,
} from './rapidsData.ts';
import {
  createInitialFerrisState,
  stepFerrisSimulation,
  type FerrisStateSnapshot,
} from './ferrisData.ts';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type CoasterPhase = 'boarding' | 'running' | 'exiting';
export type TowerPhase =
  | 'boarding'
  | 'locking'
  | 'ascending'
  | 'top_pause'
  | 'dropping'
  | 'braking'
  | 'exiting';

export interface CoasterStateSnapshot {
  phase: CoasterPhase;
  s: number; // normalized [0, 1) around closed track
  speed: number; // m/s
  restraintClosed: number; // 0..1
  boardingRemaining: number;
  exitingRemaining: number;
  seats: Record<string, string>; // coaster-0..5 -> playerId
}

export interface TowerStateSnapshot {
  phase: TowerPhase;
  height: number; // gondola platform y in meters (1.1 .. 24.5)
  velY: number; // m/s
  restraintClosed: number; // 0..1
  phaseTimer: number;
  seats: Record<string, string>; // tower-0..5 -> playerId
}

export interface RidesStateSnapshot {
  coaster: CoasterStateSnapshot;
  tower: TowerStateSnapshot;
  rapids: RapidsStateSnapshot;
  ferris: FerrisStateSnapshot;
}

export const COASTER_SEAT_COUNT = 8; // 4 cars x 2 seats per car
export const COASTER_CARS = 4;
export const COASTER_CAR_SPACING_METERS = 2.65;

export const COASTER_STATION = {
  x: 13.0,
  y: 1.15,
  z: -24.0,
  w: 9.2,
  d: 4.0,
  exitX: 13.0,
  exitY: 1.16,
  exitZ: -22.5,
};

export const TOWER_POS = {
  x: 32.0,
  y: 0,
  z: -47.0,
  deckY: 0.65,
  deckSize: 7.4,
  minHeight: 1.1,
  maxHeight: 24.5,
  topHeight: 28.0,
  seatRadius: 1.75,
  exitX: 32.0,
  exitY: 0.66,
  exitZ: -44.2,
};

export const TOWER_SEAT_COUNT = 6;

export const RIDE_STATIC_BOXES: BoxCollider[] = [
  {
    id: 'ride-coaster-station',
    x: COASTER_STATION.x,
    y: 0,
    z: COASTER_STATION.z,
    w: COASTER_STATION.w,
    h: COASTER_STATION.y,
    d: COASTER_STATION.d,
    kind: 'roof',
    color: '#B45309',
  },
  {
    id: 'ride-tower-deck',
    x: TOWER_POS.x,
    y: 0,
    z: TOWER_POS.z,
    w: TOWER_POS.deckSize,
    h: TOWER_POS.deckY,
    d: TOWER_POS.deckSize,
    kind: 'roof',
    color: '#475569',
  },
];

export const RIDE_STATIC_RAMPS: RampCollider[] = [
  {
    id: 'ramp-coaster-board-w',
    x: 10.6,
    y: 0,
    z: -21.1,
    w: 2.8,
    d: 1.8,
    dir: '-z',
    height: COASTER_STATION.y,
    color: '#F59E0B',
  },
  {
    id: 'ramp-coaster-exit-e',
    x: 15.4,
    y: 0,
    z: -21.1,
    w: 2.8,
    d: 1.8,
    dir: '-z',
    height: COASTER_STATION.y,
    color: '#38BDF8',
  },
  {
    id: 'ramp-tower-entry',
    x: TOWER_POS.x,
    y: 0,
    z: -42.4,
    w: 3.2,
    d: 1.8,
    dir: '-z',
    height: TOWER_POS.deckY,
    color: '#F97316',
  },
];

export const RIDE_STATIC_CYLINDERS: CylinderCollider[] = [
  {
    id: 'cyl-tower-core',
    x: TOWER_POS.x,
    y: 0,
    z: TOWER_POS.z,
    r: 1.05,
    h: TOWER_POS.topHeight,
  },
];

// === TRACK SPLINE MATH (Pure TS shared between server & 3D client) ===

interface RawTrackNode {
  x: number;
  y: number;
  z: number;
  bankRad: number;
}

export interface TrackSample {
  pos: Vec3;
  tangent: Vec3;
  up: Vec3;
  right: Vec3;
  dist: number;
  s: number;
  inLoop: boolean;
}

function vSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function vCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function vDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function vNorm(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

function catmullRomValue(p0: number, p1: number, p2: number, p3: number, t: number): number {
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

function rotateAroundAxis(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const d = vDot(axis, v);
  const cr = vCross(axis, v);
  return {
    x: v.x * c + cr.x * s + axis.x * d * (1 - c),
    y: v.y * c + cr.y * s + axis.y * d * (1 - c),
    z: v.z * c + cr.z * s + axis.z * d * (1 - c),
  };
}

export type CoasterHazardKind = 'fire_ring' | 'sawblade' | 'laser_gate';

export interface CoasterHazardDef {
  id: string;
  kind: CoasterHazardKind;
  label: string;
  s: number;
  pos: Vec3;
  tangent: Vec3;
  up: Vec3;
  right: Vec3;
}

function appendCatmullNodes(
  rawPts: Array<{ pos: Vec3; bankRad: number; inLoop: boolean; loopTheta?: number; loopDirX?: number }>,
  nodes: RawTrackNode[],
  segSteps = 16
) {
  for (let i = 0; i < nodes.length - 1; i++) {
    const p0 = nodes[Math.max(0, i - 1)];
    const p1 = nodes[i];
    const p2 = nodes[i + 1];
    const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
    for (let j = 0; j < segSteps; j++) {
      const t = j / segSteps;
      rawPts.push({
        pos: {
          x: catmullRomValue(p0.x, p1.x, p2.x, p3.x, t),
          y: catmullRomValue(p0.y, p1.y, p2.y, p3.y, t),
          z: catmullRomValue(p0.z, p1.z, p2.z, p3.z, t),
        },
        bankRad: p1.bankRad + (p2.bankRad - p1.bankRad) * t,
        inLoop: false,
      });
    }
  }
}

function appendVerticalLoop(
  rawPts: Array<{ pos: Vec3; bankRad: number; inLoop: boolean; loopTheta?: number; loopDirX?: number }>,
  opts: {
    startX: number;
    startZ: number;
    endZ: number;
    baseY: number;
    spanX: number;
    rx: number;
    halfHeight: number;
    dirX: 1 | -1;
    steps?: number;
  }
) {
  const steps = opts.steps ?? 76;
  for (let i = 0; i < steps; i++) {
    const u = i / steps;
    const theta = u * Math.PI * 2;
    const baseEntry = opts.startX + opts.dirX * u * opts.spanX;
    const x = baseEntry + opts.dirX * Math.sin(theta) * opts.rx;
    const y = opts.baseY + (1 - Math.cos(theta)) * opts.halfHeight;
    const z = opts.startZ + (opts.endZ - opts.startZ) * u;
    rawPts.push({
      pos: { x, y, z },
      bankRad: 0,
      inLoop: true,
      loopTheta: theta,
      loopDirX: opts.dirX,
    });
  }
}

function buildTrackTable(): {
  samples: TrackSample[];
  totalLength: number;
  liftEndS: number;
  brakeStartS: number;
  hazards: CoasterHazardDef[];
} {
  // Section A: Station -> 31.5m Mega Lift Summit -> 90° Death Drop -> Market Speed Valley -> SE Airtime -> Loop #1 Lead-in
  const preLoop1Nodes: RawTrackNode[] = [
    { x: 13.0, y: 1.85, z: -24.0, bankRad: 0 }, // Station stop (s = 0)
    { x: 17.5, y: 1.85, z: -24.0, bankRad: 0 },
    { x: 25.5, y: 6.5, z: -23.6, bankRad: 0 },
    { x: 36.5, y: 18.0, z: -23.6, bankRad: 0 },
    { x: 48.5, y: 31.5, z: -25.0, bankRad: 0.22 }, // 31.5m Sky-High Lift Summit!
    { x: 53.2, y: 17.5, z: -13.5, bankRad: 0.25 }, // Steep Death Drop!
    { x: 53.4, y: 3.6, z: 2.0, bankRad: 0.12 }, // Supersonic Market Street Valley
    { x: 52.5, y: 9.5, z: 20.0, bankRad: -0.15 },
    { x: 50.0, y: 18.0, z: 38.0, bankRad: 0.28 }, // SE Industrial Airtime Crest!
    { x: 46.5, y: 4.6, z: 52.5, bankRad: 0.58 }, // Whip curve into South Industrial straight
    { x: 37.5, y: 4.6, z: 53.5, bankRad: 0 }, // Loop #1 approach
    { x: 35.5, y: 4.6, z: 53.5, bankRad: 0 },
  ];

  // Section B: South Industrial Canyon -> Westside Extreme Whip-Bank S-Curve -> North Park Loop #2 Lead-in
  const midSectionNodes: RawTrackNode[] = [
    { x: 19.5, y: 4.6, z: 55.4, bankRad: 0 }, // Loop #1 exit
    { x: 15.5, y: 4.6, z: 55.4, bankRad: 0 },
    { x: 6.0, y: 4.8, z: 54.0, bankRad: 0 }, // Sawblade Canyon Gate #1
    { x: -6.0, y: 15.0, z: 50.5, bankRad: 0.22 }, // Warehouse Flyover Airtime
    { x: -22.0, y: 4.8, z: 50.5, bankRad: -0.2 }, // Silo Low Swoop + Sawblade Gate #2
    { x: -38.0, y: 13.0, z: 48.0, bankRad: 0.68 },
    { x: -51.0, y: 5.2, z: 38.0, bankRad: 0.92 }, // Extreme 53° SW Corner Bank!
    { x: -53.2, y: 8.8, z: 22.0, bankRad: -0.55 },
    { x: -52.5, y: 16.5, z: 6.0, bankRad: 0.92 }, // Over-banked Westside Crest
    { x: -52.5, y: 4.6, z: -10.0, bankRad: -0.95 }, // Extreme Snap-Roll Whip Slalom!
    { x: -52.5, y: 14.5, z: -28.0, bankRad: 0.72 },
    { x: -49.0, y: 4.8, z: -46.0, bankRad: 0.65 }, // NW Hill Dive
    { x: -38.0, y: 11.5, z: -53.5, bankRad: 0.42 },
    { x: -25.0, y: 16.2, z: -52.5, bankRad: -0.18 },
    { x: -13.0, y: 4.8, z: -54.5, bankRad: 0 }, // Sawblade Gate #3 behind Gazebo
    { x: 1.5, y: 4.6, z: -54.5, bankRad: 0 }, // Loop #2 lead-in
    { x: 3.5, y: 4.6, z: -54.5, bankRad: 0 },
  ];

  // Section C: Post-Loop #2 NE Helix -> Pond Skimmer -> Playground Jump -> Brake Run -> Station
  const postLoop2Nodes: RawTrackNode[] = [
    { x: 19.5, y: 4.6, z: -56.4, bankRad: 0 }, // Loop #2 exit
    { x: 23.0, y: 4.6, z: -56.4, bankRad: 0 },
    { x: 36.5, y: 9.8, z: -55.2, bankRad: 0.45 }, // Behind Free Fall Tower
    { x: 46.8, y: 16.5, z: -46.5, bankRad: 0.78 }, // High-G NE Helix
    { x: 43.5, y: 9.5, z: -35.5, bankRad: 0.52 },
    { x: 27.5, y: 5.8, z: -35.2, bankRad: 0.15 },
    { x: 13.0, y: 4.2, z: -35.0, bankRad: 0 }, // Low Pond Bridge Skimmer!
    { x: -4.5, y: 9.5, z: -35.5, bankRad: -0.25 }, // Playground Jump!
    { x: -19.5, y: 4.8, z: -31.5, bankRad: -0.58 },
    { x: -17.0, y: 4.2, z: -24.2, bankRad: -0.35 },
    { x: -3.0, y: 6.2, z: -23.8, bankRad: 0 }, // Final North Ave Bunny-Hop!
    { x: 5.0, y: 2.0, z: -24.0, bankRad: 0 }, // Magnetic Brake Run Start
    { x: 9.5, y: 1.85, z: -24.0, bankRad: 0 }, // Station Entry
    { x: 13.0, y: 1.85, z: -24.0, bankRad: 0 }, // Station Stop
  ];

  const rawPts: Array<{ pos: Vec3; bankRad: number; inLoop: boolean; loopTheta?: number; loopDirX?: number }> = [];

  appendCatmullNodes(rawPts, preLoop1Nodes, 16);
  // Lift summit occurs at node index 4 -> rawPts index 4 * 16
  const liftSummitIdx = 4 * 16;

  // Loop #1: South Industrial Inferno 360° Vertical Loop (heading -X, apex y = 20.2m!)
  appendVerticalLoop(rawPts, {
    startX: 35.5,
    startZ: 53.5,
    endZ: 55.4,
    baseY: 4.6,
    spanX: 16.0,
    rx: 6.2,
    halfHeight: 7.8,
    dirX: -1,
    steps: 76,
  });

  appendCatmullNodes(rawPts, midSectionNodes, 16);

  // Loop #2: North Park 360° Vertical Loop (heading +X, apex y = 19.2m!)
  appendVerticalLoop(rawPts, {
    startX: 3.5,
    startZ: -54.5,
    endZ: -56.4,
    baseY: 4.6,
    spanX: 16.0,
    rx: 6.0,
    halfHeight: 7.3,
    dirX: 1,
    steps: 76,
  });

  const postStartIdx = rawPts.length;
  appendCatmullNodes(rawPts, postLoop2Nodes, 16);
  // Brake start occurs at node index 11 in postLoop2Nodes
  const brakeStartIdx = postStartIdx + 11 * 16;

  const n = rawPts.length;
  const dists: number[] = [0];
  let totalLength = 0;
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(
      rawPts[i].pos.x - rawPts[i - 1].pos.x,
      rawPts[i].pos.y - rawPts[i - 1].pos.y,
      rawPts[i].pos.z - rawPts[i - 1].pos.z
    );
    totalLength += d;
    dists.push(totalLength);
  }
  const closeGap = Math.hypot(
    rawPts[0].pos.x - rawPts[n - 1].pos.x,
    rawPts[0].pos.y - rawPts[n - 1].pos.y,
    rawPts[0].pos.z - rawPts[n - 1].pos.z
  );
  totalLength += closeGap;

  const liftEndS = dists[Math.min(n - 1, liftSummitIdx)] / totalLength;
  const brakeStartS = dists[Math.min(n - 1, brakeStartIdx)] / totalLength;

  const samples: TrackSample[] = [];
  let prevUp: Vec3 = { x: 0, y: 1, z: 0 };

  for (let i = 0; i < n; i++) {
    const pPrev = rawPts[(i - 1 + n) % n].pos;
    const pNext = rawPts[(i + 1) % n].pos;
    const tangent = vNorm(vSub(pNext, pPrev));

    let baseUp: Vec3;
    if (rawPts[i].inLoop && rawPts[i].loopTheta !== undefined) {
      const th = rawPts[i].loopTheta!;
      const dirX = rawPts[i].loopDirX ?? -1;
      const idealUp = vNorm({ x: -dirX * Math.sin(th), y: Math.cos(th), z: 0 });
      const proj = vDot(idealUp, tangent);
      baseUp = vNorm({
        x: idealUp.x - tangent.x * proj,
        y: idealUp.y - tangent.y * proj,
        z: idealUp.z - tangent.z * proj,
      });
    } else {
      const worldUp = { x: 0, y: 1, z: 0 };
      const dot = vDot(worldUp, tangent);
      if (Math.abs(dot) < 0.96) {
        const ortho = vNorm({
          x: worldUp.x - tangent.x * dot,
          y: worldUp.y - tangent.y * dot,
          z: worldUp.z - tangent.z * dot,
        });
        baseUp = vNorm({
          x: prevUp.x * 0.45 + ortho.x * 0.55,
          y: prevUp.y * 0.45 + ortho.y * 0.55,
          z: prevUp.z * 0.45 + ortho.z * 0.55,
        });
      } else {
        const proj = vDot(prevUp, tangent);
        baseUp = vNorm({
          x: prevUp.x - tangent.x * proj,
          y: prevUp.y - tangent.y * proj,
          z: prevUp.z - tangent.z * proj,
        });
      }
    }
    prevUp = baseUp;

    const up = rawPts[i].bankRad !== 0 ? vNorm(rotateAroundAxis(baseUp, tangent, rawPts[i].bankRad)) : baseUp;
    const right = vNorm(vCross(tangent, up));

    samples.push({
      pos: rawPts[i].pos,
      tangent,
      up,
      right,
      dist: dists[i],
      s: dists[i] / totalLength,
      inLoop: rawPts[i].inLoop,
    });
  }

  // Anchor track-aligned Danger Hazards to closest track samples
  const hazardSpecs: Array<{
    id: string;
    kind: CoasterHazardKind;
    label: string;
    target: Vec3;
    sMin: number;
    sMax: number;
  }> = [
    { id: 'haz-death-drop', kind: 'laser_gate', label: '31.5M DEATH DROP!!', target: { x: 53.2, y: 17.5, z: -13.5 }, sMin: 0.05, sMax: 0.2 },
    { id: 'haz-market-dive', kind: 'laser_gate', label: 'SUPERSONIC NEAR-MISS!!', target: { x: 53.4, y: 3.6, z: 2.0 }, sMin: 0.08, sMax: 0.25 },
    { id: 'haz-inferno-loop', kind: 'fire_ring', label: 'INFERNO 360° LOOP!!', target: { x: 27.5, y: 20.2, z: 54.4 }, sMin: 0.2, sMax: 0.45 },
    { id: 'haz-saw-1', kind: 'sawblade', label: 'SAWBLADE CANYON!!', target: { x: 6.0, y: 4.8, z: 54.0 }, sMin: 0.3, sMax: 0.55 },
    { id: 'haz-saw-2', kind: 'sawblade', label: 'RAZOR PASS!!', target: { x: -22.0, y: 4.8, z: 50.5 }, sMin: 0.35, sMax: 0.6 },
    { id: 'haz-whip-roll', kind: 'laser_gate', label: 'WHIP-ROLL SLALOM!!', target: { x: -52.5, y: 4.6, z: -10.0 }, sMin: 0.5, sMax: 0.72 },
    { id: 'haz-saw-3', kind: 'sawblade', label: 'BLADE GAUNTLET!!', target: { x: -13.0, y: 4.8, z: -54.5 }, sMin: 0.62, sMax: 0.85 },
    { id: 'haz-park-loop', kind: 'fire_ring', label: 'PARK 360° LOOP!!', target: { x: 11.5, y: 19.2, z: -55.4 }, sMin: 0.68, sMax: 0.9 },
    { id: 'haz-pond-skim', kind: 'fire_ring', label: 'POND SKIMMER!!', target: { x: 13.0, y: 4.2, z: -35.0 }, sMin: 0.8, sMax: 0.96 },
  ];

  const hazards: CoasterHazardDef[] = hazardSpecs.map((spec) => {
    let best = samples[0];
    let bestD = Infinity;
    for (const smp of samples) {
      if (smp.s < spec.sMin || smp.s > spec.sMax) continue;
      const d = Math.hypot(smp.pos.x - spec.target.x, smp.pos.y - spec.target.y, smp.pos.z - spec.target.z);
      if (d < bestD) {
        bestD = d;
        best = smp;
      }
    }
    return {
      id: spec.id,
      kind: spec.kind,
      label: spec.label,
      s: best.s,
      pos: best.pos,
      tangent: best.tangent,
      up: best.up,
      right: best.right,
    };
  });

  return { samples, totalLength, liftEndS, brakeStartS, hazards };
}

const TRACK_DATA = buildTrackTable();
export const COASTER_TRACK_SAMPLES = TRACK_DATA.samples;
export const COASTER_TRACK_LENGTH = TRACK_DATA.totalLength;
export const COASTER_LIFT_END_S = TRACK_DATA.liftEndS;
export const COASTER_BRAKE_START_S = TRACK_DATA.brakeStartS;
export const COASTER_HAZARDS = TRACK_DATA.hazards;

export function getCoasterCarPositions(coasterS: number): Vec3[] {
  const out: Vec3[] = [];
  for (let c = 0; c < COASTER_CARS; c++) {
    const sOff = (c * COASTER_CAR_SPACING_METERS) / COASTER_TRACK_LENGTH;
    out.push(evaluateCoasterTrack(coasterS - sOff).pos);
  }
  return out;
}

export function evaluateCoasterTrack(sNorm: number): TrackSample {
  const s = ((sNorm % 1) + 1) % 1;
  const arr = COASTER_TRACK_SAMPLES;
  const targetDist = s * COASTER_TRACK_LENGTH;

  // Binary search in sorted dist array
  let lo = 0;
  let hi = arr.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (arr[mid].dist <= targetDist) lo = mid;
    else hi = mid - 1;
  }

  const a = arr[lo];
  const b = arr[(lo + 1) % arr.length];
  const bDist = lo + 1 < arr.length ? b.dist : COASTER_TRACK_LENGTH;
  const span = Math.max(0.0001, bDist - a.dist);
  const t = Math.max(0, Math.min(1, (targetDist - a.dist) / span));

  const pos = {
    x: a.pos.x + (b.pos.x - a.pos.x) * t,
    y: a.pos.y + (b.pos.y - a.pos.y) * t,
    z: a.pos.z + (b.pos.z - a.pos.z) * t,
  };
  const tangent = vNorm({
    x: a.tangent.x + (b.tangent.x - a.tangent.x) * t,
    y: a.tangent.y + (b.tangent.y - a.tangent.y) * t,
    z: a.tangent.z + (b.tangent.z - a.tangent.z) * t,
  });
  const up = vNorm({
    x: a.up.x + (b.up.x - a.up.x) * t,
    y: a.up.y + (b.up.y - a.up.y) * t,
    z: a.up.z + (b.up.z - a.up.z) * t,
  });
  const right = vNorm(vCross(tangent, up));

  return {
    pos,
    tangent,
    up,
    right,
    dist: targetDist,
    s,
    inLoop: a.inLoop || b.inLoop,
  };
}

/**
 * Convert orthonormal basis where:
 * +X = right, +Y = up, -Z = forward (tangent)
 * into a unit quaternion compatible with Three.js Camera & Object3D forward (-Z).
 */
export function basisToQuaternion(right: Vec3, up: Vec3, tangent: Vec3): Quat {
  const m00 = right.x;
  const m01 = up.x;
  const m02 = -tangent.x;
  const m10 = right.y;
  const m11 = up.y;
  const m12 = -tangent.y;
  const m20 = right.z;
  const m21 = up.z;
  const m22 = -tangent.z;

  const trace = m00 + m11 + m22;
  let qx = 0;
  let qy = 0;
  let qz = 0;
  let qw = 1;

  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    qw = 0.25 / s;
    qx = (m21 - m12) * s;
    qy = (m02 - m20) * s;
    qz = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
    qw = (m21 - m12) / s;
    qx = 0.25 * s;
    qy = (m01 + m10) / s;
    qz = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
    qw = (m02 - m20) / s;
    qx = (m01 + m10) / s;
    qy = 0.25 * s;
    qz = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
    qw = (m10 - m01) / s;
    qx = (m02 + m20) / s;
    qy = (m12 + m21) / s;
    qz = 0.25 * s;
  }
  return { x: qx, y: qy, z: qz, w: qw };
}

export function getCoasterSeatTransform(
  seatIndex: number,
  coasterS: number
): {
  pos: Vec3;
  eyePos: Vec3;
  quat: Quat;
  forward: Vec3;
  up: Vec3;
  right: Vec3;
  yaw: number;
} {
  const carIdx = Math.floor(seatIndex / 2); // 0, 1, 2
  const side = seatIndex % 2 === 0 ? -1 : 1; // left/right seat in row
  const sOffset = (carIdx * COASTER_CAR_SPACING_METERS) / COASTER_TRACK_LENGTH;
  const sample = evaluateCoasterTrack(coasterS - sOffset);

  const lateralOffset = side * 0.46;
  const seatHeightOffset = 0.42;
  const eyeHeightOffset = 1.28;

  const pos: Vec3 = {
    x: sample.pos.x + sample.right.x * lateralOffset + sample.up.x * seatHeightOffset,
    y: sample.pos.y + sample.right.y * lateralOffset + sample.up.y * seatHeightOffset,
    z: sample.pos.z + sample.right.z * lateralOffset + sample.up.z * seatHeightOffset,
  };
  const eyePos: Vec3 = {
    x: sample.pos.x + sample.right.x * lateralOffset + sample.up.x * eyeHeightOffset,
    y: sample.pos.y + sample.right.y * lateralOffset + sample.up.y * eyeHeightOffset,
    z: sample.pos.z + sample.right.z * lateralOffset + sample.up.z * eyeHeightOffset,
  };

  return {
    pos,
    eyePos,
    quat: basisToQuaternion(sample.right, sample.up, sample.tangent),
    forward: sample.tangent,
    up: sample.up,
    right: sample.right,
    yaw: Math.atan2(-sample.tangent.x, -sample.tangent.z),
  };
}

export function getTowerSeatTransform(
  seatIndex: number,
  gondolaHeight: number
): {
  pos: Vec3;
  eyePos: Vec3;
  yaw: number;
  forward: Vec3;
} {
  const angle = (seatIndex / TOWER_SEAT_COUNT) * Math.PI * 2;
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const r = TOWER_POS.seatRadius;

  const pos: Vec3 = {
    x: TOWER_POS.x + dirX * r,
    y: gondolaHeight + 0.15,
    z: TOWER_POS.z + dirZ * r,
  };
  const eyePos: Vec3 = {
    x: pos.x + dirX * 0.12,
    y: gondolaHeight + 1.32,
    z: pos.z + dirZ * 0.12,
  };
  const yaw = Math.atan2(-dirX, -dirZ);
  return {
    pos,
    eyePos,
    yaw,
    forward: { x: dirX, y: 0, z: dirZ },
  };
}

export function createInitialRidesState(): RidesStateSnapshot {
  return {
    coaster: {
      phase: 'boarding',
      s: 0,
      speed: 0,
      restraintClosed: 0,
      boardingRemaining: 0,
      exitingRemaining: 0,
      seats: {},
    },
    tower: {
      phase: 'boarding',
      height: TOWER_POS.minHeight,
      velY: 0,
      restraintClosed: 0,
      phaseTimer: 0,
      seats: {},
    },
    rapids: createInitialRapidsState(),
    ferris: createInitialFerrisState(),
  };
}

export interface RidesSimEvents {
  coasterLaunched?: boolean;
  coasterBraked?: boolean;
  coasterFinished?: boolean;
  towerLocked?: boolean;
  towerAscending?: boolean;
  towerTopPause?: boolean;
  towerDrop?: boolean;
  towerBraked?: boolean;
  towerFinished?: boolean;
  rapidsLaunched?: boolean;
  rapidsDrop?: boolean;
  rapidsWaterfall?: boolean;
  rapidsBumped?: boolean;
  rapidsFinished?: boolean;
  ferrisDoorOpened?: boolean;
  ferrisDoorLocked?: boolean;
  ferrisDeparted?: boolean;
  ferrisArrived?: boolean;
}

export function stepRidesSimulation(
  state: RidesStateSnapshot,
  dt: number,
  activePlayerIds?: Set<string>
): RidesSimEvents {
  const events: RidesSimEvents = {};

  // Clean up disconnected/missing riders if active set supplied
  if (activePlayerIds) {
    for (const [sid, pid] of Object.entries(state.coaster.seats)) {
      if (!activePlayerIds.has(pid)) delete state.coaster.seats[sid];
    }
    for (const [sid, pid] of Object.entries(state.tower.seats)) {
      if (!activePlayerIds.has(pid)) delete state.tower.seats[sid];
    }
  }

  // === 1. MEGA ROLLER COASTER SIMULATION ===
  const c = state.coaster;
  const coasterRiderCount = Object.keys(c.seats).length;

  if (c.phase === 'boarding') {
    c.s = 0;
    c.speed = 0;
    c.restraintClosed = Math.max(0, c.restraintClosed - dt * 2.5);
    if (coasterRiderCount > 0) {
      if (c.boardingRemaining <= 0) {
        c.boardingRemaining = 4.5;
      } else {
        c.boardingRemaining = Math.max(0, c.boardingRemaining - dt);
        if (c.boardingRemaining === 0) {
          c.phase = 'running';
          c.speed = 6.5;
          events.coasterLaunched = true;
        }
      }
    } else {
      c.boardingRemaining = 0;
    }
  } else if (c.phase === 'running') {
    c.restraintClosed = Math.min(1, c.restraintClosed + dt * 3.0);
    const sample = evaluateCoasterTrack(c.s);

    if (c.s < COASTER_LIFT_END_S) {
      // High-speed steep chain lift hill up to 31.5m summit
      const targetLift = 9.2;
      c.speed += (targetLift - c.speed) * Math.min(1, dt * 3.8);
    } else if (c.s < COASTER_BRAKE_START_S) {
      // Extreme gravity drop, airtime acceleration, & high-speed momentum through twin loops & hazards
      const gravityAccel = -31.5 * sample.tangent.y;
      const drag = -0.0028 * c.speed * c.speed - 0.05;
      c.speed += (gravityAccel + drag) * dt;
      c.speed = Math.max(14.5, Math.min(44.0, c.speed));
    } else {
      // Magnetic station brake run
      if (c.speed > 16 && c.s < COASTER_BRAKE_START_S + 0.015) {
        events.coasterBraked = true;
      }
      const remFrac = Math.max(0, (1.0 - c.s) / Math.max(0.01, 1.0 - COASTER_BRAKE_START_S));
      const targetBrake = Math.max(3.8, remFrac * 18.0);
      c.speed += (targetBrake - c.speed) * Math.min(1, dt * 4.8);
    }

    const nextS = c.s + (c.speed * dt) / COASTER_TRACK_LENGTH;
    if (nextS >= 1.0) {
      c.s = 0;
      c.speed = 0;
      c.phase = 'exiting';
      c.exitingRemaining = 4.5;
      events.coasterFinished = true;
    } else {
      c.s = nextS;
    }
  } else if (c.phase === 'exiting') {
    c.s = 0;
    c.speed = 0;
    c.restraintClosed = Math.max(0, c.restraintClosed - dt * 2.4);
    c.exitingRemaining = Math.max(0, c.exitingRemaining - dt);
    if (coasterRiderCount === 0 || c.exitingRemaining === 0) {
      c.phase = 'boarding';
      c.boardingRemaining = coasterRiderCount > 0 ? 4.5 : 0;
    }
  }

  // === 2. FREE FALL TOWER SIMULATION (7-Phase Cycle) ===
  const t = state.tower;
  const towerRiderCount = Object.keys(t.seats).length;

  if (t.phase === 'boarding') {
    t.height = TOWER_POS.minHeight;
    t.velY = 0;
    t.restraintClosed = Math.max(0, t.restraintClosed - dt * 2.5);
    if (towerRiderCount > 0) {
      if (t.phaseTimer <= 0) {
        t.phaseTimer = 4.5;
      } else {
        t.phaseTimer = Math.max(0, t.phaseTimer - dt);
        if (t.phaseTimer === 0) {
          t.phase = 'locking';
          t.phaseTimer = 0.95;
          events.towerLocked = true;
        }
      }
    } else {
      t.phaseTimer = 0;
    }
  } else if (t.phase === 'locking') {
    t.restraintClosed = Math.min(1, t.restraintClosed + dt * 2.2);
    t.phaseTimer = Math.max(0, t.phaseTimer - dt);
    if (t.phaseTimer === 0) {
      t.phase = 'ascending';
      t.velY = 4.4;
      events.towerAscending = true;
    }
  } else if (t.phase === 'ascending') {
    t.restraintClosed = 1;
    t.velY = 4.4;
    t.height += t.velY * dt;
    if (t.height >= TOWER_POS.maxHeight) {
      t.height = TOWER_POS.maxHeight;
      t.velY = 0;
      t.phase = 'top_pause';
      t.phaseTimer = 2.2;
      events.towerTopPause = true;
    }
  } else if (t.phase === 'top_pause') {
    t.height = TOWER_POS.maxHeight;
    t.velY = 0;
    t.phaseTimer = Math.max(0, t.phaseTimer - dt);
    if (t.phaseTimer === 0) {
      t.phase = 'dropping';
      t.velY = -1.5;
      events.towerDrop = true;
    }
  } else if (t.phase === 'dropping') {
    t.velY -= 25.5 * dt;
    t.height += t.velY * dt;
    if (t.height <= 7.4) {
      t.height = 7.4;
      t.phase = 'braking';
      events.towerBraked = true;
    }
  } else if (t.phase === 'braking') {
    // Magnetic eddy-current braking smoothly slows fall down to TOWER_POS.minHeight
    const remainingDist = Math.max(0.05, t.height - TOWER_POS.minHeight);
    const targetVel = -Math.max(1.8, Math.min(26, remainingDist * 3.8));
    t.velY += (targetVel - t.velY) * Math.min(1, dt * 8.5);
    t.height += t.velY * dt;
    if (t.height <= TOWER_POS.minHeight) {
      t.height = TOWER_POS.minHeight;
      t.velY = 0;
      t.phase = 'exiting';
      t.phaseTimer = 4.5;
      events.towerFinished = true;
    }
  } else if (t.phase === 'exiting') {
    t.height = TOWER_POS.minHeight;
    t.velY = 0;
    t.restraintClosed = Math.max(0, t.restraintClosed - dt * 2.4);
    t.phaseTimer = Math.max(0, t.phaseTimer - dt);
    if (towerRiderCount === 0 || t.phaseTimer === 0) {
      t.phase = 'boarding';
      t.phaseTimer = towerRiderCount > 0 ? 4.5 : 0;
    }
  }

  // === 3. EXTREME WATER RAPIDS SIMULATION ===
  if (state.rapids) {
    const rEv = stepRapidsSimulation(state.rapids, dt, activePlayerIds);
    if (rEv.launched) events.rapidsLaunched = true;
    if (rEv.dropped) events.rapidsDrop = true;
    if (rEv.waterfall) events.rapidsWaterfall = true;
    if (rEv.bumped) events.rapidsBumped = true;
    if (rEv.finished) events.rapidsFinished = true;
  }

  // === 4. GIANT FERRIS WHEEL SIMULATION ===
  if (state.ferris) {
    const fEv = stepFerrisSimulation(state.ferris, dt, activePlayerIds);
    if (fEv.doorOpened) events.ferrisDoorOpened = true;
    if (fEv.doorLocked) events.ferrisDoorLocked = true;
    if (fEv.departed) events.ferrisDeparted = true;
    if (fEv.arrivedAtStation) events.ferrisArrived = true;
  }

  return events;
}
