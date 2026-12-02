import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { ChaosEngine, LocalHudSnapshot } from './game/ChaosEngine';
import { sound } from './game/sound';
import { GameHUD } from './components/GameHUD';
import { MobileControls } from './components/MobileControls';
import { ShopModal } from './components/ShopModal';
import { ArcadeModal } from './components/ArcadeModal';
import { FreeRoamPanel, FreeRoamTab } from './components/FreeRoamPanel';
import {
  HowToPlayModal,
  LobbyScreen,
  MainMenu,
  ResultsScreen,
  SettingsModal,
  TouchModeSetting,
} from './components/MenuScreens';
import {
  ActiveChallengeSnapshot,
  ArcadeGameId,
  ChallengeBestOf,
  ChallengeType,
  ChatMessageSnapshot,
  GameMode,
  GraphicsQuality,
  KillFeedItem,
  PendingChallengeInvite,
  QuickEmoteId,
  RoomInviteSnapshot,
  RoomStatePayload,
  SocialStatePayload,
  TimeOfDayMode,
  WEAPONS,
  WeaponId,
  createInitialCityFeaturesState,
} from './shared/gameConfig';
import {
  DEFAULT_HUD_PREFERENCES,
  HudPreferences,
  loadHudPreferences,
  saveHudPreferences,
} from './shared/hudPreferences';

