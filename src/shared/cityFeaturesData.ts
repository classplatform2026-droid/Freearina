export type ShopItemCategory = 'snack' | 'drink' | 'funny';

export interface ShopCatalogItem {
  id: string;
  name: string;
  category: ShopItemCategory;
  price: number;
  heal: number;
  speedSec: number;
  jumpBoostSec: number;
  color: string;
  accent: string;
  desc: string;
}

export interface ShopWorldItemState {
  uid: string;
  catalogId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  holderId: string | null;
  purchasedBy: string | null;
  homeX: number;
  homeY: number;
  homeZ: number;
}

export type ArcadeGameId = 'airhockey' | 'hoops' | 'whackamole';

export interface ArcadeMachineDef {
  id: ArcadeGameId;
  title: string;
  subtitle: string;
  maxSeats: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  accent: string;
}

export interface ArcadeHighScore {
  score: number;
  playerName: string;
}

export interface ArcadeLeaderboardEntry {
  playerId: string;
  playerName: string;
  score: number;
}

export interface AirHockeyState {
  seat0: string | null;
  seat0Name: string | null;
  seat1: string | null;
  seat1Name: string | null;
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  p0vx: number;
  p0vy: number;
  p1vx: number;
  p1vy: number;
  puckX: number;
  puckY: number;
  puckVx: number;
  puckVy: number;
  score0: number;
  score1: number;
  targetScore: number;
  winner: string | null;
  lastScorer: 0 | 1 | null;
  servePause: number;
}

export interface HoopsArcadeState {
  playerId: string | null;
  playerName: string | null;
  active: boolean;
  finished: boolean;
  timeRemaining: number;
  duration: number;
  score: number;
  streak: number;
  bestStreak: number;
  shotsMade: number;
  shotsAttempted: number;
  lastGoalAt: number;
}

export type MoleKind = 'empty' | 'normal' | 'gold' | 'bomb';

export interface MoleHoleState {
  kind: MoleKind;
  ttl: number;
  maxTtl: number;
  whacked: boolean;
}

export interface WhackAMoleState {
  playerId: string | null;
  playerName: string | null;
  active: boolean;
  finished: boolean;
  timeRemaining: number;
  duration: number;
  score: number;
  hits: number;
  misses: number;
  combo: number;
  maxCombo: number;
  level: number;
  spawnCooldown: number;
  holes: MoleHoleState[];
}

export interface ArcadeStateSnapshot {
  highScores: Record<ArcadeGameId, ArcadeHighScore>;
  leaderboards: Record<ArcadeGameId, ArcadeLeaderboardEntry[]>;
  activePlayers: Record<ArcadeGameId, string[]>;
  airHockey: AirHockeyState;
  hoops: HoopsArcadeState;
  whackamole: WhackAMoleState;
}

export interface SkateboardState {
  id: string;
  color: string;
  stripeColor: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  riderId: string | null;
  trickPitch: number;
  trickRoll: number;
  homeX: number;
  homeZ: number;
}

export interface SkateRailDef {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  y: number;
}

export interface CityFeaturesStateSnapshot {
  shopItems: ShopWorldItemState[];
  arcade: ArcadeStateSnapshot;
  skateboards: SkateboardState[];
}

export const MINI_SHOP_POS = {
  centerX: 29,
  centerZ: -13,
  registerX: 31.3,
  registerY: 1.0,
  registerZ: -13.2,
};

export const ARCADE_ROOM_POS = {
  centerX: 45,
  centerZ: 13,
};

export const SKATE_PLAZA_POS = {
  centerX: 35,
  centerZ: -30,
  w: 18,
  d: 14,
};

