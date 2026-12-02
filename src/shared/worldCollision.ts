import {
  ARENA_HALF_SIZE,
  CYLINDER_COLLIDERS,
  DOORS,
  MAP_BOXES,
  MOVING_PLATFORMS,
  PROP_BOX_COLLIDERS,
  PYRAMID_ROOF_COLLIDERS,
  RAMPS,
  getMovingPlatformBox,
  getTerrainHeightAt,
} from './chaosCityData.ts';
import type {
  BoxCollider,
  CylinderCollider,
  MovingPlatformDef,
  PyramidRoofCollider,
  RampCollider,
} from './chaosCityData.ts';
import {
  RIDE_STATIC_BOXES,
  RIDE_STATIC_CYLINDERS,
  RIDE_STATIC_RAMPS,
} from './ridesData.ts';
import {
  KART_BARRIER_HALF_WIDTH,
  KART_STATIC_OBSTACLES,
  isInKartPaddock,
  queryTrackSurface,
} from './kartTrackData.ts';
import {
  RAPIDS_STATIC_BOXES,
  RAPIDS_STATIC_RAMPS,
} from './rapidsData.ts';
import {
  FERRIS_STATIC_BOXES,
  FERRIS_STATIC_CYLINDERS,
  FERRIS_STATIC_RAMPS,
} from './ferrisData.ts';

export const COLLIDER_PLAYER_RADIUS = 0.55;
export const COLLIDER_PLAYER_HEIGHT = 1.85;

export const COLLISION_LAYER = {
  STATIC_WORLD: 1 << 0,
  RAMP: 1 << 1,
  CYLINDER: 1 << 2,
  DOOR: 1 << 3,
  MOVING_PLATFORM: 1 << 4,
  PYRAMID: 1 << 5,
  ALL: 0x3f,
} as const;

export const ALL_STATIC_BOXES: BoxCollider[] = [
  ...MAP_BOXES,
  ...PROP_BOX_COLLIDERS,
  ...RIDE_STATIC_BOXES,
  ...KART_STATIC_OBSTACLES,
  ...RAPIDS_STATIC_BOXES,
  ...FERRIS_STATIC_BOXES,
];
export const ALL_RAMPS: RampCollider[] = [
  ...RAMPS,
  ...RIDE_STATIC_RAMPS,
  ...RAPIDS_STATIC_RAMPS,
  ...FERRIS_STATIC_RAMPS,
];
export const ALL_CYLINDERS: CylinderCollider[] = [
  ...CYLINDER_COLLIDERS,
  ...RIDE_STATIC_CYLINDERS,
  ...FERRIS_STATIC_CYLINDERS,
];

// === 2D UNIFORM SPATIAL HASH BROAD-PHASE (CELL_SIZE = 16m) ===
const HASH_CELL_SIZE = 16;
const INV_HASH_CELL = 1 / HASH_CELL_SIZE;

function hashCellKey(cx: number, cz: number): number {
  return ((cx + 2048) << 12) | ((cz + 2048) & 0xfff);
}

function insertBoundsIntoHash(
  map: Map<number, number[]>,
  idx: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): void {
  const cMinX = Math.floor(minX * INV_HASH_CELL);
  const cMaxX = Math.floor(maxX * INV_HASH_CELL);
  const cMinZ = Math.floor(minZ * INV_HASH_CELL);
  const cMaxZ = Math.floor(maxZ * INV_HASH_CELL);
  for (let cx = cMinX; cx <= cMaxX; cx++) {
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      const key = hashCellKey(cx, cz);
      let bucket = map.get(key);
      if (!bucket) {
        bucket = [];
        map.set(key, bucket);
      }
      bucket.push(idx);
    }
  }
}

const staticBoxCells = new Map<number, number[]>();
const rampCells = new Map<number, number[]>();
const cylCells = new Map<number, number[]>();
const pyrCells = new Map<number, number[]>();
const doorCells = new Map<number, number[]>();

for (let i = 0; i < ALL_STATIC_BOXES.length; i++) {
  const b = ALL_STATIC_BOXES[i];
  insertBoundsIntoHash(
    staticBoxCells,
    i,
    b.x - b.w * 0.5,
    b.x + b.w * 0.5,
    b.z - b.d * 0.5,
    b.z + b.d * 0.5
  );
}
for (let i = 0; i < ALL_RAMPS.length; i++) {
  const r = ALL_RAMPS[i];
  insertBoundsIntoHash(
    rampCells,
    i,
    r.x - r.w * 0.5,
    r.x + r.w * 0.5,
    r.z - r.d * 0.5,
    r.z + r.d * 0.5
  );
}
for (let i = 0; i < ALL_CYLINDERS.length; i++) {
  const c = ALL_CYLINDERS[i];
  insertBoundsIntoHash(cylCells, i, c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r);
}
for (let i = 0; i < PYRAMID_ROOF_COLLIDERS.length; i++) {
  const p = PYRAMID_ROOF_COLLIDERS[i];
  insertBoundsIntoHash(
    pyrCells,
    i,
    p.x - p.w * 0.5,
    p.x + p.w * 0.5,
    p.z - p.d * 0.5,
    p.z + p.d * 0.5
  );
}
for (let i = 0; i < DOORS.length; i++) {
  const d = DOORS[i];
  insertBoundsIntoHash(
    doorCells,
    i,
    d.x - d.w * 0.5,
    d.x + d.w * 0.5,
    d.z - d.d * 0.5,
    d.z + d.d * 0.5
  );
}

// Pre-allocated zero-GC scratch buffers & dedup stamps
let broadPhaseSeq = 1;
const staticBoxStamp = new Uint32Array(Math.max(1, ALL_STATIC_BOXES.length));
const rampStamp = new Uint32Array(Math.max(1, ALL_RAMPS.length));
const cylStamp = new Uint32Array(Math.max(1, ALL_CYLINDERS.length));
const pyrStamp = new Uint32Array(Math.max(1, PYRAMID_ROOF_COLLIDERS.length));
const doorStamp = new Uint32Array(Math.max(1, DOORS.length));

const candStaticBoxes: number[] = [];
const candRamps: number[] = [];
const candCyls: number[] = [];
const candPyrs: number[] = [];
const candDoors: number[] = [];

