import React, { useState } from 'react';
import {
  Play,
  Plus,
  Users,
  HelpCircle,
  Settings,
  Target,
  Copy,
  Check,
  Crown,
  ArrowLeft,
  Trophy,
  Volume2,
  VolumeX,
  Compass,
} from 'lucide-react';
import {
  GAME_MODES,
  GameMode,
  GraphicsQuality,
  KART_COLOR_PRESETS,
  MAX_PLAYERS_PER_ROOM,
  RoomStatePayload,
  TimeOfDayMode,
  WEAPONS,
  WEAPON_ORDER,
} from '../shared/gameConfig';
import { ControlLayoutMode, HudPreferences } from '../shared/hudPreferences';

function formatRaceMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || ms <= 0) return '--:--.--';
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${min}:${sec.toString().padStart(2, '0')}.${cs.toString().padStart(2, '0')}`;
}

export type TouchModeSetting = 'auto' | 'on' | 'off';

interface MainMenuProps {
  playerName: string;
  joinCodeInput: string;
  errorMsg: string;
  connecting: boolean;
  onChangeName: (name: string) => void;
  onChangeJoinCode: (code: string) => void;
  onPlayFreeRoam: () => void;
  onPlayOnline: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onStartPractice: () => void;
  onStartExplore: () => void;
  onOpenHowTo: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  playerName,
  joinCodeInput,
  errorMsg,
  connecting,
  onChangeName,
  onChangeJoinCode,
  onPlayFreeRoam,
  onPlayOnline,
  onCreateRoom,
  onJoinRoom,
  onStartPractice,
  onStartExplore,
  onOpenHowTo,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between gap-2 overflow-y-auto touch-pan-y pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-5 lg:p-8 pointer-events-none">
      {/* Top Utility Actions */}
      <div className="flex items-center justify-end gap-2 shrink-0 pointer-events-auto">
        <button
          type="button"
          onClick={onOpenHowTo}
          className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl bg-slate-950/85 border border-white/20 text-xs sm:text-sm font-semibold text-white hover:bg-slate-900 flex items-center gap-1.5 sm:gap-2 shadow-lg"
        >
          <HelpCircle className="w-4 h-4 text-sky-400" />
          <span>How to Play</span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl bg-slate-950/85 border border-white/20 text-xs sm:text-sm font-semibold text-white hover:bg-slate-900 flex items-center gap-1.5 sm:gap-2 shadow-lg"
        >
          <Settings className="w-4 h-4 text-amber-400" />
          <span>Settings</span>
        </button>
      </div>

      {/* Main Title & Action Card (side-by-side on mobile landscape / compact screens, stacked on portrait & desktop) */}
      <div className="my-auto w-full flex flex-col sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-start gap-3 sm:gap-4 pointer-events-none">
        {/* Bespoke Inline SVG Title Lockup */}
        <div className="flex flex-col items-start shrink-0 pointer-events-auto">
          <svg
            viewBox="0 0 420 94"
            className="w-52 sm:w-64 lg:w-96 h-auto drop-shadow-[0_6px_14px_rgba(15,23,42,0.7)]"
            aria-label="CHAOS ARENA"
          >
            <defs>
              <linearGradient id="chaosGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FACC15" />
                <stop offset="55%" stopColor="#FB923C" />
                <stop offset="100%" stopColor="#F43F5E" />
              </linearGradient>
            </defs>
            <rect x="4" y="6" width="412" height="82" rx="18" fill="#0F172A" fillOpacity="0.88" stroke="#FACC15" strokeWidth="4" />
            <text
              x="210"
              y="62"
              textAnchor="middle"
              fill="url(#chaosGrad)"
              fontFamily="Fredoka, Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="44"
              letterSpacing="2"
            >
              CHAOS ARENA
            </text>
          </svg>
          <p className="mt-1 text-xs sm:text-sm font-semibold text-slate-900 bg-amber-300/95 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-lg w-fit shadow">
            8-Player Low-Poly Party FPS · Chaos City
          </p>
        </div>

        <div className="w-full max-w-md sm:max-w-[360px] lg:max-w-md rounded-2xl bg-slate-950/90 border-2 border-white/20 p-3.5 sm:p-4 lg:p-5 shadow-2xl space-y-2.5 lg:space-y-3.5 pointer-events-auto">
          <div>
            <label htmlFor="player-name" className="block text-[11px] sm:text-xs font-bold text-slate-300 mb-1">
              Nickname
            </label>
            <input
              id="player-name"
              type="text"
              maxLength={16}
              value={playerName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="Enter your name..."
              className="w-full h-9 sm:h-10 lg:h-11 px-3 rounded-xl bg-slate-900 border border-white/20 text-white text-sm font-semibold focus:outline-none focus:border-amber-400"
            />
          </div>

          {errorMsg && (
            <div className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/50 text-xs font-semibold text-rose-200">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={connecting}
            onClick={onPlayFreeRoam}
            className="w-full h-10 sm:h-11 lg:h-12 rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-[0.99] text-slate-950 font-display font-bold text-base lg:text-lg flex items-center justify-center gap-2 shadow-lg transition-colors"
          >
            <Compass className="w-4 h-4 lg:w-5 lg:h-5" />
            <span>{connecting ? 'Connecting...' : 'Play Free Roam (Chaos City)'}</span>
          </button>

          <button
            type="button"
            disabled={connecting}
            onClick={onPlayOnline}
            className="w-full h-9 sm:h-10 lg:h-11 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 font-display font-bold text-sm lg:text-base flex items-center justify-center gap-2 shadow-md transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{connecting ? 'Connecting...' : 'Quick Match (Arena)'}</span>
          </button>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={connecting}
              onClick={onCreateRoom}
              className="h-9 sm:h-10 lg:h-11 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Create</span>
            </button>

            <button
              type="button"
              onClick={onStartPractice}
              className="h-9 sm:h-10 lg:h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1"
            >
              <Target className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Range</span>
            </button>

            <button
              type="button"
              onClick={onStartExplore}
              className="h-9 sm:h-10 lg:h-11 rounded-xl bg-violet-400 hover:bg-violet-300 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1"
            >
              <span>Explore City</span>
            </button>
          </div>

          <div className="pt-1 border-t border-white/10 flex items-center gap-2">
            <input
              type="text"
              maxLength={5}
              value={joinCodeInput}
              onChange={(e) => onChangeJoinCode(e.target.value.toUpperCase())}
              placeholder="Room Code"
              className="flex-1 min-w-0 h-9 sm:h-10 lg:h-11 px-3 rounded-xl bg-slate-900 border border-white/20 text-white font-mono-nums uppercase font-bold text-xs sm:text-sm focus:outline-none focus:border-sky-400"
            />
            <button
              type="button"
              disabled={connecting || joinCodeInput.trim().length < 4}
              onClick={onJoinRoom}
              className="h-9 sm:h-10 lg:h-11 px-3 sm:px-4 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-45 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shrink-0"
            >
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Join Room</span>
            </button>
          </div>
        </div>
      </div>

      {/* Flat Control Hint Line (hidden on short mobile landscape so it never crowds buttons) */}
      <div className="hidden lg:block text-xs font-semibold text-white bg-slate-950/80 border border-white/15 px-3.5 py-1.5 rounded-lg w-fit shrink-0">
        WASD Move · Mouse Aim · Click Shoot · Space Jump · R Reload · 1-7 Weapons · M Map · T Chat
      </div>
    </div>
  );
};

interface LobbyScreenProps {
  room: RoomStatePayload;
  localPlayerId: string;
  onToggleReady: () => void;
  onStartGame: () => void;
  onChangeMode: (mode: GameMode) => void;
  onChangeLaps: (laps: number) => void;
  onChangeKartColor: (colorId: string) => void;
  onToggleAllWeapons: () => void;
  onSwitchTeam: () => void;
  onLeaveRoom: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  localPlayerId,
  onToggleReady,
  onStartGame,
  onChangeMode,
  onChangeLaps,
  onChangeKartColor,
  onToggleAllWeapons,
  onSwitchTeam,
  onLeaveRoom,
}) => {
  const [copied, setCopied] = useState(false);
  const isHost = room.hostId === localPlayerId;
  const localPlayer = room.players.find((p) => p.id === localPlayerId);
  const selectedKartColor = localPlayer?.kartColorId || KART_COLOR_PRESETS[0].id;
  const currentLaps = room.settings.lapCount || 3;

  const copyInvite = () => {
    const url = `${window.location.origin}?room=${room.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-20 flex justify-center p-3 sm:p-6 bg-slate-950/65 overflow-y-auto touch-pan-y">
      <div className="my-auto w-full max-w-3xl rounded-2xl bg-slate-900 border-2 border-white/20 p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="h-10 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Leave</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs text-slate-400 font-semibold">Room Code</div>
              <div className="font-mono-nums text-2xl font-bold text-amber-300 tracking-wider">{room.code}</div>
            </div>
            <button
              type="button"
              onClick={copyInvite}
              className="h-10 px-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied Link' : 'Copy Invite'}</span>
            </button>
          </div>
        </div>

        {/* Mode & Rules */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Game Mode</h3>
              {!isHost && <span className="text-xs text-slate-400">Host picks mode</span>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(GAME_MODES) as GameMode[]).map((m) => {
                const active = room.settings.mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onChangeMode(m)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-amber-400 border-white text-slate-950'
                        : 'bg-slate-900 border-white/10 text-white hover:bg-slate-800 disabled:opacity-70'
                    }`}
                  >
                    <div className="font-bold text-xs flex items-center justify-between gap-1">
                      <span>{GAME_MODES[m].name}</span>
                      {m === 'race' && (
                        <span className={`text-[10px] font-mono-nums ${active ? 'text-slate-900' : 'text-amber-300'}`}>
                          2.25 km
                        </span>
                      )}
                      {m === 'freeroam' && (
                        <span className={`text-[10px] font-mono-nums ${active ? 'text-slate-900' : 'text-emerald-300'}`}>
                          Open
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-300">{GAME_MODES[room.settings.mode].shortDesc}</p>

            {room.settings.mode === 'race' && (
              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">Race Distance</span>
                  <div className="flex items-center gap-1.5">
                    {[3, 4, 5].map((laps) => (
                      <button
                        key={laps}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onChangeLaps(laps)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                          currentLaps === laps
                            ? 'bg-amber-400 border-white text-slate-950'
                            : 'bg-slate-900 border-white/15 text-slate-200 hover:bg-slate-800 disabled:opacity-70'
                        }`}
                      >
                        {laps} Laps
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-200 mb-1.5">Your Kart Paint</div>
                  <div className="grid grid-cols-8 gap-1.5">
                    {KART_COLOR_PRESETS.map((preset) => {
                      const picked = selectedKartColor === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.name}
                          aria-label={preset.name}
                          onClick={() => onChangeKartColor(preset.id)}
                          className={`h-7 rounded-lg border-2 transition-transform ${
                            picked ? 'border-white scale-105 ring-2 ring-amber-400/70' : 'border-white/20 opacity-85 hover:opacity-100'
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${preset.body} 65%, ${preset.accent} 65%)`,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {room.settings.mode !== 'slipper' && room.settings.mode !== 'race' && room.settings.mode !== 'freeroam' && (
              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">Unlock All 4 Weapons at Start</span>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={onToggleAllWeapons}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    room.settings.allWeaponsUnlocked
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {room.settings.allWeaponsUnlocked ? 'On' : 'Off (Crate/Kill Unlock)'}
                </button>
              </div>
            )}
          </div>

          {/* Player Roster */}
          <div className="rounded-xl bg-slate-950/75 border border-white/10 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="font-display text-base font-bold text-white">
                  Players ({room.players.length}/{MAX_PLAYERS_PER_ROOM})
                </h3>
                {room.settings.mode === 'team' && (
                  <button
                    type="button"
                    onClick={onSwitchTeam}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-sky-300"
                  >
                    Switch Team
                  </button>
                )}
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {room.players.map((p, idx) => {
                  const kartPreset = KART_COLOR_PRESETS.find((c) => c.id === p.kartColorId) ?? KART_COLOR_PRESETS[idx % KART_COLOR_PRESETS.length];
                  return (
                    <div
                      key={p.id}
                      className="px-3 py-2 rounded-lg bg-slate-900 border border-white/10 flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {room.settings.mode === 'race' && (
                          <span className="font-mono-nums text-[11px] font-bold text-amber-300 w-5 shrink-0">
                            P{idx + 1}
                          </span>
                        )}
                        <span
                          className="w-3.5 h-3.5 rounded-sm shrink-0"
                          style={{
                            backgroundColor:
                              room.settings.mode === 'race'
                                ? kartPreset.body
                                : room.settings.mode === 'team'
                                  ? p.team === 0
                                    ? '#FB7185'
                                    : '#38BDF8'
                                  : p.color,
                          }}
                        />
                        <span className="font-semibold text-white truncate">{p.name}</span>
                        {p.id === room.hostId && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        {room.settings.mode === 'team' && (
                          <span className={`text-xs font-bold ${p.team === 0 ? 'text-rose-400' : 'text-sky-400'}`}>
                            {p.team === 0 ? 'Coral' : 'Sky'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold shrink-0">
                        {!p.connected ? (
                          <span className="text-rose-400">Offline</span>
                        ) : p.ready ? (
                          <span className="text-emerald-400">Ready</span>
                        ) : (
                          <span className="text-slate-400">Waiting</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 mt-3 border-t border-white/10 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onToggleReady}
                className={`flex-1 h-11 rounded-xl font-bold text-sm transition-colors ${
                  localPlayer?.ready
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border border-white/20'
                }`}
              >
                {localPlayer?.ready ? 'Ready!' : 'Mark Ready'}
              </button>

              {isHost && (
                <button
                  type="button"
                  onClick={onStartGame}
                  className="flex-1 h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-base shadow-lg"
                >
                  Start Match
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ResultsScreenProps {
  room: RoomStatePayload;
  localPlayerId: string;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
  onLeaveRoom: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  room,
  localPlayerId,
  onPlayAgain,
  onReturnLobby,
  onLeaveRoom,
}) => {
  const isHost = room.hostId === localPlayerId;
  const isRace = room.settings.mode === 'race' && Boolean(room.race?.standings.length);
  const raceStandings = isRace ? [...(room.race?.standings ?? [])].sort((a, b) => a.rank - b.rank) : [];
  const sorted = [...room.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const winner = room.players.find((p) => p.id === room.winnerId) || sorted[0];
  const raceWinner = raceStandings[0];

  return (
    <div className="fixed inset-0 z-20 flex justify-center p-3 sm:p-4 bg-slate-950/75 overflow-y-auto touch-pan-y">
      <div className="my-auto w-full max-w-xl rounded-2xl bg-slate-900 border-2 border-amber-400/50 p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5">
        <div className="text-center">
          <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-2" />
          <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
            {isRace ? 'Grand Prix Complete' : 'Match Complete'}
          </div>
          <h2 className="font-display text-3xl font-bold text-white mt-1">
            {isRace
              ? `${raceWinner?.name ?? winner?.name ?? 'Champion'} Wins P1!`
              : room.settings.mode === 'team'
                ? `${room.winnerTeam === 0 ? 'Coral Squad' : 'Sky Squad'} Wins!`
                : `${winner?.name ?? 'Champion'} Wins!`}
          </h2>
        </div>

        <div className="rounded-xl bg-slate-950/80 border border-white/10 divide-y divide-white/10 max-h-60 overflow-y-auto">
          {isRace
            ? raceStandings.map((s) => {
                const preset = KART_COLOR_PRESETS.find((c) => c.id === s.kartColorId);
                const lapsDone = s.finished ? room.race?.totalLaps ?? 3 : Math.max(0, s.lap - 1);
                return (
                  <div key={s.playerId} className="px-4 py-2.5 flex items-center justify-between text-sm gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono-nums font-bold w-6 shrink-0 ${
                          s.rank === 1
                            ? 'text-amber-400'
                            : s.rank === 2
                              ? 'text-slate-200'
                              : s.rank === 3
                                ? 'text-orange-400'
                                : 'text-slate-400'
                        }`}
                      >
                        #{s.rank}
                      </span>
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: preset?.body || s.color }}
                      />
                      <span
                        className={`font-bold truncate ${s.playerId === localPlayerId ? 'text-amber-300' : 'text-white'}`}
                      >
                        {s.name}
                      </span>
                    </div>
                    <div className="font-mono-nums text-xs flex items-center gap-3 shrink-0">
                      <span className="text-slate-400">
                        {lapsDone}/{room.race?.totalLaps ?? 3}L
                      </span>
                      <span className="text-sky-300 hidden sm:inline">Best {formatRaceMs(s.bestLapMs)}</span>
                      <span className={s.finished ? 'text-emerald-400 font-bold' : 'text-rose-400 font-semibold'}>
                        {s.finished ? formatRaceMs(s.finishTimeMs) : 'DNF'}
                      </span>
                    </div>
                  </div>
                );
              })
            : sorted.map((p, i) => (
                <div key={p.id} className="px-4 py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-mono-nums font-bold text-amber-400 w-5">#{i + 1}</span>
                    <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: p.color }} />
                    <span className={`font-bold ${p.id === localPlayerId ? 'text-amber-300' : 'text-white'}`}>{p.name}</span>
                  </div>
                  <div className="font-mono-nums text-xs flex items-center gap-4">
                    <span className="text-emerald-400 font-bold">{p.kills} KO</span>
                    <span className="text-rose-400">{p.deaths} Deaths</span>
                  </div>
                </div>
              ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isHost ? (
            <>
              <button
                type="button"
                onClick={onPlayAgain}
                className="flex-1 h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-base"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onReturnLobby}
                className="flex-1 h-11 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm"
              >
                Return to Lobby
              </button>
            </>
          ) : (
            <div className="flex-1 text-center text-sm font-semibold text-slate-300">
              Waiting for host to start next round...
            </div>
          )}
          <button
            type="button"
            onClick={onLeaveRoom}
            className="h-11 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border-2 border-white/20 p-4 sm:p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto touch-pan-y">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white">How to Play CHAOS ARENA</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white"
          >
            Close
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-4 space-y-2">
            <h3 className="font-bold text-amber-300">Desktop Controls</h3>
            <ul className="space-y-1 text-slate-200 text-xs">
              <li>WASD · Move around Chaos City</li>
              <li>Mouse · Look & Aim (click arena to lock cursor)</li>
              <li>Left Click · Fire / Slap</li>
              <li>Space · Jump (or Handbrake/Drift in Go-Kart)</li>
              <li>Shift · Sprint (or Nitro Boost in Go-Kart)</li>
              <li>E · Enter/Exit Go-Kart, Rides, Arcade & Shop</li>
              <li>C · Sit/Stand in Sky Wheel · V · 1st/3rd Ride Camera</li>
              <li>R · Reload / Next Sky Wheel Cabin · 1-4 · Weapons</li>
            </ul>
          </div>

          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-4 space-y-2">
            <h3 className="font-bold text-sky-300">Mobile & Go-Kart Controls</h3>
            <ul className="space-y-1 text-slate-200 text-xs">
              <li>Left Joystick · Move & strafe</li>
              <li>Right Screen Drag · Smooth camera aim</li>
              <li>Fire / Jump / Reload / Sprint · Right thumb cluster</li>
              <li>Go-Kart Mode · Left Steer ◀/▶ + Right Gas, Brake, Drift & Nitro</li>
              <li>Walk East through the Paddock Gate to drive 2.25km Circuit!</li>
            </ul>
          </div>
        </div>

        <div className="rounded-xl bg-slate-950/80 border border-white/10 p-4 space-y-2">
          <h3 className="font-bold text-emerald-300">Funny Weapons & Chaos City</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-200">
            {WEAPON_ORDER.map((id) => (
              <div key={id} className="p-2 rounded-lg bg-slate-900 border border-white/10">
                <div className="font-bold" style={{ color: WEAPONS[id].color }}>
                  {WEAPONS[id].slot}. {WEAPONS[id].name}
                </div>
                <div className="text-slate-300 mt-0.5">{WEAPONS[id].description}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-300 pt-1">
            Grab glowing Weapon Crates on rooftops/tunnels or score eliminations to unlock the Party Rocket & Plunger Cannon! Watch out for Banana Peels, Bumper Totems, and the Water Geyser!
          </p>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  open: boolean;
  quality: GraphicsQuality;
  timeOfDay: TimeOfDayMode;
  sensitivity: number;
  muted: boolean;
  musicEnabled: boolean;
  touchMode: TouchModeSetting;
  hudPrefs: HudPreferences;
  onChangeQuality: (q: GraphicsQuality) => void;
  onChangeTimeOfDay: (t: TimeOfDayMode) => void;
  onChangeSensitivity: (s: number) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeTouchMode: (t: TouchModeSetting) => void;
  onUpdateHudPrefs: (patch: Partial<HudPreferences>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  quality,
  timeOfDay,
  sensitivity,
  muted,
  musicEnabled,
  touchMode,
  hudPrefs,
  onChangeQuality,
  onChangeTimeOfDay,
  onChangeSensitivity,
  onToggleMute,
  onToggleMusic,
  onChangeTouchMode,
  onUpdateHudPrefs,
  onClose,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border-2 border-white/20 p-4 sm:p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto touch-pan-y">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white"
          >
            Done
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">Graphics Quality</div>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeQuality(q)}
                  className={`h-10 rounded-xl font-bold capitalize border ${
                    quality === q
                      ? 'bg-amber-400 border-white text-slate-950'
                      : 'bg-slate-950 border-white/15 text-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">Time of Day &amp; Sky</div>
            <div className="grid grid-cols-3 gap-2">
              {(['day', 'sunset', 'night'] as TimeOfDayMode[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChangeTimeOfDay(t)}
                  className={`h-10 rounded-xl font-bold capitalize border ${
                    timeOfDay === t
                      ? 'bg-violet-400 border-white text-slate-950'
                      : 'bg-slate-950 border-white/15 text-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-1">
              <span>Aim Sensitivity</span>
              <span className="font-mono-nums text-white">{sensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.4"
              max="2.4"
              step="0.1"
              value={sensitivity}
              onChange={(e) => onChangeSensitivity(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Sound Effects & Audio</span>
            <button
              type="button"
              onClick={onToggleMute}
              className={`h-9 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 ${
                muted ? 'bg-rose-500/20 border border-rose-400 text-rose-300' : 'bg-emerald-500 text-slate-950'
              }`}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{muted ? 'Muted' : 'Enabled'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Background Music</span>
            <button
              type="button"
              onClick={onToggleMusic}
              className={`h-9 px-3 rounded-xl font-bold text-xs ${
                musicEnabled ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {musicEnabled ? 'Music On' : 'Music Off'}
            </button>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">Touch Controls</div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'on', 'off'] as TouchModeSetting[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChangeTouchMode(t)}
                  className={`h-9 rounded-xl font-bold capitalize text-xs border ${
                    touchMode === t
                      ? 'bg-sky-400 border-white text-slate-950'
                      : 'bg-slate-950 border-white/15 text-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Gameplay HUD</span>
            <button
              type="button"
              onClick={() => onUpdateHudPrefs({ hudVisible: !hudPrefs.hudVisible })}
              className={`h-9 px-3 rounded-xl font-bold text-xs ${
                hudPrefs.hudVisible ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {hudPrefs.hudVisible ? 'Visible' : 'Hidden'}
            </button>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">Mobile Control Layout</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'arc', label: 'Arc' },
                  { id: 'compact', label: 'Compact' },
                  { id: 'lefty', label: 'Left-Hand' },
                ] as Array<{ id: ControlLayoutMode; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onUpdateHudPrefs({ controlLayout: item.id })}
                  className={`h-9 rounded-xl font-bold text-xs border ${
                    hudPrefs.controlLayout === item.id
                      ? 'bg-amber-400 border-white text-slate-950'
                      : 'bg-slate-950 border-white/15 text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
