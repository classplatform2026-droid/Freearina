import React from 'react';
import {
  Coins,
  Crosshair,
  Eye,
  EyeOff,
  Flag,
  Heart,
  LogOut,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FREEROAM_WEAPON_ORDER,
  GAME_MODES,
  GameMode,
  KART_COLOR_PRESETS,
  KillFeedItem,
  MatchPhase,
  PlayerSnapshot,
  TimeOfDayMode,
  WEAPON_ORDER,
  WEAPONS,
  WeaponId,
  isMeleeWeapon,
} from '../shared/gameConfig';
import { LocalHudSnapshot } from '../game/ChaosEngine';
import { HudPreferences } from '../shared/hudPreferences';

interface GameHUDProps {
  mode: 'multiplayer' | 'practice' | 'explore';
  phase: MatchPhase;
  gameMode: GameMode;
  roomCode?: string;
  timeRemaining: number;
  countdownRemaining: number;
  teamScores: [number, number];
  players: PlayerSnapshot[];
  localPlayerId: string;
  hud: LocalHudSnapshot;
  killFeed: KillFeedItem[];
  hitFlash: boolean;
  damageFlash: boolean;
  muted: boolean;
  scoreboardOpen: boolean;
  isTouchLayout: boolean;
  hudPrefs: HudPreferences;
  onToggleMute: () => void;
  onToggleScoreboard: () => void;
  onToggleHudVisible: () => void;
  onOpenHudCustomizer: () => void;
  onSwitchWeapon: (w: WeaponId) => void;
  onLeaveMatch: () => void;
  onRequestAim: () => void;
  onToggleRideCamera?: () => void;
  onLaunchRide?: () => void;
  onExitKart?: () => void;
  onFerrisSitStand?: () => void;
  onFerrisExit?: () => void;
  onFerrisNextCabin?: () => void;
  timeOfDay?: TimeOfDayMode;
  onCycleTimeOfDay?: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function formatRaceTime(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || ms < 0) return '--:--.--';
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${min}:${sec.toString().padStart(2, '0')}.${cs.toString().padStart(2, '0')}`;
}

function getShortModeLabel(mode: 'multiplayer' | 'practice' | 'explore', gameMode: GameMode): string {
  if (mode === 'explore') return 'Explore';
  if (mode === 'practice') return 'Range';
  if (gameMode === 'ffa') return 'FFA';
  if (gameMode === 'team') return 'Team';
  if (gameMode === 'knockout') return 'KO';
  if (gameMode === 'race') return 'Grand Prix';
  if (gameMode === 'freeroam') return 'Free Roam';
  return GAME_MODES[gameMode].name;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  mode,
  phase,
  gameMode,
  roomCode,
  timeRemaining,
  countdownRemaining,
  teamScores,
  players,
  localPlayerId,
  hud,
  killFeed,
  hitFlash,
  damageFlash,
  muted,
  scoreboardOpen,
  isTouchLayout,
  hudPrefs,
  onToggleMute,
  onToggleScoreboard,
  onToggleHudVisible,
  onOpenHudCustomizer,
  onSwitchWeapon,
  onLeaveMatch,
  onRequestAim,
  onToggleRideCamera,
  onLaunchRide,
  onExitKart,
  onFerrisSitStand,
  onFerrisExit,
  onFerrisNextCabin,
  timeOfDay = 'day',
  onCycleTimeOfDay,
}) => {
  const localPlayer = players.find((p) => p.id === localPlayerId);
  const spec = WEAPONS[hud.weapon];
  const sortedPlayers = [...players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const healthPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const hudVisible = hudPrefs.hudVisible;
  const surfaceStyle = { opacity: hudPrefs.hudOpacity };
  const isRace = gameMode === 'race' || hud.isRaceMode;
  const raceStandings = hud.raceStandings ?? [];
  const boostPct = Math.max(0, Math.min(100, hud.kartBoostFuel ?? 0));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Damage Vignette Flash */}
      {damageFlash && (
        <div
          className="absolute inset-0 pointer-events-none border-[12px] border-rose-500/70"
          style={{ boxShadow: 'inset 0 0 70px rgba(244, 63, 94, 0.55)' }}
        />
      )}

      {/* Minimal Restore Button when HUD is Hidden */}
      {!hudVisible && (
        <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] left-[max(0.5rem,env(safe-area-inset-left))] flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={onToggleHudVisible}
            title="Show HUD"
            aria-label="Show HUD"
            className="w-9 h-9 rounded-lg bg-slate-950/60 backdrop-blur-sm border border-white/15 text-white/85 hover:text-white hover:bg-slate-900/80 flex items-center justify-center"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Compact Top HUD (Left Actions + Health, Center Mode/Timer/Code, Right Coins/KD/Weapon+Ammo) */}
      {hudVisible && (
        <div
          style={surfaceStyle}
          className="absolute top-[max(0.45rem,env(safe-area-inset-top))] left-[max(0.5rem,env(safe-area-inset-left))] right-[max(0.5rem,env(safe-area-inset-right))] sm:top-3 sm:left-3 sm:right-3 flex items-start justify-between gap-2"
        >
          {/* TOP-LEFT: Icon Actions + Upper-Left Health + Compact Kill Feed */}
          <div className="flex flex-col items-start gap-1.5 shrink-0 min-w-0">
            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                type="button"
                onClick={onLeaveMatch}
                title="Leave"
                aria-label="Leave match"
                className="h-8 min-w-[34px] px-2 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/12 text-[11px] font-semibold text-white/90 hover:bg-slate-900/85 flex items-center justify-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Leave</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? 'Unmute audio' : 'Mute audio'}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="w-8 h-8 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/12 text-white/90 hover:bg-slate-900/85 flex items-center justify-center"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
              </button>

              {mode === 'multiplayer' && (
                <button
                  type="button"
                  onClick={onToggleScoreboard}
                  title="Scoreboard"
                  aria-label="Scoreboard"
                  className="w-8 h-8 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/12 text-amber-300 hover:bg-slate-900/85 flex items-center justify-center"
                >
                  <Trophy className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={onToggleHudVisible}
                title="Hide HUD"
                aria-label="Hide HUD"
                className="w-8 h-8 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/12 text-white/80 hover:text-white hover:bg-slate-900/85 flex items-center justify-center"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenHudCustomizer}
                title="Customize HUD"
                aria-label="Customize HUD"
                className="w-8 h-8 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/12 text-sky-300 hover:bg-slate-900/85 flex items-center justify-center"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>

              {onCycleTimeOfDay && (
                <button
                  type="button"
                  onClick={onCycleTimeOfDay}
                  title={`Time: ${timeOfDay.toUpperCase()} (click to switch)`}
                  aria-label="Switch Time of Day"
                  className="h-8 px-2 rounded-lg bg-slate-950/80 border border-white/15 text-amber-300 hover:bg-slate-900 flex items-center justify-center gap-1 text-[10px] font-bold uppercase"
                >
                  {timeOfDay === 'night' ? (
                    <Moon className="w-3.5 h-3.5 text-indigo-300" />
                  ) : timeOfDay === 'sunset' ? (
                    <Sunset className="w-3.5 h-3.5 text-orange-300" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span className="hidden md:inline">{timeOfDay}</span>
                </button>
              )}
            </div>

            {/* Compact Upper-Left Health Strip (hidden when driving or in Kart Grand Prix) */}
            {mode !== 'explore' && !hud.inKart && !isRace && (
              <div className="w-32 sm:w-44 px-2 py-1 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/12 shadow-sm">
                <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] font-semibold mb-1">
                  <span className="flex items-center gap-1 text-slate-200">
                    <Heart
                      className={`w-3 h-3 ${
                        healthPct > 50 ? 'text-emerald-400' : healthPct > 25 ? 'text-amber-400' : 'text-rose-400'
                      }`}
                    />
                    <span className="font-mono-nums text-white font-bold">
                      {Math.ceil(hud.health)}
                      <span className="hidden sm:inline text-slate-400 font-normal">/{hud.maxHealth}</span>
                    </span>
                  </span>

                  {(hud.sodaBoost || hud.jumpBoost || hud.soaked || hud.stuckPlungers > 0) && (
                    <span className="flex items-center gap-1 text-[9px] font-bold">
                      {hud.sodaBoost && <span className="text-amber-300">SPD</span>}
                      {hud.jumpBoost && <span className="text-orange-300">JMP</span>}
                      {hud.soaked && <span className="text-sky-300">WET</span>}
                      {hud.stuckPlungers > 0 && <span className="text-rose-300">x{hud.stuckPlungers}</span>}
                    </span>
                  )}
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      healthPct > 50 ? 'bg-emerald-400' : healthPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${healthPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Compact Live Race Standings Strip (Upper-Left during Kart Grand Prix) */}
            {isRace && raceStandings.length > 0 && (
              <div className="w-40 sm:w-48 px-2 py-1.5 rounded-lg bg-slate-950/68 backdrop-blur-sm border border-white/12 shadow-sm space-y-0.5">
                {raceStandings.slice(0, isTouchLayout ? 3 : 5).map((r) => {
                  const preset = KART_COLOR_PRESETS.find((c) => c.id === r.kartColorId);
                  const isMe = r.playerId === localPlayerId;
                  return (
                    <div
                      key={r.playerId}
                      className={`flex items-center justify-between text-[10px] sm:text-[11px] leading-tight ${
                        isMe ? 'text-amber-300 font-bold' : 'text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono-nums w-4 text-slate-400 shrink-0">P{r.rank}</span>
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: preset?.body || r.color }}
                        />
                        <span className="truncate">{r.name}</span>
                      </span>
                      <span className="font-mono-nums text-[9px] sm:text-[10px] text-slate-400 shrink-0 ml-1">
                        {r.finished ? 'FIN' : `L${Math.min(r.lap, hud.raceTotalLaps)}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Compact Kill Feed */}
            {killFeed.length > 0 && (
              <div className="flex flex-col gap-0.5 max-w-[42vw] sm:max-w-xs">
                {killFeed.slice(0, isTouchLayout ? 2 : 3).map((item) => (
                  <div
                    key={item.id}
                    className="px-2 py-0.5 rounded bg-slate-950/55 text-[10px] font-medium text-white/90 flex items-center gap-1 w-fit truncate"
                  >
                    <span className="font-semibold text-amber-300 truncate max-w-[70px] sm:max-w-none">{item.killerName}</span>
                    <span className="text-white/50">&rarr;</span>
                    <span className="font-semibold text-rose-300 truncate max-w-[70px] sm:max-w-none">{item.victimName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* TOP-CENTER: Mode · Timer/Lap · Room Code */}
          <div className="flex flex-col items-center gap-0.5 min-w-0">
            <div className="h-8 px-2.5 sm:px-3.5 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/12 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs shadow-sm max-w-full">
              {isRace ? (
                <>
                  <span className="font-display font-bold text-amber-300 whitespace-nowrap">
                    P{hud.racePosition}/{Math.max(1, hud.raceTotalRacers)}
                  </span>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="font-mono-nums font-bold text-white whitespace-nowrap">
                    Lap {Math.min(hud.raceLap, hud.raceTotalLaps)}/{hud.raceTotalLaps}
                  </span>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="font-mono-nums font-semibold text-sky-300 whitespace-nowrap">
                    {formatRaceTime(hud.raceElapsedMs)}
                  </span>
                  {roomCode && (
                    <>
                      <span className="text-white/30 hidden sm:inline" aria-hidden="true">·</span>
                      <span className="font-mono-nums text-[10px] text-slate-300 hidden sm:inline whitespace-nowrap">
                        {roomCode}
                      </span>
                    </>
                  )}
                </>
              ) : hud.inKart && hud.raceCurrentLapMs > 0 ? (
                <>
                  <span className="font-semibold text-amber-300 whitespace-nowrap">Kart</span>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="font-mono-nums font-bold text-white whitespace-nowrap">
                    Lap {hud.raceLap}
                  </span>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="font-mono-nums font-semibold text-sky-300 whitespace-nowrap">
                    {formatRaceTime(hud.raceCurrentLapMs)}
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      mode === 'explore' ? 'text-emerald-300' : mode === 'practice' ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {getShortModeLabel(mode, gameMode)}
                  </span>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  {mode === 'explore' ? (
                    <span className="font-semibold text-white truncate max-w-[110px] sm:max-w-[180px]">{hud.districtName}</span>
                  ) : mode === 'practice' ? (
                    <span className="font-mono-nums font-bold text-white whitespace-nowrap">{hud.practiceScore} Hits</span>
                  ) : (
                    <>
                      <span className="font-mono-nums font-bold text-white whitespace-nowrap">
                        {gameMode === 'freeroam' ? '∞' : formatClock(timeRemaining)}
                      </span>
                      {roomCode && (
                        <>
                          <span className="text-white/30 hidden xs:inline sm:inline" aria-hidden="true">·</span>
                          <span className="font-mono-nums text-[10px] sm:text-[11px] text-slate-300 hidden xs:inline sm:inline whitespace-nowrap">
                            {roomCode}
                          </span>
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </div>

            {mode === 'multiplayer' && gameMode === 'team' ? (
              <div className="text-[10px] sm:text-[11px] font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] flex items-center gap-1.5">
                <span className="text-rose-300 tabular-nums">Coral {teamScores[0]}</span>
                <span className="text-white/50">·</span>
                <span className="text-sky-300 tabular-nums">Sky {teamScores[1]}</span>
              </div>
            ) : isRace ? (
              <div className="text-[10px] font-mono-nums font-semibold text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] flex items-center gap-2">
                <span>Lap {formatRaceTime(hud.raceCurrentLapMs)}</span>
                {hud.raceBestLapMs !== null && (
                  <span className="text-emerald-300">Best {formatRaceTime(hud.raceBestLapMs)}</span>
                )}
              </div>
            ) : (
              mode !== 'explore' && (
                <div className="hidden sm:block text-[10px] font-medium text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] truncate max-w-[200px]">
                  {hud.districtName}
                </div>
              )
            )}
          </div>

          {/* TOP-RIGHT: Coins · K/D or Best Lap · Current Weapon & Ammo */}
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="relative overflow-hidden h-8 px-2 sm:px-3 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/12 flex items-center gap-2 sm:gap-2.5 text-[11px] sm:text-xs shadow-sm">
              {/* Coins */}
              <span className="flex items-center gap-1 font-mono-nums font-bold text-amber-300 whitespace-nowrap">
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span>{hud.coins}</span>
              </span>

              {/* Kill / Death in Combat MP or Hoops in Explore or Best Lap in Kart */}
              {mode === 'multiplayer' && !isRace && (
                <>
                  <span className="text-white/25" aria-hidden="true">|</span>
                  <span className="font-mono-nums font-semibold text-white whitespace-nowrap flex items-center gap-1">
                    <Crosshair className="w-3 h-3 text-rose-300 shrink-0" />
                    <span>{localPlayer?.kills ?? 0}</span>
                    <span className="text-white/40">/</span>
                    <span className="text-slate-300">{localPlayer?.deaths ?? 0}</span>
                  </span>
                </>
              )}

              {isRace && (
                <>
                  <span className="text-white/25" aria-hidden="true">|</span>
                  <span className="font-mono-nums font-semibold text-emerald-300 whitespace-nowrap flex items-center gap-1">
                    <Flag className="w-3 h-3 shrink-0" />
                    <span>{formatClock(timeRemaining)}</span>
                  </span>
                </>
              )}

              {mode === 'explore' && hud.inKart && hud.raceBestLapMs !== null && (
                <>
                  <span className="text-white/25" aria-hidden="true">|</span>
                  <span className="font-mono-nums font-semibold text-emerald-300 whitespace-nowrap">
                    Best {formatRaceTime(hud.raceBestLapMs)}
                  </span>
                </>
              )}

              {mode === 'explore' && !hud.inKart && hud.hoopScore > 0 && (
                <>
                  <span className="text-white/25" aria-hidden="true">|</span>
                  <span className="font-mono-nums font-semibold text-orange-300 whitespace-nowrap">
                    Hoops {hud.hoopScore}
                  </span>
                </>
              )}

              {/* Current Weapon & Ammo (hidden while driving a kart or in Kart Grand Prix) */}
              {mode !== 'explore' && !hud.inKart && !isRace && (
                <>
                  <span className="text-white/25" aria-hidden="true">|</span>
                  <span className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="font-semibold text-slate-200">{spec.shortName}</span>
                    {hud.reloading ? (
                      <span className="flex items-center gap-1 text-amber-300 font-mono-nums">
                        <RotateCcw className="w-3 h-3 animate-spin" />
                      </span>
                    ) : (
                      <span className="font-mono-nums font-bold text-white">
                        {isMeleeWeapon(hud.weapon) ? 'MELEE' : `${hud.ammo}/${hud.maxAmmo}`}
                      </span>
                    )}
                  </span>
                </>
              )}

              {/* Thin inline reload indicator at bottom edge of top-right strip */}
              {mode !== 'explore' && !hud.inKart && !isRace && hud.reloading && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10">
                  <div className="h-full bg-amber-400" style={{ width: `${hud.reloadProgress * 100}%` }} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Center Crosshair (hidden while riding or driving a kart) */}
      {phase === 'playing' && hud.alive && !hud.isRiding && !hud.inKart && !isRace && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-7 h-7 flex items-center justify-center">
            <div className="w-1 h-1 rounded-full bg-white shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
            <div className="absolute top-0 w-0.5 h-1.5 bg-white/75" />
            <div className="absolute bottom-0 w-0.5 h-1.5 bg-white/75" />
            <div className="absolute left-0 h-0.5 w-1.5 bg-white/75" />
            <div className="absolute right-0 h-0.5 w-1.5 bg-white/75" />
            {hitFlash && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-4 h-0.5 bg-amber-400 rotate-45 absolute" />
                <div className="w-4 h-0.5 bg-amber-400 -rotate-45 absolute" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Unified Context Interaction Prompt */}
      {hudVisible && phase === 'playing' && hud.alive && hud.interactPrompt && (
        <div className="absolute bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-slate-950/85 border border-amber-400/45 text-[11px] font-semibold text-amber-200 shadow whitespace-nowrap max-w-[90vw] flex items-center gap-2 pointer-events-auto">
          <span className="truncate">
            {isTouchLayout && hud.interactActionLabel
              ? hud.interactPrompt.replace(/^Press E to /i, `Tap ${hud.interactActionLabel} to `)
              : hud.interactPrompt}
          </span>
          {!isTouchLayout && !hud.isRiding && hud.interactActionLabel === 'Board Cabin' && onFerrisNextCabin && (
            <button
              type="button"
              onClick={onFerrisNextCabin}
              className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 font-bold hover:bg-sky-300 shrink-0"
            >
              Next Cabin [R]
            </button>
          )}
        </div>
      )}

      {/* Skate Trick / Shop Toast */}
      {hudVisible && phase === 'playing' && hud.alive && hud.trickLabel && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-sky-500/90 text-slate-950 font-display font-bold text-xs shadow-lg whitespace-nowrap">
          {hud.trickLabel}
        </div>
      )}

      {/* Skateboard / Held Item / Active Ride Compact Status */}
      {hudVisible && phase === 'playing' && hud.alive && (hud.ridingSkateboard || hud.heldItemName || hud.isRiding) && (
        <div className="absolute bottom-32 sm:bottom-36 left-1/2 -translate-x-1/2 flex items-center gap-1.5 pointer-events-auto">
          {hud.ridingSkateboard && (
            <div className="px-2.5 py-1 rounded-lg bg-slate-950/70 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-sky-300 tabular-nums">
              {hud.skateSpeed.toFixed(1)} m/s
            </div>
          )}
          {hud.heldItemName && (
            <div className="px-2.5 py-1 rounded-lg bg-slate-950/70 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-indigo-200">
              {hud.heldItemName}
            </div>
          )}
          {hud.isRiding && hud.rideName && (
            <div className="px-2.5 py-1 rounded-lg bg-slate-950/88 border border-orange-400/45 text-[11px] font-semibold text-white flex flex-wrap items-center justify-center gap-2 shadow max-w-[94vw]">
              <span className="text-orange-300">{hud.rideName}</span>
              {hud.isFerrisRide ? (
                <>
                  <span className="text-sky-300 font-mono-nums">
                    Cabin #{hud.ferrisCabinNumber} ({hud.ferrisCabinRiders}/4)
                  </span>
                  <span className="text-emerald-300 font-mono-nums">{Math.round(hud.ferrisAltitudeMeters)}m</span>
                  <span
                    className={`uppercase font-bold ${
                      hud.ferrisDoorOpen
                        ? 'text-emerald-300'
                        : hud.ferrisExitRequested
                          ? 'text-amber-300'
                          : 'text-rose-300'
                    }`}
                  >
                    {hud.ferrisDoorOpen
                      ? `DOORS OPEN · ${Math.ceil(hud.rideCountdown)}s`
                      : hud.ferrisExitRequested
                        ? 'STOP QUEUED'
                        : 'LOCKED'}
                  </span>
                </>
              ) : (
                <span className="text-amber-300 tabular-nums uppercase">
                  {hud.ridePhase === 'boarding'
                    ? `${Math.ceil(hud.rideCountdown)}s`
                    : hud.ridePhase === 'top_pause'
                      ? 'SUMMIT'
                      : hud.ridePhase === 'dropping'
                        ? 'DROP!'
                        : hud.ridePhase}
                </span>
              )}
              {!isTouchLayout && (
                <>
                  {hud.ridePhase === 'boarding' && onLaunchRide && (
                    <button
                      type="button"
                      onClick={onLaunchRide}
                      className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 font-bold hover:bg-emerald-300"
                    >
                      {hud.isFerrisRide ? 'Depart [F]' : 'Launch [F]'}
                    </button>
                  )}
                  {hud.isFerrisRide && onFerrisSitStand && (
                    <button
                      type="button"
                      onClick={onFerrisSitStand}
                      className="px-2 py-0.5 rounded bg-violet-400 text-slate-950 font-bold hover:bg-violet-300"
                    >
                      {hud.ferrisPosture === 'sit' ? 'Stand [C]' : 'Sit [C]'}
                    </button>
                  )}
                  {onToggleRideCamera && (
                    <button
                      type="button"
                      onClick={onToggleRideCamera}
                      className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 font-bold hover:bg-sky-300"
                    >
                      {hud.rideThirdPerson ? '1st [V]' : '3rd [V]'}
                    </button>
                  )}
                  {hud.isFerrisRide && onFerrisExit && (
                    <button
                      type="button"
                      onClick={onFerrisExit}
                      className={`px-2 py-0.5 rounded font-bold ${
                        hud.ferrisDoorOpen
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : hud.ferrisExitRequested
                            ? 'bg-rose-400 text-slate-950 hover:bg-rose-300'
                            : 'bg-amber-300 text-slate-950 hover:bg-amber-200'
                      }`}
                    >
                      {hud.ferrisDoorOpen
                        ? 'Exit [E]'
                        : hud.ferrisExitRequested
                          ? 'Cancel [E]'
                          : 'Stop [E]'}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Wrong-Way Warning Banner */}
      {hudVisible && phase === 'playing' && hud.inKart && hud.kartWrongWay && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl bg-rose-600/95 border border-white/50 text-white font-display font-bold text-sm tracking-wide shadow-xl animate-pulse">
          WRONG WAY · TURN AROUND
        </div>
      )}

      {/* Compact Go-Kart Speedometer & Nitro Gauge */}
      {hudVisible && phase === 'playing' && hud.alive && hud.inKart && (
        <div
          style={surfaceStyle}
          className={`absolute ${
            isTouchLayout
              ? 'bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2'
              : 'bottom-4 right-4'
          } px-3 py-2 rounded-xl bg-slate-950/75 backdrop-blur-sm border border-white/15 shadow-lg flex items-center gap-3 pointer-events-auto`}
        >
          <div className="flex items-baseline gap-1">
            <span className="font-mono-nums text-2xl sm:text-3xl font-bold text-white leading-none">
              {Math.round(hud.kartSpeedKmh)}
            </span>
            <span className="text-[10px] font-semibold text-slate-400 uppercase">km/h</span>
          </div>

          <div className="w-20 sm:w-24">
            <div className="flex items-center justify-between text-[9px] font-bold mb-1">
              <span className={hud.kartBoosting ? 'text-sky-300' : hud.kartDrifting ? 'text-amber-300' : 'text-slate-300'}>
                {hud.kartBoosting ? 'NITRO!' : hud.kartDrifting ? 'DRIFT' : 'NITRO'}
              </span>
              <span className="font-mono-nums text-white">{Math.round(boostPct)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.kartBoosting ? 'bg-sky-400' : hud.kartDrifting ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${boostPct}%` }}
              />
            </div>
          </div>

          {!isTouchLayout && !isRace && onExitKart && (
            <button
              type="button"
              onClick={onExitKart}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 border border-white/10"
            >
              Exit [E]
            </button>
          )}
        </div>
      )}

      {/* Desktop Click-to-Aim Prompt */}
      {hudVisible && !isTouchLayout && phase === 'playing' && hud.alive && !hud.pointerLocked && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onRequestAim}
            className="px-3 py-1 rounded-lg bg-slate-950/75 backdrop-blur-sm border border-amber-400/45 text-amber-200 font-semibold text-[11px] shadow hover:bg-slate-900"
          >
            {hud.inKart
              ? 'WASD Drive · Space Drift · Shift Nitro · Click to look'
              : 'Click arena to aim · E Interact · Tab Scores'}
          </button>
        </div>
      )}

      {/* Match Countdown Overlay (3-2-1 Lights in Race Mode) */}
      {phase === 'countdown' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35">
          <div className="text-center">
            {isRace && (
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-slate-950/90 border border-white/15 mb-3 shadow-xl">
                {[3, 2, 1].map((step) => {
                  const lit = Math.ceil(countdownRemaining) <= step;
                  return (
                    <span
                      key={step}
                      className={`w-5 h-5 rounded-full border border-white/30 ${
                        lit ? 'bg-rose-500 shadow-[0_0_14px_rgba(244,63,94,0.9)]' : 'bg-slate-800'
                      }`}
                    />
                  );
                })}
              </div>
            )}
            <p className="text-xs font-bold uppercase tracking-widest text-amber-300 mb-1">
              {isRace ? 'Kart Grand Prix · Engines Ready' : 'Get Ready'}
            </p>
            <div className="font-display text-7xl sm:text-8xl font-bold text-white drop-shadow-lg tabular-nums">
              {Math.max(1, Math.ceil(countdownRemaining))}
            </div>
          </div>
        </div>
      )}

      {/* Respawn Overlay */}
      {phase === 'playing' && !hud.alive && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45">
          <div className="px-5 py-3.5 rounded-xl bg-slate-950/90 border border-rose-400/50 text-center shadow-2xl">
            <div className="font-display text-xl font-bold text-rose-400 mb-0.5">Knocked Out!</div>
            <p className="text-xs text-slate-300">Respawning in Chaos City...</p>
          </div>
        </div>
      )}

      {/* Desktop Bottom-Right Compact Weapon Quick-Switch Bar (hidden in Explore, Slipper, Race, or Kart) */}
      {hudVisible && !isTouchLayout && mode !== 'explore' && gameMode !== 'slipper' && !isRace && !hud.inKart && (
        <div
          style={surfaceStyle}
          className="absolute bottom-4 right-4 flex items-center gap-1 pointer-events-auto"
        >
          {(gameMode === 'freeroam' ? FREEROAM_WEAPON_ORDER : WEAPON_ORDER).map((wId, idx) => {
            const unlocked = hud.unlockedWeapons.includes(wId);
            const active = hud.weapon === wId;
            return (
              <button
                key={wId}
                type="button"
                disabled={!unlocked}
                onClick={() => onSwitchWeapon(wId)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-amber-400/95 border-white/60 text-slate-950 font-bold'
                    : unlocked
                      ? 'bg-slate-950/65 backdrop-blur-sm border-white/12 text-white/85 hover:bg-slate-900/90'
                      : 'bg-slate-950/40 border-white/5 text-slate-500 cursor-not-allowed'
                }`}
              >
                {idx + 1}·{WEAPONS[wId].shortName}
              </button>
            );
          })}
        </div>
      )}

      {/* Scoreboard Overlay */}
      {scoreboardOpen && mode === 'multiplayer' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 pointer-events-auto p-4">
          <div className="w-full max-w-md rounded-xl bg-slate-900/95 border border-white/15 p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold text-white">
                {isRace ? 'Live Race Standings' : 'Scoreboard'}
              </h2>
              <button
                type="button"
                onClick={onToggleScoreboard}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Close
              </button>
            </div>
            <div className="divide-y divide-white/10 max-h-60 overflow-y-auto touch-pan-y">
              {isRace
                ? raceStandings.map((s) => {
                    const preset = KART_COLOR_PRESETS.find((c) => c.id === s.kartColorId);
                    return (
                      <div key={s.playerId} className="py-2 flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-nums text-amber-300 font-bold w-6">P{s.rank}</span>
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: preset?.body || s.color }}
                          />
                          <span className={`font-semibold truncate ${s.playerId === localPlayerId ? 'text-amber-300' : 'text-white'}`}>
                            {s.name}
                          </span>
                        </div>
                        <div className="font-mono-nums text-xs flex items-center gap-3 text-slate-200 shrink-0">
                          <span>L{Math.min(s.lap, hud.raceTotalLaps)}/{hud.raceTotalLaps}</span>
                          <span className="text-sky-300">{formatRaceTime(s.bestLapMs)}</span>
                        </div>
                      </div>
                    );
                  })
                : sortedPlayers.map((p, idx) => (
                    <div key={p.id} className="py-2 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-nums text-slate-400 w-5">#{idx + 1}</span>
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: p.color }} />
                        <span className={`font-semibold truncate ${p.id === localPlayerId ? 'text-amber-300' : 'text-white'}`}>
                          {p.name}
                        </span>
                        {!p.connected && <span className="text-[10px] text-rose-400">(offline)</span>}
                      </div>
                      <div className="font-mono-nums text-xs flex items-center gap-3 text-slate-200 shrink-0">
                        <span>{p.kills} KO</span>
                        <span className="text-slate-400">{p.deaths} D</span>
                      </div>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