const doorBoxPool: BoxCollider[] = DOORS.map((d) => ({
  id: d.id,
  x: d.x,
  y: d.y,
  z: d.z,
  w: d.w,
  h: d.h,
  d: d.d,
  kind: 'building',
}));

const mpNowPool: BoxCollider[] = MOVING_PLATFORMS.map((p) => ({
  id: p.id,
  x: p.baseX,
  y: p.baseY,
  z: p.baseZ,
  w: p.w,
  h: p.h,
  d: p.d,
  kind: 'roof',
  color: p.color,
}));

const mpPrevPool: BoxCollider[] = MOVING_PLATFORMS.map((p) => ({
  id: p.id,
  x: p.baseX,
  y: p.baseY,
  z: p.baseZ,
  w: p.w,
  h: p.h,
  d: p.d,
  kind: 'roof',
  color: p.color,
}));

const scratchRampBox: BoxCollider = {
  id: 'ramp-side',
  x: 0,
  y: 0,
  z: 0,
  w: 1,
  h: 1,
  d: 1,
  kind: 'building',
};

let lastCandidatesChecked = 0;

function writeMovingPlatformBoxInto(p: MovingPlatformDef, timeSec: number, out: BoxCollider): BoxCollider {
  out.x = p.baseX + Math.sin(timeSec * p.speed + p.phase) * p.ampX;
  out.y = p.baseY + Math.sin(timeSec * p.speed * 1.2 + p.phase) * p.ampY;
  out.z = p.baseZ + Math.cos(timeSec * p.speed + p.phase) * p.ampZ;
  return out;
}

function gatherBroadPhase(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  layerMask: number = COLLISION_LAYER.ALL
): void {
  broadPhaseSeq++;
  if (broadPhaseSeq >= 0xfffffffe) {
    broadPhaseSeq = 1;
    staticBoxStamp.fill(0);
    rampStamp.fill(0);
    cylStamp.fill(0);
    pyrStamp.fill(0);
    doorStamp.fill(0);
  }
  const seq = broadPhaseSeq;

  candStaticBoxes.length = 0;
  candRamps.length = 0;
  candCyls.length = 0;
  candPyrs.length = 0;
  candDoors.length = 0;

  const cMinX = Math.floor(minX * INV_HASH_CELL);
  const cMaxX = Math.floor(maxX * INV_HASH_CELL);
  const cMinZ = Math.floor(minZ * INV_HASH_CELL);
  const cMaxZ = Math.floor(maxZ * INV_HASH_CELL);

  for (let cx = cMinX; cx <= cMaxX; cx++) {
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      const key = hashCellKey(cx, cz);

      if (layerMask & COLLISION_LAYER.STATIC_WORLD) {
        const bList = staticBoxCells.get(key);
        if (bList) {
          for (let i = 0; i < bList.length; i++) {
            const idx = bList[i];
            if (staticBoxStamp[idx] !== seq) {
              staticBoxStamp[idx] = seq;
              candStaticBoxes.push(idx);
            }
          }
        }
      }

      if (layerMask & COLLISION_LAYER.RAMP) {
        const rList = rampCells.get(key);
        if (rList) {
          for (let i = 0; i < rList.length; i++) {
            const idx = rList[i];
            if (rampStamp[idx] !== seq) {
              rampStamp[idx] = seq;
              candRamps.push(idx);
            }
          }
        }
      }

      if (layerMask & COLLISION_LAYER.CYLINDER) {
        const cList = cylCells.get(key);
        if (cList) {
          for (let i = 0; i < cList.length; i++) {
            const idx = cList[i];
            if (cylStamp[idx] !== seq) {
              cylStamp[idx] = seq;
              candCyls.push(idx);
            }
          }
        }
      }

      if (layerMask & COLLISION_LAYER.PYRAMID) {
        const pList = pyrCells.get(key);
        if (pList) {
          for (let i = 0; i < pList.length; i++) {
            const idx = pList[i];
            if (pyrStamp[idx] !== seq) {
              pyrStamp[idx] = seq;
              candPyrs.push(idx);
            }
          }
        }
      }

      if (layerMask & COLLISION_LAYER.DOOR) {
        const dList = doorCells.get(key);
        if (dList) {
          for (let i = 0; i < dList.length; i++) {
            const idx = dList[i];
            if (doorStamp[idx] !== seq) {
              doorStamp[idx] = seq;
              candDoors.push(idx);
            }
          }
        }
      }
    }
  }

  lastCandidatesChecked =
    candStaticBoxes.length +
    candRamps.length +
    candCyls.length +
    candPyrs.length +
    candDoors.length;
}

export interface BroadPhaseStats {
  staticBoxes: number;
  ramps: number;
  cylinders: number;
  pyramids: number;
  doors: number;
  totalIndexed: number;
  lastCandidatesChecked: number;
}

export function getBroadPhaseStats(): BroadPhaseStats {
  const staticBoxes = ALL_STATIC_BOXES.length;
  const ramps = ALL_RAMPS.length;
  const cylinders = ALL_CYLINDERS.length;
  const pyramids = PYRAMID_ROOF_COLLIDERS.length;
  const doors = DOORS.length;
  return {
    staticBoxes,
    ramps,
    cylinders,
    pyramids,
    doors,
    totalIndexed: staticBoxes + ramps + cylinders + pyramids + doors + MOVING_PLATFORMS.length,
    lastCandidatesChecked,
  };
}

export interface ActorCylinder {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
}

export interface PhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
}

