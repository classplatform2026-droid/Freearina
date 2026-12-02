import type { BoxCollider, CylinderCollider, RampCollider } from './chaosCityData.ts';

export interface FerrisVec3 {
  x: number;
  y: number;
  z: number;
}

export type FerrisPhase = 'cruising' | 'decelerating' | 'boarding' | 'accelerating';
export type FerrisPosture = 'sit' | 'stand';

export interface FerrisOccupant {
  playerId: string;
  cabinIndex: number; // 0..23
  slotIndex: number; // 0..3
  posture: FerrisPosture;
  exitRequested: boolean;
  boardedTheta: number;
}

export interface FerrisStateSnapshot {
  phase: FerrisPhase;
  theta: number; // cumulative wheel angle in radians (0 => cabin 0 at bottom station)
  omega: number; // current angular velocity (rad/s)
  cabinSway: number; // damped pendulum tilt in radians
  dockedCabinIndex: number; // 0..23 closest/target cabin at bottom station
  targetTheta: number | null; // target theta when decelerating to dock
  doorOpen: number; // 0 (locked) .. 1 (open at station)
  phaseTimer: number; // boarding hold countdown in seconds
  boardingsTotal: number;
  occupants: Record<string, FerrisOccupant>; // keyed by playerId
}

export const FERRIS_CABIN_COUNT = 24;
export const FERRIS_MAX_PER_CABIN = 4;
export const FERRIS_CABIN_STEP = (Math.PI * 2) / FERRIS_CABIN_COUNT;

// Centered straight north of North Avenue (x = 0) through the North Park Gate (z = -58.6)
export const FERRIS_HUB = {
  x: 0,
  y: 29.0,
  z: -76.0,
  wheelRadius: 25.2,
  innerRadius: 23.4,
  pivotRadius: 24.6,
  crownTopY: 57.6, // 57.6m total structure height (50-60m target)
  cruiseOmega: 0.11, // ~57s per gentle 360 revolution
  maxAccel: 0.095,
};

export const FERRIS_CABIN_DIMS = {
  width: 2.24,
  depth: 1.84,
  height: 2.28,
  hangerDrop: 2.75, // pivotY - floorY
  seatHeight: 0.44,
  floorClearanceAtBottom: 1.65, // 29.0 - 24.6 - 2.75 = 1.65m
};

export const FERRIS_PLATFORM = {
  x: 0,
  y: 1.6,
  z: -70.6,
  w: 14.4,
  d: 7.4,
  berthX: 0,
  berthY: 1.6,
  berthZ: -74.5,
  exitX: 3.4,
  exitY: 1.62,
  exitZ: -70.8,
};

// Local slot offsets inside cabin (X across width, Z across depth)
// Slots 0 & 1 on South bench, Slots 2 & 3 on North bench facing City Skyline
export const FERRIS_SLOT_OFFSETS: ReadonlyArray<{
  sitX: number;
  sitZ: number;
  standX: number;
  standZ: number;
  sitYaw: number;
  standYaw: number;
}> = [
  { sitX: -0.52, sitZ: 0.52, standX: -0.48, standZ: 0.34, sitYaw: Math.PI, standYaw: 0 },
  { sitX: 0.52, sitZ: 0.52, standX: 0.48, standZ: 0.34, sitYaw: Math.PI, standYaw: 0 },
  { sitX: -0.52, sitZ: -0.52, standX: -0.48, standZ: -0.34, sitYaw: 0, standYaw: 0 },
  { sitX: 0.52, sitZ: -0.52, standX: 0.48, standZ: -0.34, sitYaw: 0, standYaw: 0 },
];

export const FERRIS_CABIN_COLORS: readonly number[] = [
  0xf43f5e, // coral rose
  0x0ea5e9, // sky blue
  0xf59e0b, // amber gold
  0x10b981, // emerald
  0x8b5cf6, // violet
  0x06b6d4, // cyan
];