export const SHOP_CATALOG: ShopCatalogItem[] = [
  {
    id: 'banana-chips',
    name: 'Banana Crunch Chips',
    category: 'snack',
    price: 10,
    heal: 25,
    speedSec: 0,
    jumpBoostSec: 0,
    color: '#FACC15',
    accent: '#B45309',
    desc: 'Crispy potassium snack. Restores +25 HP.',
  },
  {
    id: 'chaos-cola',
    name: 'Fizz-Pop Chaos Cola',
    category: 'drink',
    price: 15,
    heal: 20,
    speedSec: 7,
    jumpBoostSec: 0,
    color: '#38BDF8',
    accent: '#0284C7',
    desc: 'Sparkling boost soda. +20 HP and 7s Speed Boost.',
  },
  {
    id: 'mega-donut',
    name: 'Frosted Mega Donut',
    category: 'snack',
    price: 20,
    heal: 40,
    speedSec: 0,
    jumpBoostSec: 0,
    color: '#F472B6',
    accent: '#BE185D',
    desc: 'Glazed arena pastry. Restores +40 HP.',
  },
  {
    id: 'hot-sauce',
    name: 'Rocket Hot Sauce',
    category: 'drink',
    price: 25,
    heal: 10,
    speedSec: 8,
    jumpBoostSec: 6,
    color: '#EF4444',
    accent: '#F97316',
    desc: 'Super spicy! 8s Speed + 6s High Jump boost.',
  },
  {
    id: 'rubber-chicken',
    name: 'Squeaky Chicken',
    category: 'funny',
    price: 15,
    heal: 0,
    speedSec: 0,
    jumpBoostSec: 0,
    color: '#FB923C',
    accent: '#DC2626',
    desc: 'Honks loudly & bounces wildly when thrown!',
  },
  {
    id: 'party-horn',
    name: 'Confetti Party Horn',
    category: 'funny',
    price: 20,
    heal: 0,
    speedSec: 0,
    jumpBoostSec: 0,
    color: '#A855F7',
    accent: '#FACC15',
    desc: 'Pop colorful confetti & sound effects anywhere!',
  },
];

export const ARCADE_MACHINES: ArcadeMachineDef[] = [
  {
    id: 'airhockey',
    title: 'Neon Air Hockey',
    subtitle: '2P Versus or 1P vs AI',
    maxSeats: 2,
    x: 47.7,
    y: 0,
    z: 13.4,
    rotY: 0,
    accent: '#38BDF8',
  },
  {
    id: 'hoops',
    title: 'Hoop Shot Pro',
    subtitle: 'Pick Up, Aim & Shoot',
    maxSeats: 1,
    x: 41.7,
    y: 0,
    z: 11.6,
    rotY: Math.PI * 0.5,
    accent: '#F97316',
  },
  {
    id: 'whackamole',
    title: 'Whack-a-Mole Mania',
    subtitle: 'Reflex Hammer Challenge',
    maxSeats: 1,
    x: 41.7,
    y: 0,
    z: 15.0,
    rotY: Math.PI * 0.5,
    accent: '#EF4444',
  },
];

export const SKATE_RAILS: SkateRailDef[] = [
  { id: 'rail-north', x1: 31.5, z1: -34.6, x2: 38.5, z2: -34.6, y: 0.58 },
  { id: 'rail-south', x1: 31.5, z1: -25.4, x2: 38.5, z2: -25.4, y: 0.58 },
  { id: 'rail-funbox', x1: 33.2, z1: -30.0, x2: 36.8, z2: -30.0, y: 1.08 },
];

export function createEmptyMoleHoles(): MoleHoleState[] {
  return Array.from({ length: 9 }, () => ({
    kind: 'empty' as MoleKind,
    ttl: 0,
    maxTtl: 1,
    whacked: false,
  }));
}