export interface StepPhysicsOptions {
  worldTimeSec: number;
  dt: number;
  doorClosedMask: Record<string, boolean>;
  actors?: ActorCylinder[];
  bounceFactor?: number;
  allowCircuitAccess?: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function circleIntersectsBoxXZ(px: number, pz: number, r: number, box: BoxCollider): boolean {
  const halfW = box.w * 0.5;
  const halfD = box.d * 0.5;
  const cx = clamp(px, box.x - halfW, box.x + halfW);
  const cz = clamp(pz, box.z - halfD, box.z + halfD);
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz < r * r;
}

export function getRampHeightAt(px: number, pz: number, r: RampCollider): number {
  let t = 0;
  if (r.dir === '+x') t = (px - (r.x - r.w * 0.5)) / r.w;
  else if (r.dir === '-x') t = (r.x + r.w * 0.5 - px) / r.w;
  else if (r.dir === '+z') t = (pz - (r.z - r.d * 0.5)) / r.d;
  else t = (r.z + r.d * 0.5 - pz) / r.d;
  return r.y + clamp(t, 0, 1) * r.height;
}

export function getPyramidRoofHeightAt(px: number, pz: number, p: PyramidRoofCollider): number | null {
  const halfW = p.w * 0.44;
  const halfD = p.d * 0.44;
  const nx = Math.abs(px - p.x) / halfW;
  const nz = Math.abs(pz - p.z) / halfD;
  const u = Math.max(nx, nz);
  if (u > 1) return null;
  return p.y + (1 - u) * p.h;
}

export function buildFrameColliders(
  worldTimeSec: number,
  doorClosedMask: Record<string, boolean>
): { boxes: BoxCollider[]; movingMap: Map<string, BoxCollider> } {
  const boxes: BoxCollider[] = [...ALL_STATIC_BOXES];
  const movingMap = new Map<string, BoxCollider>();

  for (const mp of MOVING_PLATFORMS) {
    const box = getMovingPlatformBox(mp, worldTimeSec);
    boxes.push(box);
    movingMap.set(mp.id, box);
  }

  for (const d of DOORS) {
    const closed = doorClosedMask[d.id] !== false;
    if (closed) {
      boxes.push({
        id: d.id,
        x: d.x,
        y: d.y,
        z: d.z,
        w: d.w,
        h: d.h,
        d: d.d,
        kind: 'building',
      });
    }
  }

  return { boxes, movingMap };
}

function getStepUpLimit(box: BoxCollider): number {
  if (box.kind === 'step') return 0.78;
  if (box.kind === 'ground' || box.kind === 'roof') return 0.38;
  return 0;
}

function hasHeadroomBroadPhase(
  px: number,
  targetY: number,
  pz: number,
  radius: number,
  height: number,
  doorClosedMask: Record<string, boolean>,
  ignoreBoxId?: string
): boolean {
  const headTop = targetY + height;
  for (let i = 0; i < candStaticBoxes.length; i++) {
    const b = ALL_STATIC_BOXES[candStaticBoxes[i]];
    if (b.id === ignoreBoxId || b.kind === 'ground' || b.kind === 'waterbed') continue;
    if (b.y + b.h <= targetY + 0.08 || b.y >= headTop - 0.04) continue;
    if (circleIntersectsBoxXZ(px, pz, radius, b)) return false;
  }
  for (let i = 0; i < candDoors.length; i++) {
    const dIdx = candDoors[i];
    const dDef = DOORS[dIdx];
    if (doorClosedMask[dDef.id] === false || dDef.id === ignoreBoxId) continue;
    const b = doorBoxPool[dIdx];
    if (b.y + b.h <= targetY + 0.08 || b.y >= headTop - 0.04) continue;
    if (circleIntersectsBoxXZ(px, pz, radius, b)) return false;
  }
  for (let i = 0; i < mpNowPool.length; i++) {
    const b = mpNowPool[i];
    if (b.id === ignoreBoxId) continue;
    if (b.y + b.h <= targetY + 0.08 || b.y >= headTop - 0.04) continue;
    if (circleIntersectsBoxXZ(px, pz, radius, b)) return false;
  }
  return true;
}

function resolveCircleVsBoxXZ(
  state: PhysicsState,
  box: BoxCollider,
  radius: number
): boolean {
  const minX = box.x - box.w * 0.5;
  const maxX = box.x + box.w * 0.5;
  const minZ = box.z - box.d * 0.5;
  const maxZ = box.z + box.d * 0.5;

  const cx = clamp(state.x, minX, maxX);
  const cz = clamp(state.z, minZ, maxZ);
  const dx = state.x - cx;
  const dz = state.z - cz;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return false;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const push = radius - dist;
    state.x += nx * push;
    state.z += nz * push;
    const vn = state.vx * nx + state.vz * nz;
    if (vn < 0) {
      state.vx -= vn * nx;
      state.vz -= vn * nz;
    }
  } else {
    const leftPen = state.x - minX;
    const rightPen = maxX - state.x;
    const topPen = state.z - minZ;
    const bottomPen = maxZ - state.z;
    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
    if (minPen === leftPen) {
      state.x = minX - radius;
      if (state.vx > 0) state.vx = 0;
    } else if (minPen === rightPen) {
      state.x = maxX + radius;
      if (state.vx < 0) state.vx = 0;
    } else if (minPen === topPen) {
      state.z = minZ - radius;
      if (state.vz > 0) state.vz = 0;
    } else {
      state.z = maxZ + radius;
      if (state.vz < 0) state.vz = 0;
    }
  }
  return true;
}

function resolveCircleVsCylinderXZ(
  state: PhysicsState,
  cx: number,
  cz: number,
  combinedRadius: number
): boolean {
  const dx = state.x - cx;
  const dz = state.z - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= combinedRadius * combinedRadius) return false;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    const push = combinedRadius - dist;
    state.x += nx * push;
    state.z += nz * push;
    const vn = state.vx * nx + state.vz * nz;
    if (vn < 0) {
      state.vx -= vn * nx;
      state.vz -= vn * nz;
    }
  } else {
    state.x += combinedRadius;
    if (state.vx < 0) state.vx = 0;
  }
  return true;
}

