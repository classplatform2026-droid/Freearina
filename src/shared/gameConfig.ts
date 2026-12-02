export * from './chaosCityData.ts';
export * from './parkData.ts';
export * from './cityFeaturesData.ts';
export * from './ridesData.ts';
export * from './rapidsData.ts';
export * from './ferrisData.ts';
export * from './kartTrackData.ts';
export * from './freeroamData.ts';
import type { ParkStateSnapshot } from './parkData.ts';
import type { CityFeaturesStateSnapshot } from './cityFeaturesData.ts';
import type { RidesStateSnapshot } from './ridesData.ts';
import type { RaceStateSnapshot } from './kartTrackData.ts';
import type { ActiveChallengeSnapshot, PlayerProfileStats, QuickEmoteId } from './freeroamData.ts';

export type GameMode = 'ffa' | 'team' | 'knockout' | 'slipper' | 'race' | 'freeroam';

export type WeaponId = 'banana' | 'water' | 'rocket' | 'plunger' | 'slipper' | 'knife' | 'boxing';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type TimeOfDayMode = 'day' | 'sunset' | 'night';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  slot: number;
  damage: number;
  fireRateMs: number;
  maxAmmo: number;
  reloadTimeMs: number;
  knockback: number;
  projectileSpeed: number;
  gravity: number;
  splashRadius: number;
  meleeRange: number;
  color: string;
  unlockKills: number;
  description: string;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  banana: {
    id: 'banana',
    name: 'Banana Blaster',
    shortName: 'Banana',
    slot: 1,
    damage: 22,
    fireRateMs: 340,
    maxAmmo: 12,
    reloadTimeMs: 1300,
    knockback: 7,
    projectileSpeed: 40,
    gravity: 9.5,
    splashRadius: 0,
    meleeRange: 0,
    color: '#FACC15',
    unlockKills: 0,
    description: 'Fires spinning potassium projectiles with snappy pop.',
  },
  water: {
    id: 'water',
    name: 'Hydro Blaster',
    shortName: 'Water Gun',
    slot: 2,
    damage: 11,
    fireRateMs: 135,
    maxAmmo: 28,
    reloadTimeMs: 1400,
    knockback: 14.5,
    projectileSpeed: 54,
    gravity: 5.5,
    splashRadius: 0,
    meleeRange: 0,
    color: '#38BDF8',
    unlockKills: 0,
    description: 'Rapid hydro bursts that soak & shove rivals backward.',
  },
  rocket: {
    id: 'rocket',
    name: 'Party Rocket',
    shortName: 'Rocket',
    slot: 3,
    damage: 54,
    fireRateMs: 920,
    maxAmmo: 4,
    reloadTimeMs: 2000,
    knockback: 24,
    projectileSpeed: 30,
    gravity: 1.5,
    splashRadius: 6.0,
    meleeRange: 0,
    color: '#F97316',
    unlockKills: 2,
    description: 'Explosive confetti rockets with massive blast knockback.',
  },
  plunger: {
    id: 'plunger',
    name: 'Plunger Cannon',
    shortName: 'Plunger',
    slot: 4,
    damage: 28,
    fireRateMs: 500,
    maxAmmo: 8,
    reloadTimeMs: 1500,
    knockback: 11,
    projectileSpeed: 46,
    gravity: 4.5,
    splashRadius: 0,
    meleeRange: 0,
    color: '#EF4444',
    unlockKills: 4,
    description: 'Sticks rubber plungers to walls & rivals, briefly slowing them.',
  },
  slipper: {
    id: 'slipper',
    name: 'Mega Slipper',
    shortName: 'Slipper',
    slot: 1,
    damage: 40,
    fireRateMs: 360,
    maxAmmo: 99,
    reloadTimeMs: 500,
    knockback: 22,
    projectileSpeed: 0,
    gravity: 0,
    splashRadius: 0,
    meleeRange: 3.6,
    color: '#EC4899',
    unlockKills: 0,
    description: 'Supersonic foam sandal slap with absurd knockback.',
  },
  knife: {
    id: 'knife',
    name: 'Combat Knife',
    shortName: 'Knife',
    slot: 5,
    damage: 34,
    fireRateMs: 280,
    maxAmmo: 99,
    reloadTimeMs: 400,
    knockback: 8.5,
    projectileSpeed: 0,
    gravity: 0,
    splashRadius: 0,
    meleeRange: 2.9,
    color: '#CBD5E1',
    unlockKills: 0,
    description: 'Quick-slash melee blade built for tight 1v1 duels.',
  },
  boxing: {
    id: 'boxing',
    name: 'Boxing Gloves',
    shortName: 'Boxing',
    slot: 6,
    damage: 25,
    fireRateMs: 290,
    maxAmmo: 99,
    reloadTimeMs: 400,
    knockback: 18.5,
    projectileSpeed: 0,
    gravity: 0,
    splashRadius: 0,
    meleeRange: 2.8,
    color: '#EF4444',
    unlockKills: 0,
    description: 'Heavy padded fists that launch opponents across the ring.',
  },
};

export const WEAPON_ORDER: WeaponId[] = ['banana', 'water', 'rocket', 'plunger'];
export const FREEROAM_WEAPON_ORDER: WeaponId[] = ['banana', 'water', 'rocket', 'plunger', 'slipper', 'knife', 'boxing'];

export function isMeleeWeapon(w: WeaponId): boolean {
  return w === 'slipper' || w === 'knife' || w === 'boxing';
}

