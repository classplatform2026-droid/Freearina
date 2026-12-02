export type ParkSeatKind = 'swing' | 'seesaw' | 'bench' | 'picnic';

export interface ParkSeatDef {
  id: string;
  kind: ParkSeatKind;
  label: string;
  x: number;
  y: number;
  z: number;
  lookYaw: number;
  exitX: number;
  exitZ: number;
  seatIndex?: number; // 0 or 1 for swing/seesaw
}

export interface ParkBinState {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rotX: number;
  rotZ: number;
  knocked: boolean;
  sleeping?: boolean;
}

export interface ParkBallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  holderId: string | null;
  score: number;
  lastScoredAt: number;
  sleeping?: boolean;
}

export interface ParkStateSnapshot {
  seats: Record<string, string>; // seatId -> playerId
  swingAngles: [number, number];
  swingVels: [number, number];
  seesawAngle: number;
  seesawVel: number;
  ball: ParkBallState;
  bins: ParkBinState[];
  fountainBurstUntil: number;
  vendingLastAt: number;
}

export const PARK_SWING_FRAME = {
  x: -16,
  y: 0,
  z: -33,
  pivotY: 3.0,
  chainLength: 2.35,
  seatOffsetsX: [-0.75, 0.75] as [number, number],
};

export const PARK_SEESAW = {
  id: 'park-seesaw',
  x: -18.5,
  y: 0.72,
  z: -40.5,
  halfLen: 1.85,
  maxAngle: 0.34,
};

export const PARK_SLIDE = {
  id: 'park-slide',
  topX: -12,
  topY: 2.4,
  topZ: -38.1,
  bottomX: -12,
  bottomY: 0.12,
  bottomZ: -42.5,
  climbX: -12,
  climbZ: -31.0,
};

export const PARK_HOOP = {
  id: 'park-hoop',
  x: 13,
  y: 0,
  z: -52.2,
  rimX: 13,
  rimY: 3.15,
  rimZ: -51.45,
  rimRadius: 0.44,
  courtCenterX: 13,
  courtCenterZ: -48.6,
};

export const PARK_VENDING = {
  id: 'park-vending',
  x: -6.5,
  y: 0,
  z: -44.5,
  w: 1.4,
  h: 2.35,
  d: 1.0,
};

export const PARK_PICNIC_TABLES = [
  { id: 'picnic-table-1', x: -5.2, y: 0, z: -47.2, w: 2.0, h: 0.78, d: 1.25 },
  { id: 'picnic-table-2', x: 2.5, y: 0, z: -39.0, w: 2.0, h: 0.78, d: 1.25 },
];

export const PARK_INITIAL_BINS: Array<{ id: string; x: number; z: number }> = [
  { id: 'park-bin-1', x: -6.0, z: -28.0 },
  { id: 'park-bin-2', x: -15.5, z: -43.5 },
  { id: 'park-bin-3', x: 4.8, z: -30.5 },
];