export function createInitialCityFeaturesState(): CityFeaturesStateSnapshot {
  const shopItems: ShopWorldItemState[] = [
    { uid: 'shop-item-1', catalogId: 'banana-chips', x: 25.5, y: 1.15, z: -14.4, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 25.5, homeY: 1.15, homeZ: -14.4 },
    { uid: 'shop-item-2', catalogId: 'chaos-cola', x: 25.5, y: 1.15, z: -13.0, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 25.5, homeY: 1.15, homeZ: -13.0 },
    { uid: 'shop-item-3', catalogId: 'mega-donut', x: 25.5, y: 1.15, z: -11.6, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 25.5, homeY: 1.15, homeZ: -11.6 },
    { uid: 'shop-item-4', catalogId: 'hot-sauce', x: 31.5, y: 1.15, z: -15.6, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 31.5, homeY: 1.15, homeZ: -15.6 },
    { uid: 'shop-item-5', catalogId: 'rubber-chicken', x: 31.5, y: 1.08, z: -12.1, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 31.5, homeY: 1.08, homeZ: -12.1 },
    { uid: 'shop-item-6', catalogId: 'party-horn', x: 32.5, y: 1.15, z: -15.6, vx: 0, vy: 0, vz: 0, holderId: null, purchasedBy: null, homeX: 32.5, homeY: 1.15, homeZ: -15.6 },
  ];

  const skateboards: SkateboardState[] = [
    { id: 'board-1', color: '#F43F5E', stripeColor: '#FDE047', x: 8.5, y: 0.14, z: -13.5, yaw: 0.4, vx: 0, vy: 0, vz: 0, riderId: null, trickPitch: 0, trickRoll: 0, homeX: 8.5, homeZ: -13.5 },
    { id: 'board-2', color: '#38BDF8', stripeColor: '#FFFFFF', x: -8.5, y: 0.14, z: 13.5, yaw: -2.4, vx: 0, vy: 0, vz: 0, riderId: null, trickPitch: 0, trickRoll: 0, homeX: -8.5, homeZ: 13.5 },
    { id: 'board-3', color: '#FACC15', stripeColor: '#1E293B', x: 32.5, y: 0.06, z: -26.5, yaw: 0, vx: 0, vy: 0, vz: 0, riderId: null, trickPitch: 0, trickRoll: 0, homeX: 32.5, homeZ: -26.5 },
    { id: 'board-4', color: '#10B981', stripeColor: '#FDE047', x: 37.5, y: 0.06, z: -26.5, yaw: Math.PI, vx: 0, vy: 0, vz: 0, riderId: null, trickPitch: 0, trickRoll: 0, homeX: 37.5, homeZ: -26.5 },
  ];

  return {
    shopItems,
    arcade: {
      highScores: {
        airhockey: { score: 5, playerName: 'NeonPro' },
        hoops: { score: 24, playerName: 'SwishKing' },
        whackamole: { score: 260, playerName: 'HammerAce' },
      },
      leaderboards: {
        airhockey: [{ playerId: 'bot-ah', playerName: 'NeonPro', score: 5 }],
        hoops: [{ playerId: 'bot-hoops', playerName: 'SwishKing', score: 24 }],
        whackamole: [{ playerId: 'bot-mole', playerName: 'HammerAce', score: 260 }],
      },
      activePlayers: {
        airhockey: [],
        hoops: [],
        whackamole: [],
      },
      airHockey: {
        seat0: null,
        seat0Name: null,
        seat1: null,
        seat1Name: null,
        p0x: 0,
        p0y: 1.05,
        p1x: 0,
        p1y: -1.05,
        p0vx: 0,
        p0vy: 0,
        p1vx: 0,
        p1vy: 0,
        puckX: 0,
        puckY: 0,
        puckVx: 0,
        puckVy: 0,
        score0: 0,
        score1: 0,
        targetScore: 5,
        winner: null,
        lastScorer: null,
        servePause: 0,
      },
      hoops: {
        playerId: null,
        playerName: null,
        active: false,
        finished: false,
        timeRemaining: 45,
        duration: 45,
        score: 0,
        streak: 0,
        bestStreak: 0,
        shotsMade: 0,
        shotsAttempted: 0,
        lastGoalAt: 0,
      },
      whackamole: {
        playerId: null,
        playerName: null,
        active: false,
        finished: false,
        timeRemaining: 35,
        duration: 35,
        score: 0,
        hits: 0,
        misses: 0,
        combo: 0,
        maxCombo: 0,
        level: 1,
        spawnCooldown: 0.4,
        holes: createEmptyMoleHoles(),
      },
    },
    skateboards,
  };
}