export interface GameModeInfo {
  id: GameMode;
  name: string;
  shortDesc: string;
  matchDurationSec: number;
  scoreLimit: number;
  knockbackMult: number;
}

export const GAME_MODES: Record<GameMode, GameModeInfo> = {
  ffa: {
    id: 'ffa',
    name: 'Free For All',
    shortDesc: 'Every brawler for themselves. Most KOs wins!',
    matchDurationSec: 180,
    scoreLimit: 15,
    knockbackMult: 1.0,
  },
  team: {
    id: 'team',
    name: 'Team Battle',
    shortDesc: 'Coral Squad vs Sky Squad. Teamwork & chaos!',
    matchDurationSec: 180,
    scoreLimit: 25,
    knockbackMult: 1.0,
  },
  knockout: {
    id: 'knockout',
    name: 'Knockout',
    shortDesc: '2x knockback! Blast rivals off Chaos City.',
    matchDurationSec: 150,
    scoreLimit: 12,
    knockbackMult: 2.1,
  },
  slipper: {
    id: 'slipper',
    name: 'Slipper Fight',
    shortDesc: 'Melee-only chaos! Slap friends across the plaza.',
    matchDurationSec: 150,
    scoreLimit: 15,
    knockbackMult: 1.6,
  },
  race: {
    id: 'race',
    name: 'Kart Grand Prix',
    shortDesc: '8-player 2.25km Mega Circuit race! Drift, boost & claim 1st.',
    matchDurationSec: 720,
    scoreLimit: 3,
    knockbackMult: 1.0,
  },
  freeroam: {
    id: 'freeroam',
    name: 'Chaos City Free Roam',
    shortDesc: 'Persistent open world! Activities, shops, challenges & social hangout.',
    matchDurationSec: 0,
    scoreLimit: 0,
    knockbackMult: 1.0,
  },
};

export const MAX_PLAYERS_PER_ROOM = 8;
export const PLAYER_RADIUS = 0.55;
export const PLAYER_HEIGHT = 1.85;
export const PLAYER_EYE_HEIGHT = 1.58;
export const GRAVITY = 26;
export const JUMP_VELOCITY = 11.2;
export const MOVE_SPEED = 9.2;
export const SPRINT_SPEED = 13.4;

export const PLAYER_COLORS = [
  '#FF4D6D',
  '#38BDF8',
  '#FACC15',
  '#34D399',
  '#A855F7',
  '#FB923C',
  '#EC4899',
  '#2DD4BF',
];

export interface PlayerSnapshot {
  id: string;
  name: string;
  color: string;
  team: 0 | 1;
  ready: boolean;
  connected: boolean;
  alive: boolean;
  health: number;
  maxHealth: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vy: number;
  vz: number;
  weapon: WeaponId;
  unlockedWeapons: WeaponId[];
  ammo: Record<WeaponId, number>;
  kills: number;
  deaths: number;
  stuckPlungers: number;
  soakedUntil: number;
  respawnAt: number;
  coins?: number;
  kartColorId?: string;
  pvpEnabled?: boolean;
  activeChallengeId?: string | null;
  friendCode?: string;
  profileStats?: PlayerProfileStats;
  emote?: { id: QuickEmoteId; until: number } | null;
}

export interface RoomSettings {
  mode: GameMode;
  allWeaponsUnlocked: boolean;
  matchDurationSec: number;
  lapCount?: number;
}

export type MatchPhase = 'lobby' | 'countdown' | 'playing' | 'results';

export interface RoomStatePayload {
  code: string;
  hostId: string;
  phase: MatchPhase;
  settings: RoomSettings;
  countdownRemaining: number;
  timeRemaining: number;
  players: PlayerSnapshot[];
  teamScores: [number, number];
  winnerId?: string;
  winnerTeam?: 0 | 1;
  doors?: Record<string, boolean>;
  park?: ParkStateSnapshot;
  city?: CityFeaturesStateSnapshot;
  rides?: RidesStateSnapshot;
  race?: RaceStateSnapshot;
  challenges?: ActiveChallengeSnapshot[];
  serverTime: number;
}

/**
 * Compact quantized per-player delta update sent at 20Hz only for dirty fields.
 */
export interface PlayerDelta {
  id: string;
  alive?: boolean;
  health?: number;
  x?: number;
  y?: number;
  z?: number;
  yaw?: number;
  pitch?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  weapon?: WeaponId;
  unlockedWeapons?: WeaponId[];
  ammo?: Record<WeaponId, number>;
  kills?: number;
  deaths?: number;
  stuckPlungers?: number;
  soakedUntil?: number;
  respawnAt?: number;
  coins?: number;
  kartColorId?: string;
  ready?: boolean;
  connected?: boolean;
  team?: 0 | 1;
}

export interface RoomDeltaPayload {
  serverTime: number;
  phase?: MatchPhase;
  hostId?: string;
  countdownRemaining?: number;
  timeRemaining?: number;
  teamScores?: [number, number];
  players?: PlayerDelta[];
  doors?: Record<string, boolean>;
  park?: ParkStateSnapshot;
  city?: CityFeaturesStateSnapshot;
  rides?: RidesStateSnapshot;
  race?: RaceStateSnapshot;
}

export interface KillFeedItem {
  id: string;
  killerName: string;
  victimName: string;
  weapon: WeaponId | 'void' | 'trap';
  timestamp: number;
}