export const PARK_SEATS: ParkSeatDef[] = [
  // Swings (2 seats)
  {
    id: 'swing-1',
    kind: 'swing',
    label: 'Swing Left',
    x: PARK_SWING_FRAME.x + PARK_SWING_FRAME.seatOffsetsX[0],
    y: 0.55,
    z: PARK_SWING_FRAME.z,
    lookYaw: 0,
    exitX: PARK_SWING_FRAME.x + PARK_SWING_FRAME.seatOffsetsX[0],
    exitZ: PARK_SWING_FRAME.z + 1.6,
    seatIndex: 0,
  },
  {
    id: 'swing-2',
    kind: 'swing',
    label: 'Swing Right',
    x: PARK_SWING_FRAME.x + PARK_SWING_FRAME.seatOffsetsX[1],
    y: 0.55,
    z: PARK_SWING_FRAME.z,
    lookYaw: 0,
    exitX: PARK_SWING_FRAME.x + PARK_SWING_FRAME.seatOffsetsX[1],
    exitZ: PARK_SWING_FRAME.z + 1.6,
    seatIndex: 1,
  },
  // Seesaw (2 seats)
  {
    id: 'seesaw-a',
    kind: 'seesaw',
    label: 'Seesaw West Seat',
    x: PARK_SEESAW.x - PARK_SEESAW.halfLen,
    y: PARK_SEESAW.y,
    z: PARK_SEESAW.z,
    lookYaw: -Math.PI * 0.5,
    exitX: PARK_SEESAW.x - PARK_SEESAW.halfLen,
    exitZ: PARK_SEESAW.z + 1.4,
    seatIndex: 0,
  },
  {
    id: 'seesaw-b',
    kind: 'seesaw',
    label: 'Seesaw East Seat',
    x: PARK_SEESAW.x + PARK_SEESAW.halfLen,
    y: PARK_SEESAW.y,
    z: PARK_SEESAW.z,
    lookYaw: Math.PI * 0.5,
    exitX: PARK_SEESAW.x + PARK_SEESAW.halfLen,
    exitZ: PARK_SEESAW.z + 1.4,
    seatIndex: 1,
  },
  // Park Benches
  {
    id: 'bench-park-w',
    kind: 'bench',
    label: 'Park Bench West',
    x: -5.0,
    y: 0.48,
    z: -34.0,
    lookYaw: -Math.PI * 0.5,
    exitX: -3.7,
    exitZ: -34.0,
  },
  {
    id: 'bench-park-e',
    kind: 'bench',
    label: 'Pond View Bench',
    x: 3.0,
    y: 0.48,
    z: -34.0,
    lookYaw: Math.PI * 0.5,
    exitX: 1.7,
    exitZ: -34.0,
  },
  // Picnic Table 1 seats
  {
    id: 'picnic-1a',
    kind: 'picnic',
    label: 'Picnic Table 1',
    x: -5.2,
    y: 0.46,
    z: -48.15,
    lookYaw: Math.PI,
    exitX: -5.2,
    exitZ: -49.2,
  },
  {
    id: 'picnic-1b',
    kind: 'picnic',
    label: 'Picnic Table 1',
    x: -5.2,
    y: 0.46,
    z: -46.25,
    lookYaw: 0,
    exitX: -5.2,
    exitZ: -45.2,
  },
  // Picnic Table 2 seats
  {
    id: 'picnic-2a',
    kind: 'picnic',
    label: 'Picnic Table 2',
    x: 2.5,
    y: 0.46,
    z: -39.95,
    lookYaw: Math.PI,
    exitX: 2.5,
    exitZ: -41.0,
  },
  {
    id: 'picnic-2b',
    kind: 'picnic',
    label: 'Picnic Table 2',
    x: 2.5,
    y: 0.46,
    z: -38.05,
    lookYaw: 0,
    exitX: 2.5,
    exitZ: -37.0,
  },
];

export function createInitialParkState(): ParkStateSnapshot {
  return {
    seats: {},
    swingAngles: [0, 0],
    swingVels: [0, 0],
    seesawAngle: 0,
    seesawVel: 0,
    ball: {
      x: 13,
      y: 0.24,
      z: -47.8,
      vx: 0,
      vy: 0,
      vz: 0,
      holderId: null,
      score: 0,
      lastScoredAt: 0,
      sleeping: true,
    },
    bins: PARK_INITIAL_BINS.map((b) => ({
      id: b.id,
      x: b.x,
      z: b.z,
      vx: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      knocked: false,
      sleeping: true,
    })),
    fountainBurstUntil: 0,
    vendingLastAt: 0,
  };
}

export function getParkSleepStats(state: ParkStateSnapshot): { sleeping: number; active: number } {
  let sleeping = 0;
  let active = 0;
  for (let i = 0; i < 2; i++) {
    const seatId = i === 0 ? 'swing-1' : 'swing-2';
    if (!state.seats[seatId] && Math.abs(state.swingAngles[i]) < 0.002 && Math.abs(state.swingVels[i]) < 0.002) {
      sleeping++;
    } else {
      active++;
    }
  }
  if (
    !state.seats['seesaw-a'] &&
    !state.seats['seesaw-b'] &&
    Math.abs(state.seesawAngle) < 0.002 &&
    Math.abs(state.seesawVel) < 0.002
  ) {
    sleeping++;
  } else {
    active++;
  }
  if (state.ball.sleeping && !state.ball.holderId) sleeping++;
  else active++;
  for (let i = 0; i < state.bins.length; i++) {
    if (state.bins[i].sleeping) sleeping++;
    else active++;
  }
  return { sleeping, active };
}

export function getSeatWorldPos(seat: ParkSeatDef, state: ParkStateSnapshot): { x: number; y: number; z: number } {
  if (seat.kind === 'swing') {
    const idx = seat.seatIndex ?? 0;
    const angle = state.swingAngles[idx] || 0;
    const L = PARK_SWING_FRAME.chainLength;
    return {
      x: seat.x,
      y: PARK_SWING_FRAME.pivotY - Math.cos(angle) * L - 0.35,
      z: PARK_SWING_FRAME.z + Math.sin(angle) * L,
    };
  }
  if (seat.kind === 'seesaw') {
    const idx = seat.seatIndex ?? 0;
    const sign = idx === 0 ? -1 : 1;
    const angle = state.seesawAngle;
    return {
      x: PARK_SEESAW.x + Math.cos(angle) * (PARK_SEESAW.halfLen * sign),
      y: Math.max(0.15, PARK_SEESAW.y + Math.sin(angle) * (PARK_SEESAW.halfLen * sign) - 0.3),
      z: PARK_SEESAW.z,
    };
  }
  return {
    x: seat.x,
    y: seat.y - 0.3,
    z: seat.z,
  };
}