// Static pedestrian colliders for the North Park Sky Wheel Plaza, ramps, platform, booth & support bases
export const FERRIS_STATIC_BOXES: BoxCollider[] = [
  // Elevated Boarding Platform (y=0..1.60, z=-74.3..-66.9)
  { id: 'ferris-platform', x: 0, y: 0, z: -70.6, w: 14.4, h: 1.6, d: 7.4, kind: 'roof', color: '#475569' },
  // Platform safety railings along North berth edge (leaving 2.6m boarding gap at x = -1.3..1.3)
  { id: 'ferris-rail-nw', x: -4.25, y: 1.6, z: -74.15, w: 5.9, h: 1.05, d: 0.25, kind: 'fence' },
  { id: 'ferris-rail-ne', x: 4.25, y: 1.6, z: -74.15, w: 5.9, h: 1.05, d: 0.25, kind: 'fence' },
  // Platform side railings (West & East, leaving South entry/exit ramp openings)
  { id: 'ferris-rail-w', x: -7.05, y: 1.6, z: -70.6, w: 0.25, h: 1.05, d: 7.1, kind: 'fence' },
  { id: 'ferris-rail-e', x: 7.05, y: 1.6, z: -70.6, w: 0.25, h: 1.05, d: 7.1, kind: 'fence' },
  { id: 'ferris-rail-s-mid', x: 0, y: 1.6, z: -67.05, w: 4.8, h: 1.05, d: 0.25, kind: 'fence' },
  // Operator Booth on West end of boarding deck
  { id: 'ferris-booth', x: -5.4, y: 1.6, z: -71.2, w: 2.3, h: 2.55, d: 2.2, kind: 'cover', color: '#0284C7' },
  // North Exit / Inspection Deck behind wheel (x=-6..6, z=-77.7..-80.7)
  { id: 'ferris-north-deck', x: 0, y: 0, z: -79.2, w: 12.0, h: 1.6, d: 3.0, kind: 'roof', color: '#475569' },
  { id: 'ferris-north-rail', x: 0, y: 1.6, z: -80.55, w: 12.0, h: 1.05, d: 0.25, kind: 'fence' },
  // 4 Heavy Concrete Support Footing Blocks for A-frame legs (outboard of boarding zone)
  { id: 'ferris-foot-sw', x: -11.4, y: 0, z: -70.0, w: 2.4, h: 1.4, d: 2.4, kind: 'cover', color: '#64748B' },
  { id: 'ferris-foot-se', x: 11.4, y: 0, z: -70.0, w: 2.4, h: 1.4, d: 2.4, kind: 'cover', color: '#64748B' },
  { id: 'ferris-foot-nw', x: -11.4, y: 0, z: -82.0, w: 2.4, h: 1.4, d: 2.4, kind: 'cover', color: '#64748B' },
  { id: 'ferris-foot-ne', x: 11.4, y: 0, z: -82.0, w: 2.4, h: 1.4, d: 2.4, kind: 'cover', color: '#64748B' },
  // North Gate Archway Pillars at z = -59.2, x = ±5.2
  { id: 'ferris-gate-w', x: -5.2, y: 0, z: -59.2, w: 1.0, h: 6.0, d: 1.0, kind: 'cover', color: '#7C3AED' },
  { id: 'ferris-gate-e', x: 5.2, y: 0, z: -59.2, w: 1.0, h: 6.0, d: 1.0, kind: 'cover', color: '#7C3AED' },
  // Plaza Perimeter Fences enclosing North Sky Wheel Plaza (x ∈ [-24, 24], z ∈ [-59, -94])
  { id: 'ferris-plaza-fence-w', x: -24.2, y: 0, z: -76.5, w: 0.6, h: 1.6, d: 35.4, kind: 'fence' },
  { id: 'ferris-plaza-fence-e', x: 24.2, y: 0, z: -76.5, w: 0.6, h: 1.6, d: 35.4, kind: 'fence' },
  { id: 'ferris-plaza-fence-n', x: 0, y: 0, z: -94.2, w: 49.0, h: 1.6, d: 0.6, kind: 'fence' },
];

export const FERRIS_STATIC_RAMPS: RampCollider[] = [
  // West Entry Ramp (up toward -z onto platform y=1.60)
  { id: 'ferris-ramp-entry', x: -4.2, y: 0, z: -64.0, w: 3.4, d: 5.8, dir: '-z', height: 1.6, color: '#F59E0B' },
  // East Exit Ramp (up toward -z onto platform y=1.60)
  { id: 'ferris-ramp-exit', x: 4.2, y: 0, z: -64.0, w: 3.4, d: 5.8, dir: '-z', height: 1.6, color: '#38BDF8' },
];

