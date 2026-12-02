import type { WeaponId } from './gameConfig.ts';

export type ChallengeType =
  | 'gunfight'
  | 'knife'
  | 'boxing'
  | 'kart_race'
  | 'skateboard_race'
  | 'target_shoot';

export type ChallengeBestOf = 1 | 3 | 5;

export type QuickEmoteId = 'wave' | 'gg' | 'laugh' | 'flex' | 'dance' | 'heart';

export interface QuickEmoteDef {
  id: QuickEmoteId;
  label: string;
  badge: string;
  color: string;
}

export const QUICK_EMOTES: QuickEmoteDef[] = [
  { id: 'wave', label: 'Wave', badge: 'HI!', color: '#38BDF8' },
  { id: 'gg', label: 'GG', badge: 'GG', color: '#34D399' },
  { id: 'laugh', label: 'Laugh', badge: 'HAHA', color: '#FACC15' },
  { id: 'flex', label: 'Flex', badge: 'PRO', color: '#FB923C' },
  { id: 'dance', label: 'Dance', badge: 'VIBE', color: '#A855F7' },
  { id: 'heart', label: 'Heart', badge: '<3', color: '#FB7185' },
];

export interface PlayerProfileStats {
  kills: number;
  deaths: number;
  challengeWins: number;
  challengeLosses: number;
  racesWon: number;
}

export type FreeRoamZoneKind = 'safe' | 'open' | 'pvp' | 'challenge';

export interface FreeRoamZoneRect {
  id: string;
  label: string;
  kind: 'safe' | 'pvp';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Protected Safe Zones: Central Square, Shops, Arcade, City Park & Rides
export const FREE_ROAM_SAFE_ZONES: FreeRoamZoneRect[] = [
  { id: 'safe-square', label: 'Central Town Square (Safe)', kind: 'safe', minX: -19, maxX: 19, minZ: -19, maxZ: 19 },
  { id: 'safe-shops', label: 'Market Shops & Armory (Safe)', kind: 'safe', minX: 19, maxX: 37, minZ: -19, maxZ: -5 },
  { id: 'safe-arcade', label: 'Pixel Arcade & Bakery (Safe)', kind: 'safe', minX: 22, maxX: 54, minZ: 5, maxZ: 20 },
  { id: 'safe-park-rides', label: 'City Park & Rides (Safe)', kind: 'safe', minX: -30, maxX: 46, minZ: -95, maxZ: -19 },
];

// PvP-Enabled Zone: Industrial Combat Yard (still requires PvP toggle or Challenge to avoid griefing)
export const FREE_ROAM_PVP_ZONES: FreeRoamZoneRect[] = [
  { id: 'pvp-industrial', label: 'Industrial PvP Yard', kind: 'pvp', minX: -32, maxX: 35, minZ: 21, maxZ: 56 },
];

export function getFreeRoamZoneInfo(x: number, z: number): { kind: 'safe' | 'open' | 'pvp'; label: string } {
  for (const s of FREE_ROAM_SAFE_ZONES) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
      return { kind: 'safe', label: s.label };
    }
  }
  for (const p of FREE_ROAM_PVP_ZONES) {
    if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
      return { kind: 'pvp', label: p.label };
    }
  }
  return { kind: 'open', label: 'Chaos City Streets' };
}

export const WEAPON_SHOP_POS = {
  x: 21.8,
  y: 0,
  z: -6.4,
};

export interface WeaponShopCatalogEntry {
  weapon: WeaponId;
  price: number;
  tagline: string;
}

export const FREE_ROAM_WEAPON_CATALOG: WeaponShopCatalogEntry[] = [
  { weapon: 'banana', price: 0, tagline: 'Starter potassium blaster.' },
  { weapon: 'water', price: 0, tagline: 'Starter high-pressure hydro gun.' },
  { weapon: 'boxing', price: 35, tagline: 'Heavy punch gloves with huge ring knockback.' },
  { weapon: 'slipper', price: 40, tagline: 'Legendary foam sandal slap!' },
  { weapon: 'knife', price: 45, tagline: 'Fast precision melee blade for 1v1 duels.' },
  { weapon: 'plunger', price: 50, tagline: 'Sticks plungers that slow rivals down.' },
  { weapon: 'rocket', price: 65, tagline: 'Explosive party launcher with splash blast.' },
];

export interface FreeRoamActivityDef {
  id: string;
  name: string;
  category: 'shop' | 'arcade' | 'race' | 'rides' | 'park' | 'pvp';
  x: number;
  y: number;
  z: number;
  yaw: number;
  color: string;
  desc: string;
}