export function getShopItemCatalog(catalogId: string): ShopCatalogItem | undefined {
  return SHOP_CATALOG.find((c) => c.id === catalogId);
}

export function cloneArcadeState(src: ArcadeStateSnapshot): ArcadeStateSnapshot {
  return {
    highScores: {
      airhockey: { ...src.highScores.airhockey },
      hoops: { ...src.highScores.hoops },
      whackamole: { ...src.highScores.whackamole },
    },
    leaderboards: {
      airhockey: src.leaderboards.airhockey.map((e) => ({ ...e })),
      hoops: src.leaderboards.hoops.map((e) => ({ ...e })),
      whackamole: src.leaderboards.whackamole.map((e) => ({ ...e })),
    },
    activePlayers: {
      airhockey: [...src.activePlayers.airhockey],
      hoops: [...src.activePlayers.hoops],
      whackamole: [...src.activePlayers.whackamole],
    },
    airHockey: { ...src.airHockey },
    hoops: { ...src.hoops },
    whackamole: {
      ...src.whackamole,
      holes: src.whackamole.holes.map((h) => ({ ...h })),
    },
  };
}

export function recordArcadeLeaderboardScore(
  arcade: ArcadeStateSnapshot,
  gameId: ArcadeGameId,
  playerId: string,
  playerName: string,
  score: number
): boolean {
  const cleanScore = Math.max(0, Math.min(999999, Math.floor(score)));
  const board = arcade.leaderboards[gameId];
  const existing = board.find((e) => e.playerId === playerId);
  if (existing) {
    if (cleanScore > existing.score) {
      existing.score = cleanScore;
    }
    existing.playerName = playerName;
  } else {
    board.push({ playerId, playerName, score: cleanScore });
  }
  board.sort((a, b) => b.score - a.score);
  if (board.length > 8) board.length = 8;

  const curBest = arcade.highScores[gameId];
  if (!curBest || cleanScore > curBest.score) {
    arcade.highScores[gameId] = { score: cleanScore, playerName };
    return true;
  }
  return false;
}

/**
 * Finds the nearest grind rail point if player on skateboard is horizontally within snap radius
 * and vertically near/just above the rail surface while descending.
 */
export function findGrindRailSnap(
  px: number,
  py: number,
  pz: number,
  vy: number
): { rail: SkateRailDef; snapX: number; snapY: number; snapZ: number; dirX: number; dirZ: number } | null {
  if (vy > 3.5) return null;
  for (const r of SKATE_RAILS) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - r.x1) * dx + (pz - r.z1) * dz) / lenSq));
    const cx = r.x1 + dx * t;
    const cz = r.z1 + dz * t;
    const horizDist = Math.hypot(px - cx, pz - cz);
    if (horizDist <= 0.65 && Math.abs(py - r.y) <= 0.45) {
      const len = Math.sqrt(lenSq);
      return {
        rail: r,
        snapX: cx,
        snapY: r.y,
        snapZ: cz,
        dirX: dx / len,
        dirZ: dz / len,
      };
    }
  }
  return null;
}

export interface CitySimEvents {
  airHockeyGoal?: 0 | 1;
  airHockeyBounce?: boolean;
  hoopsFinished?: { playerId: string; playerName: string; score: number };
  moleFinished?: { playerId: string; playerName: string; score: number };
}

/**
 * Shared physics step for Air Hockey (used on server for MP and locally in offline AI mode).
 */
