import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Compass,
  Copy,
  Crosshair,
  Flag,
  MapPin,
  MessageSquare,
  Navigation,
  Plus,
  Send,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Smile,
  Swords,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ActiveChallengeSnapshot,
  CHALLENGE_TYPES,
  ChallengeBestOf,
  ChallengeType,
  ChatMessageSnapshot,
  FREE_ROAM_ACTIVITIES,
  FREE_ROAM_PVP_ZONES,
  FREE_ROAM_SAFE_ZONES,
  FREE_ROAM_WEAPON_CATALOG,
  PendingChallengeInvite,
  PlayerSnapshot,
  QUICK_EMOTES,
  QuickEmoteId,
  RoomInviteSnapshot,
  SocialStatePayload,
  WEAPONS,
  WeaponId,
} from '../shared/gameConfig';
import { LocalHudSnapshot } from '../game/ChaosEngine';

export type FreeRoamTab = 'map' | 'players' | 'friends' | 'armory';

interface FreeRoamPanelProps {
  roomCode: string;
  players: PlayerSnapshot[];
  localPlayerId: string;
  hud: LocalHudSnapshot;
  hudVisible: boolean;
  isTouchLayout: boolean;
  activeTab: FreeRoamTab | null;
  chatOpen: boolean;
  socialState: SocialStatePayload | null;
  chatMessages: ChatMessageSnapshot[];
  activeChallenge: ActiveChallengeSnapshot | null;
  incomingChallenge: PendingChallengeInvite | null;
  incomingRoomInvite: RoomInviteSnapshot | null;
  challengeResultBanner: string | null;
  onChangeTab: (tab: FreeRoamTab | null) => void;
  onChangeChatOpen: (open: boolean) => void;
  onTogglePvp: (enabled: boolean) => void;
  onBuyOrEquipWeapon: (weapon: WeaponId) => Promise<{ ok: boolean; error?: string }>;
  onFastTravel: (activityId: string) => Promise<{ ok: boolean; error?: string }>;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onClearWaypoint: () => void;
  onSendChallenge: (targetId: string, type: ChallengeType, bestOf: ChallengeBestOf) => Promise<{ ok: boolean; error?: string }>;
  onRespondChallenge: (inviteId: string, accept: boolean) => void;
  onForfeitChallenge: () => void;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onTriggerEmote: (emoteId: QuickEmoteId) => void;
  onSendFriendRequest: (opts: { targetId?: string; friendCode?: string }) => Promise<{ ok: boolean; error?: string }>;
  onRespondFriendRequest: (fromId: string, accept: boolean) => void;
  onRemoveFriend: (targetId: string) => void;
  onInviteFriend: (targetId: string) => Promise<{ ok: boolean; error?: string }>;
  onToggleMutePlayer: (targetId: string, muted: boolean) => void;
  onToggleBlockPlayer: (targetId: string, blocked: boolean) => void;
  onReportPlayer: (targetId: string, reason: string) => Promise<{ ok: boolean; error?: string }>;
  onAcceptRoomInvite: (roomCode: string) => void;
  onDismissRoomInvite: () => void;
}

const CHALLENGE_LIST: ChallengeType[] = [
  'gunfight',
  'knife',
  'boxing',
  'kart_race',
  'skateboard_race',
  'target_shoot',
];

const MAP_MIN_X = -92;
const MAP_MAX_X = 112;
const MAP_MIN_Z = -98;
const MAP_MAX_Z = 72;

function toMapPct(x: number, z: number): { left: string; top: string } {
  const px = Math.max(2, Math.min(98, ((x - MAP_MIN_X) / (MAP_MAX_X - MAP_MIN_X)) * 100));
  const pz = Math.max(2, Math.min(98, ((z - MAP_MIN_Z) / (MAP_MAX_Z - MAP_MIN_Z)) * 100));
  return { left: `${px.toFixed(1)}%`, top: `${pz.toFixed(1)}%` };
}