function checkAndResolveBoxPass(
  state: PhysicsState,
  box: BoxCollider,
  pass: number,
  doorClosedMask: Record<string, boolean>
): void {
  if (box.kind === 'ground' || box.kind === 'waterbed') return;
  const boxTop = box.y + box.h;
  if (state.y >= boxTop - 0.04 || state.y + COLLIDER_PLAYER_HEIGHT <= box.y + 0.04) {
    return;
  }
  if (!circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS, box)) {
    return;
  }

  let onConnectingRamp = false;
  for (let i = 0; i < candRamps.length; i++) {
    const r = ALL_RAMPS[candRamps[i]];
    if (Math.abs(boxTop - (r.y + r.height)) > 0.15) continue;
    const halfRW = r.w * 0.5 + COLLIDER_PLAYER_RADIUS * 0.35;
    const halfRD = r.d * 0.5 + COLLIDER_PLAYER_RADIUS * 0.35;
    if (Math.abs(state.x - r.x) <= halfRW && Math.abs(state.z - r.z) <= halfRD) {
      const rampSurfY = getRampHeightAt(state.x, state.z, r);
      if (state.y >= rampSurfY - 0.68 && boxTop - rampSurfY <= 0.9) {
        onConnectingRamp = true;
        break;
      }
    }
  }
  if (onConnectingRamp) return;

  const stepLimit = getStepUpLimit(box);
  const stepDelta = boxTop - state.y;
  if (
    pass === 0 &&
    stepLimit > 0 &&
    stepDelta > 0 &&
    stepDelta <= stepLimit &&
    state.vy <= 2.5 &&
    hasHeadroomBroadPhase(
      state.x,
      boxTop,
      state.z,
      COLLIDER_PLAYER_RADIUS * 0.72,
      COLLIDER_PLAYER_HEIGHT,
      doorClosedMask,
      box.id
    )
  ) {
    state.y = boxTop;
    if (state.vy < 0) state.vy = 0;
    state.grounded = true;
    return;
  }

  resolveCircleVsBoxXZ(state, box, COLLIDER_PLAYER_RADIUS);
}

/**
 * Advances one sub-step of authoritative player physics & collision using the 2D Spatial Hash broad-phase.
 * Zero per-substep heap allocations.
 */
