export type DistrictId =
  | 'square'
  | 'residential'
  | 'market'
  | 'park'
  | 'industrial'
  | 'outskirts'
  | 'paddock'
  | 'circuit'
  | 'rapids';

export const DISTRICT_NAMES: Record<DistrictId, string> = {
  square: 'Central Town Square',
  residential: 'Residential District',
  market: 'Market Street',
  park: 'City Park',
  industrial: 'Industrial Zone',
  outskirts: 'Town Outskirts',
  paddock: 'Kart Paddock & Pits',
  circuit: 'Mega Kart Circuit',
  rapids: 'Water Rapids Canyon',
};

export interface BoxCollider {
  id: string;
  x: number;
  y: number; // bottom y
  z: number;
  w: number; // full X width
  h: number; // full Y height
  d: number; // full Z depth
  kind: 'ground' | 'building' | 'roof' | 'step' | 'cover' | 'waterbed' | 'fence' | 'container';
  color?: string;
}

export interface CylinderCollider {
  id: string;
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
  walkable?: boolean;
}

export interface PyramidRoofCollider {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export interface RampCollider {
  id: string;
  x: number;
  y: number; // base bottom y
  z: number;
  w: number;
  d: number;
  dir: '+x' | '-x' | '+z' | '-z'; // direction going UP
  height: number;
  color: string;
}

export interface DoorDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  slideAxis: 'x' | 'z' | 'y';
  slideAmount: number;
  color: string;
}

export interface HillDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface JumpPadDef {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY: number;
}

export interface MovingPlatformDef {
  id: string;
  baseX: number;
  baseY: number;
  baseZ: number;
  w: number;
  h: number;
  d: number;
  ampX: number;
  ampY: number;
  ampZ: number;
  speed: number;
  phase: number;
  color: string;
}