export function stepAirHockeyPhysics(
  ah: AirHockeyState,
  dt: number,
  inputs: Record<string, { x: number; y: number }>,
  nowMs: number
): { goal?: 0 | 1; bounce?: boolean } {
  const events: { goal?: 0 | 1; bounce?: boolean } = {};
  if (ah.winner) return events;

  const safeDt = Math.max(0.004, Math.min(0.05, dt));
  const prevP0x = ah.p0x;
  const prevP0y = ah.p0y;
  const prevP1x = ah.p1x;
  const prevP1y = ah.p1y;

  // Player 0 (South half: y in [0.16, 1.32])
  if (ah.seat0 && inputs[ah.seat0]) {
    const inp = inputs[ah.seat0];
    const tx = Math.max(-0.84, Math.min(0.84, inp.x));
    const ty = Math.max(0.16, Math.min(1.32, inp.y));
    ah.p0x += (tx - ah.p0x) * Math.min(1, safeDt * 24);
    ah.p0y += (ty - ah.p0y) * Math.min(1, safeDt * 24);
  }

  // Player 1 (North half: y in [-1.32, -0.16]) — human OR AI
  if (ah.seat1 && inputs[ah.seat1]) {
    const inp = inputs[ah.seat1];
    const tx = Math.max(-0.84, Math.min(0.84, inp.x));
    const ty = Math.max(-1.32, Math.min(-0.16, inp.y));
    ah.p1x += (tx - ah.p1x) * Math.min(1, safeDt * 24);
    ah.p1y += (ty - ah.p1y) * Math.min(1, safeDt * 24);
  } else if (!ah.seat1) {
    // Smart Air Hockey AI
    const puckComingNorth = ah.puckVy < 0 || ah.puckY < 0.08;
    const predictedX = ah.puckX + ah.puckVx * 0.14;
    const targetX = puckComingNorth
      ? Math.max(-0.80, Math.min(0.80, predictedX))
      : Math.max(-0.35, Math.min(0.35, ah.puckX * 0.45 + Math.sin(nowMs * 0.0022) * 0.08));
    const targetY =
      ah.puckY < -0.04
        ? Math.max(-1.26, Math.min(-0.20, ah.puckY - 0.14))
        : -1.12;
    ah.p1x += (targetX - ah.p1x) * Math.min(1, safeDt * 7.2);
    ah.p1y += (targetY - ah.p1y) * Math.min(1, safeDt * 6.0);
  }

  ah.p0vx = Math.max(-5.5, Math.min(5.5, (ah.p0x - prevP0x) / safeDt));
  ah.p0vy = Math.max(-5.5, Math.min(5.5, (ah.p0y - prevP0y) / safeDt));
  ah.p1vx = Math.max(-5.5, Math.min(5.5, (ah.p1x - prevP1x) / safeDt));
  ah.p1vy = Math.max(-5.5, Math.min(5.5, (ah.p1y - prevP1y) / safeDt));

  if (ah.servePause > 0) {
    ah.servePause = Math.max(0, ah.servePause - safeDt);
    return events;
  }

  // Kickoff nudge if puck is idle at center
  if (Math.hypot(ah.puckVx, ah.puckVy) < 0.02 && Math.abs(ah.puckX) < 0.02 && Math.abs(ah.puckY) < 0.02) {
    ah.puckVx = (Math.random() > 0.5 ? 1 : -1) * 0.32;
    ah.puckVy = ah.lastScorer === 0 ? -0.75 : 0.75;
  }

  const subSteps = 4;
  const sdt = safeDt / subSteps;
  const puckR = 0.085;
  const padR = 0.135;
  const tableHalfW = 0.96;
  const tableHalfL = 1.46;
  const goalHalfW = 0.36;

  for (let s = 0; s < subSteps; s++) {
    ah.puckX += ah.puckVx * sdt;
    ah.puckY += ah.puckVy * sdt;
    // Low air-cushion friction
    const drag = Math.max(0, 1 - 0.16 * sdt);
    ah.puckVx *= drag;
    ah.puckVy *= drag;

    // Side rails
    if (ah.puckX < -tableHalfW + puckR) {
      ah.puckX = -tableHalfW + puckR;
      ah.puckVx = Math.abs(ah.puckVx) * 0.93;
      events.bounce = true;
    } else if (ah.puckX > tableHalfW - puckR) {
      ah.puckX = tableHalfW - puckR;
      ah.puckVx = -Math.abs(ah.puckVx) * 0.93;
      events.bounce = true;
    }

    // Goal post corner bumpers at (±goalHalfW, ±tableHalfL)
    for (const gx of [-goalHalfW, goalHalfW]) {
      for (const gy of [-tableHalfL, tableHalfL]) {
        const dx = ah.puckX - gx;
        const dy = ah.puckY - gy;
        const dist = Math.hypot(dx, dy);
        const minPost = puckR + 0.04;
        if (dist < minPost && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          ah.puckX = gx + nx * (minPost + 0.004);
          ah.puckY = gy + ny * (minPost + 0.004);
          const vn = ah.puckVx * nx + ah.puckVy * ny;
          if (vn < 0) {
            ah.puckVx -= 1.85 * vn * nx;
            ah.puckVy -= 1.85 * vn * ny;
            events.bounce = true;
          }
        }
      }
    }

    // North & South walls + Goals
    if (ah.puckY < -tableHalfL + puckR) {
      if (Math.abs(ah.puckX) < goalHalfW) {
        // Scored into North goal -> Point for Player 0!
        ah.score0 += 1;
        ah.lastScorer = 0;
        events.goal = 0;
        ah.puckX = 0;
        ah.puckY = 0;
        ah.puckVx = (Math.random() - 0.5) * 0.45;
        ah.puckVy = -0.85;
        ah.servePause = 0.65;
        if (ah.score0 >= ah.targetScore) {
          ah.winner = ah.seat0Name || 'Player 1';
        }
        break;
      } else {
        ah.puckY = -tableHalfL + puckR;
        ah.puckVy = Math.abs(ah.puckVy) * 0.93;
        events.bounce = true;
      }
    } else if (ah.puckY > tableHalfL - puckR) {
      if (Math.abs(ah.puckX) < goalHalfW) {
        // Scored into South goal -> Point for Player 1 / AI!
        ah.score1 += 1;
        ah.lastScorer = 1;
        events.goal = 1;
        ah.puckX = 0;
        ah.puckY = 0;
        ah.puckVx = (Math.random() - 0.5) * 0.45;
        ah.puckVy = 0.85;
        ah.servePause = 0.65;
        if (ah.score1 >= ah.targetScore) {
          ah.winner = ah.seat1Name || 'Neon AI';
        }
        break;
      } else {
        ah.puckY = tableHalfL - puckR;
        ah.puckVy = -Math.abs(ah.puckVy) * 0.93;
        events.bounce = true;
      }
    }

    // Paddle collisions with velocity transfer impulse
    const paddles: Array<[number, number, number, number]> = [
      [ah.p0x, ah.p0y, ah.p0vx, ah.p0vy],
      [ah.p1x, ah.p1y, ah.p1vx, ah.p1vy],
    ];
    for (const [px, py, pvx, pvy] of paddles) {
      const dx = ah.puckX - px;
      const dy = ah.puckY - py;
      const dist = Math.hypot(dx, dy);
      const minD = puckR + padR;
      if (dist < minD) {
        const nx = dist > 0.0005 ? dx / dist : 0;
        const ny = dist > 0.0005 ? dy / dist : (py > 0 ? -1 : 1);
        ah.puckX = px + nx * (minD + 0.008);
        ah.puckY = py + ny * (minD + 0.008);

        const rvx = ah.puckVx - pvx;
        const rvy = ah.puckVy - pvy;
        const relAlongNormal = rvx * nx + rvy * ny;
        if (relAlongNormal < 0) {
          const restitution = 0.92;
          ah.puckVx -= (1 + restitution) * relAlongNormal * nx;
          ah.puckVy -= (1 + restitution) * relAlongNormal * ny;
        }
        // Add extra strike boost from fast paddle movement
        ah.puckVx += pvx * 0.42;
        ah.puckVy += pvy * 0.42;

        // Clamp puck speed & ensure minimum lively rebound
        let spd = Math.hypot(ah.puckVx, ah.puckVy);
        if (spd < 1.35) {
          const boost = 1.35 / (spd || 1);
          ah.puckVx = spd > 0.05 ? ah.puckVx * boost : nx * 1.45;
          ah.puckVy = spd > 0.05 ? ah.puckVy * boost : ny * 1.45;
        } else if (spd > 4.2) {
          const scale = 4.2 / spd;
          ah.puckVx *= scale;
          ah.puckVy *= scale;
        }
        events.bounce = true;
      }
    }
  }

  return events;
}