export function stepPlayerSubstep(state: PhysicsState, opts: StepPhysicsOptions): void {
  const { worldTimeSec, dt, doorClosedMask, actors } = opts;
  const wasGrounded = state.grounded;
  const prevY = state.y;

  for (let i = 0; i < MOVING_PLATFORMS.length; i++) {
    writeMovingPlatformBoxInto(MOVING_PLATFORMS[i], worldTimeSec, mpNowPool[i]);
  }

  // 0. Carry player horizontally & vertically when standing on a moving platform
  if (wasGrounded) {
    for (let i = 0; i < MOVING_PLATFORMS.length; i++) {
      const boxNow = mpNowPool[i];
      const boxTop = boxNow.y + boxNow.h;
      if (
        Math.abs(state.y - boxTop) <= 0.14 &&
        circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS * 0.85, boxNow)
      ) {
        const boxPrev = writeMovingPlatformBoxInto(
          MOVING_PLATFORMS[i],
          worldTimeSec - dt,
          mpPrevPool[i]
        );
        state.x += boxNow.x - boxPrev.x;
        state.y += boxNow.y - boxPrev.y;
        state.z += boxNow.z - boxPrev.z;
        break;
      }
    }
  }

  // 1. Horizontal movement
  const startX = state.x;
  const startZ = state.z;
  state.x += state.vx * dt;
  state.z += state.vz * dt;

  // Single broad-phase spatial hash query spanning movement envelope + player radius + margin
  const pad = COLLIDER_PLAYER_RADIUS + 2.5;
  gatherBroadPhase(
    Math.min(startX, state.x) - pad,
    Math.max(startX, state.x) + pad,
    Math.min(startZ, state.z) - pad,
    Math.max(startZ, state.z) + pad,
    COLLISION_LAYER.ALL
  );

  // 2. Multi-pass XZ circle-vs-world separation + valid step-up
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < candStaticBoxes.length; i++) {
      checkAndResolveBoxPass(state, ALL_STATIC_BOXES[candStaticBoxes[i]], pass, doorClosedMask);
    }

    for (let i = 0; i < candDoors.length; i++) {
      const dIdx = candDoors[i];
      if (doorClosedMask[DOORS[dIdx].id] !== false) {
        checkAndResolveBoxPass(state, doorBoxPool[dIdx], pass, doorClosedMask);
      }
    }

    for (let i = 0; i < mpNowPool.length; i++) {
      checkAndResolveBoxPass(state, mpNowPool[i], pass, doorClosedMask);
    }

    // Solid side/back walls for ramps when player is underneath/below ramp surface
    for (let i = 0; i < candRamps.length; i++) {
      const r = ALL_RAMPS[candRamps[i]];
      if (state.y + COLLIDER_PLAYER_HEIGHT <= r.y + 0.05) continue;
      scratchRampBox.id = r.id;
      scratchRampBox.x = r.x;
      scratchRampBox.y = r.y;
      scratchRampBox.z = r.z;
      scratchRampBox.w = r.w;
      scratchRampBox.h = r.height;
      scratchRampBox.d = r.d;
      if (!circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS, scratchRampBox)) continue;
      const rampSurfY = getRampHeightAt(state.x, state.z, r);
      if (state.y < rampSurfY - 0.65) {
        resolveCircleVsBoxXZ(state, scratchRampBox, COLLIDER_PLAYER_RADIUS);
      }
    }

    // Solid cylindrical props, tree trunks, rocks, silo, gazebo pillars, tower spine
    for (let i = 0; i < candCyls.length; i++) {
      const cyl = ALL_CYLINDERS[candCyls[i]];
      const cylTop = cyl.y + cyl.h;
      if (state.y >= cylTop - 0.04 || state.y + COLLIDER_PLAYER_HEIGHT <= cyl.y + 0.04) {
        continue;
      }
      const dx = state.x - cyl.x;
      const dz = state.z - cyl.z;
      const comb = cyl.r + COLLIDER_PLAYER_RADIUS;
      if (dx * dx + dz * dz >= comb * comb) continue;

      if (pass === 0 && cyl.walkable && cylTop - state.y <= 0.35 && state.vy <= 2.5) {
        if (
          hasHeadroomBroadPhase(
            state.x,
            cylTop,
            state.z,
            COLLIDER_PLAYER_RADIUS * 0.72,
            COLLIDER_PLAYER_HEIGHT,
            doorClosedMask
          )
        ) {
          state.y = cylTop;
          if (state.vy < 0) state.vy = 0;
          state.grounded = true;
          continue;
        }
      }

      resolveCircleVsCylinderXZ(state, cyl.x, cyl.z, comb);
    }

    // Player-to-player & player-to-dummy solid separation
    if (actors) {
      for (let i = 0; i < actors.length; i++) {
        const actor = actors[i];
        if (state.y >= actor.y + actor.h - 0.1 || state.y + COLLIDER_PLAYER_HEIGHT <= actor.y + 0.1) {
          continue;
        }
        resolveCircleVsCylinderXZ(state, actor.x, actor.z, COLLIDER_PLAYER_RADIUS + actor.r);
      }
    }
  }

  // Clamp strictly inside Chaos City perimeter fences (±58.5m) OR allow walking through East Paddock Gate / West Rapids Gate (z ∈ [-4.5, 4.5])
  const bound = ARENA_HALF_SIZE - COLLIDER_PLAYER_RADIUS - 0.25;

  if (opts.allowCircuitAccess) {
    if (state.x >= -bound && state.x <= bound) {
      if (state.z < -bound) {
        if (state.z >= -59.8 && Math.abs(state.x) > 4.4) {
          state.z = -bound;
          if (state.vz < 0) state.vz = 0;
        } else {
          state.x = clamp(state.x, -23.4, 23.4);
          state.z = clamp(state.z, -93.4, -57.5);
        }
      } else if (state.z > bound) {
        state.z = bound;
        if (state.vz > 0) state.vz = 0;
      }
    } else if (state.x < -bound) {
      if (state.x >= -59.8 && Math.abs(state.z) > 4.4) {
        state.x = -bound;
        if (state.vx < 0) state.vx = 0;
      } else {
        state.x = clamp(state.x, -80.95, -57.5);
        state.z = clamp(state.z, -13.1, 13.1);
      }
    } else if (state.x <= 59.8 && Math.abs(state.z) > 4.4) {
      state.x = bound;
      if (state.vx > 0) state.vx = 0;
    } else {
      const tq = queryTrackSurface(state.x, state.y, state.z);
      if (tq.inPaddock) {
        if (state.z < -70) {
          state.z = -70;
          if (state.vz < 0) state.vz = 0;
        } else if (state.z > 70) {
          state.z = 70;
          if (state.vz > 0) state.vz = 0;
        }
      } else {
        const limit = KART_BARRIER_HALF_WIDTH - 0.25 - COLLIDER_PLAYER_RADIUS;
        const pitOpening = tq.sample.s < 0.045 || tq.sample.s > 0.955;
        const leftLimit = pitOpening && tq.lateralOffset < 0 && state.x >= 59 ? 38 : limit;
        if (tq.lateralOffset > limit) {
          const excess = tq.lateralOffset - limit;
          state.x -= tq.sample.rx * excess;
          state.z -= tq.sample.rz * excess;
          const vn = state.vx * tq.sample.rx + state.vz * tq.sample.rz;
          if (vn > 0) {
            state.vx -= tq.sample.rx * vn;
            state.vz -= tq.sample.rz * vn;
          }
        } else if (tq.lateralOffset < -leftLimit) {
          const excess = -leftLimit - tq.lateralOffset;
          state.x += tq.sample.rx * excess;
          state.z += tq.sample.rz * excess;
          const vn = state.vx * tq.sample.rx + state.vz * tq.sample.rz;
          if (vn < 0) {
            state.vx -= tq.sample.rx * vn;
            state.vz -= tq.sample.rz * vn;
          }
        }
      }
      state.x = clamp(state.x, 57.5, 410);
      state.z = clamp(state.z, -305, 305);
    }
  } else {
    if (state.x < -bound) {
      state.x = -bound;
      if (state.vx < 0) state.vx = 0;
    }
    if (state.x > bound) {
      state.x = bound;
      if (state.vx > 0) state.vx = 0;
    }
    if (state.z < -bound) {
      state.z = -bound;
      if (state.vz < 0) state.vz = 0;
    } else if (state.z > bound) {
      state.z = bound;
      if (state.vz > 0) state.vz = 0;
    }
  }

  // 3. Vertical movement & swept landing / ceiling resolution
  state.y += state.vy * dt;
  state.grounded = false;

  if (state.vy > 0) {
    const prevTop = prevY + COLLIDER_PLAYER_HEIGHT;
    const nextTop = state.y + COLLIDER_PLAYER_HEIGHT;
    let hitCeiling = false;

    for (let i = 0; i < candStaticBoxes.length; i++) {
      const box = ALL_STATIC_BOXES[candStaticBoxes[i]];
      if (box.kind === 'ground' || box.kind === 'waterbed') continue;
      if (prevTop <= box.y + 0.16 && nextTop >= box.y) {
        if (circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS * 0.78, box)) {
          state.y = box.y - COLLIDER_PLAYER_HEIGHT - 0.005;
          state.vy = 0;
          hitCeiling = true;
          break;
        }
      }
    }
    if (!hitCeiling) {
      for (let i = 0; i < candDoors.length; i++) {
        const dIdx = candDoors[i];
        if (doorClosedMask[DOORS[dIdx].id] === false) continue;
        const box = doorBoxPool[dIdx];
        if (prevTop <= box.y + 0.16 && nextTop >= box.y) {
          if (circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS * 0.78, box)) {
            state.y = box.y - COLLIDER_PLAYER_HEIGHT - 0.005;
            state.vy = 0;
            hitCeiling = true;
            break;
          }
        }
      }
    }
    if (!hitCeiling) {
      for (let i = 0; i < mpNowPool.length; i++) {
        const box = mpNowPool[i];
        if (prevTop <= box.y + 0.16 && nextTop >= box.y) {
          if (circleIntersectsBoxXZ(state.x, state.z, COLLIDER_PLAYER_RADIUS * 0.78, box)) {
            state.y = box.y - COLLIDER_PLAYER_HEIGHT - 0.005;
            state.vy = 0;
            break;
          }
        }
      }
    }
  }

  let supportY = state.x > ARENA_HALF_SIZE - 0.5
    ? queryTrackSurface(state.x, prevY, state.z).groundY
    : getTerrainHeightAt(state.x, state.z);

  for (let i = 0; i < candRamps.length; i++) {
    const r = ALL_RAMPS[candRamps[i]];
    const halfW = r.w * 0.5 + COLLIDER_PLAYER_RADIUS * 0.35;
    const halfD = r.d * 0.5 + COLLIDER_PLAYER_RADIUS * 0.35;
    if (Math.abs(state.x - r.x) <= halfW && Math.abs(state.z - r.z) <= halfD) {
      const rampSurfY = getRampHeightAt(state.x, state.z, r);
      if (prevY >= rampSurfY - 0.68 && rampSurfY > supportY) {
        supportY = rampSurfY;
      }
    }
  }

  const supportRad = COLLIDER_PLAYER_RADIUS * 0.85;
  for (let i = 0; i < candStaticBoxes.length; i++) {
    const box = ALL_STATIC_BOXES[candStaticBoxes[i]];
    if (!circleIntersectsBoxXZ(state.x, state.z, supportRad, box)) continue;
    const boxTop = box.y + box.h;
    const stepLimit = getStepUpLimit(box);
    const canLand = prevY >= boxTop - 0.2 || (state.vy <= 0 && boxTop - prevY <= stepLimit);
    if (canLand && boxTop > supportY) supportY = boxTop;
  }
  for (let i = 0; i < candDoors.length; i++) {
    const dIdx = candDoors[i];
    if (doorClosedMask[DOORS[dIdx].id] === false) continue;
    const box = doorBoxPool[dIdx];
    if (!circleIntersectsBoxXZ(state.x, state.z, supportRad, box)) continue;
    const boxTop = box.y + box.h;
    const canLand = prevY >= boxTop - 0.2;
    if (canLand && boxTop > supportY) supportY = boxTop;
  }
  for (let i = 0; i < mpNowPool.length; i++) {
    const box = mpNowPool[i];
    if (!circleIntersectsBoxXZ(state.x, state.z, supportRad, box)) continue;
    const boxTop = box.y + box.h;
    const stepLimit = getStepUpLimit(box);
    const canLand = prevY >= boxTop - 0.2 || (state.vy <= 0 && boxTop - prevY <= stepLimit);
    if (canLand && boxTop > supportY) supportY = boxTop;
  }

  const cylSuppRad = COLLIDER_PLAYER_RADIUS * 0.72;
  for (let i = 0; i < candCyls.length; i++) {
    const cyl = ALL_CYLINDERS[candCyls[i]];
    if (!cyl.walkable) continue;
    const comb = cyl.r + cylSuppRad;
    const dx = state.x - cyl.x;
    const dz = state.z - cyl.z;
    if (dx * dx + dz * dz <= comb * comb) {
      const cylTop = cyl.y + cyl.h;
      if (prevY >= cylTop - 0.2 && cylTop > supportY) {
        supportY = cylTop;
      }
    }
  }

  for (let i = 0; i < candPyrs.length; i++) {
    const pyr = PYRAMID_ROOF_COLLIDERS[candPyrs[i]];
    const pyrH = getPyramidRoofHeightAt(state.x, state.z, pyr);
    if (pyrH !== null && prevY >= pyrH - 0.55 && pyrH > supportY) {
      supportY = pyrH;
    }
  }

  if (state.vy <= 0 && state.y <= supportY + 0.04) {
    state.y = supportY;
    state.vy = 0;
    state.grounded = true;
  } else if (wasGrounded && state.vy <= 0 && state.y > supportY && state.y - supportY <= 0.42) {
    state.y = supportY;
    state.vy = 0;
    state.grounded = true;
  }

  const minTerrain = state.x > ARENA_HALF_SIZE - 0.5
    ? queryTrackSurface(state.x, state.y, state.z).groundY
    : getTerrainHeightAt(state.x, state.z);
  if (state.y < minTerrain) {
    state.y = minTerrain;
    if (state.vy < 0) state.vy = 0;
    state.grounded = true;
  }
}