export const FERRIS_STATIC_CYLINDERS: CylinderCollider[] = [
  // Decorative plaza lamp posts flanking promenade
  { id: 'ferris-lamp-w1', x: -5.2, y: 0, z: -63.2, r: 0.2, h: 4.2 },
  { id: 'ferris-lamp-e1', x: 5.2, y: 0, z: -63.2, r: 0.2, h: 4.2 },
  { id: 'ferris-lamp-w2', x: -14.5, y: 0, z: -66.0, r: 0.2, h: 4.2 },
  { id: 'ferris-lamp-e2', x: 14.5, y: 0, z: -66.0, r: 0.2, h: 4.2 },
];

export function getFerrisTerrainBlend(x: number, z: number): { nearFerris: boolean; dist: number; safeClearY: number } {
  const dx = Math.max(0, Math.abs(x) - 24.5);
  const dz = z > -58.5 ? z - -58.5 : z < -94.5 ? -94.5 - z : 0;
  const dist = Math.hypot(dx, dz);
  return {
    nearFerris: dist < 22,
    dist,
    safeClearY: 0,
  };
}

export function normalizeAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Returns the bottom-most cabin index (0..23) and its signed angular error from exact bottom station.
 */
export function getBottomFerrisCabin(theta: number): { cabinIndex: number; errorRad: number; exactDockTheta: number } {
  // Bottom angle for cabin i satisfies: theta + i * STEP = 2*pi*k
  const rawIndex = -theta / FERRIS_CABIN_STEP;
  const kNearest = Math.round(rawIndex);
  const cabinIndex = ((kNearest % FERRIS_CABIN_COUNT) + FERRIS_CABIN_COUNT) % FERRIS_CABIN_COUNT;
  const exactDockTheta = -kNearest * FERRIS_CABIN_STEP;
  const errorRad = theta - exactDockTheta; // positive means cabin has slightly passed bottom going CCW
  return { cabinIndex, errorRad, exactDockTheta };
}

/**
 * Computes the next forward (theta increasing) dock theta for a specific cabin index >= current theta.
 */
export function getNextDockThetaForCabin(theta: number, cabinIndex: number, minLeadRad = 0.02): number {
  const base = -cabinIndex * FERRIS_CABIN_STEP;
  const k = Math.ceil((theta + minLeadRad - base) / (Math.PI * 2));
  return base + k * Math.PI * 2;
}

export interface FerrisCabinTransform {
  pivotPos: FerrisVec3;
  floorPos: FerrisVec3;
  doorOpenPos: FerrisVec3;
  tiltZ: number;
  rimAngle: number;
  atStation: boolean;
}

export function getFerrisCabinTransform(cabinIndex: number, theta: number, cabinSway = 0): FerrisCabinTransform {
  const rimAngle = theta + cabinIndex * FERRIS_CABIN_STEP - Math.PI * 0.5;
  const px = FERRIS_HUB.x + Math.cos(rimAngle) * FERRIS_HUB.pivotRadius;
  const py = FERRIS_HUB.y + Math.sin(rimAngle) * FERRIS_HUB.pivotRadius;
  const pz = FERRIS_HUB.z;

  // Cabin floor hangs hangerDrop meters below pivot along tilted cabin -Y
  const sinT = Math.sin(cabinSway);
  const cosT = Math.cos(cabinSway);
  const fx = px + sinT * FERRIS_CABIN_DIMS.hangerDrop;
  const fy = py - cosT * FERRIS_CABIN_DIMS.hangerDrop;

  const bottomDist = Math.abs(normalizeAngle(rimAngle + Math.PI * 0.5));
  return {
    pivotPos: { x: px, y: py, z: pz },
    floorPos: { x: fx, y: fy, z: pz },
    doorOpenPos: { x: fx, y: fy + 0.9, z: pz + FERRIS_CABIN_DIMS.depth * 0.5 },
    tiltZ: cabinSway,
    rimAngle,
    atStation: bottomDist < 0.085,
  };
}

export interface FerrisSlotTransform {
  pos: FerrisVec3;
  eyePos: FerrisVec3;
  yaw: number;
  cabinFloorY: number;
  cabinCenterX: number;
  cabinCenterZ: number;
}