export const FreeRoamPanel: React.FC<FreeRoamPanelProps> = ({
  roomCode,
  players,
  localPlayerId,
  hud,
  hudVisible,
  isTouchLayout,
  activeTab,
  chatOpen,
  socialState,
  chatMessages,
  activeChallenge,
  incomingChallenge,
  incomingRoomInvite,
  challengeResultBanner,
  onChangeTab,
  onChangeChatOpen,
  onTogglePvp,
  onBuyOrEquipWeapon,
  onFastTravel,
  onSetWaypoint,
  onClearWaypoint,
  onSendChallenge,
  onRespondChallenge,
  onForfeitChallenge,
  onSendChat,
  onTriggerEmote,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onInviteFriend,
  onToggleMutePlayer,
  onToggleBlockPlayer,
  onReportPlayer,
  onAcceptRoomInvite,
  onDismissRoomInvite,
}) => {
  const [emoteBarOpen, setEmoteBarOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [challengeTargetId, setChallengeTargetId] = useState<string | null>(null);
  const [challengeType, setChallengeType] = useState<ChallengeType>('gunfight');
  const [challengeBestOf, setChallengeBestOf] = useState<ChallengeBestOf>(3);
  const [profileTargetId, setProfileTargetId] = useState<string | null>(null);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [inviteTick, setInviteTick] = useState(0);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const showNote = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(null), 2600);
  };

  useEffect(() => {
    if (chatOpen) {
      setTimeout(() => chatInputRef.current?.focus(), 20);
    }
  }, [chatOpen]);

  useEffect(() => {
    if (!incomingChallenge) return;
    const t = window.setInterval(() => setInviteTick((v) => v + 1), 250);
    return () => window.clearInterval(t);
  }, [incomingChallenge]);

  const nearbyPlayers = useMemo(() => {
    return players
      .filter((p) => p.id !== localPlayerId)
      .map((p) => ({
        player: p,
        distance: Math.hypot(p.x - hud.playerX, p.z - hud.playerZ),
      }))
      .sort((a, b) => a.distance - b.distance);
  }, [players, localPlayerId, hud.playerX, hud.playerZ]);

  const friendIds = useMemo(() => new Set((socialState?.friends ?? []).map((f) => f.id)), [socialState]);
  const mutedIds = useMemo(() => new Set(socialState?.mutedIds ?? []), [socialState]);
  const blockedIds = useMemo(() => new Set(socialState?.blockedIds ?? []), [socialState]);

  const pendingReqCount = socialState?.incomingRequests.length ?? 0;

  const filteredActivities = useMemo(() => {
    if (activityFilter === 'all') return FREE_ROAM_ACTIVITIES;
    return FREE_ROAM_ACTIVITIES.filter((a) => a.category === activityFilter);
  }, [activityFilter]);

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatDraft.trim();
    if (!trimmed) {
      onChangeChatOpen(false);
      return;
    }
    const res = await onSendChat(trimmed);
    if (res.ok) {
      setChatDraft('');
      onChangeChatOpen(false);
    } else if (res.error) {
      showNote(res.error);
    }
  };

  const inviteRemainingSec = incomingChallenge
    ? Math.max(0, Math.ceil((incomingChallenge.expiresAt - Date.now()) / 1000))
    : 0;
  void inviteTick;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top-Left Free Roam Status Strip (Zone, PvP Toggle, Waypoint & Compact Chat) */}
      {hudVisible && (
        <div className="absolute top-[94px] sm:top-[104px] left-[max(0.5rem,env(safe-area-inset-left))] sm:left-3 flex flex-col items-start gap-1.5 max-w-[270px] sm:max-w-xs">
          <div className="flex flex-wrap items-center gap-1 pointer-events-auto">
            <span className="px-2 py-1 rounded-lg bg-[#0B1220]/95 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 tracking-wide">
              FREE ROAM · {roomCode}
            </span>

            <span
              className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 ${
                hud.currentZoneKind === 'safe'
                  ? 'bg-[#0B1220]/95 border-emerald-400/45 text-emerald-300'
                  : hud.currentZoneKind === 'pvp'
                    ? 'bg-[#0B1220]/95 border-rose-400/55 text-rose-300'
                    : 'bg-[#0B1220]/95 border-sky-400/40 text-sky-300'
              }`}
            >
              {hud.currentZoneKind === 'safe' ? (
                <Shield className="w-3 h-3 shrink-0" />
              ) : (
                <Swords className="w-3 h-3 shrink-0" />
              )}
              <span className="truncate max-w-[135px]">{hud.currentZoneLabel}</span>
            </span>

            <button
              type="button"
              disabled={Boolean(hud.activeChallengeId)}
              onClick={() => onTogglePvp(!hud.pvpEnabled)}
              title="Toggle open-street PvP opt-in"
              className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-colors ${
                hud.pvpEnabled
                  ? 'bg-rose-500 border-white/50 text-white'
                  : 'bg-[#0B1220]/95 border-emerald-400/45 text-emerald-200 hover:bg-slate-800'
              } disabled:opacity-50`}
            >
              {hud.pvpEnabled ? <Swords className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
              <span>{hud.pvpEnabled ? 'PvP ON' : 'Safe Mode'}</span>
            </button>
          </div>

          {hud.waypointLabel && (
            <div className="pointer-events-auto flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0B1220]/95 border border-amber-400/50 text-[10px] font-bold text-amber-300">
              <Navigation className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[160px]">{hud.waypointLabel}</span>
              <button
                type="button"
                onClick={onClearWaypoint}
                aria-label="Clear waypoint"
                className="text-slate-300 hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Compact Chat Feed (Bottom-Left on Desktop, Top-Left lower on Touch to avoid joystick) */}
      {hudVisible && (chatMessages.length > 0 || chatOpen) && (
        <div
          className={`absolute ${
            isTouchLayout
              ? 'top-[146px] left-[max(0.5rem,env(safe-area-inset-left))]'
              : 'bottom-4 left-3'
          } w-[240px] sm:w-[290px] rounded-xl bg-[#0B1220]/90 border border-white/12 p-2 space-y-1 pointer-events-auto`}
        >
          <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] leading-snug">
            {chatMessages.slice(-5).map((m) => (
              <div key={m.id} className="break-words text-slate-200">
                <span className="font-bold mr-1" style={{ color: m.senderColor }}>
                  {m.senderName}:
                </span>
                <span>{m.text}</span>
              </div>
            ))}
            {chatMessages.length === 0 && (
              <div className="text-[10px] text-slate-400">City chat ready. Say hi to Chaos City!</div>
            )}
          </div>

          {chatOpen && (
            <form onSubmit={handleChatSubmit} className="flex items-center gap-1 pt-1 border-t border-white/10">
              <input
                ref={chatInputRef}
                type="text"
                maxLength={140}
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Escape') {
                    onChangeChatOpen(false);
                  }
                }}
                placeholder="Say something..."
                className="flex-1 min-w-0 h-7 px-2 rounded-lg bg-slate-900 border border-white/20 text-[11px] text-white focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="h-7 px-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold flex items-center justify-center"
              >
                <Send className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onChangeChatOpen(false)}
                aria-label="Close chat"
                className="h-7 w-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </form>
          )}
        </div>
      )}

      {/* Top-Right Free Roam Quick Action Dock */}
      {hudVisible && (
        <div className="absolute top-[48px] sm:top-[52px] right-[max(0.5rem,env(safe-area-inset-right))] sm:right-3 flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="flex flex-wrap justify-end items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeTab(activeTab === 'map' ? null : 'map')}
              className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
                activeTab === 'map'
                  ? 'bg-sky-400 border-white text-slate-950'
                  : 'bg-[#0B1220]/95 border-white/15 text-white hover:bg-slate-800'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-sky-300" />
              <span className={activeTab === 'map' ? 'text-slate-950' : ''}>Map</span>
              {!isTouchLayout && <span className="text-[9px] opacity-70">[M]</span>}
            </button>

            <button
              type="button"
              onClick={() => onChangeTab(activeTab === 'players' ? null : 'players')}
              className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
                activeTab === 'players'
                  ? 'bg-amber-400 border-white text-slate-950'
                  : 'bg-[#0B1220]/95 border-white/15 text-white hover:bg-slate-800'
              }`}
            >
              <Swords className="w-3.5 h-3.5 text-amber-300" />
              <span>Players ({players.length})</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab(activeTab === 'friends' ? null : 'friends')}
              className={`relative h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
                activeTab === 'friends'
                  ? 'bg-emerald-400 border-white text-slate-950'
                  : 'bg-[#0B1220]/95 border-white/15 text-white hover:bg-slate-800'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden sm:inline">Friends</span>
              {pendingReqCount > 0 && (
                <span className="ml-0.5 px-1 rounded bg-rose-500 text-white text-[9px] font-mono-nums">
                  {pendingReqCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onChangeTab(activeTab === 'armory' ? null : 'armory')}
              className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
                activeTab === 'armory'
                  ? 'bg-orange-400 border-white text-slate-950'
                  : 'bg-[#0B1220]/95 border-white/15 text-white hover:bg-slate-800'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-orange-300" />
              <span className="hidden sm:inline">Armory</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeChatOpen(!chatOpen)}
              title="Chat [T]"
              className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
                chatOpen
                  ? 'bg-violet-400 border-white text-slate-950'
                  : 'bg-[#0B1220]/95 border-white/15 text-white hover:bg-slate-800'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-violet-300" />
              <span className="hidden md:inline">Chat</span>
            </button>

            <button
              type="button"
              onClick={() => setEmoteBarOpen((o) => !o)}
              title="Quick Emotes"
              className={`h-8 px-2 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
                emoteBarOpen
                  ? 'bg-amber-400 border-white text-slate-950'
                  : 'bg-[#0B1220]/95 border-white/15 text-amber-300 hover:bg-slate-800'
              }`}
            >
              <Smile className="w-3.5 h-3.5" />
            </button>
          </div>

          {emoteBarOpen && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B1220]/95 border border-white/15 shadow-lg">
              {QUICK_EMOTES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => {
                    onTriggerEmote(em.id);
                    setEmoteBarOpen(false);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10px] font-bold text-white"
                  style={{ color: em.color }}
                >
                  {em.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Challenge HUD */}
      {activeChallenge && (
        <div className="fixed top-20 sm:top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[92vw] max-w-md rounded-xl bg-[#0B1220]/95 border-2 border-amber-400/70 px-3.5 py-2.5 shadow-2xl">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-display font-bold text-amber-300">
              <Swords className="w-4 h-4" />
              <span>{CHALLENGE_TYPES[activeChallenge.type].name}</span>
              {activeChallenge.maxRounds > 1 && (
                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-white font-mono-nums">
                  Rd {activeChallenge.round}/{activeChallenge.maxRounds}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-nums font-bold text-sky-300">
                {activeChallenge.phase === 'countdown'
                  ? `Start in ${Math.max(1, Math.ceil(activeChallenge.phaseTimer))}s`
                  : `${Math.max(0, Math.ceil(activeChallenge.phaseTimer))}s`}
              </span>
              <button
                type="button"
                onClick={onForfeitChallenge}
                className="px-2 py-0.5 rounded bg-rose-500/85 hover:bg-rose-500 text-white text-[10px] font-bold"
              >
                Forfeit
              </button>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs font-semibold">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="truncate text-white">{activeChallenge.playerNames[0]}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 font-mono-nums font-bold text-amber-300">
                {activeChallenge.scores[0]}
              </span>
              {activeChallenge.type === 'target_shoot' && (
                <span className="text-[10px] font-mono-nums text-emerald-300">
                  ({activeChallenge.roundScores[0]} pts)
                </span>
              )}
              {activeChallenge.type === 'skateboard_race' && (
                <span className="text-[10px] font-mono-nums text-sky-300">
                  (CP {activeChallenge.skateProgress[0]}/6)
                </span>
              )}
              {activeChallenge.type === 'kart_race' && (
                <span className="text-[10px] font-mono-nums text-sky-300">
                  ({Math.round(activeChallenge.kartProgress[0] * 100)}%)
                </span>
              )}
            </div>

            <span className="text-[10px] text-slate-400 font-bold">VS</span>

            <div className="flex items-center gap-1.5 min-w-0 justify-end">
              {activeChallenge.type === 'target_shoot' && (
                <span className="text-[10px] font-mono-nums text-emerald-300">
                  ({activeChallenge.roundScores[1]} pts)
                </span>
              )}
              {activeChallenge.type === 'skateboard_race' && (
                <span className="text-[10px] font-mono-nums text-sky-300">
                  (CP {activeChallenge.skateProgress[1]}/6)
                </span>
              )}
              {activeChallenge.type === 'kart_race' && (
                <span className="text-[10px] font-mono-nums text-sky-300">
                  ({Math.round(activeChallenge.kartProgress[1] * 100)}%)
                </span>
              )}
              <span className="px-1.5 py-0.5 rounded bg-slate-800 font-mono-nums font-bold text-amber-300">
                {activeChallenge.scores[1]}
              </span>
              <span className="truncate text-white">{activeChallenge.playerNames[1]}</span>
            </div>
          </div>
        </div>
      )}

      {/* Incoming 1v1 Challenge Toast */}
      {incomingChallenge && !activeChallenge && (
        <div className="fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[92vw] max-w-sm rounded-xl bg-[#0B1220]/95 border-2 border-amber-400 p-3 shadow-2xl space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Swords className="w-4 h-4" />
              <span>Challenge Request!</span>
            </div>
            <span className="font-mono-nums text-[11px] text-slate-300">{inviteRemainingSec}s</span>
          </div>
          <p className="text-xs text-white">
            <span className="font-bold text-sky-300">{incomingChallenge.fromName}</span> challenges you to{' '}
            <span className="font-bold text-amber-300">{CHALLENGE_TYPES[incomingChallenge.type].name}</span>
            {incomingChallenge.bestOf > 1 ? ` (Best of ${incomingChallenge.bestOf})` : ''}.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRespondChallenge(incomingChallenge.id, true)}
              className="flex-1 h-8 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Accept</span>
            </button>
            <button
              type="button"
              onClick={() => onRespondChallenge(incomingChallenge.id, false)}
              className="flex-1 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Decline</span>
            </button>
          </div>
        </div>
      )}

      {/* Incoming Friend Room Invite Toast */}
      {incomingRoomInvite && (
        <div className="fixed top-20 right-3 z-30 pointer-events-auto w-72 rounded-xl bg-[#0B1220]/95 border-2 border-emerald-400 p-3 shadow-2xl space-y-2">
          <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            <span>Friend Room Invite</span>
          </div>
          <p className="text-xs text-white">
            <span className="font-bold text-amber-300">{incomingRoomInvite.fromName}</span> invited you to{' '}
            <span className="font-bold">{incomingRoomInvite.modeName}</span> ({incomingRoomInvite.roomCode}).
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAcceptRoomInvite(incomingRoomInvite.roomCode)}
              className="flex-1 h-8 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs"
            >
              Join Room
            </button>
            <button
              type="button"
              onClick={onDismissRoomInvite}
              className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Challenge Result Banner */}
      {challengeResultBanner && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-display font-bold text-sm shadow-2xl flex items-center gap-2 pointer-events-none">
          <Trophy className="w-4 h-4" />
          <span>{challengeResultBanner}</span>
        </div>
      )}

      {/* Feedback Toast */}
      {statusNote && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-lg bg-[#0B1220]/95 border border-sky-400/50 text-xs font-semibold text-sky-200 shadow-lg pointer-events-none">
          {statusNote}
        </div>
      )}

      {/* Tabbed Free Roam Hub Modal (Map | Players | Friends | Armory) */}
      {activeTab && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 pointer-events-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0B1220] border-2 border-white/20 shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden">
            {/* Header & Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'map', label: 'City Map', icon: Compass },
                    { id: 'players', label: `Nearby (${players.length})`, icon: Swords },
                    { id: 'friends', label: `Friends (${socialState?.friends.length ?? 0})`, icon: Users },
                    { id: 'armory', label: 'Armory', icon: ShoppingBag },
                  ] as Array<{ id: FreeRoamTab; label: string; icon: React.ComponentType<{ className?: string }> }>
                ).map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeTab(t.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-900 text-slate-200 hover:bg-slate-800 border border-white/10'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onChangeTab(null)}
                aria-label="Close menu"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 overflow-y-auto touch-pan-y space-y-4">
              {/* TAB 1: MAP & ACTIVITIES */}
              {activeTab === 'map' && (
                <div className="space-y-4">
                  {/* Interactive 2D Radar Map */}
                  <div className="relative w-full h-56 sm:h-64 rounded-xl bg-slate-950 border border-white/15 overflow-hidden">
                    {/* Grid lines */}
                    <div
                      className="absolute inset-0 opacity-20"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)',
                        backgroundSize: '28px 28px',
                      }}
                    />

                    {/* Safe Zones */}
                    {FREE_ROAM_SAFE_ZONES.map((z) => {
                      const tl = toMapPct(z.minX, z.minZ);
                      const br = toMapPct(z.maxX, z.maxZ);
                      const w = parseFloat(br.left) - parseFloat(tl.left);
                      const h = parseFloat(br.top) - parseFloat(tl.top);
                      return (
                        <div
                          key={z.id}
                          style={{ left: tl.left, top: tl.top, width: `${w}%`, height: `${h}%` }}
                          className="absolute bg-emerald-500/15 border border-emerald-400/40 rounded-md"
                          title={z.label}
                        />
                      );
                    })}

                    {/* PvP Zone */}
                    {FREE_ROAM_PVP_ZONES.map((z) => {
                      const tl = toMapPct(z.minX, z.minZ);
                      const br = toMapPct(z.maxX, z.maxZ);
                      const w = parseFloat(br.left) - parseFloat(tl.left);
                      const h = parseFloat(br.top) - parseFloat(tl.top);
                      return (
                        <div
                          key={z.id}
                          style={{ left: tl.left, top: tl.top, width: `${w}%`, height: `${h}%` }}
                          className="absolute bg-rose-500/18 border border-rose-400/50 rounded-md flex items-center justify-center"
                          title={z.label}
                        >
                          <span className="text-[9px] font-bold text-rose-300 uppercase tracking-wider">PvP Yard</span>
                        </div>
                      );
                    })}

                    {/* Activity Markers */}
                    {FREE_ROAM_ACTIVITIES.map((act) => {
                      const pos = toMapPct(act.x, act.z);
                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => onSetWaypoint(act.x, act.z, act.name)}
                          style={{ left: pos.left, top: pos.top }}
                          title={`${act.name} (click to pin)`}
                          className="absolute -translate-x-1/2 -translate-y-1/2 group"
                        >
                          <span
                            className="block w-2.5 h-2.5 rounded-full border border-white shadow"
                            style={{ backgroundColor: act.color }}
                          />
                          <span className="hidden sm:block absolute left-3 -top-1 px-1 rounded bg-slate-950/90 text-[9px] font-semibold text-slate-200 whitespace-nowrap pointer-events-none">
                            {act.name}
                          </span>
                        </button>
                      );
                    })}

                    {/* Other Players */}
                    {nearbyPlayers.map(({ player: p }) => {
                      const pos = toMapPct(p.x, p.z);
                      return (
                        <div
                          key={p.id}
                          style={{ left: pos.left, top: pos.top, backgroundColor: p.color }}
                          title={p.name}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white shadow"
                        />
                      );
                    })}

                    {/* Local Player Marker */}
                    {(() => {
                      const mePos = toMapPct(hud.playerX, hud.playerZ);
                      return (
                        <div
                          style={{ left: mePos.left, top: mePos.top }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white shadow-[0_0_8px_#FACC15]"
                          title="You"
                        />
                      );
                    })()}

                    <div className="absolute bottom-1.5 left-2 flex items-center gap-2 text-[10px] font-semibold bg-slate-950/85 px-2 py-0.5 rounded">
                      <span className="text-amber-300">● You</span>
                      <span className="text-emerald-300">■ Safe Zone</span>
                      <span className="text-rose-300">■ PvP Yard</span>
                    </div>
                  </div>

                  {/* Category Filter */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'shop', label: 'Shops' },
                      { id: 'arcade', label: 'Arcade' },
                      { id: 'race', label: 'Racing & Skate' },
                      { id: 'rides', label: 'Rides' },
                      { id: 'park', label: 'Park' },
                      { id: 'pvp', label: 'PvP Yard' },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActivityFilter(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          activityFilter === cat.id
                            ? 'bg-sky-400 border-white text-slate-950'
                            : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Activity Destinations */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredActivities.map((act) => {
                      const dist = Math.round(Math.hypot(act.x - hud.playerX, act.z - hud.playerZ));
                      return (
                        <div
                          key={act.id}
                          className="p-3 rounded-xl bg-slate-900/90 border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: act.color }} />
                              <span className="font-bold text-xs text-white truncate">{act.name}</span>
                              <span className="font-mono-nums text-[10px] text-slate-400">{dist}m</span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">{act.desc}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onSetWaypoint(act.x, act.z, act.name);
                                onChangeTab(null);
                              }}
                              title="Set Waypoint Beacon"
                              className="h-8 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-[11px] font-bold flex items-center gap-1"
                            >
                              <MapPin className="w-3 h-3" />
                              <span>Pin</span>
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(hud.activeChallengeId)}
                              onClick={async () => {
                                const res = await onFastTravel(act.id);
                                if (res.ok) {
                                  onChangeTab(null);
                                } else if (res.error) {
                                  showNote(res.error);
                                }
                              }}
                              className="h-8 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 text-[11px] font-bold"
                            >
                              Go
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: NEARBY PLAYERS & CHALLENGES */}
              {activeTab === 'players' && (
                <div className="space-y-3">
                  {nearbyPlayers.length === 0 ? (
                    <div className="p-6 rounded-xl bg-slate-900/70 border border-white/10 text-center text-xs text-slate-300">
                      No other players in this Chaos City room yet. Share room code{' '}
                      <span className="font-mono-nums font-bold text-amber-300">{roomCode}</span> or invite a friend!
                    </div>
                  ) : (
                    nearbyPlayers.map(({ player: p, distance }) => {
                      const isFriend = friendIds.has(p.id);
                      const isMuted = mutedIds.has(p.id);
                      const isBlocked = blockedIds.has(p.id);
                      const pickingChallenge = challengeTargetId === p.id;
                      const showingProfile = profileTargetId === p.id;

                      return (
                        <div
                          key={p.id}
                          className="p-3 rounded-xl bg-slate-900/90 border border-white/12 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: p.color }} />
                              <span className="font-bold text-sm text-white truncate">{p.name}</span>
                              <span className="font-mono-nums text-[11px] text-slate-400">{Math.round(distance)}m</span>
                              {p.activeChallengeId ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                                  In Challenge
                                </span>
                              ) : p.pvpEnabled ? (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                                  PvP Ready
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                                  Safe
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                disabled={Boolean(hud.activeChallengeId || p.activeChallengeId)}
                                onClick={() => setChallengeTargetId(pickingChallenge ? null : p.id)}
                                className="h-7 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-[11px] font-bold flex items-center gap-1"
                              >
                                <Swords className="w-3 h-3" />
                                <span>Challenge</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setProfileTargetId(showingProfile ? null : p.id)}
                                className="h-7 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
                              >
                                Stats
                              </button>

                              {!isFriend && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await onSendFriendRequest({ targetId: p.id });
                                    showNote(res.ok ? `Friend request sent to ${p.name}` : res.error || 'Failed');
                                  }}
                                  title="Add Friend"
                                  className="h-7 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 text-[11px] font-bold flex items-center gap-1"
                                >
                                  <UserPlus className="w-3 h-3" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onToggleMutePlayer(p.id, !isMuted)}
                                title={isMuted ? 'Unmute chat' : 'Mute chat'}
                                className={`h-7 px-2 rounded-lg text-[11px] font-bold flex items-center ${
                                  isMuted ? 'bg-amber-500/25 text-amber-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                }`}
                              >
                                {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onToggleBlockPlayer(p.id, !isBlocked);
                                  showNote(isBlocked ? `Unblocked ${p.name}` : `Blocked ${p.name}`);
                                }}
                                title={isBlocked ? 'Unblock player' : 'Block player'}
                                className={`h-7 px-2 rounded-lg text-[11px] font-bold flex items-center ${
                                  isBlocked ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                }`}
                              >
                                <Ban className="w-3 h-3" />
                              </button>

                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await onReportPlayer(p.id, 'Unsportsmanlike behavior');
                                  showNote(res.ok ? `Report logged for ${p.name}` : res.error || 'Cooldown active');
                                }}
                                title="Report player"
                                className="h-7 px-2 rounded-lg bg-slate-800 hover:bg-rose-500/30 text-rose-300 text-[11px] font-bold flex items-center"
                              >
                                <Flag className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {showingProfile && p.profileStats && (
                            <div className="p-2.5 rounded-lg bg-slate-950 border border-white/10 grid grid-cols-4 gap-2 text-center text-[11px]">
                              <div>
                                <div className="text-slate-400">KOs</div>
                                <div className="font-mono-nums font-bold text-white">{p.profileStats.kills}</div>
                              </div>
                              <div>
                                <div className="text-slate-400">Deaths</div>
                                <div className="font-mono-nums font-bold text-white">{p.profileStats.deaths}</div>
                              </div>
                              <div>
                                <div className="text-slate-400">Duels Won</div>
                                <div className="font-mono-nums font-bold text-amber-300">{p.profileStats.challengeWins}</div>
                              </div>
                              <div>
                                <div className="text-slate-400">Races Won</div>
                                <div className="font-mono-nums font-bold text-sky-300">{p.profileStats.racesWon}</div>
                              </div>
                            </div>
                          )}

                          {pickingChallenge && (
                            <div className="p-2.5 rounded-lg bg-slate-950 border border-amber-400/40 space-y-2">
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                {CHALLENGE_LIST.map((ct) => (
                                  <button
                                    key={ct}
                                    type="button"
                                    onClick={() => setChallengeType(ct)}
                                    className={`p-2 rounded-lg border text-left text-[11px] font-bold ${
                                      challengeType === ct
                                        ? 'bg-amber-400 border-white text-slate-950'
                                        : 'bg-slate-900 border-white/10 text-slate-200 hover:bg-slate-800'
                                    }`}
                                  >
                                    {CHALLENGE_TYPES[ct].name}
                                  </button>
                                ))}
                              </div>

                              <p className="text-[11px] text-slate-300">{CHALLENGE_TYPES[challengeType].shortDesc}</p>

                              <div className="flex flex-wrap items-center justify-between gap-2">
                                {CHALLENGE_TYPES[challengeType].supportsBestOf ? (
                                  <div className="flex items-center gap-1">
                                    {([1, 3, 5] as ChallengeBestOf[]).map((bo) => (
                                      <button
                                        key={bo}
                                        type="button"
                                        onClick={() => setChallengeBestOf(bo)}
                                        className={`px-2 py-1 rounded text-[11px] font-bold border ${
                                          challengeBestOf === bo
                                            ? 'bg-sky-400 border-white text-slate-950'
                                            : 'bg-slate-900 border-white/15 text-slate-300'
                                        }`}
                                      >
                                        Best of {bo}
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-sky-300 font-semibold">Single Sprint Race</span>
                                )}

                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await onSendChallenge(p.id, challengeType, challengeBestOf);
                                    if (res.ok) {
                                      showNote(`Challenge sent to ${p.name}!`);
                                      setChallengeTargetId(null);
                                    } else {
                                      showNote(res.error || 'Failed to send challenge');
                                    }
                                  }}
                                  className="h-8 px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-1"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Send Invite</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 3: FRIENDS, PROFILE & INVITES */}
              {activeTab === 'friends' && (
                <div className="space-y-4">
                  {/* Local Profile Card */}
                  <div className="p-3 rounded-xl bg-slate-900/90 border border-white/12 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] text-slate-400 font-semibold">Your Friend Code</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono-nums text-lg font-bold text-amber-300 tracking-wider">
                          {socialState?.friendCode || '------'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (socialState?.friendCode) {
                              navigator.clipboard?.writeText(socialState.friendCode).catch(() => {});
                              setCopiedCode(true);
                              setTimeout(() => setCopiedCode(false), 1600);
                            }
                          }}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-white flex items-center gap-1"
                        >
                          {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    {socialState && (
                      <div className="flex items-center gap-4 text-center text-[11px]">
                        <div>
                          <div className="text-slate-400">KOs</div>
                          <div className="font-mono-nums font-bold text-white">{socialState.myStats.kills}</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Duels</div>
                          <div className="font-mono-nums font-bold text-amber-300">{socialState.myStats.challengeWins}W</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Races</div>
                          <div className="font-mono-nums font-bold text-sky-300">{socialState.myStats.racesWon}W</div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Add Friend by Code */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const code = friendCodeInput.trim().toUpperCase();
                      if (!code) return;
                      const res = await onSendFriendRequest({ friendCode: code });
                      if (res.ok) {
                        setFriendCodeInput('');
                        showNote('Friend request sent!');
                      } else {
                        showNote(res.error || 'Code not found');
                      }
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      maxLength={8}
                      value={friendCodeInput}
                      onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="Enter Friend Code..."
                      className="flex-1 h-9 px-3 rounded-xl bg-slate-900 border border-white/15 text-xs font-mono-nums uppercase text-white focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="submit"
                      className="h-9 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Friend</span>
                    </button>
                  </form>

                  {/* Incoming Requests */}
                  {(socialState?.incomingRequests.length ?? 0) > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-amber-300">Incoming Friend Requests</div>
                      {socialState!.incomingRequests.map((req) => (
                        <div
                          key={req.fromId}
                          className="p-2.5 rounded-xl bg-slate-900 border border-amber-400/35 flex items-center justify-between gap-2"
                        >
                          <div className="text-xs">
                            <span className="font-bold text-white">{req.fromName}</span>
                            <span className="ml-2 font-mono-nums text-[10px] text-slate-400">{req.fromCode}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onRespondFriendRequest(req.fromId, true)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 font-bold text-[11px]"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => onRespondFriendRequest(req.fromId, false)}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold text-[11px]"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Friends List */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-300">Friends List</div>
                    {(socialState?.friends.length ?? 0) === 0 ? (
                      <div className="p-4 rounded-xl bg-slate-900/70 border border-white/10 text-center text-xs text-slate-400">
                        No friends added yet. Add someone from Nearby Players or via Friend Code!
                      </div>
                    ) : (
                      socialState!.friends.map((f) => (
                        <div
                          key={f.id}
                          className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full ${f.online ? 'bg-emerald-400' : 'bg-slate-600'}`}
                              />
                              <span className="font-bold text-xs text-white truncate">{f.name}</span>
                              {f.roomCode && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 font-mono-nums text-[10px] text-sky-300">
                                  {f.roomCode === roomCode ? 'In Room' : `Room ${f.roomCode}`}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono-nums mt-0.5">
                              {f.stats.kills} KO · {f.stats.challengeWins} Duels Won
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {f.online && f.roomCode !== roomCode && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await onInviteFriend(f.id);
                                  showNote(res.ok ? `Invited ${f.name}!` : res.error || 'Unavailable');
                                }}
                                className="h-7 px-2.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-[11px]"
                              >
                                Invite
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onRemoveFriend(f.id)}
                              className="h-7 px-2 rounded-lg bg-slate-800 hover:bg-rose-500/30 text-slate-300 text-[11px] font-semibold"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Blocked Users */}
                  {(socialState?.blockedIds.length ?? 0) > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-bold text-rose-300 flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Blocked Players ({socialState!.blockedIds.length})</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {socialState!.blockedIds.map((bid) => (
                          <button
                            key={bid}
                            type="button"
                            onClick={() => onToggleBlockPlayer(bid, false)}
                            className="px-2 py-1 rounded-lg bg-slate-900 border border-rose-400/30 text-[11px] text-slate-200 hover:bg-slate-800"
                          >
                            Unblock {bid.slice(0, 8)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: WEAPON ARMORY */}
              {activeTab === 'armory' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      Unlock &amp; equip permanent Free Roam weapons with your Chaos Coins.
                    </span>
                    <span className="font-mono-nums font-bold text-amber-300">{hud.coins} Coins</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {FREE_ROAM_WEAPON_CATALOG.map((item) => {
                      const spec = WEAPONS[item.weapon];
                      const owned = hud.unlockedWeapons.includes(item.weapon);
                      const equipped = hud.weapon === item.weapon;
                      const canAfford = hud.coins >= item.price;

                      return (
                        <div
                          key={item.weapon}
                          className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                            equipped
                              ? 'bg-slate-900 border-amber-400'
                              : 'bg-slate-900/90 border-white/12'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-sm" style={{ color: spec.color }}>
                                {spec.name}
                              </span>
                              {equipped ? (
                                <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold flex items-center gap-1">
                                  <UserCheck className="w-3 h-3" />
                                  Equipped
                                </span>
                              ) : owned ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                  Owned
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-slate-800 font-mono-nums text-amber-300 text-[10px] font-bold">
                                  {item.price} Coins
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-300 mt-1">{item.tagline}</p>
                          </div>

                          <button
                            type="button"
                            disabled={Boolean(hud.activeChallengeId) || (!owned && !canAfford) || equipped}
                            onClick={async () => {
                              const res = await onBuyOrEquipWeapon(item.weapon);
                              if (res.ok) {
                                showNote(owned ? `Equipped ${spec.name}` : `Unlocked ${spec.name}!`);
                              } else if (res.error) {
                                showNote(res.error);
                              }
                            }}
                            className={`h-8 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                              equipped
                                ? 'bg-slate-800 text-slate-400 cursor-default'
                                : owned
                                  ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                                  : canAfford
                                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Crosshair className="w-3.5 h-3.5" />
                            <span>
                              {equipped ? 'Active Weapon' : owned ? 'Equip' : `Buy · ${item.price} Coins`}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