/**
 * Push a player smoothly out of any solid walls/doors/terrain if an external event
 * leaves them overlapping geometry. Uses spatial hash broad-phase.
 */
export function resolveStaticOverlap(
  x: number,
  y: number,
  z: number,
  worldTimeSec: number,
  doorClosedMask: Record<string, boolean>,
  allowCircuitAccess = false
): { x: number; y: number; z: number } {
  const tmp: PhysicsState = { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false };
  gatherBroadPhase(
    x - 3.5,
    x + 3.5,
    z - 3.5,
    z + 3.5,
    COLLISION_LAYER.STATIC_WORLD | COLLISION_LAYER.DOOR | COLLISION_LAYER.CYLINDER
  );

  for (let i = 0; i < MOVING_PLATFORMS.length; i++) {
    writeMovingPlatformBoxInto(MOVING_PLATFORMS[i], worldTimeSec, mpNowPool[i]);
  }

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < candStaticBoxes.length; i++) {
      const box = ALL_STATIC_BOXES[candStaticBoxes[i]];
      if (box.kind === 'ground' || box.kind === 'waterbed') continue;
      if (tmp.y >= box.y + box.h - 0.05 || tmp.y + COLLIDER_PLAYER_HEIGHT <= box.y + 0.05) continue;
      if (circleIntersectsBoxXZ(tmp.x, tmp.z, COLLIDER_PLAYER_RADIUS, box)) {
        resolveCircleVsBoxXZ(tmp, box, COLLIDER_PLAYER_RADIUS);
      }
    }
    for (let i = 0; i < candDoors.length; i++) {
      const dIdx = candDoors[i];
      if (doorClosedMask[DOORS[dIdx].id] === false) continue;
      const box = doorBoxPool[dIdx];
      if (tmp.y >= box.y + box.h - 0.05 || tmp.y + COLLIDER_PLAYER_HEIGHT <= box.y + 0.05) continue;
      if (circleIntersectsBoxXZ(tmp.x, tmp.z, COLLIDER_PLAYER_RADIUS, box)) {
        resolveCircleVsBoxXZ(tmp, box, COLLIDER_PLAYER_RADIUS);
      }
    }
    for (let i = 0; i < mpNowPool.length; i++) {
      const box = mpNowPool[i];
      if (tmp.y >= box.y + box.h - 0.05 || tmp.y + COLLIDER_PLAYER_HEIGHT <= box.y + 0.05) continue;
      if (circleIntersectsBoxXZ(tmp.x, tmp.z, COLLIDER_PLAYER_RADIUS, box)) {
        resolveCircleVsBoxXZ(tmp, box, COLLIDER_PLAYER_RADIUS);
      }
    }
    for (let i = 0; i < candCyls.length; i++) {
      const cyl = ALL_CYLINDERS[candCyls[i]];
      if (tmp.y >= cyl.y + cyl.h - 0.05 || tmp.y + COLLIDER_PLAYER_HEIGHT <= cyl.y + 0.05) continue;
      resolveCircleVsCylinderXZ(tmp, cyl.x, cyl.z, cyl.r + COLLIDER_PLAYER_RADIUS);
    }
  }

  const bound = ARENA_HALF_SIZE - COLLIDER_PLAYER_RADIUS - 0.25;
  if (allowCircuitAccess && tmp.z < -bound && tmp.x >= -25 && tmp.x <= 25) {
    tmp.x = clamp(tmp.x, -23.4, 23.4);
    tmp.z = clamp(tmp.z, -93.4, -57.5);
    const floor = getTerrainHeightAt(tmp.x, tmp.z);
    if (tmp.y < floor) tmp.y = floor;
  } else if (allowCircuitAccess && tmp.x < -bound) {
    tmp.x = clamp(tmp.x, -80.95, -57.5);
    tmp.z = clamp(tmp.z, -13.1, 13.1);
    const floor = getTerrainHeightAt(tmp.x, tmp.z);
    if (tmp.y < floor) tmp.y = floor;
  } else if (allowCircuitAccess && (tmp.x > bound || isInKartPaddock(tmp.x, tmp.z))) {
    tmp.x = clamp(tmp.x, -bound, 410);
    tmp.z = clamp(tmp.z, -305, 305);
    const floor = tmp.x > bound ? queryTrackSurface(tmp.x, tmp.y, tmp.z).groundY : getTerrainHeightAt(tmp.x, tmp.z);
    if (tmp.y < floor) tmp.y = floor;
  } else {
    tmp.x = clamp(tmp.x, -bound, bound);
    tmp.z = clamp(tmp.z, -bound, bound);
    const floor = getTerrainHeightAt(tmp.x, tmp.z);
    if (tmp.y < floor) tmp.y = floor;
  }

  return { x: tmp.x, y: tmp.y, z: tmp.z };
}