/**
 * Shared simulation step for Whack-a-Mole (used on server for MP and locally in offline mode).
 */
export function stepWhackAMoleState(mole: WhackAMoleState, dt: number): boolean {
  if (!mole.active || mole.finished) return false;

  mole.timeRemaining = Math.max(0, mole.timeRemaining - dt);
  const elapsed = mole.duration - mole.timeRemaining;
  mole.level = elapsed < 9 ? 1 : elapsed < 18 ? 2 : elapsed < 27 ? 3 : 4;

  // Age active holes
  for (const h of mole.holes) {
    if (h.kind !== 'empty') {
      h.ttl -= dt;
      if (h.ttl <= 0) {
        h.kind = 'empty';
        h.ttl = 0;
        h.whacked = false;
      }
    }
  }

  // Spawn new moles with escalating difficulty
  mole.spawnCooldown -= dt;
  const maxActive = mole.level === 1 ? 2 : mole.level === 2 ? 3 : mole.level === 3 ? 4 : 5;
  const currentActive = mole.holes.filter((h) => h.kind !== 'empty').length;
  if (mole.spawnCooldown <= 0 && currentActive < maxActive) {
    const emptyIndices: number[] = [];
    for (let i = 0; i < mole.holes.length; i++) {
      if (mole.holes[i].kind === 'empty') emptyIndices.push(i);
    }
    if (emptyIndices.length > 0) {
      const idx = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
      const roll = Math.random();
      const bombChance = mole.level === 1 ? 0.08 : mole.level === 2 ? 0.14 : 0.19;
      const goldChance = 0.16;
      const kind: MoleKind = roll < bombChance ? 'bomb' : roll < bombChance + goldChance ? 'gold' : 'normal';
      const baseStay =
        mole.level === 1 ? 1.35 : mole.level === 2 ? 1.02 : mole.level === 3 ? 0.80 : 0.64;
      const stay = kind === 'gold' ? baseStay * 0.78 : baseStay;
      mole.holes[idx] = {
        kind,
        ttl: stay,
        maxTtl: stay,
        whacked: false,
      };
    }
    const baseInterval =
      mole.level === 1 ? 0.82 : mole.level === 2 ? 0.58 : mole.level === 3 ? 0.42 : 0.30;
    mole.spawnCooldown = baseInterval * (0.75 + Math.random() * 0.45);
  }

  if (mole.timeRemaining <= 0) {
    mole.active = false;
    mole.finished = true;
    for (let i = 0; i < mole.holes.length; i++) {
      mole.holes[i] = { kind: 'empty', ttl: 0, maxTtl: 1, whacked: false };
    }
    return true;
  }
  return false;
}