function getOrCreatePlayerToken(): string {
  const key = 'chaos_arena_player_token';
  try {
    let tok = sessionStorage.getItem(key);
    if (!tok) {
      tok = `p-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
      sessionStorage.setItem(key, tok);
    }
    return tok;
  } catch {
    return `p-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

const DEFAULT_HUD: LocalHudSnapshot = {
  health: 100,
  maxHealth: 100,
  alive: true,
  weapon: 'banana',
  ammo: WEAPONS.banana.maxAmmo,
  maxAmmo: WEAPONS.banana.maxAmmo,
  reloading: false,
  reloadProgress: 0,
  unlockedWeapons: ['banana', 'water'],
  soaked: false,
  stuckPlungers: 0,
  pointerLocked: false,
  practiceScore: 0,
  district: 'square',
  districtName: 'Central Town Square',
  nearbyDoorLabel: null,
  nearbyDoorOpen: false,
  interactPrompt: null,
  interactActionLabel: null,
  holdingBall: false,
  seatedKind: null,
  sodaBoost: false,
  hoopScore: 0,
  coins: 100,
  heldItemId: null,
  heldItemName: null,
  heldItemCategory: null,
  ridingSkateboard: false,
  skateSpeed: 0,
  trickLabel: null,
  jumpBoost: false,
  isRiding: false,
  rideName: null,
  ridePhase: null,
  rideSeatsOpen: 0,
  rideCountdown: 0,
  rideThirdPerson: false,
  rideCanExit: false,
  isFerrisRide: false,
  ferrisCabinNumber: 1,
  ferrisCabinRiders: 0,
  ferrisPosture: 'sit',
  ferrisDoorOpen: false,
  ferrisExitRequested: false,
  ferrisAltitudeMeters: 0,
  inKart: false,
  kartId: null,
  kartColorId: null,
  kartSpeedKmh: 0,
  kartBoostFuel: 100,
  kartBoosting: false,
  kartDrifting: false,
  kartWrongWay: false,
  isRaceMode: false,
  racePhase: 'lobby',
  raceLap: 1,
  raceTotalLaps: 3,
  racePosition: 1,
  raceTotalRacers: 1,
  raceElapsedMs: 0,
  raceCurrentLapMs: 0,
  raceBestLapMs: null,
  raceStandings: [],
  pvpEnabled: false,
  activeChallengeId: null,
  currentZoneKind: 'safe',
  currentZoneLabel: 'Central Town Square (Safe)',
  playerX: 0,
  playerZ: 0,
  waypointLabel: null,
};

const FALLBACK_ARCADE_STATE = createInitialCityFeaturesState().arcade;

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ChaosEngine | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const tokenRef = useRef<string>(getOrCreatePlayerToken());
  const prevCountdownRef = useRef<number>(0);

  const [screen, setScreen] = useState<'menu' | 'room' | 'practice' | 'explore'>('menu');
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('chaos_arena_name') || 'Brawler';
    } catch {
      return 'Brawler';
    }
  });
  const [joinCodeInput, setJoinCodeInput] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 5);
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [connecting, setConnecting] = useState(false);

  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string>(tokenRef.current);
  const [hud, setHud] = useState<LocalHudSnapshot>(DEFAULT_HUD);
  const [killFeed, setKillFeed] = useState<KillFeedItem[]>([]);
  const [hitFlash, setHitFlash] = useState(false);
  const [damageFlash, setDamageFlash] = useState(false);
  const [unlockToast, setUnlockToast] = useState<string | null>(null);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [arcadeGame, setArcadeGame] = useState<ArcadeGameId | null>(null);
  const [freeRoamTab, setFreeRoamTab] = useState<FreeRoamTab | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [socialState, setSocialState] = useState<SocialStatePayload | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessageSnapshot[]>([]);
  const [incomingChallenge, setIncomingChallenge] = useState<PendingChallengeInvite | null>(null);
  const [incomingRoomInvite, setIncomingRoomInvite] = useState<RoomInviteSnapshot | null>(null);
  const [challengeResultBanner, setChallengeResultBanner] = useState<string | null>(null);
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;

  // Settings
  const [howToOpen, setHowToOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quality, setQuality] = useState<GraphicsQuality>('medium');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayMode>('day');
  const [sensitivity, setSensitivity] = useState(1.0);
  const [muted, setMuted] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [touchMode, setTouchMode] = useState<TouchModeSetting>('auto');
  const [hudPrefs, setHudPrefs] = useState<HudPreferences>(() => loadHudPreferences());
  const [hudCustomizing, setHudCustomizing] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissPortraitHint, setDismissPortraitHint] = useState(false);

  const isTouchLayout = touchMode === 'on' || (touchMode === 'auto' && detectTouchDevice());

  const handleUpdateHudPrefs = useCallback((patch: Partial<HudPreferences>) => {
    setHudPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveHudPreferences(next);
      return next;
    });
  }, []);

  const handleResetHudPrefs = useCallback(() => {
    const next = { ...DEFAULT_HUD_PREFERENCES };
    setHudPrefs(next);
    saveHudPreferences(next);
  }, []);

  const handleToggleHudVisible = useCallback(() => {
    setHudPrefs((prev) => {
      const next = { ...prev, hudVisible: !prev.hudVisible };
      saveHudPreferences(next);
      return next;
    });
  }, []);

  // Track portrait mobile warning
  useEffect(() => {
    const checkOrientation = () => {
      const small = window.innerWidth < 768;
      setIsPortraitMobile(small && window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  // Save player name
  const handleNameChange = (n: string) => {
    setPlayerName(n);
    try {
      localStorage.setItem('chaos_arena_name', n);
    } catch {
      // ignore
    }
  };

  // Mount isolated Three.js Engine once
  useEffect(() => {
    if (!canvasMountRef.current) return;

    const engine = new ChaosEngine(canvasMountRef.current, {
      onMoveEmit: (state) => {
        socketRef.current?.emit('player:move', state);
      },
      onShootEmit: (dir, weapon) => {
        socketRef.current?.emit('player:shoot', { dx: dir.dx, dy: dir.dy, dz: dir.dz, weapon });
      },
      onSwitchWeaponEmit: (weapon) => {
        socketRef.current?.emit('player:switchWeapon', { weapon });
      },
      onReloadEmit: () => {
        socketRef.current?.emit('player:reload');
      },
      onPickupCrateEmit: (crateId) => {
        socketRef.current?.emit('player:pickupCrate', { crateId });
      },
      onTrapHitEmit: (kind, dx, dz) => {
        socketRef.current?.emit('player:trapHit', { kind, dx, dz });
      },
      onDoorToggleEmit: (doorId) => {
        socketRef.current?.emit('door:toggle', { doorId });
      },
      onParkInteractEmit: (payload) => {
        socketRef.current?.emit('park:interact', payload);
      },
      onCityInteractEmit: (payload) => {
        socketRef.current?.emit('city:interact', payload);
      },
      onRidesInteractEmit: (payload) => {
        socketRef.current?.emit('rides:interact', payload);
      },
      onKartInteractEmit: (payload) => {
        socketRef.current?.emit('kart:interact', payload);
      },
      onKartStateEmit: (state) => {
        socketRef.current?.emit('kart:state', state);
      },
      onOpenShop: () => {
        setShopOpen(true);
      },
      onOpenArmory: () => {
        setFreeRoamTab('armory');
      },
      onOpenArcade: (gameId) => {
        setArcadeGame(gameId);
        if (socketRef.current) {
          socketRef.current.emit('city:interact', { kind: 'arcade_join', gameId });
        }
      },
      onChallengeTargetHitEmit: (targetIndex) => {
        socketRef.current?.emit('challenge:targetHit', { targetIndex });
      },
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Freeze engine look/shoot/pointer-lock whenever Shop, Arcade, FreeRoam modal, Chat, or HUD Customizer is open
  useEffect(() => {
    engineRef.current?.setOverlayOpen(
      shopOpen || arcadeGame !== null || hudCustomizing || freeRoamTab !== null || chatOpen
    );
  }, [shopOpen, arcadeGame, hudCustomizing, freeRoamTab, chatOpen]);

  // Connect Socket.IO client
  useEffect(() => {
    const socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
    });
    socketRef.current = socket;

    socket.on('room:state', (state: RoomStatePayload) => {
      setRoomState(state);
      setScreen('room');

      // Countdown beep cues
      if (state.phase === 'countdown') {
        const sec = Math.ceil(state.countdownRemaining);
        if (sec !== prevCountdownRef.current && sec >= 1) {
          prevCountdownRef.current = sec;
          sound.playCountdownBeep(false);
        }
      } else if (state.phase === 'playing' && prevCountdownRef.current > 0) {
        prevCountdownRef.current = 0;
        sound.playCountdownBeep(true);
      }

      if (state.phase === 'countdown' || state.phase === 'playing') {
        engineRef.current?.syncMultiplayerState(
          tokenRef.current,
          state.phase,
          state.settings.mode,
          state.players,
          state.serverTime,
          state.doors,
          state.park,
          state.city,
          state.rides,
          state.race,
          state.countdownRemaining,
          state.challenges ?? []
        );
      } else {
        setShopOpen(false);
        setArcadeGame(null);
        setHudCustomizing(false);
        setFreeRoamTab(null);
        setChatOpen(false);
        setIncomingChallenge(null);
        engineRef.current?.setModeMenu();
      }
    });

    socket.on('park:sfx', (data) => {
      engineRef.current?.handleParkSfx(data);
    });

    socket.on('city:sfx', (data) => {
      engineRef.current?.handleCitySfx(data);
    });

    socket.on('rides:sfx', (data) => {
      engineRef.current?.handleRidesSfx(data);
    });

    socket.on('projectile:spawn', (data) => {
      engineRef.current?.spawnRemoteProjectile(data);
    });

    socket.on('projectile:impact', (data) => {
      engineRef.current?.handleProjectileImpact(data);
    });

    socket.on('player:knockback', (data) => {
      engineRef.current?.applyServerKnockback(data);
      setDamageFlash(true);
      setTimeout(() => setDamageFlash(false), 180);
    });

    socket.on('player:correct', (data: { x: number; y: number; z: number; yaw?: number }) => {
      engineRef.current?.reconcileServerPosition(data.x, data.y, data.z, data.yaw);
    });

    socket.on('player:hitconfirm', (data) => {
      sound.playHitmarker(Boolean(data.killed));
      setHitFlash(true);
      setTimeout(() => setHitFlash(false), 140);
    });

    socket.on('player:respawned', (data) => {
      if (data.playerId === tokenRef.current) {
        engineRef.current?.applyServerRespawn(data.x, data.y, data.z, data.yaw);
      }
    });

    socket.on('player:eliminated', (ev) => {
      setKillFeed((prev) => [
        {
          id: `${ev.victimId}-${Date.now()}`,
          killerName: ev.killerName,
          victimName: ev.victimName,
          weapon: ev.weapon,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 4),
      ]);
    });

    socket.on('weapon:unlocked', (data: { weapon: WeaponId }) => {
      setUnlockToast(`Unlocked ${WEAPONS[data.weapon].name}!`);
      sound.playCountdownBeep(true);
      setTimeout(() => setUnlockToast(null), 2600);
    });

    socket.on('social:state', (state: SocialStatePayload) => {
      setSocialState(state);
    });

    socket.on('social:roomInvite', (inv: RoomInviteSnapshot) => {
      sound.playChatPop();
      setIncomingRoomInvite(inv);
    });

    socket.on('chat:message', (msg: ChatMessageSnapshot) => {
      sound.playChatPop();
      setChatMessages((prev) => [...prev.slice(-24), msg]);
    });

    socket.on('challenge:incoming', (inv: PendingChallengeInvite) => {
      sound.playChatPop();
      setIncomingChallenge(inv);
    });

    socket.on('challenge:declined', (data: { byName: string }) => {
      setChallengeResultBanner(`${data.byName} declined your challenge.`);
      setTimeout(() => setChallengeResultBanner(null), 2600);
    });

    socket.on('challenge:started', () => {
      setIncomingChallenge(null);
      setFreeRoamTab(null);
      sound.playChallengeBell(true);
    });

    socket.on(
      'challenge:ended',
      (data: { winnerId: string | null; winnerName: string; rewardCoins: number; forfeit?: boolean }) => {
        sound.playChallengeBell(data.winnerId === tokenRef.current);
        setChallengeResultBanner(
          data.winnerId
            ? `${data.winnerName} won${data.forfeit ? ' (forfeit)' : ''}! +${data.rewardCoins} Coins`
            : 'Challenge ended in a tie!'
        );
        setTimeout(() => setChallengeResultBanner(null), 3500);
      }
    );

    socket.on('connect', () => {
      socket.emit('social:sync', { token: tokenRef.current, name: playerNameRef.current });
      // Auto-rejoin room if we had an active room state
      setRoomState((curr) => {
        if (curr?.code) {
          socket.emit('room:join', {
            code: curr.code,
            name: playerNameRef.current,
            token: tokenRef.current,
          });
        }
        return curr;
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Expire incoming challenge invite prompt automatically
  useEffect(() => {
    if (!incomingChallenge) return;
    const ms = Math.max(0, incomingChallenge.expiresAt - Date.now());
    const timer = window.setTimeout(() => setIncomingChallenge(null), ms + 120);
    return () => window.clearTimeout(timer);
  }, [incomingChallenge]);

  // Auto-join from URL ?room=CODE once on mount if present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get('room')?.trim().toUpperCase();
    if (urlCode && urlCode.length >= 4 && socketRef.current) {
      handleJoinRoom(urlCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcuts (Tab scoreboard, M map, P players, T chat, Esc close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing) {
        if (e.code === 'Escape') {
          setChatOpen(false);
        }
        return;
      }

      if (e.code === 'Tab' && screen === 'room' && roomState?.phase === 'playing') {
        e.preventDefault();
        setScoreboardOpen((o) => !o);
      } else if (
        screen === 'room' &&
        roomState?.phase === 'playing' &&
        roomState.settings.mode === 'freeroam' &&
        !shopOpen &&
        arcadeGame === null
      ) {
        if (e.code === 'KeyM') {
          e.preventDefault();
          setFreeRoamTab((t) => (t === 'map' ? null : 'map'));
        } else if (e.code === 'KeyP') {
          e.preventDefault();
          setFreeRoamTab((t) => (t === 'players' ? null : 'players'));
        } else if (e.code === 'KeyT') {
          e.preventDefault();
          setChatOpen(true);
        } else if (e.code === 'Escape') {
          setScoreboardOpen(false);
          setFreeRoamTab(null);
          setChatOpen(false);
        }
      } else if (e.code === 'Escape') {
        setScoreboardOpen(false);
        setFreeRoamTab(null);
        setChatOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, roomState?.phase, roomState?.settings.mode, shopOpen, arcadeGame]);

  const startMusicOnUserAction = () => {
    sound.unlock();
    if (musicEnabled) sound.startMusicLoop();
  };

  const handleCreateRoom = useCallback(
    (isPublic = false) => {
      startMusicOnUserAction();
      const socket = socketRef.current;
      if (!socket) return;
      setConnecting(true);
      setErrorMsg('');
      socket.emit(
        'room:create',
        { name: playerName, token: tokenRef.current, isPublic },
        (res: { ok: boolean; playerId?: string; room?: RoomStatePayload; error?: string }) => {
          setConnecting(false);
          if (res?.ok && res.room) {
            setLocalPlayerId(res.playerId || tokenRef.current);
            setRoomState(res.room);
            setScreen('room');
          } else {
            setErrorMsg(res?.error || 'Could not create room.');
          }
        }
      );
    },
    [playerName, musicEnabled]
  );

  const handleJoinRoom = useCallback(
    (codeOverride?: string) => {
      startMusicOnUserAction();
      const socket = socketRef.current;
      if (!socket) return;
      const code = (codeOverride ?? joinCodeInput).trim().toUpperCase();
      if (code.length < 4) {
        setErrorMsg('Enter a valid 5-character room code.');
        return;
      }
      setConnecting(true);
      setErrorMsg('');
      socket.emit(
        'room:join',
        { code, name: playerName, token: tokenRef.current },
        (res: { ok: boolean; playerId?: string; room?: RoomStatePayload; error?: string }) => {
          setConnecting(false);
          if (res?.ok && res.room) {
            setLocalPlayerId(res.playerId || tokenRef.current);
            setRoomState(res.room);
            setScreen('room');
          } else {
            setErrorMsg(res?.error || 'Could not join room.');
          }
        }
      );
    },
    [joinCodeInput, playerName, musicEnabled]
  );

  const handlePlayOnline = useCallback(() => {
    startMusicOnUserAction();
    const socket = socketRef.current;
    if (!socket) return;
    setConnecting(true);
    setErrorMsg('');
    socket.emit(
      'room:quickPlay',
      { name: playerName, token: tokenRef.current },
      (res: { ok: boolean; action: 'join' | 'create'; code?: string }) => {
        if (res?.ok && res.action === 'join' && res.code) {
          handleJoinRoom(res.code);
        } else {
          handleCreateRoom(true);
        }
      }
    );
  }, [playerName, handleJoinRoom, handleCreateRoom]);

  const handlePlayFreeRoam = useCallback(() => {
    startMusicOnUserAction();
    const socket = socketRef.current;
    if (!socket) return;
    setConnecting(true);
    setErrorMsg('');
    socket.emit(
      'room:quickFreeRoam',
      { name: playerName, token: tokenRef.current },
      (res: { ok: boolean; playerId?: string; room?: RoomStatePayload; error?: string }) => {
        setConnecting(false);
        if (res?.ok && res.room) {
          setLocalPlayerId(res.playerId || tokenRef.current);
          setRoomState(res.room);
          setChatMessages([]);
          setScreen('room');
        } else {
          setErrorMsg(res?.error || 'Could not enter Free Roam.');
        }
      }
    );
  }, [playerName, musicEnabled]);

  const handleStartPractice = () => {
    startMusicOnUserAction();
    setScreen('practice');
    setKillFeed([]);
    engineRef.current?.startPracticeMode();
  };

  const handleStartExplore = () => {
    startMusicOnUserAction();
    setScreen('explore');
    setKillFeed([]);
    engineRef.current?.startExploreMode();
  };

  const handleLeave = () => {
    socketRef.current?.emit('room:leave');
    setRoomState(null);
    setScoreboardOpen(false);
    setShopOpen(false);
    setArcadeGame(null);
    setHudCustomizing(false);
    setFreeRoamTab(null);
    setChatOpen(false);
    setIncomingChallenge(null);
    setChatMessages([]);
    setKillFeed([]);
    setScreen('menu');
    engineRef.current?.setModeMenu();
  };

  const emitAck = useCallback(<T extends { ok: boolean; error?: string }>(event: string, payload: unknown) => {
    return new Promise<T>((resolve) => {
      const sock = socketRef.current;
      if (!sock) {
        resolve({ ok: false, error: 'Not connected' } as T);
        return;
      }
      sock.emit(event, payload, (res: T) => {
        resolve(res ?? ({ ok: false, error: 'No response' } as T));
      });
    });
  }, []);

  const handleCloseArcade = useCallback(() => {
    setArcadeGame(null);
    if (screenRef.current === 'room') {
      socketRef.current?.emit('city:interact', { kind: 'arcade_leave' });
    }
  }, []);

  const handleCloseShop = useCallback(() => {
    setShopOpen(false);
  }, []);

  const handleBuyShopItem = useCallback((catalogId: string) => {
    return engineRef.current?.purchaseShopItem(catalogId) ?? { ok: false, msg: 'Unavailable' };
  }, []);

  const handleUseHeldItem = useCallback(() => {
    engineRef.current?.useHeldItem();
  }, []);

  const handleDropHeldItem = useCallback(() => {
    engineRef.current?.dropHeldItem(5.5);
    setShopOpen(false);
  }, []);

  const handleArcadeSelectGame = useCallback((gameId: ArcadeGameId, seatIndex?: number) => {
    setArcadeGame(gameId);
    if (screenRef.current === 'room') {
      socketRef.current?.emit('city:interact', { kind: 'arcade_join', gameId, seatIndex });
    }
  }, []);

  const handleSubmitArcadeScore = useCallback((gameId: ArcadeGameId, score: number) => {
    engineRef.current?.submitLocalArcadeScore(gameId, score);
  }, []);

  const handleAirHockeyInput = useCallback((x: number, y: number) => {
    if (screenRef.current === 'room') {
      socketRef.current?.emit('city:interact', { kind: 'airhockey_input', x, y });
    }
  }, []);

  const handleAirHockeyReset = useCallback(() => {
    if (screenRef.current === 'room') {
      socketRef.current?.emit('city:interact', { kind: 'airhockey_reset' });
    }
  }, []);

  const handleHoopsStart = useCallback(() => {
    if (screenRef.current === 'room') {
      socketRef.current?.emit('city:interact', { kind: 'hoops_start' });
    }
  }, []);

  const handleHoopsShot = useCallback((made: boolean, swish: boolean) => {
    if (screenRef.current === 'room') {
      socketRef.current?.emit('city:interact', { kind: 'hoops_shot', made, swish });
    }
  }, []);

  const handleMoleStart = useCallback(() => {
    if (screenRef.current === 'room') {
      socketRef.current?.emit('city:interact', { kind: 'mole_start' });
    }
  }, []);

  const handleMoleWhack = useCallback((holeIndex: number) => {
    if (screenRef.current === 'room') {
      socketRef.current?.emit('city:interact', { kind: 'mole_whack', holeIndex });
    }
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    sound.setMusicEnabled(next);
  };

  const handleQualityChange = (q: GraphicsQuality) => {
    setQuality(q);
    engineRef.current?.setQuality(q);
  };

  const handleTimeOfDayChange = (t: TimeOfDayMode) => {
    setTimeOfDay(t);
    engineRef.current?.setTimeOfDay(t);
  };

  const handleCycleTimeOfDay = () => {
    const order: TimeOfDayMode[] = ['day', 'sunset', 'night'];
    const next = order[(order.indexOf(timeOfDay) + 1) % order.length];
    handleTimeOfDayChange(next);
  };

  const handleSensitivityChange = (s: number) => {
    setSensitivity(s);
    engineRef.current?.setSensitivity(s);
  };

  const inActivePlay =
    screen === 'practice' ||
    screen === 'explore' ||
    (screen === 'room' && (roomState?.phase === 'playing' || roomState?.phase === 'countdown'));

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#101828]">
      {/* Dedicated WebGL Container (isolated from React state re-renders) */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Main Menu */}
      {screen === 'menu' && (
        <MainMenu
          playerName={playerName}
          joinCodeInput={joinCodeInput}
          errorMsg={errorMsg}
          connecting={connecting}
          onChangeName={handleNameChange}
          onChangeJoinCode={setJoinCodeInput}
          onPlayFreeRoam={handlePlayFreeRoam}
          onPlayOnline={handlePlayOnline}
          onCreateRoom={() => handleCreateRoom(false)}
          onJoinRoom={() => handleJoinRoom()}
          onStartPractice={handleStartPractice}
          onStartExplore={handleStartExplore}
          onOpenHowTo={() => setHowToOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {/* Lobby */}
      {screen === 'room' && roomState?.phase === 'lobby' && (
        <LobbyScreen
          room={roomState}
          localPlayerId={localPlayerId}
          onToggleReady={() => socketRef.current?.emit('room:ready', {})}
          onStartGame={() => socketRef.current?.emit('room:start')}
          onChangeMode={(mode: GameMode) => socketRef.current?.emit('room:settings', { mode })}
          onChangeLaps={(lapCount: number) => socketRef.current?.emit('room:settings', { lapCount })}
          onChangeKartColor={(colorId: string) => socketRef.current?.emit('room:kartColor', { colorId })}
          onToggleAllWeapons={() =>
            socketRef.current?.emit('room:settings', {
              allWeaponsUnlocked: !roomState.settings.allWeaponsUnlocked,
            })
          }
          onSwitchTeam={() => socketRef.current?.emit('room:switchTeam')}
          onLeaveRoom={handleLeave}
        />
      )}

      {/* Results */}
      {screen === 'room' && roomState?.phase === 'results' && (
        <ResultsScreen
          room={roomState}
          localPlayerId={localPlayerId}
          onPlayAgain={() => socketRef.current?.emit('room:playAgain')}
          onReturnLobby={() => socketRef.current?.emit('room:returnLobby')}
          onLeaveRoom={handleLeave}
        />
      )}

      {/* Gameplay HUD */}
      {inActivePlay && (
        <GameHUD
          mode={screen === 'explore' ? 'explore' : screen === 'practice' ? 'practice' : 'multiplayer'}
          phase={screen === 'practice' || screen === 'explore' ? 'playing' : roomState?.phase || 'playing'}
          gameMode={screen === 'practice' || screen === 'explore' ? 'ffa' : roomState?.settings.mode || 'ffa'}
          roomCode={roomState?.code}
          timeRemaining={roomState?.timeRemaining ?? 0}
          countdownRemaining={roomState?.countdownRemaining ?? 0}
          teamScores={roomState?.teamScores ?? [0, 0]}
          players={roomState?.players ?? []}
          localPlayerId={localPlayerId}
          hud={hud}
          killFeed={killFeed}
          hitFlash={hitFlash}
          damageFlash={damageFlash}
          muted={muted}
          scoreboardOpen={scoreboardOpen}
          isTouchLayout={isTouchLayout}
          hudPrefs={hudPrefs}
          onToggleMute={handleToggleMute}
          onToggleScoreboard={() => setScoreboardOpen((o) => !o)}
          onToggleHudVisible={handleToggleHudVisible}
          onOpenHudCustomizer={() => setHudCustomizing((v) => !v)}
          onSwitchWeapon={(w) => engineRef.current?.switchWeapon(w)}
          onLeaveMatch={handleLeave}
          onRequestAim={() => engineRef.current?.requestPointerLock()}
          onToggleRideCamera={() => engineRef.current?.toggleRideCamera()}
          onLaunchRide={() => engineRef.current?.launchCurrentRide()}
          onExitKart={() => engineRef.current?.exitKart()}
          onFerrisSitStand={() => engineRef.current?.toggleFerrisPosture()}
          onFerrisExit={() => engineRef.current?.triggerInteractDoor()}
          onFerrisNextCabin={() => engineRef.current?.requestFerrisNextCabin()}
          timeOfDay={timeOfDay}
          onCycleTimeOfDay={handleCycleTimeOfDay}
        />
      )}

      {/* Free Roam Overlay Hub (Map, Nearby Players, Challenges, Friends, Armory, Chat, Emotes) */}
      {screen === 'room' && roomState?.phase === 'playing' && roomState.settings.mode === 'freeroam' && (
        <FreeRoamPanel
          roomCode={roomState.code}
          players={roomState.players}
          localPlayerId={localPlayerId}
          hud={hud}
          hudVisible={hudPrefs.hudVisible}
          isTouchLayout={isTouchLayout}
          activeTab={freeRoamTab}
          chatOpen={chatOpen}
          socialState={socialState}
          chatMessages={chatMessages}
          activeChallenge={
            (roomState.challenges ?? []).find((c: ActiveChallengeSnapshot) =>
              c.playerIds.includes(localPlayerId)
            ) ?? null
          }
          incomingChallenge={incomingChallenge}
          incomingRoomInvite={incomingRoomInvite}
          challengeResultBanner={challengeResultBanner}
          onChangeTab={setFreeRoamTab}
          onChangeChatOpen={setChatOpen}
          onTogglePvp={(enabled) => socketRef.current?.emit('freeroam:togglePvp', { enabled })}
          onBuyOrEquipWeapon={(weapon) => emitAck('freeroam:buyWeapon', { weapon })}
          onFastTravel={(activityId) => emitAck('freeroam:fastTravel', { activityId })}
          onSetWaypoint={(x, z, label) => engineRef.current?.setWaypoint(x, z, label)}
          onClearWaypoint={() => engineRef.current?.clearWaypoint()}
          onSendChallenge={(targetId: string, type: ChallengeType, bestOf: ChallengeBestOf) =>
            emitAck('challenge:send', { targetId, type, bestOf })
          }
          onRespondChallenge={(inviteId, accept) => {
            setIncomingChallenge(null);
            socketRef.current?.emit('challenge:respond', { inviteId, accept });
          }}
          onForfeitChallenge={() => socketRef.current?.emit('challenge:forfeit')}
          onSendChat={(text) => emitAck('chat:send', { text })}
          onTriggerEmote={(emoteId: QuickEmoteId) => socketRef.current?.emit('emote:trigger', { emoteId })}
          onSendFriendRequest={(opts) => emitAck('social:friendRequest', { ...opts, token: tokenRef.current })}
          onRespondFriendRequest={(fromId, accept) =>
            socketRef.current?.emit('social:friendRespond', { fromId, accept, token: tokenRef.current })
          }
          onRemoveFriend={(targetId) => socketRef.current?.emit('social:friendRemove', { targetId })}
          onInviteFriend={(targetId) => emitAck('social:inviteFriend', { targetId })}
          onToggleMutePlayer={(targetId, isMuted) => socketRef.current?.emit('social:mute', { targetId, muted: isMuted })}
          onToggleBlockPlayer={(targetId, blocked) => socketRef.current?.emit('social:block', { targetId, blocked })}
          onReportPlayer={(targetId, reason) => emitAck('social:report', { targetId, reason })}
          onAcceptRoomInvite={(code) => {
            setIncomingRoomInvite(null);
            setFreeRoamTab(null);
            handleJoinRoom(code);
          }}
          onDismissRoomInvite={() => setIncomingRoomInvite(null)}
        />
      )}

      {/* Friend Room Invite Toast (when outside active Free Roam) */}
      {incomingRoomInvite &&
        !(screen === 'room' && roomState?.phase === 'playing' && roomState.settings.mode === 'freeroam') && (
          <div className="fixed top-20 right-3 z-40 pointer-events-auto w-72 rounded-xl bg-[#0B1220]/95 border-2 border-emerald-400 p-3 shadow-2xl space-y-2">
            <div className="text-xs font-bold text-emerald-300">Friend Room Invite</div>
            <p className="text-xs text-white">
              <span className="font-bold text-amber-300">{incomingRoomInvite.fromName}</span> invited you to{' '}
              <span className="font-bold">{incomingRoomInvite.modeName}</span> ({incomingRoomInvite.roomCode}).
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const code = incomingRoomInvite.roomCode;
                  setIncomingRoomInvite(null);
                  handleJoinRoom(code);
                }}
                className="flex-1 h-8 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs"
              >
                Join Room
              </button>
              <button
                type="button"
                onClick={() => setIncomingRoomInvite(null)}
                className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

      {/* Unlock Toast */}
      {unlockToast && inActivePlay && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-display font-bold text-sm shadow-xl pointer-events-none">
          {unlockToast}
        </div>
      )}

      {/* Mobile Touch Controls & HUD Customizer */}
      <MobileControls
        visible={
          inActivePlay &&
          isTouchLayout &&
          !shopOpen &&
          arcadeGame === null &&
          freeRoamTab === null &&
          !chatOpen &&
          (screen === 'practice' || screen === 'explore' || roomState?.phase === 'playing') &&
          hud.alive
        }
        exploreMode={screen === 'explore'}
        nearbyDoorLabel={hud.nearbyDoorLabel}
        interactActionLabel={hud.interactActionLabel}
        holdingBall={hud.holdingBall}
        ridingSkateboard={hud.ridingSkateboard}
        holdingItem={Boolean(hud.heldItemId)}
        isRiding={hud.isRiding}
        ridePhase={hud.ridePhase}
        rideThirdPerson={hud.rideThirdPerson}
        currentWeapon={hud.weapon}
        hudPrefs={hudPrefs}
        customizing={inActivePlay && hudCustomizing}
        onUpdateHudPrefs={handleUpdateHudPrefs}
        onResetHudPrefs={handleResetHudPrefs}
        onCloseCustomizer={() => setHudCustomizing(false)}
        onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
        onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
        onShootChange={(s) => engineRef.current?.setTouchShooting(s)}
        onShootBall={() => engineRef.current?.shootBasketball(13.5)}
        onSkateTrick={() => engineRef.current?.triggerSkateTrick()}
        onUseHeldItem={() => engineRef.current?.useHeldItem()}
        onToggleRideCamera={() => engineRef.current?.toggleRideCamera()}
        onLaunchRide={() => engineRef.current?.launchCurrentRide()}
        onJump={() => engineRef.current?.triggerJump()}
        onReload={() => engineRef.current?.triggerReload()}
        onCycleWeapon={() => engineRef.current?.cycleWeapon()}
        onSprintChange={(s) => engineRef.current?.setTouchSprint(s)}
        onInteractDoor={() => engineRef.current?.triggerInteractDoor()}
        inKart={hud.inKart}
        isRaceMode={hud.isRaceMode}
        kartBoostFuel={hud.kartBoostFuel}
        kartDrifting={hud.kartDrifting}
        kartBoosting={hud.kartBoosting}
        onKartInput={(patch) => engineRef.current?.setKartTouchInput(patch)}
        onExitKart={() => engineRef.current?.exitKart()}
        isFerrisRide={hud.isFerrisRide}
        ferrisPosture={hud.ferrisPosture}
        onFerrisSitStand={() => engineRef.current?.toggleFerrisPosture()}
        onFerrisNextCabin={() => engineRef.current?.requestFerrisNextCabin()}
      />

      {/* Landscape Orientation Nudge on Narrow Portrait Mobile */}
      {inActivePlay && isPortraitMobile && !dismissPortraitHint && !hudCustomizing && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-lg bg-slate-950/85 border border-amber-400/45 text-[11px] font-semibold text-amber-200 flex items-center gap-2.5 shadow-lg whitespace-nowrap">
          <span>Rotate to landscape for wider view</span>
          <button
            type="button"
            onClick={() => setDismissPortraitHint(true)}
            className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-bold"
          >
            OK
          </button>
        </div>
      )}

      {/* Mini Shop & Arcade Modals */}
      <ShopModal
        open={shopOpen && inActivePlay}
        coins={hud.coins}
        health={hud.health}
        maxHealth={hud.maxHealth}
        heldItemId={hud.heldItemId}
        onBuyItem={handleBuyShopItem}
        onUseHeld={handleUseHeldItem}
        onDropHeld={handleDropHeldItem}
        onClose={handleCloseShop}
      />

      <ArcadeModal
        open={arcadeGame !== null && inActivePlay}
        initialGame={arcadeGame ?? 'airhockey'}
        arcadeState={
          screen === 'room' && roomState?.city
            ? roomState.city.arcade
            : (engineRef.current?.getCityState().arcade ?? FALLBACK_ARCADE_STATE)
        }
        localPlayerId={localPlayerId}
        isMultiplayer={screen === 'room'}
        coins={hud.coins}
        onSelectGame={handleArcadeSelectGame}
        onSubmitScore={handleSubmitArcadeScore}
        onAirHockeyInput={handleAirHockeyInput}
        onAirHockeyReset={handleAirHockeyReset}
        onHoopsStart={handleHoopsStart}
        onHoopsShot={handleHoopsShot}
        onMoleStart={handleMoleStart}
        onMoleWhack={handleMoleWhack}
        onClose={handleCloseArcade}
      />

      {/* Modals */}
      <HowToPlayModal open={howToOpen} onClose={() => setHowToOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        quality={quality}
        timeOfDay={timeOfDay}
        sensitivity={sensitivity}
        muted={muted}
        musicEnabled={musicEnabled}
        touchMode={touchMode}
        hudPrefs={hudPrefs}
        onChangeQuality={handleQualityChange}
        onChangeTimeOfDay={handleTimeOfDayChange}
        onChangeSensitivity={handleSensitivityChange}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onChangeTouchMode={setTouchMode}
        onUpdateHudPrefs={handleUpdateHudPrefs}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