export function getFerrisSlotTransform(
  cabinIndex: number,
  slotIndex: number,
  posture: FerrisPosture,
  theta: number,
  cabinSway = 0
): FerrisSlotTransform {
  const cab = getFerrisCabinTransform(cabinIndex, theta, cabinSway);
  const slot = FERRIS_SLOT_OFFSETS[slotIndex % FERRIS_SLOT_OFFSETS.length];
  const lx = posture === 'sit' ? slot.sitX : slot.standX;
  const lz = posture === 'sit' ? slot.sitZ : slot.standZ;
  const ly = posture === 'sit' ? FERRIS_CABIN_DIMS.seatHeight : 0.02;

  const cosT = Math.cos(cab.tiltZ);
  const sinT = Math.sin(cab.tiltZ);
  const rx = lx * cosT - ly * sinT;
  const ry = lx * sinT + ly * cosT;

  const wx = cab.floorPos.x + rx;
  const wy = cab.floorPos.y + ry;
  const wz = cab.floorPos.z + lz;

  const eyeOffset = posture === 'sit' ? 1.12 : 1.62;
  const ex = wx - sinT * eyeOffset;
  const ey = wy + cosT * eyeOffset;

  return {
    pos: { x: wx, y: wy, z: wz },
    eyePos: { x: ex, y: ey, z: wz },
    yaw: posture === 'sit' ? slot.sitYaw : slot.standYaw,
    cabinFloorY: cab.floorPos.y,
    cabinCenterX: cab.floorPos.x,
    cabinCenterZ: cab.floorPos.z,
  };
}

export function getCabinOccupancy(state: FerrisStateSnapshot, cabinIndex: number): FerrisOccupant[] {
  const list: FerrisOccupant[] = [];
  for (const occ of Object.values(state.occupants)) {
    if (occ.cabinIndex === cabinIndex) list.push(occ);
  }
  return list;
}

export function findFreeSlotInCabin(state: FerrisStateSnapshot, cabinIndex: number): number {
  const used = new Set<number>();
  for (const occ of Object.values(state.occupants)) {
    if (occ.cabinIndex === cabinIndex) used.add(occ.slotIndex);
  }
  for (let s = 0; s < FERRIS_MAX_PER_CABIN; s++) {
    if (!used.has(s)) return s;
  }
  return -1;
}

export function createInitialFerrisState(): FerrisStateSnapshot {
  return {
    phase: 'cruising',
    theta: 0,
    omega: FERRIS_HUB.cruiseOmega,
    cabinSway: 0,
    dockedCabinIndex: 0,
    targetTheta: null,
    doorOpen: 0,
    phaseTimer: 0,
    boardingsTotal: 0,
    occupants: {},
  };
}

export interface FerrisSimEvents {
  doorOpened?: boolean;
  doorLocked?: boolean;
  departed?: boolean;
  arrivedAtStation?: boolean;
}

/**
 * Finds whether a cabin approaching or at bottom needs a station dock (has exitRequested rider,
 * or empty/available cabin requested by platform).
 */