function findCityActor(
  actors: Array<{ id: string; x: number; y: number; z: number; alive: boolean }>,
  id: string
): { id: string; x: number; y: number; z: number; alive: boolean } | null {
  for (let i = 0; i < actors.length; i++) {
    if (actors[i].id === id) return actors[i];
  }
  return null;
}

export function stepCityFeaturesSimulation(
  state: CityFeaturesStateSnapshot,
  dt: number,
  actors: Array<{ id: string; x: number; y: number; z: number; alive: boolean }>,
  airHockeyInputs: Record<string, { x: number; y: number }>,
  nowMs: number
): CitySimEvents {
  const events: CitySimEvents = {};

  // 1. Loose Shop World Items physics
  for (let i = 0; i < state.shopItems.length; i++) {
    const item = state.shopItems[i];
    if (item.holderId) {
      const holder = findCityActor(actors, item.holderId);
      if (!holder || !holder.alive) {
        item.holderId = null;
        item.vy = 2.0;
      }
      continue;
    }

    const isAtHome =
      Math.hypot(item.x - item.homeX, item.z - item.homeZ) < 0.15 && Math.abs(item.y - item.homeY) < 0.15;
    if (isAtHome && Math.abs(item.vx) < 0.01 && Math.abs(item.vy) < 0.01 && Math.abs(item.vz) < 0.01) {
      continue;
    }

    item.vy -= 19.5 * dt;
    item.x += item.vx * dt;
    item.y += item.vy * dt;
    item.z += item.vz * dt;

    if (item.y < 0.22) {
      item.y = 0.22;
      item.vy = Math.abs(item.vy) * 0.45;
      if (item.vy < 0.6) item.vy = 0;
      item.vx *= 0.85;
      item.vz *= 0.85;
    }
    item.x = Math.max(-56, Math.min(56, item.x));
    item.z = Math.max(-56, Math.min(56, item.z));
  }

  // 2. Unmounted Skateboards coast friction
  for (let i = 0; i < state.skateboards.length; i++) {
    const board = state.skateboards[i];
    if (board.riderId) {
      const rider = findCityActor(actors, board.riderId);
      if (!rider || !rider.alive) {
        board.riderId = null;
        board.trickPitch = 0;
        board.trickRoll = 0;
      }
      continue;
    }
    if (Math.abs(board.vx) > 0.02 || Math.abs(board.vz) > 0.02) {
      board.x += board.vx * dt;
      board.z += board.vz * dt;
      const damp = Math.max(0, 1 - 3.2 * dt);
      board.vx *= damp;
      board.vz *= damp;
      board.x = Math.max(-56, Math.min(56, board.x));
      board.z = Math.max(-56, Math.min(56, board.z));
    }
    board.trickPitch = 0;
    board.trickRoll = 0;
  }

  // 3. Air Hockey Physics (1P vs AI or 2P head-to-head inside Pixel Arcade)
  const ah = state.arcade.airHockey;
  if (ah.seat0 || ah.seat1) {
    const ahRes = stepAirHockeyPhysics(ah, dt, airHockeyInputs, nowMs);
    if (ahRes.goal !== undefined) events.airHockeyGoal = ahRes.goal;
    if (ahRes.bounce) events.airHockeyBounce = true;
  }

  // 4. Hoop Shot Pro Countdown Timer
  const hoops = state.arcade.hoops;
  if (hoops.active && !hoops.finished) {
    hoops.timeRemaining = Math.max(0, hoops.timeRemaining - dt);
    if (hoops.timeRemaining <= 0) {
      hoops.active = false;
      hoops.finished = true;
      if (hoops.playerId && hoops.playerName) {
        events.hoopsFinished = {
          playerId: hoops.playerId,
          playerName: hoops.playerName,
          score: hoops.score,
        };
      }
    }
  }

  // 5. Whack-a-Mole Simulation & Timer
  const mole = state.arcade.whackamole;
  if (mole.active && !mole.finished) {
    const finished = stepWhackAMoleState(mole, dt);
    if (finished && mole.playerId && mole.playerName) {
      events.moleFinished = {
        playerId: mole.playerId,
        playerName: mole.playerName,
        score: mole.score,
      };
    }
  }

  return events;
}