function pointInBox3D(px: number, py: number, pz: number, box: BoxCollider, pad: number): boolean {
  const halfW = box.w * 0.5 + pad;
  const halfD = box.d * 0.5 + pad;
  return (
    px >= box.x - halfW &&
    px <= box.x + halfW &&
    pz >= box.z - halfD &&
    pz <= box.z + halfD &&
    py >= box.y - pad &&
    py <= box.y + box.h + pad
  );
}

/**
 * Spatial-hash accelerated point collision check against terrain, ramps, buildings, props, doors, and trees.
 */
export function checkWorldHitPoint(
  px: number,
  py: number,
  pz: number,
  worldTimeSec: number,
  doorClosedMask: Record<string, boolean>
): boolean {
  const floorH = px > ARENA_HALF_SIZE - 0.5
    ? queryTrackSurface(px, py, pz).groundY
    : getTerrainHeightAt(px, pz);
  if (py <= floorH + 0.05) {
    return true;
  }

  gatherBroadPhase(px - 0.5, px + 0.5, pz - 0.5, pz + 0.5, COLLISION_LAYER.ALL);

  for (let i = 0; i < candRamps.length; i++) {
    const r = ALL_RAMPS[candRamps[i]];
    if (
      Math.abs(px - r.x) <= r.w * 0.5 &&
      Math.abs(pz - r.z) <= r.d * 0.5 &&
      py >= r.y &&
      py <= getRampHeightAt(px, pz, r) + 0.08
    ) {
      return true;
    }
  }

  for (let i = 0; i < candStaticBoxes.length; i++) {
    if (pointInBox3D(px, py, pz, ALL_STATIC_BOXES[candStaticBoxes[i]], 0.05)) {
      return true;
    }
  }
  for (let i = 0; i < candDoors.length; i++) {
    const dIdx = candDoors[i];
    if (doorClosedMask[DOORS[dIdx].id] !== false && pointInBox3D(px, py, pz, doorBoxPool[dIdx], 0.05)) {
      return true;
    }
  }
  for (let i = 0; i < MOVING_PLATFORMS.length; i++) {
    const mpBox = writeMovingPlatformBoxInto(MOVING_PLATFORMS[i], worldTimeSec, mpNowPool[i]);
    if (pointInBox3D(px, py, pz, mpBox, 0.05)) {
      return true;
    }
  }

  for (let i = 0; i < candCyls.length; i++) {
    const cyl = ALL_CYLINDERS[candCyls[i]];
    if (py >= cyl.y && py <= cyl.y + cyl.h) {
      const dx = px - cyl.x;
      const dz = pz - cyl.z;
      if (dx * dx + dz * dz <= (cyl.r + 0.05) * (cyl.r + 0.05)) {
        return true;
      }
    }
  }

  for (let i = 0; i < candPyrs.length; i++) {
    const pyr = PYRAMID_ROOF_COLLIDERS[candPyrs[i]];
    const pyrH = getPyramidRoofHeightAt(px, pz, pyr);
    if (pyrH !== null && py >= pyr.y && py <= pyrH + 0.05) {
      return true;
    }
  }

  return false;
}