export const FREE_ROAM_ACTIVITIES: FreeRoamActivityDef[] = [
  {
    id: 'act-square',
    name: 'Central Plaza',
    category: 'park',
    x: 0,
    y: 0.15,
    z: 7.5,
    yaw: 0,
    color: '#38BDF8',
    desc: 'Social hub, fountain & quick meetups.',
  },
  {
    id: 'act-minishop',
    name: 'Banana Mini Shop',
    category: 'shop',
    x: 29,
    y: 0.1,
    z: -6.8,
    yaw: 0,
    color: '#FACC15',
    desc: 'Snacks, energy sodas & funny throwables.',
  },
  {
    id: 'act-weaponshop',
    name: 'Weapon Armory',
    category: 'shop',
    x: 19.2,
    y: 0.1,
    z: -6.4,
    yaw: -Math.PI / 2,
    color: '#F97316',
    desc: 'Buy & equip Rockets, Plungers, Knife & Gloves.',
  },
  {
    id: 'act-arcade',
    name: 'Pixel Arcade',
    category: 'arcade',
    x: 45,
    y: 0.1,
    z: 6.5,
    yaw: Math.PI,
    color: '#60A5FA',
    desc: 'Air Hockey, Arcade Hoops & Whack-a-Mole.',
  },
  {
    id: 'act-karts',
    name: 'Go-Kart Paddock',
    category: 'race',
    x: 68,
    y: 0.1,
    z: 0,
    yaw: -Math.PI / 2,
    color: '#EF4444',
    desc: '2.25 km Mega Circuit with drift & nitro.',
  },
  {
    id: 'act-skate',
    name: 'Skateboard Plaza',
    category: 'race',
    x: 35,
    y: 0.1,
    z: -24,
    yaw: 0,
    color: '#2DD4BF',
    desc: 'Quarter-pipes, grind rails & flip tricks.',
  },
  {
    id: 'act-ferris',
    name: 'Chaos Sky Wheel',
    category: 'rides',
    x: 0,
    y: 2.0,
    z: -69.5,
    yaw: 0,
    color: '#EC4899',
    desc: '56m Giant Ferris Wheel with 24 cabins.',
  },
  {
    id: 'act-coaster',
    name: 'Mega Roller Coaster',
    category: 'rides',
    x: 13,
    y: 0.2,
    z: -21.5,
    yaw: 0,
    color: '#F43F5E',
    desc: 'High-speed coaster loop & fire rings.',
  },
  {
    id: 'act-tower',
    name: 'Chaos Drop Tower',
    category: 'rides',
    x: 32,
    y: 0.2,
    z: -42,
    yaw: 0,
    color: '#A855F7',
    desc: 'Sky-high elevator drop ride.',
  },
  {
    id: 'act-rapids',
    name: 'Extreme Water Rapids',
    category: 'rides',
    x: -63.5,
    y: 1.0,
    z: 0,
    yaw: Math.PI / 2,
    color: '#0EA5E9',
    desc: 'Whitewater canyon raft adventure.',
  },
  {
    id: 'act-hoops',
    name: 'Basketball Court',
    category: 'park',
    x: 13,
    y: 0.1,
    z: -48,
    yaw: 0,
    color: '#FB923C',
    desc: 'Shoot hoops, swings, seesaw & park slides.',
  },
  {
    id: 'act-pvp',
    name: 'Industrial PvP Yard',
    category: 'pvp',
    x: 24,
    y: 0.1,
    z: 42,
    yaw: -Math.PI / 2,
    color: '#F43F5E',
    desc: 'PvP combat yard & 1v1 Boxing/Duel Ring.',
  },
];

export interface ChallengeTypeInfo {
  id: ChallengeType;
  name: string;
  shortDesc: string;
  supportsBestOf: boolean;
  color: string;
}