export interface TrapDef {
  id: string;
  kind: 'banana_peel' | 'bumper' | 'geyser';
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface WeaponCrateDef {
  id: string;
  weapon: 'banana' | 'water' | 'rocket' | 'plunger' | 'slipper';
  x: number;
  y: number;
  z: number;
}

export const WORLD_HALF_SIZE = 58.5;
export const ARENA_HALF_SIZE = 58.5;
export const VOID_DEATH_Y = -10.0;

// Walkable corner & perimeter hills inside playable outskirts
export const HILLS: HillDef[] = [
  { id: 'hill-nw', x: -49, z: -47, radius: 10.5, height: 3.2 },
  { id: 'hill-ne', x: 48, z: -46, radius: 10.0, height: 3.0 },
  { id: 'hill-sw', x: -48, z: 47, radius: 10.5, height: 3.1 },
  { id: 'hill-se', x: 47, z: 47, radius: 11.0, height: 3.4 },
  { id: 'hill-park-w', x: -24, z: -49, radius: 6.5, height: 1.8 },
];

export function getTerrainHeightAt(x: number, z: number): number {
  let maxH = 0;
  for (const h of HILLS) {
    const dist = Math.hypot(x - h.x, z - h.z);
    if (dist < h.radius) {
      const t = 1 - dist / h.radius;
      const smooth = t * t * (3 - 2 * t);
      const elev = smooth * h.height;
      if (elev > maxH) maxH = elev;
    }
  }
  // City Park pond depression (x: 6..20, z: -42..-28)
  if (x >= 6.5 && x <= 19.5 && z >= -41.5 && z <= -28.5) {
    return -0.38;
  }
  return maxH;
}

export function getDistrictAt(x: number, z: number): DistrictId {
  if (x < -58.5) return 'rapids';
  if (x > 58.5) {
    if (x <= 90 && Math.abs(z) <= 72) return 'paddock';
    return 'circuit';
  }
  if (Math.abs(x) <= 18 && Math.abs(z) <= 18) return 'square';
  if (x < -19 && Math.abs(z) <= 36) return 'residential';
  if (x > 19 && Math.abs(z) <= 36) return 'market';
  if (z < -19 && Math.abs(x) <= 30) return 'park';
  if (z > 19 && Math.abs(x) <= 32) return 'industrial';
  return 'outskirts';
}

// Helper to build an enterable building's wall/roof boxes (with front doorway & back/side windows)
function makeEnterableHouseBoxes(
  id: string,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  doorSide: 'north' | 'south',
  wallColor: string,
  roofColor: string,
  hasBackDoor = false
): BoxCollider[] {
  const t = 0.6; // wall thickness
  const doorW = 2.6;
  const doorH = 2.8;
  const sideSegW = (w - doorW) * 0.5;
  const boxes: BoxCollider[] = [
    // West & East walls
    { id: `${id}-w`, x: cx - w * 0.5 + t * 0.5, y: 0, z: cz, w: t, h, d, kind: 'building', color: wallColor },
    { id: `${id}-e`, x: cx + w * 0.5 - t * 0.5, y: 0, z: cz, w: t, h, d, kind: 'building', color: wallColor },
    // Roof slab
    { id: `${id}-roof`, x: cx, y: h, z: cz, w: w + 0.6, h: 0.45, d: d + 0.6, kind: 'roof', color: roofColor },
  ];

  const frontZ = doorSide === 'south' ? cz + d * 0.5 - t * 0.5 : cz - d * 0.5 + t * 0.5;
  const backZ = doorSide === 'south' ? cz - d * 0.5 + t * 0.5 : cz + d * 0.5 - t * 0.5;

  // Front wall with doorway cutout
  boxes.push(
    { id: `${id}-fl`, x: cx - (doorW * 0.5 + sideSegW * 0.5), y: 0, z: frontZ, w: sideSegW, h, d: t, kind: 'building', color: wallColor },
    { id: `${id}-fr`, x: cx + (doorW * 0.5 + sideSegW * 0.5), y: 0, z: frontZ, w: sideSegW, h, d: t, kind: 'building', color: wallColor },
    { id: `${id}-ft`, x: cx, y: doorH, z: frontZ, w: doorW, h: h - doorH, d: t, kind: 'building', color: wallColor }
  );

  if (hasBackDoor) {
    boxes.push(
      { id: `${id}-bl`, x: cx - (doorW * 0.5 + sideSegW * 0.5), y: 0, z: backZ, w: sideSegW, h, d: t, kind: 'building', color: wallColor },
      { id: `${id}-br`, x: cx + (doorW * 0.5 + sideSegW * 0.5), y: 0, z: backZ, w: sideSegW, h, d: t, kind: 'building', color: wallColor },
      { id: `${id}-bt`, x: cx, y: doorH, z: backZ, w: doorW, h: h - doorH, d: t, kind: 'building', color: wallColor }
    );
  } else {
    boxes.push({ id: `${id}-back`, x: cx, y: 0, z: backZ, w: w, h, d: t, kind: 'building', color: wallColor });
  }

  return boxes;
}

function makeStairSteps(
  id: string,
  startX: number,
  startZ: number,
  dir: '+x' | '-x' | '+z' | '-z',
  totalH: number,
  steps: number,
  width: number,
  stepRun: number,
  color: string
): BoxCollider[] {
  const out: BoxCollider[] = [];
  for (let i = 1; i <= steps; i++) {
    const h = (totalH / steps) * i;
    const offset = (i - 0.5) * stepRun;
    let x = startX;
    let z = startZ;
    let w = width;
    let d = width;
    if (dir === '+x') {
      x += offset;
      w = stepRun + 0.1;
    } else if (dir === '-x') {
      x -= offset;
      w = stepRun + 0.1;
    } else if (dir === '+z') {
      z += offset;
      d = stepRun + 0.1;
    } else {
      z -= offset;
      d = stepRun + 0.1;
    }
    out.push({ id: `${id}-s${i}`, x, y: 0, z, w, h, d, kind: 'step', color });
  }
  return out;
}

export const DOORS: DoorDef[] = [
  { id: 'door-res-1', label: 'Coral Cottage Door', x: -29, y: 0, z: -9.8, w: 2.5, h: 2.75, d: 0.25, slideAxis: 'x', slideAmount: 2.2, color: '#92400E' },
  { id: 'door-res-2', label: 'Mint Villa Door', x: -45, y: 0, z: -9.8, w: 2.5, h: 2.75, d: 0.25, slideAxis: 'x', slideAmount: 2.2, color: '#0F766E' },
  { id: 'door-res-3', label: 'Sunny Duplex Door', x: -29, y: 0, z: 9.8, w: 2.5, h: 2.75, d: 0.25, slideAxis: 'x', slideAmount: 2.2, color: '#B45309' },
  { id: 'door-mkt-1', label: 'Banana Shop Door', x: 29, y: 0, z: -8.8, w: 2.5, h: 2.75, d: 0.25, slideAxis: 'x', slideAmount: 2.2, color: '#CA8A04' },
  { id: 'door-mkt-2', label: 'Sunny Bakery Door', x: 29, y: 0, z: 8.8, w: 2.5, h: 2.75, d: 0.25, slideAxis: 'x', slideAmount: 2.2, color: '#EA580C' },
  { id: 'door-mkt-3', label: 'Pixel Arcade Door', x: 45, y: 0, z: 8.8, w: 2.5, h: 2.75, d: 0.25, slideAxis: 'x', slideAmount: 2.2, color: '#2563EB' },
  { id: 'door-ind-1', label: 'Warehouse Bay Door', x: -12, y: 0, z: 32.3, w: 4.2, h: 3.4, d: 0.3, slideAxis: 'y', slideAmount: 3.1, color: '#334155' },
];

export const RAMPS: RampCollider[] = [
  // Park Playground Slide Climb Ramp & Chute
  { id: 'ramp-slide', x: -12, y: 0, z: -34, w: 2.0, d: 4.8, dir: '-z', height: 2.4, color: '#FB7185' },
  { id: 'ramp-slide-chute', x: -12, y: 0.12, z: -40.3, w: 1.4, d: 4.4, dir: '+z', height: 2.28, color: '#FACC15' },
  // Skate Plaza Quarter-Pipes & Central Funbox Ramps
  { id: 'ramp-skate-w', x: 28.6, y: 0, z: -30, w: 3.2, d: 4.6, dir: '-x', height: 1.65, color: '#38BDF8' },
  { id: 'ramp-skate-e', x: 41.4, y: 0, z: -30, w: 3.2, d: 4.6, dir: '+x', height: 1.65, color: '#38BDF8' },
  { id: 'ramp-skate-fun-w', x: 32.3, y: 0, z: -30, w: 2.2, d: 3.6, dir: '+x', height: 0.85, color: '#F43F5E' },
  { id: 'ramp-skate-fun-e', x: 37.7, y: 0, z: -30, w: 2.2, d: 3.6, dir: '-x', height: 0.85, color: '#F43F5E' },
  // Industrial Shipping Container Loading Ramp
  { id: 'ramp-container-1', x: 5.5, y: 0, z: 37, w: 5.0, d: 3.0, dir: '+x', height: 3.2, color: '#F59E0B' },
  // Upper Shipping Container Ramp (connects red container top at y=3.2 to amber container top at y=6.4)
  { id: 'ramp-container-2', x: 17.5, y: 3.2, z: 31.0, w: 3.0, d: 4.0, dir: '+z', height: 3.2, color: '#FBBF24' },
];

export const MAP_BOXES: BoxCollider[] = [
  // === CENTRAL TOWN SQUARE ===
  { id: 'sq-plaza-pad', x: 0, y: 0, z: 0, w: 26, h: 0.12, d: 26, kind: 'ground', color: '#E2E8F0' },
  { id: 'sq-fountain-base', x: 0, y: 0.12, z: 0, w: 6.4, h: 0.65, d: 6.4, kind: 'cover', color: '#CBD5E1' },
  { id: 'sq-fountain-pedestal', x: 0, y: 0.77, z: 0, w: 2.2, h: 2.1, d: 2.2, kind: 'cover', color: '#94A3B8' },
  { id: 'sq-stall-nw', x: -9.5, y: 0.12, z: -9.5, w: 3.2, h: 1.3, d: 2.2, kind: 'cover', color: '#F43F5E' },
  { id: 'sq-stall-ne', x: 9.5, y: 0.12, z: -9.5, w: 3.2, h: 1.3, d: 2.2, kind: 'cover', color: '#0EA5E9' },
  { id: 'sq-stall-sw', x: -9.5, y: 0.12, z: 9.5, w: 3.2, h: 1.3, d: 2.2, kind: 'cover', color: '#10B981' },
  { id: 'sq-stall-se', x: 9.5, y: 0.12, z: 9.5, w: 3.2, h: 1.3, d: 2.2, kind: 'cover', color: '#F59E0B' },

  // === RESIDENTIAL DISTRICT (West, 6 Houses) ===
  // House 1: Coral Cottage (Enterable, Front & Back Doors)
  ...makeEnterableHouseBoxes('res-coral', -29, -14, 10, 4.0, 9, 'south', '#FDA4AF', '#E11D48', true),
  // House 2: Mint Villa (Enterable, Accessible Roof + Stairs on East)
  ...makeEnterableHouseBoxes('res-mint', -45, -14, 10, 4.2, 9, 'south', '#6EE7B7', '#059669', true),
  ...makeStairSteps('res-mint-stairs', -39.1, -18.2, '+z', 4.4, 7, 1.8, 1.15, '#A7F3D0'),
  // House 3: Sky Bungalow (Solid exterior + porch)
  { id: 'res-sky-body', x: -35, y: 0, z: -31, w: 11, h: 4.0, d: 8, kind: 'building', color: '#7DD3FC' },
  { id: 'res-sky-roof', x: -35, y: 4.0, z: -31, w: 11.8, h: 0.45, d: 8.8, kind: 'roof', color: '#0284C7' },
  // House 4: Sunny Duplex (Enterable + 2nd Floor Balcony & Accessible Roof)
  ...makeEnterableHouseBoxes('res-sunny', -29, 14, 10, 4.2, 9, 'north', '#FDE047', '#D97706', true),
  { id: 'res-sunny-balcony', x: -29, y: 3.8, z: 8.3, w: 8.5, h: 0.35, d: 2.2, kind: 'roof', color: '#F59E0B' },
  ...makeStairSteps('res-sunny-stairs', -35.0, 18.2, '-z', 4.4, 7, 1.8, 1.15, '#FEF08A'),
  // House 5: Lavender Loft
  { id: 'res-lav-body', x: -45, y: 0, z: 14, w: 10, h: 4.4, d: 9, kind: 'building', color: '#C4B5FD' },
  { id: 'res-lav-roof', x: -45, y: 4.4, z: 14, w: 10.6, h: 0.5, d: 9.6, kind: 'roof', color: '#7C3AED' },
  // House 6: Peach Cabin
  { id: 'res-peach-body', x: -35, y: 0, z: 31, w: 11, h: 3.8, d: 8, kind: 'building', color: '#FDBA74' },
  { id: 'res-peach-roof', x: -35, y: 3.8, z: 31, w: 11.6, h: 0.45, d: 8.6, kind: 'roof', color: '#EA580C' },

  // === MARKET STREET (East, 4 Shops + Skybridge + Crates) ===
  // Shop 1: The Banana Shop (Enterable + Accessible Roof)
  ...makeEnterableHouseBoxes('mkt-banana', 29, -13, 10, 4.4, 9, 'south', '#FEF08A', '#EAB308', true),
  ...makeStairSteps('mkt-banana-stairs', 23.0, -17.0, '+z', 4.6, 7, 1.8, 1.15, '#FDE047'),
  // Shop 2: Retro Diner
  { id: 'mkt-diner-body', x: 45, y: 0, z: -13, w: 10, h: 4.4, d: 9, kind: 'building', color: '#FB7185' },
  { id: 'mkt-diner-roof', x: 45, y: 4.4, z: -13, w: 10.6, h: 0.5, d: 9.6, kind: 'roof', color: '#BE123C' },
  // Skybridge between Banana Shop & Retro Diner rooftops
  { id: 'mkt-bridge-north', x: 37, y: 4.4, z: -13, w: 6.4, h: 0.45, d: 3.2, kind: 'roof', color: '#F59E0B' },
  // Shop 3: Sunny Bakery (Enterable + Accessible Roof)
  ...makeEnterableHouseBoxes('mkt-bakery', 29, 13, 10, 4.4, 9, 'north', '#FDBA74', '#EA580C', true),
  ...makeStairSteps('mkt-bakery-stairs', 23.0, 17.0, '-z', 4.6, 7, 1.8, 1.15, '#FED7AA'),
  // Shop 4: Pixel Arcade (Enterable Indoor Arcade Room + Accessible Roof)
  ...makeEnterableHouseBoxes('mkt-arcade', 45, 13, 10, 4.4, 9, 'north', '#60A5FA', '#1D4ED8', false),
  // Skybridge between Bakery & Arcade rooftops
  { id: 'mkt-bridge-south', x: 37, y: 4.4, z: 13, w: 6.4, h: 0.45, d: 3.2, kind: 'roof', color: '#3B82F6' },
  // Market Crates & Parked Vehicle Colliders
  { id: 'mkt-crate-1', x: 37, y: 0, z: -6.2, w: 2.0, h: 1.5, d: 2.0, kind: 'cover', color: '#D97706' },
  { id: 'mkt-crate-2', x: 37, y: 0, z: 6.2, w: 2.0, h: 1.5, d: 2.0, kind: 'cover', color: '#D97706' },
  { id: 'mkt-car-1', x: 25, y: 0, z: 3.8, w: 3.8, h: 1.5, d: 2.0, kind: 'cover', color: '#EF4444' },
  { id: 'mkt-car-2', x: 42, y: 0, z: -3.8, w: 4.2, h: 1.7, d: 2.1, kind: 'cover', color: '#10B981' },
  { id: 'mkt-car-3', x: 50, y: 0, z: 3.8, w: 3.8, h: 1.5, d: 2.0, kind: 'cover', color: '#FACC15' },

  // === CITY PARK (North) ===
  // Pond Wooden Bridges
  { id: 'park-bridge-1', x: 13, y: -0.05, z: -35, w: 14.5, h: 0.35, d: 3.0, kind: 'roof', color: '#B45309' },
  // Park Gazebo Deck & Pillars
  { id: 'park-gazebo-deck', x: -12, y: 0, z: -48, w: 7.0, h: 0.45, d: 7.0, kind: 'roof', color: '#D97706' },
  { id: 'park-gazebo-roof', x: -12, y: 3.6, z: -48, w: 7.4, h: 0.5, d: 7.4, kind: 'roof', color: '#059669' },
  // Playground Slide Platform
  { id: 'park-slide-top', x: -12, y: 0, z: -37.2, w: 2.2, h: 2.4, d: 2.2, kind: 'roof', color: '#FBBF24' },
  // Skate Plaza Quarter-Pipe Decks & Center Funbox Top
  { id: 'skate-deck-w', x: 26.2, y: 0, z: -30, w: 1.6, h: 1.65, d: 4.6, kind: 'roof', color: '#0284C7' },
  { id: 'skate-deck-e', x: 43.8, y: 0, z: -30, w: 1.6, h: 1.65, d: 4.6, kind: 'roof', color: '#0284C7' },
  { id: 'skate-fun-top', x: 35.0, y: 0, z: -30, w: 3.2, h: 0.85, d: 3.6, kind: 'roof', color: '#E11D48' },

  // === INDUSTRIAL ZONE (South) ===
  // Main Warehouse (Enterable + Bay Door + Exterior Staircase to Roof)
  ...makeEnterableHouseBoxes('ind-warehouse', -12, 38, 16, 5.2, 12, 'north', '#64748B', '#334155', true),
  ...makeStairSteps('ind-wh-stairs', -3.0, 43.2, '-z', 5.4, 8, 2.0, 1.25, '#94A3B8'),
  // Warehouse interior crate stacks
  { id: 'ind-wh-crate-1', x: -16, y: 0, z: 38, w: 2.4, h: 1.8, d: 2.4, kind: 'cover', color: '#D97706' },
  { id: 'ind-wh-crate-2', x: -8, y: 0, z: 40, w: 2.4, h: 1.8, d: 2.4, kind: 'cover', color: '#D97706' },
  // Shipping Containers (climbable via ramps!)
  { id: 'ind-cont-red', x: 12, y: 0, z: 30, w: 8.0, h: 3.2, d: 3.6, kind: 'container', color: '#EF4444' },
  { id: 'ind-cont-teal', x: 12, y: 0, z: 37, w: 8.0, h: 3.2, d: 3.6, kind: 'container', color: '#14B8A6' },
  { id: 'ind-cont-amber', x: 18, y: 3.2, z: 37, w: 3.6, h: 3.2, d: 8.0, kind: 'container', color: '#F59E0B' },
  { id: 'ind-cont-purple', x: 12, y: 0, z: 45, w: 8.0, h: 3.2, d: 3.6, kind: 'container', color: '#8B5CF6' },

  // === NATURAL PERIMETER BOUNDARY WALLS / FENCES (±58.5m, with open 10m East Paddock, West Rapids & North Sky Wheel Gateways) ===
  { id: 'bound-n-w', x: -32.5, y: 0, z: -59, w: 55, h: 3.0, d: 1.2, kind: 'fence' },
  { id: 'bound-n-e', x: 32.5, y: 0, z: -59, w: 55, h: 3.0, d: 1.2, kind: 'fence' },
  { id: 'bound-s', x: 0, y: 0, z: 59, w: 120, h: 3.0, d: 1.2, kind: 'fence' },
  { id: 'bound-w-n', x: -59, y: 0, z: -32.5, w: 1.2, h: 3.0, d: 55, kind: 'fence' },
  { id: 'bound-w-s', x: -59, y: 0, z: 32.5, w: 1.2, h: 3.0, d: 55, kind: 'fence' },
  { id: 'bound-e-n', x: 59, y: 0, z: -32.5, w: 1.2, h: 3.0, d: 55, kind: 'fence' },
  { id: 'bound-e-s', x: 59, y: 0, z: 32.5, w: 1.2, h: 3.0, d: 55, kind: 'fence' },
];

export const JUMP_PADS: JumpPadDef[] = [
  { id: 'jp-sq-w', x: -12, y: 0.14, z: 0, radius: 1.4, boostY: 16.0 },
  { id: 'jp-sq-e', x: 12, y: 0.14, z: 0, radius: 1.4, boostY: 16.0 },
  { id: 'jp-ind', x: 24, y: 0.05, z: 30, radius: 1.4, boostY: 16.5 },
  { id: 'jp-res', x: -37, y: 0.05, z: 0, radius: 1.4, boostY: 15.5 },
];

export const MOVING_PLATFORMS: MovingPlatformDef[] = [
  {
    id: 'mp-market-sky',
    baseX: 37,
    baseY: 4.5,
    baseZ: 0,
    w: 4.5,
    h: 0.45,
    d: 4.5,
    ampX: 0,
    ampY: 0,
    ampZ: 6.5,
    speed: 0.7,
    phase: 0,
    color: '#EC4899',
  },
  {
    id: 'mp-ind-crane',
    baseX: 0,
    baseY: 5.2,
    baseZ: 34,
    w: 4.6,
    h: 0.45,
    d: 4.6,
    ampX: 4.5,
    ampY: 0.6,
    ampZ: 0,
    speed: 0.8,
    phase: 1.2,
    color: '#F59E0B',
  },
];

export function getMovingPlatformBox(p: MovingPlatformDef, timeSec: number): BoxCollider {
  const x = p.baseX + Math.sin(timeSec * p.speed + p.phase) * p.ampX;
  const y = p.baseY + Math.sin(timeSec * p.speed * 1.2 + p.phase) * p.ampY;
  const z = p.baseZ + Math.cos(timeSec * p.speed + p.phase) * p.ampZ;
  return {
    id: p.id,
    x,
    y,
    z,
    w: p.w,
    h: p.h,
    d: p.d,
    kind: 'roof',
    color: p.color,
  };
}

export const TRAPS: TrapDef[] = [
  { id: 'trap-peel-1', kind: 'banana_peel', x: 22, y: 0.05, z: -6, radius: 1.2 },
  { id: 'trap-peel-2', kind: 'banana_peel', x: -10, y: 0.14, z: 6, radius: 1.2 },
  { id: 'trap-bumper-1', kind: 'bumper', x: 0, y: 0.12, z: -11, radius: 1.4 },
  { id: 'trap-bumper-2', kind: 'bumper', x: 0, y: 0.12, z: 11, radius: 1.4 },
  { id: 'trap-geyser', kind: 'geyser', x: 10, y: -0.35, z: -31, radius: 1.6 },
];

export const WEAPON_CRATES: WeaponCrateDef[] = [
  { id: 'crate-rocket-1', weapon: 'rocket', x: -12, y: 5.7, z: 38 },
  { id: 'crate-rocket-2', weapon: 'rocket', x: 45, y: 4.9, z: -13 },
  { id: 'crate-plunger-1', weapon: 'plunger', x: -45, y: 4.65, z: -14 },
  { id: 'crate-plunger-2', weapon: 'plunger', x: 13, y: 0.35, z: -35 },
];

export const SPAWN_POINTS: Array<{ x: number; y: number; z: number; yaw: number; team: 0 | 1 }> = [
  { x: -24, y: 0.2, z: 0, yaw: -Math.PI * 0.5, team: 0 },
  { x: -42, y: 0.2, z: -4, yaw: -Math.PI * 0.4, team: 0 },
  { x: -12, y: 0.2, z: -26, yaw: Math.PI, team: 0 },
  { x: -24, y: 0.2, z: 26, yaw: -Math.PI * 0.75, team: 0 },
  { x: 24, y: 0.2, z: 0, yaw: Math.PI * 0.5, team: 1 },
  { x: 40, y: 0.2, z: 4, yaw: Math.PI * 0.6, team: 1 },
  { x: 12, y: 0.2, z: 26, yaw: 0, team: 1 },
  { x: 22, y: 0.2, z: -26, yaw: Math.PI * 0.85, team: 1 },
];

export function pointInsideBox(
  px: number,
  py: number,
  pz: number,
  box: BoxCollider,
  padXZ = 0,
  padY = 0
): boolean {
  const halfW = box.w * 0.5 + padXZ;
  const halfD = box.d * 0.5 + padXZ;
  return (
    px >= box.x - halfW &&
    px <= box.x + halfW &&
    pz >= box.z - halfD &&
    pz <= box.z + halfD &&
    py >= box.y - padY &&
    py <= box.y + box.h + padY
  );
}

// Solid colliders for rendered architectural props, furniture, benches, vehicles & rooftop units
export const PROP_BOX_COLLIDERS: BoxCollider[] = [
  // Interior furniture inside Coral Cottage & Banana Shop
  { id: 'prop-table-coral', x: -26.5, y: 0.04, z: -14, w: 1.8, h: 0.85, d: 1.1, kind: 'cover' },
  { id: 'prop-table-banana', x: 31.5, y: 0.04, z: -13, w: 2.2, h: 0.95, d: 1.0, kind: 'cover' },
  // Rooftop AC units
  { id: 'prop-ac-diner', x: 43, y: 4.9, z: -15, w: 1.6, h: 0.9, d: 1.4, kind: 'cover' },
  { id: 'prop-ac-arcade', x: 47, y: 4.9, z: 15, w: 1.6, h: 0.9, d: 1.4, kind: 'cover' },
  { id: 'prop-ac-wh', x: -16, y: 5.65, z: 41, w: 1.6, h: 0.9, d: 1.4, kind: 'cover' },
  // Plaza, Park & Market Benches
  { id: 'prop-bench-1', x: 0, y: 0.12, z: -7.2, w: 2.1, h: 0.95, d: 0.72, kind: 'cover' },
  { id: 'prop-bench-2', x: 0, y: 0.12, z: 7.2, w: 2.1, h: 0.95, d: 0.72, kind: 'cover' },
  { id: 'prop-bench-3', x: -7.2, y: 0.12, z: 0, w: 0.72, h: 0.95, d: 2.1, kind: 'cover' },
  { id: 'prop-bench-4', x: 7.2, y: 0.12, z: 0, w: 0.72, h: 0.95, d: 2.1, kind: 'cover' },
  { id: 'prop-bench-5', x: -5, y: 0, z: -34, w: 0.72, h: 0.95, d: 2.1, kind: 'cover' },
  { id: 'prop-bench-6', x: 3, y: 0, z: -34, w: 0.72, h: 0.95, d: 2.1, kind: 'cover' },
  { id: 'prop-bench-7', x: 24, y: 0, z: -7.2, w: 2.1, h: 0.95, d: 0.72, kind: 'cover' },
  { id: 'prop-bench-8', x: 40, y: 0, z: 7.2, w: 2.1, h: 0.95, d: 0.72, kind: 'cover' },
  // Mailboxes
  { id: 'prop-mb-1', x: -24, y: 0, z: -8.5, w: 0.5, h: 1.1, d: 0.5, kind: 'cover' },
  { id: 'prop-mb-2', x: -40, y: 0, z: -8.5, w: 0.5, h: 1.1, d: 0.5, kind: 'cover' },
  { id: 'prop-mb-3', x: -24, y: 0, z: 8.5, w: 0.5, h: 1.1, d: 0.5, kind: 'cover' },
  // Swing set side A-frame legs (center stays walk-through)
  { id: 'prop-swing-w', x: -17.9, y: 0, z: -33, w: 0.35, h: 3.1, d: 1.9, kind: 'building' },
  { id: 'prop-swing-e', x: -14.1, y: 0, z: -33, w: 0.35, h: 3.1, d: 1.9, kind: 'building' },
  // Interactive Park Objects: Seesaw Fulcrum, Vending Machine, Picnic Tables, Basketball Backboard
  { id: 'prop-seesaw-fulcrum', x: -18.5, y: 0, z: -40.5, w: 0.6, h: 0.72, d: 0.85, kind: 'cover' },
  { id: 'prop-vending', x: -6.5, y: 0, z: -44.5, w: 1.4, h: 2.35, d: 1.0, kind: 'building' },
  { id: 'prop-picnic-1', x: -5.2, y: 0, z: -47.2, w: 2.0, h: 0.78, d: 1.25, kind: 'cover' },
  { id: 'prop-picnic-2', x: 2.5, y: 0, z: -39.0, w: 2.0, h: 0.78, d: 1.25, kind: 'cover' },
  { id: 'prop-hoop-board', x: 13, y: 2.65, z: -51.9, w: 1.8, h: 1.25, d: 0.2, kind: 'building' },
  // Mini Shop Shelves (inside Banana Shop at 29, -13)
  { id: 'prop-shop-shelf-w', x: 25.4, y: 0.04, z: -13.0, w: 1.0, h: 1.85, d: 4.2, kind: 'cover' },
  { id: 'prop-shop-shelf-ne', x: 32.0, y: 0.04, z: -15.7, w: 2.2, h: 1.65, d: 0.9, kind: 'cover' },
  // Arcade Room Machines (inside Pixel Arcade at 45, 13)
  { id: 'prop-arc-hoops', x: 41.7, y: 0.04, z: 11.6, w: 1.45, h: 2.35, d: 1.35, kind: 'building' },
  { id: 'prop-arc-whackamole', x: 41.7, y: 0.04, z: 15.0, w: 1.35, h: 1.85, d: 1.35, kind: 'building' },
  { id: 'prop-arc-airhockey', x: 47.7, y: 0.04, z: 13.4, w: 1.32, h: 0.98, d: 2.24, kind: 'cover' },
  // Weapon Shop Armory Counter (Market Street corner outside Banana Shop)
  { id: 'prop-armory-counter', x: 21.8, y: 0.0, z: -6.4, w: 2.2, h: 1.15, d: 1.2, kind: 'cover' },
];

// Solid cylindrical colliders for trees, rocks, lamps, silo, pillars, statues & playground disc
export const CYLINDER_COLLIDERS: CylinderCollider[] = [
  // Industrial Silo (walkable top)
  { id: 'cyl-silo', x: -23, y: 0, z: 41, r: 2.02, h: 6.2, walkable: true },
  // Park Gazebo Pillars
  { id: 'cyl-gaz-1', x: -15.1, y: 0.45, z: -51.1, r: 0.22, h: 3.2 },
  { id: 'cyl-gaz-2', x: -8.9, y: 0.45, z: -51.1, r: 0.22, h: 3.2 },
  { id: 'cyl-gaz-3', x: -15.1, y: 0.45, z: -44.9, r: 0.22, h: 3.2 },
  { id: 'cyl-gaz-4', x: -8.9, y: 0.45, z: -44.9, r: 0.22, h: 3.2 },
  // Playground Spinning Roundabout (walkable)
  { id: 'cyl-roundabout', x: -7.5, y: 0, z: -33, r: 1.92, h: 0.26, walkable: true },
  // Giant Gnome & Giant Mushroom
  { id: 'cyl-gnome', x: -6.5, y: 0.12, z: 6.5, r: 0.72, h: 2.9 },
  { id: 'cyl-mushroom', x: 3.5, y: 0, z: -45, r: 1.15, h: 1.95, walkable: true },
  // Billboard & Warning Sign Posts
  { id: 'cyl-billboard', x: 53, y: 0, z: -24, r: 0.32, h: 6.5 },
  { id: 'cyl-warnsign', x: 15.5, y: 0, z: 5.5, r: 0.14, h: 2.4 },
  // Traffic Lights
  { id: 'cyl-tl-1', x: -14.2, y: 0, z: -14.2, r: 0.2, h: 4.2 },
  { id: 'cyl-tl-2', x: 14.2, y: 0, z: 14.2, r: 0.2, h: 4.2 },
  // Trash Bins (non-park static bins; park bins are dynamic & knockable)
  { id: 'cyl-bin-1', x: -11, y: 0, z: -11, r: 0.34, h: 0.9, walkable: true },
  { id: 'cyl-bin-2', x: 11, y: 0, z: 11, r: 0.34, h: 0.9, walkable: true },
  { id: 'cyl-bin-3', x: 26, y: 0, z: -7.2, r: 0.34, h: 0.9, walkable: true },
  { id: 'cyl-bin-4', x: -25, y: 0, z: -8.5, r: 0.34, h: 0.9, walkable: true },
  // Basketball Hoop Post
  { id: 'cyl-hoop-pole', x: 13, y: 0, z: -52.2, r: 0.2, h: 3.6 },
  // Street Lamps
  ...([
    [-12.5, -12.5],
    [12.5, -12.5],
    [-12.5, 12.5],
    [12.5, 12.5],
    [-4.5, -24],
    [4.5, -42],
    [-4.5, 24],
    [4.5, 42],
    [-25, -4.5],
    [-44, 4.5],
    [25, -4.5],
    [44, 4.5],
  ] as Array<[number, number]>).map(([lx, lz], idx) => ({
    id: `cyl-lamp-${idx}`,
    x: lx,
    y: 0,
    z: lz,
    r: 0.18,
    h: 4.2,
  })),
  // Street Corner Fire Hydrants
  ...([
    [-4.3, -20.5],
    [4.3, 20.5],
    [20.5, -4.3],
    [-20.5, 4.3],
  ] as Array<[number, number]>).map(([hx, hz], idx) => ({
    id: `cyl-hydrant-${idx}`,
    x: hx,
    y: 0,
    z: hz,
    r: 0.22,
    h: 0.85,
  })),
  // Oak Trees (playable area)
  ...([
    [-22, -28, 1.1],
    [-22, -46, 1.2],
    [-6, -52, 1.15],
    [6, -52, 1.1],
    [23, -32, 1.0],
    [24, -46, 1.25],
    [-52, -26, 1.15],
    [-52, 26, 1.15],
    [-46, -44, 1.3],
    [46, -44, 1.2],
    [-48, 44, 1.25],
    [48, 44, 1.2],
    [35, 28, 1.05],
    [-26, 51, 1.15],
    [26, 51, 1.15],
  ] as Array<[number, number, number]>).map(([x, z, s], idx) => ({
    id: `cyl-oak-${idx}`,
    x,
    y: getTerrainHeightAt(x, z),
    z,
    r: 0.42 * s,
    h: 3.4 * s,
  })),
  // Pine Trees (playable area)
  ...([
    [-18, -54, 1.1],
    [18, -54, 1.15],
    [-55, -52, 1.3],
    [55, -52, 1.3],
    [-55, 52, 1.25],
    [55, 52, 1.25],
  ] as Array<[number, number, number]>).map(([x, z, s], idx) => ({
    id: `cyl-pine-${idx}`,
    x,
    y: getTerrainHeightAt(x, z),
    z,
    r: 0.45 * s,
    h: 4.0 * s,
  })),
  // Outskirts Rocks (playable area, walkable)
  ...([
    [-54, -46, 1.4],
    [-46, -54, 1.1],
    [52, -48, 1.3],
    [54, 46, 1.5],
    [-53, 49, 1.2],
    [18, -42, 0.8],
    [6, -28, 0.7],
  ] as Array<[number, number, number]>).map(([x, z, s], idx) => ({
    id: `cyl-rock-${idx}`,
    x,
    y: getTerrainHeightAt(x, z),
    z,
    r: 0.95 * s,
    h: 1.0 * s,
    walkable: true,
  })),
];

// Walkable / solid pitched roof peaks on non-flat houses & park gazebo
export const PYRAMID_ROOF_COLLIDERS: PyramidRoofCollider[] = [
  { id: 'pyr-res-coral', x: -29, y: 4.45, z: -14, w: 10.6, h: 2.2, d: 9.6 },
  { id: 'pyr-res-sky', x: -35, y: 4.45, z: -31, w: 11.8, h: 2.4, d: 8.8 },
  { id: 'pyr-res-lav', x: -45, y: 4.9, z: 14, w: 10.6, h: 2.1, d: 9.6 },
  { id: 'pyr-res-peach', x: -35, y: 4.25, z: 31, w: 11.6, h: 2.2, d: 8.6 },
  { id: 'pyr-park-gazebo', x: -12, y: 4.1, z: -48, w: 7.6, h: 2.1, d: 7.6 },
];