// Analytical 3D slab test for segment (p0 -> p1) vs expanded BoxCollider; returns parametric hit t in [0, 1] or null
function segmentIntersectsBoxT(
  x0: number,
  y0: number,
  z0: number,
  dx: number,
  dy: number,
  dz: number,
  box: BoxCollider,
  pad: number
): number | null {
  const minX = box.x - box.w * 0.5 - pad;
  const maxX = box.x + box.w * 0.5 + pad;
  const minY = box.y - pad;
  const maxY = box.y + box.h + pad;
  const minZ = box.z - box.d * 0.5 - pad;
  const maxZ = box.z + box.d * 0.5 + pad;

  let tMin = 0;
  let tMax = 1;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (x0 < minX || x0 > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x0) * inv;
    let t2 = (maxX - x0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (y0 < minY || y0 > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - y0) * inv;
    let t2 = (maxY - y0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (z0 < minZ || z0 > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - z0) * inv;
    let t2 = (maxZ - z0) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  return tMin;
}

// Analytical swept segment vs finite vertical cylinder [cyl.y, cyl.y + cyl.h]
function segmentIntersectsCylinderT(
  x0: number,
  y0: number,
  z0: number,
  dx: number,
  dy: number,
  dz: number,
  cyl: CylinderCollider,
  pad: number
): number | null {
  const rx = x0 - cyl.x;
  const rz = z0 - cyl.z;
  const R = cyl.r + pad;
  const a = dx * dx + dz * dz;
  const c = rx * rx + rz * rz - R * R;

  if (a < 1e-8) {
    if (c > 0) return null;
    const minY = cyl.y - pad;
    const maxY = cyl.y + cyl.h + pad;
    if ((y0 < minY && y0 + dy < minY) || (y0 > maxY && y0 + dy > maxY)) return null;
    return 0;
  }

  const b = 2 * (rx * dx + rz * dz);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  let t0 = (-b - sqrtD) / (2 * a);
  let t1 = (-b + sqrtD) / (2 * a);
  if (t1 < 0 || t0 > 1) return null;
  t0 = Math.max(0, t0);
  t1 = Math.min(1, t1);

  const hy0 = y0 + dy * t0;
  const hy1 = y0 + dy * t1;
  const minY = cyl.y - pad;
  const maxY = cyl.y + cyl.h + pad;
  if ((hy0 < minY && hy1 < minY) || (hy0 > maxY && hy1 > maxY)) return null;
  return t0;
}

export interface SegmentHitResult {
  hit: boolean;
  t: number;
  x: number;
  y: number;
  z: number;
}

const NO_SEG_HIT: SegmentHitResult = { hit: false, t: 1, x: 0, y: 0, z: 0 };

/**
 * Swept Continuous Collision Detection (CCD) along segment (x0,y0,z0) -> (x1,y1,z1).
 * Prevents fast projectiles from tunneling through thin closed doors, walls, cylinders, ramps, or terrain.
 */
export function checkSegmentHitsWorld(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  worldTimeSec: number,
  doorClosedMask: Record<string, boolean>,
  radius = 0.05
): SegmentHitResult {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const segLen = Math.hypot(dx, dy, dz);

  if (segLen < 0.08) {
    const hit = checkWorldHitPoint(x1, y1, z1, worldTimeSec, doorClosedMask);
    return hit ? { hit: true, t: 1, x: x1, y: y1, z: z1 } : NO_SEG_HIT;
  }

  const minX = Math.min(x0, x1) - radius - 0.5;
  const maxX = Math.max(x0, x1) + radius + 0.5;
  const minZ = Math.min(z0, z1) - radius - 0.5;
  const maxZ = Math.max(z0, z1) + radius + 0.5;
  gatherBroadPhase(minX, maxX, minZ, maxZ, COLLISION_LAYER.ALL);

  let bestT = 2;

  for (let i = 0; i < candStaticBoxes.length; i++) {
    const t = segmentIntersectsBoxT(x0, y0, z0, dx, dy, dz, ALL_STATIC_BOXES[candStaticBoxes[i]], radius);
    if (t !== null && t < bestT) bestT = t;
  }
  for (let i = 0; i < candDoors.length; i++) {
    const dIdx = candDoors[i];
    if (doorClosedMask[DOORS[dIdx].id] !== false) {
      const t = segmentIntersectsBoxT(x0, y0, z0, dx, dy, dz, doorBoxPool[dIdx], radius);
      if (t !== null && t < bestT) bestT = t;
    }
  }
  for (let i = 0; i < MOVING_PLATFORMS.length; i++) {
    const mpBox = writeMovingPlatformBoxInto(MOVING_PLATFORMS[i], worldTimeSec, mpNowPool[i]);
    const t = segmentIntersectsBoxT(x0, y0, z0, dx, dy, dz, mpBox, radius);
    if (t !== null && t < bestT) bestT = t;
  }
  for (let i = 0; i < candCyls.length; i++) {
    const t = segmentIntersectsCylinderT(x0, y0, z0, dx, dy, dz, ALL_CYLINDERS[candCyls[i]], radius);
    if (t !== null && t < bestT) bestT = t;
  }

  // Swept sampling along [0, min(1, bestT)] for continuous terrain, ramps, and pyramid roofs
  const maxCheckT = bestT <= 1 ? bestT : 1;
  const steps = Math.max(1, Math.min(8, Math.ceil((segLen * maxCheckT) / 0.35)));
  for (let s = 1; s <= steps; s++) {
    const t = (s / steps) * maxCheckT;
    const sx = x0 + dx * t;
    const sy = y0 + dy * t;
    const sz = z0 + dz * t;

    const floorH = sx > ARENA_HALF_SIZE - 0.5
      ? queryTrackSurface(sx, sy, sz).groundY
      : getTerrainHeightAt(sx, sz);
    if (sy <= floorH + radius) {
      return { hit: true, t, x: sx, y: sy, z: sz };
    }

    for (let i = 0; i < candRamps.length; i++) {
      const r = ALL_RAMPS[candRamps[i]];
      if (
        Math.abs(sx - r.x) <= r.w * 0.5 &&
        Math.abs(sz - r.z) <= r.d * 0.5 &&
        sy >= r.y &&
        sy <= getRampHeightAt(sx, sz, r) + radius + 0.03
      ) {
        return { hit: true, t, x: sx, y: sy, z: sz };
      }
    }

    for (let i = 0; i < candPyrs.length; i++) {
      const pyr = PYRAMID_ROOF_COLLIDERS[candPyrs[i]];
      const pyrH = getPyramidRoofHeightAt(sx, sz, pyr);
      if (pyrH !== null && sy >= pyr.y && sy <= pyrH + radius) {
        return { hit: true, t, x: sx, y: sy, z: sz };
      }
    }
  }

  if (bestT <= 1) {
    return {
      hit: true,
      t: bestT,
      x: x0 + dx * bestT,
      y: y0 + dy * bestT,
      z: z0 + dz * bestT,
    };
  }

  return NO_SEG_HIT;
}