export const CHALLENGE_TYPES: Record<ChallengeType, ChallengeTypeInfo> = {
  gunfight: {
    id: 'gunfight',
    name: '1v1 Gun Fight',
    shortDesc: 'Full-arsenal shootout in the Industrial Yard.',
    supportsBestOf: true,
    color: '#F97316',
  },
  knife: {
    id: 'knife',
    name: 'Knife Fight',
    shortDesc: 'Close-quarters Combat Knife duel inside the Ring.',
    supportsBestOf: true,
    color: '#CBD5E1',
  },
  boxing: {
    id: 'boxing',
    name: 'Boxing Match',
    shortDesc: 'Heavyweight Boxing Gloves brawl in the Ring.',
    supportsBestOf: true,
    color: '#EF4444',
  },
  kart_race: {
    id: 'kart_race',
    name: 'Go-Kart Race',
    shortDesc: '1v1 lap sprint around the 2.25 km Mega Circuit.',
    supportsBestOf: false,
    color: '#38BDF8',
  },
  skateboard_race: {
    id: 'skateboard_race',
    name: 'Skateboard Race',
    shortDesc: 'Checkpoint street sprint across Chaos City.',
    supportsBestOf: false,
    color: '#2DD4BF',
  },
  target_shoot: {
    id: 'target_shoot',
    name: 'Target Shooting',
    shortDesc: 'Timed pop-up bullseye accuracy showdown.',
    supportsBestOf: true,
    color: '#FACC15',
  },
};

export const BOXING_RING_CENTER = { x: 28, y: 0.04, z: 42, halfSize: 5.5 };

export const CHALLENGE_SPAWNS = {
  gunfight: [
    { x: -18, y: 0.1, z: 25, yaw: -Math.PI * 0.72 },
    { x: -2, y: 0.1, z: 27, yaw: Math.PI * 0.72 },
  ],
  ring: [
    { x: 24.5, y: 0.1, z: 42, yaw: -Math.PI / 2 },
    { x: 31.5, y: 0.1, z: 42, yaw: Math.PI / 2 },
  ],
  skateboard_race: [
    { x: 33.5, y: 0.1, z: -22.5, yaw: Math.PI * 0.5 },
    { x: 36.5, y: 0.1, z: -22.5, yaw: Math.PI * 0.5 },
  ],
  target_shoot: [
    { x: -16.5, y: 0.1, z: -23, yaw: Math.PI },
    { x: -13.5, y: 0.1, z: -23, yaw: Math.PI },
  ],
} as const;

export const SKATE_RACE_CHECKPOINTS = [
  { x: 17, y: 0.1, z: -17, radius: 4.5 },
  { x: 0, y: 0.1, z: -17, radius: 4.5 },
  { x: -17, y: 0.1, z: -17, radius: 4.5 },
  { x: -17, y: 0.1, z: 17, radius: 4.5 },
  { x: 0, y: 0.1, z: 17, radius: 4.5 },
  { x: 17, y: 0.1, z: 17, radius: 4.5 },
];

export interface ChallengeTargetSpec {
  x: number;
  y: number;
  z: number;
  radius: number;
  points: number;
}

export const TARGET_SHOOT_LAYOUT: ChallengeTargetSpec[] = [
  { x: -20.5, y: 1.8, z: -31, radius: 1.05, points: 10 },
  { x: -15.0, y: 2.3, z: -32.5, radius: 0.95, points: 15 },
  { x: -9.5, y: 1.8, z: -31, radius: 1.05, points: 10 },
  { x: -17.5, y: 3.1, z: -35, radius: 0.85, points: 20 },
  { x: -12.0, y: 2.9, z: -35, radius: 0.85, points: 20 },
];

export type ChallengePhase = 'countdown' | 'active' | 'round_end' | 'finished';

export interface ActiveChallengeSnapshot {
  id: string;
  type: ChallengeType;
  bestOf: ChallengeBestOf;
  round: number;
  maxRounds: number;
  phase: ChallengePhase;
  phaseTimer: number;
  playerIds: [string, string];
  playerNames: [string, string];
  scores: [number, number];
  roundScores: [number, number];
  winnerId: string | null;
  activeTargetIndices: number[];
  skateProgress: [number, number];
  kartProgress: [number, number];
  kartIds: [string, string] | null;
}

export interface PendingChallengeInvite {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  type: ChallengeType;
  bestOf: ChallengeBestOf;
  expiresAt: number;
}

export interface ChatMessageSnapshot {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
}

export interface FriendEntrySnapshot {
  id: string;
  name: string;
  friendCode: string;
  online: boolean;
  roomCode: string | null;
  stats: PlayerProfileStats;
}

export interface FriendRequestSnapshot {
  fromId: string;
  fromName: string;
  fromCode: string;
  createdAt: number;
}

export interface RoomInviteSnapshot {
  id: string;
  fromId: string;
  fromName: string;
  roomCode: string;
  modeName: string;
  createdAt: number;
}

export interface SocialStatePayload {
  friendCode: string;
  friends: FriendEntrySnapshot[];
  incomingRequests: FriendRequestSnapshot[];
  mutedIds: string[];
  blockedIds: string[];
  myStats: PlayerProfileStats;
}