export function stepFerrisSimulation(
  state: FerrisStateSnapshot,
  dt: number,
  activePlayerIds?: Set<string>
): FerrisSimEvents {
  const events: FerrisSimEvents = {};

  if (activePlayerIds) {
    for (const [pid, occ] of Object.entries(state.occupants)) {
      if (!activePlayerIds.has(pid) || occ.cabinIndex < 0 || occ.cabinIndex >= FERRIS_CABIN_COUNT) {
        delete state.occupants[pid];
      }
    }
  }

  const prevOmega = state.omega;
  const bottom = getBottomFerrisCabin(state.theta);

  // Check if any occupant in the currently-aligned bottom cabin completed a lap or requested exit
  const anyExitRequested = Object.values(state.occupants).some((o) => o.exitRequested);

  if (state.phase === 'cruising') {
    state.doorOpen = Math.max(0, state.doorOpen - dt * 2.5);
    const accel = FERRIS_HUB.maxAccel;
    if (state.omega < FERRIS_HUB.cruiseOmega) {
      state.omega = Math.min(FERRIS_HUB.cruiseOmega, state.omega + accel * dt);
    } else if (state.omega > FERRIS_HUB.cruiseOmega) {
      state.omega = Math.max(FERRIS_HUB.cruiseOmega, state.omega - accel * dt);
    }
    state.theta += state.omega * dt;

    // Auto-check if any occupant requested exit and their cabin is approaching bottom
    if (anyExitRequested && state.targetTheta === null) {
      let bestTarget: number | null = null;
      let bestDist = Infinity;
      for (const occ of Object.values(state.occupants)) {
        if (!occ.exitRequested) continue;
        const candTheta = getNextDockThetaForCabin(state.theta, occ.cabinIndex, 0.06);
        const dist = candTheta - state.theta;
        if (dist > 0.04 && dist < 0.72 && dist < bestDist) {
          bestDist = dist;
          bestTarget = candTheta;
        }
      }
      if (bestTarget !== null) {
        state.targetTheta = bestTarget;
        state.phase = 'decelerating';
      }
    }

    const bNow = getBottomFerrisCabin(state.theta);
    state.dockedCabinIndex = bNow.cabinIndex;
  } else if (state.phase === 'decelerating') {
    state.doorOpen = Math.max(0, state.doorOpen - dt * 2.5);
    if (state.targetTheta === null) {
      // Snap to nearest forward cabin
      const nextIdx = (bottom.cabinIndex + (bottom.errorRad > 0.04 ? FERRIS_CABIN_COUNT - 1 : 0)) % FERRIS_CABIN_COUNT;
      state.targetTheta = getNextDockThetaForCabin(state.theta, nextIdx, 0.02);
    }

    const rem = state.targetTheta - state.theta;
    if (rem <= 0.0025) {
      state.theta = state.targetTheta;
      state.omega = 0;
      state.phase = 'boarding';
      state.phaseTimer = 6.5;
      state.targetTheta = null;
      const bDocked = getBottomFerrisCabin(state.theta);
      state.dockedCabinIndex = bDocked.cabinIndex;
      events.doorOpened = true;
      events.arrivedAtStation = true;
    } else {
      // Smooth kinematic braking curve v = sqrt(2 * a * rem)
      const desiredOmega = Math.max(0.018, Math.min(FERRIS_HUB.cruiseOmega, Math.sqrt(2 * 0.08 * rem)));
      state.omega += (desiredOmega - state.omega) * Math.min(1, dt * 6.5);
      const step = Math.min(rem, state.omega * dt);
      state.theta += step;
      const bDecel = getBottomFerrisCabin(state.theta);
      state.dockedCabinIndex = bDecel.cabinIndex;
    }
  } else if (state.phase === 'boarding') {
    state.omega = 0;
    const prevDoor = state.doorOpen;
    state.doorOpen = Math.min(1, state.doorOpen + dt * 2.2);
    if (prevDoor < 0.5 && state.doorOpen >= 0.5) {
      events.doorOpened = true;
    }

    const bDocked = getBottomFerrisCabin(state.theta);
    state.dockedCabinIndex = bDocked.cabinIndex;
    // Clear exitRequested for riders in the docked cabin since they are safely at platform
    for (const occ of Object.values(state.occupants)) {
      if (occ.cabinIndex === bDocked.cabinIndex && occ.exitRequested) {
        occ.exitRequested = false;
      }
    }

    state.phaseTimer = Math.max(0, state.phaseTimer - dt);
    if (state.phaseTimer === 0) {
      state.phase = 'accelerating';
      state.phaseTimer = 0.85; // door close safety delay before wheel turns
      events.doorLocked = true;
    }
  } else if (state.phase === 'accelerating') {
    state.doorOpen = Math.max(0, state.doorOpen - dt * 3.0);
    if (state.phaseTimer > 0) {
      state.phaseTimer = Math.max(0, state.phaseTimer - dt);
      state.omega = 0;
      if (state.phaseTimer === 0) {
        events.departed = true;
      }
    } else {
      state.omega = Math.min(FERRIS_HUB.cruiseOmega, state.omega + FERRIS_HUB.maxAccel * dt);
      state.theta += state.omega * dt;
      if (state.omega >= FERRIS_HUB.cruiseOmega * 0.96) {
        state.omega = FERRIS_HUB.cruiseOmega;
        state.phase = 'cruising';
      }
    }
    const bAcc = getBottomFerrisCabin(state.theta);
    state.dockedCabinIndex = bAcc.cabinIndex;
  }

  // Gentle damped mechanical pendulum sway proportional to angular acceleration (0 at steady dock)
  const omegaDot = dt > 0.001 ? (state.omega - prevOmega) / dt : 0;
  const targetSway = state.phase === 'boarding' ? 0 : Math.max(-0.04, Math.min(0.04, -omegaDot * 0.22));
  state.cabinSway += (targetSway - state.cabinSway) * Math.min(1, dt * 4.5);

  return events;
}