export interface ParkActorInput {
  id: string;
  x: number;
  y: number;
  z: number;
  alive: boolean;
}

export interface ParkStepEvents {
  scored: boolean;
  bounced: boolean;
  binKnockedIds: string[];
}

const BALL_RADIUS = 0.24;

function findActorById(actors: ParkActorInput[], id: string): ParkActorInput | null {
  for (let i = 0; i < actors.length; i++) {
    if (actors[i].id === id) return actors[i];
  }
  return null;
}

export function stepParkSimulation(
  state: ParkStateSnapshot,
  dt: number,
  actors: ParkActorInput[],
  seatInputs: Record<string, number>,
  nowMs: number
): ParkStepEvents {
  const events: ParkStepEvents = {
    scored: false,
    bounced: false,
    binKnockedIds: [],
  };

  // 1. Swing Pendulum Physics (2 seats) with sleep early-exit when centered & empty
  const gravity = 14.0;
  const L = PARK_SWING_FRAME.chainLength;
  for (let i = 0; i < 2; i++) {
    const seatId = i === 0 ? 'swing-1' : 'swing-2';
    const occupantId = state.seats[seatId];
    let angle = state.swingAngles[i];
    let vel = state.swingVels[i];

    if (!occupantId && Math.abs(angle) < 0.002 && Math.abs(vel) < 0.002) {
      if (angle !== 0) state.swingAngles[i] = 0;
      if (vel !== 0) state.swingVels[i] = 0;
      continue;
    }

    const pump = occupantId ? Math.max(-1, Math.min(1, seatInputs[occupantId] || 0)) : 0;
    const pumpForce = pump !== 0 ? pump * 5.2 * Math.cos(angle) : occupantId ? Math.sin(nowMs * 0.0025 + i) * 0.65 : 0;
    const accel = -(gravity / L) * Math.sin(angle) + pumpForce - vel * (occupantId ? 0.18 : 0.75);
    vel += accel * dt;
    angle += vel * dt;

    if (angle > 1.15) {
      angle = 1.15;
      vel = Math.min(0, vel * -0.2);
    } else if (angle < -1.15) {
      angle = -1.15;
      vel = Math.max(0, vel * -0.2);
    }
    state.swingAngles[i] = angle;
    state.swingVels[i] = vel;
  }

  // 2. Seesaw Physics (2 seats) with sleep early-exit when level & empty
  const occA = state.seats['seesaw-a'];
  const occB = state.seats['seesaw-b'];
  if (!occA && !occB && Math.abs(state.seesawAngle) < 0.002 && Math.abs(state.seesawVel) < 0.002) {
    if (state.seesawAngle !== 0) state.seesawAngle = 0;
    if (state.seesawVel !== 0) state.seesawVel = 0;
  } else {
    const pumpA = occA ? Math.max(-1, Math.min(1, seatInputs[occA] || 0)) : 0;
    const pumpB = occB ? Math.max(-1, Math.min(1, seatInputs[occB] || 0)) : 0;
    let targetTorque = 0;
    if (occA) targetTorque += 4.2 - pumpA * 5.5;
    if (occB) targetTorque -= 4.2 - pumpB * 5.5;
    if (!occA && !occB) {
      targetTorque = -state.seesawAngle * 6.0;
    }
    state.seesawVel += (targetTorque - state.seesawVel * 2.4) * dt;
    state.seesawAngle += state.seesawVel * dt;
    if (state.seesawAngle > PARK_SEESAW.maxAngle) {
      state.seesawAngle = PARK_SEESAW.maxAngle;
      if (state.seesawVel > 0) state.seesawVel *= -0.32;
    } else if (state.seesawAngle < -PARK_SEESAW.maxAngle) {
      state.seesawAngle = -PARK_SEESAW.maxAngle;
      if (state.seesawVel < 0) state.seesawVel *= -0.32;
    }
  }

  // 3. Basketball Physics with sleeping & automatic wake-up on throw/bump
  const b = state.ball;
  if (b.holderId) {
    b.sleeping = false;
    const holder = findActorById(actors, b.holderId);
    if (!holder || !holder.alive) {
      b.holderId = null;
      b.vy = 2.0;
    }
  }

  if (!b.holderId) {
    // Wake on movement/height or actor bump
    if (
      Math.abs(b.vx) > 0.04 ||
      Math.abs(b.vz) > 0.04 ||
      Math.abs(b.vy) > 0.04 ||
      b.y > BALL_RADIUS + 0.015
    ) {
      b.sleeping = false;
    }

    if (b.y < 1.6) {
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        if (!a.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > 0.0001 && distSq < 0.85 * 0.85 && Math.abs(b.y - a.y) < 1.2) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          b.vx += nx * 5.5;
          b.vz += nz * 5.5;
          b.vy = Math.max(b.vy, 3.2);
          b.sleeping = false;
          events.bounced = true;
        }
      }
    }

    if (!b.sleeping) {
      const prevY = b.y;
      b.vy -= 21.0 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      if (b.y < BALL_RADIUS) {
        b.y = BALL_RADIUS;
        if (Math.abs(b.vy) > 2.2) {
          events.bounced = true;
        }
        b.vy = Math.abs(b.vy) * 0.76;
        if (b.vy < 0.7) b.vy = 0;
        b.vx *= 0.92;
        b.vz *= 0.92;
      } else {
        b.vx *= 1 - 0.25 * dt;
        b.vz *= 1 - 0.25 * dt;
      }

      if (
        Math.abs(b.x - PARK_HOOP.x) <= 0.95 &&
        b.y >= 2.65 &&
        b.y <= 4.05 &&
        Math.abs(b.z - (PARK_HOOP.z + 0.3)) <= BALL_RADIUS + 0.08
      ) {
        b.z = PARK_HOOP.z + 0.3 + BALL_RADIUS + 0.08;
        if (b.vz < 0) {
          b.vz = -b.vz * 0.68;
          events.bounced = true;
        }
      }

      const rimDx = b.x - PARK_HOOP.rimX;
      const rimDz = b.z - PARK_HOOP.rimZ;
      const rimDistXZ = Math.hypot(rimDx, rimDz);
      if (
        prevY >= PARK_HOOP.rimY &&
        b.y < PARK_HOOP.rimY &&
        b.vy < 0 &&
        rimDistXZ <= PARK_HOOP.rimRadius + 0.06 &&
        nowMs - b.lastScoredAt > 900
      ) {
        b.score += 1;
        b.lastScoredAt = nowMs;
        b.vx *= 0.35;
        b.vz *= 0.35;
        events.scored = true;
      } else if (
        Math.abs(b.y - PARK_HOOP.rimY) < BALL_RADIUS + 0.06 &&
        rimDistXZ > PARK_HOOP.rimRadius - 0.08 &&
        rimDistXZ < PARK_HOOP.rimRadius + BALL_RADIUS + 0.06
      ) {
        const nx = rimDx / (rimDistXZ || 1);
        const nz = rimDz / (rimDistXZ || 1);
        b.vx = b.vx * 0.4 + nx * 3.8;
        b.vz = b.vz * 0.4 + nz * 3.8;
        b.vy = Math.abs(b.vy) * 0.55 + 1.5;
        events.bounced = true;
      }

      if (b.x < -25) {
        b.x = -25;
        b.vx = Math.abs(b.vx) * 0.7;
      } else if (b.x > 25) {
        b.x = 25;
        b.vx = -Math.abs(b.vx) * 0.7;
      }
      if (b.z < -56) {
        b.z = -56;
        b.vz = Math.abs(b.vz) * 0.7;
      } else if (b.z > -20) {
        b.z = -20;
        b.vz = -Math.abs(b.vz) * 0.7;
      }

      if (
        b.y <= BALL_RADIUS + 0.005 &&
        b.vy === 0 &&
        Math.abs(b.vx) < 0.04 &&
        Math.abs(b.vz) < 0.04
      ) {
        b.vx = 0;
        b.vz = 0;
        b.sleeping = true;
      }
    }
  }

  // 4. Interactive Garbage Bins (sleeping & wake on actor bump)
  for (let i = 0; i < state.bins.length; i++) {
    const bin = state.bins[i];
    for (let j = 0; j < actors.length; j++) {
      const a = actors[j];
      if (!a.alive || a.y > 1.2) continue;
      const dx = bin.x - a.x;
      const dz = bin.z - a.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 0.0001 && distSq < 0.92 * 0.92) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        bin.vx += nx * 4.5;
        bin.vz += nz * 4.5;
        bin.sleeping = false;
        if (!bin.knocked) {
          bin.knocked = true;
          bin.rotX = nz * 1.48;
          bin.rotZ = -nx * 1.48;
          events.binKnockedIds.push(bin.id);
        }
      }
    }

    if (Math.abs(bin.vx) > 0.03 || Math.abs(bin.vz) > 0.03) {
      bin.sleeping = false;
      bin.x += bin.vx * dt;
      bin.z += bin.vz * dt;
      const damp = Math.max(0, 1 - 4.8 * dt);
      bin.vx *= damp;
      bin.vz *= damp;
      bin.x = Math.max(-24, Math.min(24, bin.x));
      bin.z = Math.max(-55, Math.min(-21, bin.z));
    } else if (!bin.sleeping) {
      bin.vx = 0;
      bin.vz = 0;
      bin.sleeping = true;
    }
  }

  return events;
}
