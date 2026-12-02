import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Coins, Crown, Gamepad2, Play, RotateCcw, Trophy, Users, X } from 'lucide-react';
import {
  ARCADE_MACHINES,
  AirHockeyState,
  ArcadeGameId,
  ArcadeStateSnapshot,
  WhackAMoleState,
  createEmptyMoleHoles,
  stepAirHockeyPhysics,
  stepWhackAMoleState,
} from '../shared/gameConfig';
import { sound } from '../game/sound';

interface ArcadeModalProps {
  open: boolean;
  initialGame: ArcadeGameId;
  arcadeState: ArcadeStateSnapshot;
  localPlayerId: string;
  isMultiplayer: boolean;
  coins: number;
  onSelectGame: (gameId: ArcadeGameId, seatIndex?: number) => void;
  onSubmitScore: (gameId: ArcadeGameId, score: number) => void;
  onAirHockeyInput: (x: number, y: number) => void;
  onAirHockeyReset: () => void;
  onHoopsStart: () => void;
  onHoopsShot: (made: boolean, swish: boolean) => void;
  onMoleStart: () => void;
  onMoleWhack: (holeIndex: number) => void;
  onClose: () => void;
}

const PB_STORAGE_KEY = 'chaos_arena_arcade_pb_v1';

type PersonalBests = Record<ArcadeGameId, number>;

function loadPersonalBests(): PersonalBests {
  try {
    const raw = localStorage.getItem(PB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        airhockey: Number(parsed.airhockey) || 0,
        hoops: Number(parsed.hoops) || 0,
        whackamole: Number(parsed.whackamole) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { airhockey: 0, hoops: 0, whackamole: 0 };
}

function savePersonalBest(gameId: ArcadeGameId, score: number): PersonalBests {
  const cur = loadPersonalBests();
  if (score > cur[gameId]) {
    cur[gameId] = score;
    try {
      localStorage.setItem(PB_STORAGE_KEY, JSON.stringify(cur));
    } catch {
      // ignore
    }
  }
  return cur;
}

interface HoopsBall {
  id: number;
  state: 'rack' | 'flying' | 'returning';
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  scored: boolean;
  touchedRim: boolean;
}

const MOLE_KEY_LABELS = ['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'];
const MOLE_KEY_CODES: Record<string, number> = {
  KeyQ: 0, Digit1: 0, Numpad7: 0,
  KeyW: 1, Digit2: 1, Numpad8: 1,
  KeyE: 2, Digit3: 2, Numpad9: 2,
  KeyA: 3, Digit4: 3, Numpad4: 3,
  KeyS: 4, Digit5: 4, Numpad5: 4,
  KeyD: 5, Digit6: 5, Numpad6: 5,
  KeyZ: 6, Digit7: 6, Numpad1: 6,
  KeyX: 7, Digit8: 7, Numpad2: 7,
  KeyC: 8, Digit9: 8, Numpad3: 8,
};

export const ArcadeModal: React.FC<ArcadeModalProps> = ({
  open,
  initialGame,
  arcadeState,
  localPlayerId,
  isMultiplayer,
  coins,
  onSelectGame,
  onSubmitScore,
  onAirHockeyInput,
  onAirHockeyReset,
  onHoopsStart,
  onHoopsShot,
  onMoleStart,
  onMoleWhack,
  onClose,
}) => {
  const [activeGame, setActiveGame] = useState<ArcadeGameId>(initialGame);
  const [hudScore, setHudScore] = useState(0);
  const [hudSub, setHudSub] = useState('');
  const [gameOverTitle, setGameOverTitle] = useState<string | null>(null);
  const [gameOverDetail, setGameOverDetail] = useState<string | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [personalBests, setPersonalBests] = useState<PersonalBests>(() => loadPersonalBests());
  const [roundKey, setRoundKey] = useState(0);
  const [localHoopsStarted, setLocalHoopsStarted] = useState(false);
  const [localMoleStarted, setLocalMoleStarted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arcadeStateRef = useRef<ArcadeStateSnapshot>(arcadeState);
  arcadeStateRef.current = arcadeState;
  const callbacksRef = useRef({
    onSelectGame,
    onSubmitScore,
    onAirHockeyInput,
    onAirHockeyReset,
    onHoopsStart,
    onHoopsShot,
    onMoleStart,
    onMoleWhack,
    onClose,
  });
  callbacksRef.current = {
    onSelectGame,
    onSubmitScore,
    onAirHockeyInput,
    onAirHockeyReset,
    onHoopsStart,
    onHoopsShot,
    onMoleStart,
    onMoleWhack,
    onClose,
  };
  const keysRef = useRef<Record<string, boolean>>({});
  const touchFlagsRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    shoot: false,
  });
  const wasOpenRef = useRef(false);
  const syncedGameRef = useRef<ArcadeGameId>(initialGame);

  // Update personal best helper (bails out cleanly when not beaten)
  const recordPb = useCallback((gameId: ArcadeGameId, score: number) => {
    if (score <= 0) return;
    setPersonalBests((prev) => {
      if (score <= prev[gameId]) return prev;
      return savePersonalBest(gameId, score);
    });
  }, []);

  // Sync only when modal opens or external cabinet changes
  useEffect(() => {
    if (open && (!wasOpenRef.current || syncedGameRef.current !== initialGame)) {
      syncedGameRef.current = initialGame;
      setActiveGame(initialGame);
      setGameOverTitle(null);
      setGameOverDetail(null);
      setLocalHoopsStarted(false);
      setLocalMoleStarted(false);
      setRoundKey((k) => k + 1);
    }
    wasOpenRef.current = open;
  }, [open, initialGame]);

  // Escape closes modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (e.code === 'Escape') {
        e.preventDefault();
        callbacksRef.current.onClose();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysRef.current = {};
    };
  }, [open]);

  const switchTab = (g: ArcadeGameId) => {
    syncedGameRef.current = g;
    setActiveGame(g);
    setGameOverTitle(null);
    setGameOverDetail(null);
    setHudScore(0);
    setHudSub('');
    setLocalHoopsStarted(false);
    setLocalMoleStarted(false);
    setRoundKey((k) => k + 1);
    callbacksRef.current.onSelectGame(g);
    sound.playArcadeCoin();
  };

  // =========================================================================
  // 1. NEON AIR HOCKEY (2P Multiplayer Synced or 1P vs Smart AI)
  // =========================================================================
  const localAirHockeyRef = useRef<AirHockeyState>({
    seat0: 'local',
    seat0Name: 'You',
    seat1: null as string | null,
    seat1Name: null as string | null,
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
    puckVx: 0.38,
    puckVy: 0.85,
    score0: 0,
    score1: 0,
    targetScore: 5,
    winner: null as string | null,
    lastScorer: null as 0 | 1 | null,
    servePause: 0.25,
  });
  const localAhTargetRef = useRef<{ x: number; y: number } | null>(null);
  const lastInputSentAtRef = useRef(0);

  useEffect(() => {
    if (!open || activeGame !== 'airhockey') return;
    if (!isMultiplayer) {
      localAirHockeyRef.current = {
        seat0: 'local',
        seat0Name: 'You',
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
        puckVx: 0.38,
        puckVy: 0.85,
        score0: 0,
        score1: 0,
        targetScore: 5,
        winner: null,
        lastScorer: null,
        servePause: 0.25,
      };
      localAhTargetRef.current = { x: 0, y: 1.05 };
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastT = performance.now();
    let reportedWin = false;
    let prevScore0 = isMultiplayer ? arcadeStateRef.current.airHockey.score0 : 0;
    let prevScore1 = isMultiplayer ? arcadeStateRef.current.airHockey.score1 : 0;
    let prevVx = 0;
    let prevVy = 0;
    let goalFlash = 0;
    let goalText = '';
    let lastHudScore = -1;
    let lastHudSub = '';

    const stepAh = (now: number) => {
      const dt = Math.min(0.04, (now - lastT) / 1000);
      lastT = now;

      const keys = keysRef.current;
      const touch = touchFlagsRef.current;
      const mpAh = arcadeStateRef.current.airHockey;
      const amSeat0 = !isMultiplayer || mpAh.seat0 === localPlayerId;
      const amSeat1 = isMultiplayer && mpAh.seat1 === localPlayerId;
      const canControl = amSeat0 || amSeat1;
      const flip = amSeat1;

      const dx = (keys['KeyD'] || keys['ArrowRight'] || touch.right ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] || touch.left ? 1 : 0);
      const dy = (keys['KeyS'] || keys['ArrowDown'] || touch.down ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] || touch.up ? 1 : 0);

      let state = localAirHockeyRef.current;
      if (isMultiplayer) {
        state = mpAh;
        if (canControl && (dx !== 0 || dy !== 0)) {
          const curX = amSeat1 ? mpAh.p1x : mpAh.p0x;
          const curY = amSeat1 ? mpAh.p1y : mpAh.p0y;
          const worldDx = flip ? -dx : dx;
          const worldDy = flip ? -dy : dy;
          const nx = Math.max(-0.84, Math.min(0.84, curX + worldDx * 2.5 * dt));
          const ny = amSeat1
            ? Math.max(-1.32, Math.min(-0.16, curY + worldDy * 2.5 * dt))
            : Math.max(0.16, Math.min(1.32, curY + worldDy * 2.5 * dt));
          if (now - lastInputSentAtRef.current > 24) {
            lastInputSentAtRef.current = now;
            callbacksRef.current.onAirHockeyInput(nx, ny);
          }
        }
      } else {
        if (dx !== 0 || dy !== 0) {
          const cur = localAhTargetRef.current ?? { x: state.p0x, y: state.p0y };
          localAhTargetRef.current = {
            x: Math.max(-0.84, Math.min(0.84, cur.x + dx * 2.6 * dt)),
            y: Math.max(0.16, Math.min(1.32, cur.y + dy * 2.6 * dt)),
          };
        }
        const inputs: Record<string, { x: number; y: number }> = {
          local: localAhTargetRef.current ?? { x: state.p0x, y: state.p0y },
        };
        const res = stepAirHockeyPhysics(state, dt, inputs, now);
        if (res.goal !== undefined) {
          sound.playArcadeGoal();
        } else if (res.bounce) {
          sound.playAirHockeyClack(0.9);
        }
      }

      // Detect bounces & goals for snappy audio/visual feedback in MP & local
      if (state.score0 !== prevScore0 || state.score1 !== prevScore1) {
        if (state.score0 > prevScore0 || state.score1 > prevScore1) {
          goalFlash = 1.0;
          goalText = state.score0 > prevScore0 ? `${state.seat0Name || 'P1'} SCORES!` : `${state.seat1Name || 'Neon AI'} SCORES!`;
          if (isMultiplayer) sound.playArcadeGoal();
        }
        prevScore0 = state.score0;
        prevScore1 = state.score1;
      } else if (isMultiplayer && ((prevVx * state.puckVx < -0.05) || (prevVy * state.puckVy < -0.05))) {
        sound.playAirHockeyClack(0.8);
      }
      prevVx = state.puckVx;
      prevVy = state.puckVy;
      goalFlash = Math.max(0, goalFlash - dt * 1.4);

      if (state.winner && !reportedWin) {
        reportedWin = true;
        const myScore = amSeat1 ? state.score1 : state.score0;
        if (!isMultiplayer && state.winner === 'You') {
          callbacksRef.current.onSubmitScore('airhockey', state.score0);
          recordPb('airhockey', state.score0);
        } else if (isMultiplayer && (amSeat0 || amSeat1)) {
          recordPb('airhockey', myScore);
        }
        setGameOverTitle(`${state.winner} Wins!`);
        setGameOverDetail(`Final Score ${state.score0} - ${state.score1} (First to ${state.targetScore})`);
      } else if (!state.winner && reportedWin) {
        reportedWin = false;
        setGameOverTitle(null);
        setGameOverDetail(null);
      }

      const nextHudScore = amSeat1 ? state.score1 : state.score0;
      const nextHudSub = `${state.seat0Name || 'Open'} ${state.score0} - ${state.score1} ${state.seat1Name || 'Neon AI'}`;
      if (nextHudScore !== lastHudScore) {
        lastHudScore = nextHudScore;
        setHudScore(nextHudScore);
      }
      if (nextHudSub !== lastHudSub) {
        lastHudSub = nextHudSub;
        setHudSub(nextHudSub);
      }

      // Render Air Hockey Table
      const W = canvas.width;
      const H = canvas.height;
      const tx = (wx: number) => (flip ? -wx : wx);
      const ty = (wy: number) => (flip ? -wy : wy);
      const mapX = (wx: number) => W / 2 + (tx(wx) / 1.02) * (W / 2 - 16);
      const mapY = (wy: number) => H / 2 + (ty(wy) / 1.52) * (H / 2 - 16);

      ctx.fillStyle = '#082F49';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0C4A6E';
      ctx.fillRect(12, 12, W - 24, H - 24);

      // Ice grid lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(12, 12, W - 24, H - 24);
      // Center line & circle
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(12, H / 2);
      ctx.lineTo(W - 12, H / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 48, 0, Math.PI * 2);
      ctx.stroke();

      // Goal pockets & goal creases
      const goalW = (0.36 / 1.02) * (W - 32);
      ctx.fillStyle = '#020617';
      ctx.fillRect(W / 2 - goalW / 2, 4, goalW, 14);
      ctx.fillRect(W / 2 - goalW / 2, H - 18, goalW, 14);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(W / 2, 14, goalW / 2, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(W / 2, H - 14, goalW / 2, Math.PI, Math.PI * 2);
      ctx.stroke();

      // Score watermark on table
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(flip ? state.score0 : state.score1), W / 2, H * 0.30);
      ctx.fillText(String(flip ? state.score1 : state.score0), W / 2, H * 0.76);

      // Paddles
      const drawPaddle = (wx: number, wy: number, fill: string, ring: string, label: string) => {
        const px = mapX(wx);
        const py = mapY(wy);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(px, py, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ring;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 10px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(label, px, py - 29);
      };
      drawPaddle(state.p1x, state.p1y, '#0284C7', '#7DD3FC', state.seat1Name || 'Neon AI');
      drawPaddle(state.p0x, state.p0y, '#E11D48', '#FDA4AF', state.seat0Name || 'P1');

      // Puck with neon glow
      const puckPx = mapX(state.puckX);
      const puckPy = mapY(state.puckY);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(puckPx, puckPy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3;
      ctx.stroke();

      if (goalFlash > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${goalFlash * 0.9})`;
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(goalText, W / 2, H / 2 + 8);
      }

      raf = requestAnimationFrame(stepAh);
    };

    raf = requestAnimationFrame(stepAh);
    return () => cancelAnimationFrame(raf);
  }, [open, activeGame, roundKey, isMultiplayer, localPlayerId, recordPb]);

  // =========================================================================
  // 2. HOOP SHOT PRO (Pick up, Aim, Throw Physics + Rim/Backboard + Ball Return)
  // =========================================================================
  const hoopsInputRef = useRef<{
    aimAngle: number; // radians above horizontal (0.35..1.35)
    dragging: boolean;
    dragStartX: number;
    dragStartY: number;
    dragCurX: number;
    dragCurY: number;
    charging: boolean;
    chargePower: number; // 0..1
    triggerThrow: { angle: number; power: number } | null;
  }>({
    aimAngle: 0.92,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragCurX: 0,
    dragCurY: 0,
    charging: false,
    chargePower: 0.55,
    triggerThrow: null,
  });

  useEffect(() => {
    if (!open || activeGame !== 'hoops') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastT = performance.now();
    let localTime = 45;
    let localScore = 0;
    let localStreak = 0;
    let localBestStreak = 0;
    let localMade = 0;
    let localAttempted = 0;
    let localEnded = false;
    let mpReportedEnd = false;

    const handX = 78;
    const handY = 278;
    const rackFloorY = 368;
    const balls: HoopsBall[] = [
      { id: 0, state: 'rack', x: 78, y: 318, vx: 0, vy: 0, rot: 0, spin: 0, scored: false, touchedRim: false },
      { id: 1, state: 'rack', x: 52, y: 332, vx: 0, vy: 0, rot: 0, spin: 0, scored: false, touchedRim: false },
      { id: 2, state: 'rack', x: 26, y: 344, vx: 0, vy: 0, rot: 0, spin: 0, scored: false, touchedRim: false },
    ];
    let shotBanner = '';
    let shotBannerTimer = 0;
    let netSway = 0;
    let backboardFlash = 0;
    let lastHudScore = -1;
    let lastHudSub = '';

    const getReadyBall = () => balls.find((b) => b.state === 'rack');

    const launchBall = (angleRad: number, power01: number) => {
      const b = getReadyBall();
      if (!b) return;
      const clampedAngle = Math.max(0.32, Math.min(1.36, angleRad));
      const spd = 430 + Math.max(0.15, Math.min(1.0, power01)) * 390;
      b.state = 'flying';
      b.x = handX;
      b.y = handY;
      b.vx = Math.cos(clampedAngle) * spd;
      b.vy = -Math.sin(clampedAngle) * spd;
      b.spin = -6.5;
      b.scored = false;
      b.touchedRim = false;
      localAttempted += 1;
      sound.playJump();
    };

    const stepHoops = (now: number) => {
      const dt = Math.min(0.04, (now - lastT) / 1000);
      lastT = now;
      const W = canvas.width;
      const H = canvas.height;
      const keys = keysRef.current;
      const touch = touchFlagsRef.current;
      const hi = hoopsInputRef.current;

      const mpHoops = arcadeStateRef.current.hoops;
      const amOwner = !isMultiplayer || mpHoops.playerId === localPlayerId;
      const roundActive = isMultiplayer ? (mpHoops.active && amOwner) : (localHoopsStarted && !localEnded);

      // Update timer & status
      if (!isMultiplayer) {
        if (localHoopsStarted && !localEnded) {
          localTime = Math.max(0, localTime - dt);
          if (localTime <= 0) {
            localEnded = true;
            sound.playArcadeBuzzer();
            callbacksRef.current.onSubmitScore('hoops', localScore);
            recordPb('hoops', localScore);
            const acc = localAttempted > 0 ? Math.round((localMade / localAttempted) * 100) : 0;
            setGameOverTitle("Time's Up!");
            setGameOverDetail(`Score: ${localScore} · Made ${localMade}/${localAttempted} (${acc}%) · Best Streak ${localBestStreak}x`);
          }
        }
      } else {
        if (mpHoops.finished && !mpReportedEnd) {
          mpReportedEnd = true;
          if (amOwner) recordPb('hoops', mpHoops.score);
          const acc = mpHoops.shotsAttempted > 0 ? Math.round((mpHoops.shotsMade / mpHoops.shotsAttempted) * 100) : 0;
          setGameOverTitle("Time's Up!");
          setGameOverDetail(`${mpHoops.playerName || 'Player'} Scored ${mpHoops.score} · ${mpHoops.shotsMade}/${mpHoops.shotsAttempted} (${acc}%)`);
        } else if (!mpHoops.finished && mpReportedEnd) {
          mpReportedEnd = false;
          setGameOverTitle(null);
          setGameOverDetail(null);
        }
      }

      const displayScore = isMultiplayer ? mpHoops.score : localScore;
      const displayTime = isMultiplayer ? mpHoops.timeRemaining : localTime;
      const displayDuration = isMultiplayer ? mpHoops.duration : 45;
      const displayStreak = isMultiplayer ? mpHoops.streak : localStreak;

      // Keyboard / Hold-button aiming & throwing
      if (roundActive) {
        if (keys['KeyA'] || keys['ArrowLeft'] || touch.left) {
          hi.aimAngle = Math.min(1.34, hi.aimAngle + dt * 1.45);
        }
        if (keys['KeyD'] || keys['ArrowRight'] || touch.right) {
          hi.aimAngle = Math.max(0.36, hi.aimAngle - dt * 1.45);
        }
        const chargeHeld = keys['Space'] || keys['KeyW'] || keys['ArrowUp'] || touch.shoot;
        if (chargeHeld && getReadyBall()) {
          hi.charging = true;
          hi.chargePower = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(now * 0.0055 - Math.PI / 2));
        } else if (hi.charging && !chargeHeld) {
          hi.charging = false;
          launchBall(hi.aimAngle, hi.chargePower);
        }
        if (hi.triggerThrow) {
          launchBall(hi.triggerThrow.angle, hi.triggerThrow.power);
          hi.triggerThrow = null;
        }
      } else {
        hi.charging = false;
        hi.triggerThrow = null;
      }

      // Moving hoop in second half of timer (or gentle idle drift)
      const movePhase = displayTime < 26 ? now * 0.0022 : now * 0.0007;
      const hoopX = 336 + (displayTime < 26 ? Math.sin(movePhase) * 20 : 0);
      const hoopY = 158 + (displayTime < 16 ? Math.cos(movePhase * 1.3) * 18 : 0);
      const rimHalf = 25;
      const frontRim = { x: hoopX - rimHalf, y: hoopY };
      const backRim = { x: hoopX + rimHalf, y: hoopY };
      const backboardX = hoopX + 30;
      const ballR = 14;

      // Physics step for all balls
      for (const b of balls) {
        if (b.state === 'rack') continue;

        if (b.state === 'flying') {
          const prevY = b.y;
          b.vy += 760 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.rot += b.spin * dt;

          // Side wall bounds
          if (b.x < ballR + 8) {
            b.x = ballR + 8;
            b.vx = Math.abs(b.vx) * 0.65;
          } else if (b.x > W - ballR - 6) {
            b.x = W - ballR - 6;
            b.vx = -Math.abs(b.vx) * 0.65;
          }
          // Ceiling cage bounce
          if (b.y < ballR + 18) {
            b.y = ballR + 18;
            b.vy = Math.abs(b.vy) * 0.55;
          }

          // Backboard collision
          if (
            b.x + ballR > backboardX &&
            b.x - ballR < backboardX + 10 &&
            b.y > hoopY - 68 &&
            b.y < hoopY + 18
          ) {
            b.x = backboardX - ballR - 0.5;
            b.vx = -Math.abs(b.vx) * 0.72;
            b.spin = 4;
            backboardFlash = 0.7;
            sound.playBounce(0.75);
          }

          // Front & Back Rim pin collisions
          for (const pin of [frontRim, backRim]) {
            const dx = b.x - pin.x;
            const dy = b.y - pin.y;
            const dist = Math.hypot(dx, dy);
            const minD = ballR + 4.5;
            if (dist < minD && dist > 0.001) {
              const nx = dx / dist;
              const ny = dy / dist;
              b.x = pin.x + nx * (minD + 0.5);
              b.y = pin.y + ny * (minD + 0.5);
              const vn = b.vx * nx + b.vy * ny;
              if (vn < 0) {
                b.vx -= 1.58 * vn * nx;
                b.vy -= 1.58 * vn * ny;
                b.vx *= 0.86;
                b.vy *= 0.86;
              }
              b.touchedRim = true;
              sound.playBounce(0.65);
            }
          }

          // Hoop Score Check (passing downward through rim plane)
          if (!b.scored && prevY <= hoopY && b.y >= hoopY && b.vy > 0 && b.x > frontRim.x + 2 && b.x < backRim.x - 2) {
            b.scored = true;
            const isSwish = !b.touchedRim;
            netSway = 1.0;
            backboardFlash = 1.0;
            localMade += 1;
            localStreak += 1;
            if (localStreak > localBestStreak) localBestStreak = localStreak;
            const pts = (isSwish ? 3 : 2) + (localStreak >= 3 ? 1 : 0);
            localScore += pts;
            shotBanner = isSwish ? `SWISH! +${pts}` : `BUCKET! +${pts}`;
            shotBannerTimer = 1.1;
            sound.playSwish();
            if (isMultiplayer && amOwner) {
              callbacksRef.current.onHoopsShot(true, isSwish);
            }
          }

          // Land on inclined ball-return chute
          const chuteY = (px: number) => rackFloorY - ((px - 36) / (W - 60)) * 52;
          const floorAtX = chuteY(b.x);
          if (b.y + ballR >= floorAtX) {
            b.y = floorAtX - ballR;
            if (!b.scored) {
              localStreak = 0;
              if (isMultiplayer && amOwner) callbacksRef.current.onHoopsShot(false, false);
            }
            if (Math.abs(b.vy) > 130) {
              b.vy = -Math.abs(b.vy) * 0.42;
              b.vx *= 0.72;
              sound.playBounce(0.5);
            } else {
              b.state = 'returning';
              b.vy = 0;
              b.vx = -195;
            }
          }
        } else if (b.state === 'returning') {
          b.x += b.vx * dt;
          b.vx = Math.max(-250, b.vx - 90 * dt);
          b.rot += (b.vx / ballR) * dt;
          const chuteY = (px: number) => rackFloorY - ((px - 36) / (W - 60)) * 52;
          b.y = chuteY(b.x) - ballR;
          if (b.x <= handX + 4) {
            b.state = 'rack';
            b.vx = 0;
            b.vy = 0;
          }
        }
      }

      // Organize rack slots visually
      let slotIdx = 0;
      for (const b of balls) {
        if (b.state === 'rack') {
          b.x = handX - slotIdx * 24;
          b.y = slotIdx === 0 && roundActive ? handY : 326 + slotIdx * 10;
          slotIdx++;
        }
      }

      netSway = Math.max(0, netSway - dt * 2.5);
      backboardFlash = Math.max(0, backboardFlash - dt * 2.2);
      shotBannerTimer = Math.max(0, shotBannerTimer - dt);

      const nextHudSub = `${Math.ceil(displayTime)}s · Streak ${displayStreak}x`;
      if (displayScore !== lastHudScore) {
        lastHudScore = displayScore;
        setHudScore(displayScore);
      }
      if (nextHudSub !== lastHudSub) {
        lastHudSub = nextHudSub;
        setHudSub(nextHudSub);
      }

      // Render Basketball Arcade Machine
      ctx.fillStyle = '#090D1A';
      ctx.fillRect(0, 0, W, H);

      // Arcade Cage Backgrid
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.14)';
      ctx.lineWidth = 1.5;
      for (let gx = 40; gx < W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 28);
        ctx.lineTo(gx, H - 40);
        ctx.stroke();
      }
      for (let gy = 40; gy < H - 40; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Moving Countdown Timer Bar at top
      const timerRatio = Math.max(0, Math.min(1, displayTime / displayDuration));
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(14, 10, W - 28, 14);
      ctx.fillStyle = displayTime <= 10 ? '#EF4444' : displayTime <= 20 ? '#FACC15' : '#22C55E';
      ctx.fillRect(14, 10, (W - 28) * timerRatio, 14);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.strokeRect(14, 10, W - 28, 14);

      // Angled Ball Return Ramp
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(10, rackFloorY);
      ctx.lineTo(W - 14, rackFloorY - 52);
      ctx.lineTo(W - 14, H);
      ctx.lineTo(10, H);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, rackFloorY);
      ctx.lineTo(W - 14, rackFloorY - 52);
      ctx.stroke();

      // Backboard
      ctx.fillStyle = backboardFlash > 0 ? '#FEF08A' : '#F8FAFC';
      ctx.fillRect(backboardX, hoopY - 68, 10, 86);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      ctx.strokeRect(backboardX - 2, hoopY - 38, 6, 36);

      // Hoop Net (sways when scored!)
      const swayX = Math.sin(now * 0.025) * netSway * 10;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(frontRim.x + 2, hoopY + 3);
      ctx.lineTo(frontRim.x + 9 + swayX, hoopY + 38);
      ctx.moveTo(backRim.x - 2, hoopY + 3);
      ctx.lineTo(backRim.x - 9 + swayX, hoopY + 38);
      ctx.moveTo(hoopX, hoopY + 3);
      ctx.lineTo(hoopX + swayX, hoopY + 40);
      ctx.stroke();

      // Rim Bar & Pins
      ctx.fillStyle = '#F97316';
      ctx.fillRect(frontRim.x - 2, hoopY - 3, rimHalf * 2 + 4, 6);

      // Trajectory Aim Preview when a ball is ready in hand
      const readyBall = getReadyBall();
      if (readyBall && roundActive) {
        let previewAngle = hi.aimAngle;
        let previewPower = hi.charging ? hi.chargePower : 0.65;
        if (hi.dragging) {
          let dx = hi.dragCurX - handX;
          let dy = hi.dragCurY - handY;
          if (dx < -8) {
            // Slingshot pull back
            dx = handX - hi.dragCurX;
            dy = handY - hi.dragCurY;
          }
          const len = Math.hypot(dx, dy);
          if (len > 10) {
            previewAngle = Math.max(0.32, Math.min(1.36, Math.atan2(-dy, Math.max(8, dx))));
            previewPower = Math.max(0.18, Math.min(1.0, len / 175));
          }
        }
        const spd = 430 + previewPower * 390;
        const pvx = Math.cos(previewAngle) * spd;
        const pvy = -Math.sin(previewAngle) * spd;
        ctx.fillStyle = hi.charging || hi.dragging ? '#FACC15' : 'rgba(250, 204, 21, 0.5)';
        for (let stepI = 1; stepI <= 9; stepI++) {
          const st = stepI * 0.048;
          const sx = handX + pvx * st;
          const sy = handY + pvy * st + 0.5 * 760 * st * st;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(2.2, 4.5 - stepI * 0.28), 0, Math.PI * 2);
          ctx.fill();
        }
        // Power bar under player rack
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(18, 384, 118, 12);
        ctx.fillStyle = previewPower > 0.8 ? '#EF4444' : '#FACC15';
        ctx.fillRect(18, 384, 118 * previewPower, 12);
      }

      // Draw Basketballs
      for (const b of balls) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(0, 0, ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-ballR, 0);
        ctx.lineTo(ballR, 0);
        ctx.moveTo(0, -ballR);
        ctx.lineTo(0, ballR);
        ctx.stroke();
        ctx.restore();
      }

      // Shot Banner or Prompt Overlay
      if (shotBannerTimer > 0) {
        ctx.fillStyle = '#FACC15';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(shotBanner, W / 2, 74);
      } else if (!roundActive && !mpHoops.finished && !localEnded) {
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          isMultiplayer && !amOwner
            ? `Occupied by ${mpHoops.playerName || 'Player'}`
            : 'Press START ROUND below, then Drag or Hold Space to Shoot!',
          W / 2,
          H / 2
        );
      }

      raf = requestAnimationFrame(stepHoops);
    };

    raf = requestAnimationFrame(stepHoops);
    return () => cancelAnimationFrame(raf);
  }, [open, activeGame, roundKey, isMultiplayer, localPlayerId, localHoopsStarted, recordPb]);

  // =========================================================================
  // 3. WHACK-A-MOLE MANIA (3x3 Grid, Escalating Difficulty, Touch & Keyboard)
  // =========================================================================
  const moleFeedbackRef = useRef<Array<{ holeIdx: number; text: string; color: string; ttl: number }>>([]);
  const malletAnimRef = useRef<{ holeIdx: number; ttl: number }>({ holeIdx: 4, ttl: 0 });
  const localMoleRef = useRef<WhackAMoleState>({
    playerId: 'local',
    playerName: 'You',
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
    spawnCooldown: 0.25,
    holes: createEmptyMoleHoles(),
  });

  const triggerMoleHit = useCallback(
    (holeIdx: number) => {
      if (holeIdx < 0 || holeIdx > 8) return;
      malletAnimRef.current = { holeIdx, ttl: 0.18 };

      if (isMultiplayer) {
        const wm = arcadeStateRef.current.whackamole;
        if (wm.playerId !== localPlayerId || !wm.active) return;
        const h = wm.holes[holeIdx];
        if (h && !h.whacked) {
          if (h.kind === 'normal') {
            sound.playMoleWhack(false);
            moleFeedbackRef.current.push({ holeIdx, text: 'BONK!', color: '#4ADE80', ttl: 0.6 });
          } else if (h.kind === 'gold') {
            sound.playMoleWhack(true);
            moleFeedbackRef.current.push({ holeIdx, text: 'GOLD!', color: '#FACC15', ttl: 0.7 });
          } else if (h.kind === 'bomb') {
            sound.playMoleBomb();
            moleFeedbackRef.current.push({ holeIdx, text: 'BOOM -15', color: '#F87171', ttl: 0.7 });
          } else {
            sound.playBounce(0.45);
            moleFeedbackRef.current.push({ holeIdx, text: 'MISS', color: '#94A3B8', ttl: 0.45 });
          }
        }
        callbacksRef.current.onMoleWhack(holeIdx);
      } else {
        const wm = localMoleRef.current;
        if (!wm.active || wm.finished) return;
        const h = wm.holes[holeIdx];
        if (h && !h.whacked && (h.kind === 'normal' || h.kind === 'gold')) {
          const isGold = h.kind === 'gold';
          h.whacked = true;
          h.ttl = 0.16;
          wm.hits += 1;
          wm.combo += 1;
          if (wm.combo > wm.maxCombo) wm.maxCombo = wm.combo;
          const pts = (isGold ? 25 : 10) + Math.min(20, (wm.combo - 1) * 2);
          wm.score += pts;
          sound.playMoleWhack(isGold);
          moleFeedbackRef.current.push({
            holeIdx,
            text: isGold ? `GOLD +${pts}` : `+${pts}`,
            color: isGold ? '#FACC15' : '#4ADE80',
            ttl: 0.65,
          });
        } else if (h && !h.whacked && h.kind === 'bomb') {
          h.whacked = true;
          h.ttl = 0.18;
          wm.combo = 0;
          wm.score = Math.max(0, wm.score - 15);
          sound.playMoleBomb();
          moleFeedbackRef.current.push({ holeIdx, text: 'BOOM -15', color: '#F87171', ttl: 0.7 });
        } else {
          wm.misses += 1;
          wm.combo = 0;
          sound.playBounce(0.4);
          moleFeedbackRef.current.push({ holeIdx, text: 'MISS', color: '#94A3B8', ttl: 0.45 });
        }
      }
    },
    [isMultiplayer, localPlayerId]
  );

  // Keyboard bindings 1-9 & QWE/ASD/ZXC for Whack-a-Mole
  useEffect(() => {
    if (!open || activeGame !== 'whackamole') return;
    const onMoleKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const idx = MOLE_KEY_CODES[e.code];
      if (idx !== undefined) {
        e.preventDefault();
        triggerMoleHit(idx);
      }
    };
    window.addEventListener('keydown', onMoleKey);
    return () => window.removeEventListener('keydown', onMoleKey);
  }, [open, activeGame, triggerMoleHit]);

  useEffect(() => {
    if (!open || activeGame !== 'whackamole') return;
    if (!isMultiplayer) {
      localMoleRef.current = {
        playerId: 'local',
        playerName: 'You',
        active: localMoleStarted,
        finished: false,
        timeRemaining: 35,
        duration: 35,
        score: 0,
        hits: 0,
        misses: 0,
        combo: 0,
        maxCombo: 0,
        level: 1,
        spawnCooldown: 0.25,
        holes: createEmptyMoleHoles(),
      };
    }
    moleFeedbackRef.current = [];

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastT = performance.now();
    let reportedLocalEnd = false;
    let reportedMpEnd = false;
    const prevKinds = Array(9).fill('empty');
    let lastHudScore = -1;
    let lastHudSub = '';

    const stepMole = (now: number) => {
      const dt = Math.min(0.04, (now - lastT) / 1000);
      lastT = now;

      let wm = localMoleRef.current;
      if (isMultiplayer) {
        wm = arcadeStateRef.current.whackamole;
        if (wm.finished && !reportedMpEnd) {
          reportedMpEnd = true;
          if (wm.playerId === localPlayerId) recordPb('whackamole', wm.score);
          const total = wm.hits + wm.misses;
          const acc = total > 0 ? Math.round((wm.hits / total) * 100) : 0;
          setGameOverTitle("Time's Up!");
          setGameOverDetail(`${wm.playerName || 'Player'} Scored ${wm.score} · Hits ${wm.hits} (${acc}%) · Max Combo ${wm.maxCombo}x`);
        } else if (!wm.finished && reportedMpEnd) {
          reportedMpEnd = false;
          setGameOverTitle(null);
          setGameOverDetail(null);
        }
      } else {
        if (wm.active && !wm.finished) {
          const ended = stepWhackAMoleState(wm, dt);
          if (ended && !reportedLocalEnd) {
            reportedLocalEnd = true;
            sound.playArcadeBuzzer();
            callbacksRef.current.onSubmitScore('whackamole', wm.score);
            recordPb('whackamole', wm.score);
            const total = wm.hits + wm.misses;
            const acc = total > 0 ? Math.round((wm.hits / total) * 100) : 0;
            setGameOverTitle("Time's Up!");
            setGameOverDetail(`Score: ${wm.score} · Hits ${wm.hits} (${acc}%) · Max Combo ${wm.maxCombo}x`);
          }
        }
      }

      // Play subtle pop sound when a new mole emerges
      for (let i = 0; i < 9; i++) {
        const k = wm.holes[i]?.kind ?? 'empty';
        if (prevKinds[i] === 'empty' && k !== 'empty') {
          sound.playMolePop();
        }
        prevKinds[i] = k;
      }

      const nextHudSub = `${Math.ceil(wm.timeRemaining)}s · Lv ${wm.level} · Combo ${wm.combo}x`;
      if (wm.score !== lastHudScore) {
        lastHudScore = wm.score;
        setHudScore(wm.score);
      }
      if (nextHudSub !== lastHudSub) {
        lastHudSub = nextHudSub;
        setHudSub(nextHudSub);
      }

      // Render Whack-a-Mole 3x3 Arcade Deck
      const W = canvas.width;
      const H = canvas.height;
      ctx.fillStyle = '#14532D';
      ctx.fillRect(0, 0, W, H);

      // Decorative wooden cabinet border
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, W - 14, H - 14);

      // Top countdown bar
      const ratio = Math.max(0, Math.min(1, wm.timeRemaining / wm.duration));
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(24, 18, W - 48, 12);
      ctx.fillStyle = wm.level >= 4 ? '#EF4444' : wm.level >= 3 ? '#F97316' : '#FACC15';
      ctx.fillRect(24, 18, (W - 48) * ratio, 12);

      // 3x3 Holes
      for (let i = 0; i < 9; i++) {
        const row = Math.floor(i / 3);
        const col = i % 3;
        const cx = 82 + col * 128;
        const cy = 94 + row * 116;

        // Mound rim & dark hole
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 16, 48, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090D16';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 12, 38, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        const hole = wm.holes[i];
        if (hole && hole.kind !== 'empty') {
          const isBomb = hole.kind === 'bomb';
          const isGold = hole.kind === 'gold';
          const squash = hole.whacked ? 0.55 : 1;
          const rise = hole.whacked ? 8 : Math.min(1, (hole.maxTtl - hole.ttl) * 7) * 26;

          ctx.save();
          ctx.translate(cx, cy + 12 - rise);
          ctx.scale(1, squash);

          // Mole body
          ctx.fillStyle = isBomb ? '#DC2626' : isGold ? '#FACC15' : '#92400E';
          ctx.beginPath();
          ctx.arc(0, -10, 26, Math.PI, 0);
          ctx.lineTo(26, 12);
          ctx.lineTo(-26, 12);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = isGold ? '#FEF08A' : '#1E293B';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          if (isBomb) {
            // Danger Spiky Helmet / X Eyes
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 18px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('TNT', 0, -2);
          } else {
            // Eyes & Cute Pink Nose
            ctx.fillStyle = isGold ? '#0F172A' : '#FFFFFF';
            ctx.beginPath();
            ctx.arc(-9, -12, 4.5, 0, Math.PI * 2);
            ctx.arc(9, -12, 4.5, 0, Math.PI * 2);
            ctx.fill();
            if (!isGold) {
              ctx.fillStyle = '#0F172A';
              ctx.beginPath();
              ctx.arc(-9, -12, 2.2, 0, Math.PI * 2);
              ctx.arc(9, -12, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = '#F472B6';
            ctx.beginPath();
            ctx.ellipse(0, -4, 7, 4.5, 0, 0, Math.PI * 2);
            ctx.fill();
            // White buck teeth
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(-4, 1, 3.5, 5);
            ctx.fillRect(0.5, 1, 3.5, 5);
          }
          ctx.restore();
        }

        // Key hint pill
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(cx - 12, cy + 28, 24, 16);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(MOLE_KEY_LABELS[i], cx, cy + 40);
      }

      // Animated Hammer Whack
      if (malletAnimRef.current.ttl > 0) {
        malletAnimRef.current.ttl = Math.max(0, malletAnimRef.current.ttl - dt);
        const hi = malletAnimRef.current.holeIdx;
        const hx = 82 + (hi % 3) * 128;
        const hy = 94 + Math.floor(hi / 3) * 116;
        ctx.save();
        ctx.translate(hx + 22, hy - 18);
        ctx.rotate(-0.65);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(-4, 0, 8, 36);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-18, -14, 36, 20);
        ctx.restore();
      }

      // Floating hit/miss popups
      for (let i = moleFeedbackRef.current.length - 1; i >= 0; i--) {
        const fb = moleFeedbackRef.current[i];
        fb.ttl -= dt;
        if (fb.ttl <= 0) {
          moleFeedbackRef.current.splice(i, 1);
          continue;
        }
        const fx = 82 + (fb.holeIdx % 3) * 128;
        const fy = 68 + Math.floor(fb.holeIdx / 3) * 116 - (0.65 - fb.ttl) * 28;
        ctx.fillStyle = fb.color;
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fb.text, fx, fy);
      }

      if (!wm.active && !wm.finished) {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
        ctx.fillRect(20, H / 2 - 34, W - 40, 68);
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'center';
        const waitText =
          isMultiplayer && wm.playerId && wm.playerId !== localPlayerId
            ? `Occupied by ${wm.playerName || 'Player'}`
            : 'Press START ROUND below! Tap holes or press QWE / ASD / ZXC';
        ctx.fillText(waitText, W / 2, H / 2 + 6);
      }

      raf = requestAnimationFrame(stepMole);
    };

    raf = requestAnimationFrame(stepMole);
    return () => cancelAnimationFrame(raf);
  }, [open, activeGame, roundKey, isMultiplayer, localPlayerId, localMoleStarted, recordPb]);

  const machine = useMemo(() => ARCADE_MACHINES.find((m) => m.id === activeGame)!, [activeGame]);
  const highScore = arcadeState.highScores[activeGame];
  const leaderboard = arcadeState.leaderboards[activeGame] || [];
  const personalBest = personalBests[activeGame] || 0;

  if (!open) return null;

  const ah = arcadeState.airHockey;
  const amAhSeat0 = !isMultiplayer || ah.seat0 === localPlayerId;
  const amAhSeat1 = isMultiplayer && ah.seat1 === localPlayerId;
  const amAhSpectator = isMultiplayer && !amAhSeat0 && !amAhSeat1;

  const hoopsState = arcadeState.hoops;
  const amHoopsOwner = !isMultiplayer || hoopsState.playerId === localPlayerId;
  const canStartHoops = isMultiplayer ? (!hoopsState.playerId || hoopsState.playerId === localPlayerId) && !hoopsState.active : !localHoopsStarted || Boolean(gameOverTitle);

  const moleState = arcadeState.whackamole;
  const amMoleOwner = !isMultiplayer || moleState.playerId === localPlayerId;
  const canStartMole = isMultiplayer ? (!moleState.playerId || moleState.playerId === localPlayerId) && !moleState.active : !localMoleStarted || Boolean(gameOverTitle);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    const cy = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;

    if (activeGame === 'airhockey') {
      if (amAhSpectator) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 3 - 1.5;
      const flip = amAhSeat1;
      const wx = Math.max(-0.84, Math.min(0.84, flip ? -nx : nx));
      const wy = amAhSeat1
        ? Math.max(-1.32, Math.min(-0.16, flip ? -ny : ny))
        : Math.max(0.16, Math.min(1.32, ny));
      if (isMultiplayer) {
        onAirHockeyInput(wx, wy);
      } else {
        localAhTargetRef.current = { x: wx, y: wy };
      }
    } else if (activeGame === 'hoops') {
      if (!amHoopsOwner) return;
      if (isMultiplayer ? !hoopsState.active : !localHoopsStarted) return;
      hoopsInputRef.current.dragging = true;
      hoopsInputRef.current.dragStartX = cx;
      hoopsInputRef.current.dragStartY = cy;
      hoopsInputRef.current.dragCurX = cx;
      hoopsInputRef.current.dragCurY = cy;
    } else if (activeGame === 'whackamole') {
      // Find nearest 3x3 hole within tap radius
      let bestIdx = -1;
      let bestD = 58;
      for (let i = 0; i < 9; i++) {
        const hx = 82 + (i % 3) * 128;
        const hy = 94 + Math.floor(i / 3) * 116;
        const d = Math.hypot(cx - hx, cy - hy);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) triggerMoleHit(bestIdx);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    const cy = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;

    if (activeGame === 'airhockey') {
      if (amAhSpectator) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 3 - 1.5;
      const flip = amAhSeat1;
      const wx = Math.max(-0.84, Math.min(0.84, flip ? -nx : nx));
      const wy = amAhSeat1
        ? Math.max(-1.32, Math.min(-0.16, flip ? -ny : ny))
        : Math.max(0.16, Math.min(1.32, ny));
      if (isMultiplayer) {
        const now = performance.now();
        if (now - lastInputSentAtRef.current > 24) {
          lastInputSentAtRef.current = now;
          onAirHockeyInput(wx, wy);
        }
      } else {
        localAhTargetRef.current = { x: wx, y: wy };
      }
    } else if (activeGame === 'hoops' && hoopsInputRef.current.dragging) {
      hoopsInputRef.current.dragCurX = cx;
      hoopsInputRef.current.dragCurY = cy;
    }
  };

  const handleCanvasPointerUp = () => {
    if (activeGame === 'hoops' && hoopsInputRef.current.dragging) {
      const hi = hoopsInputRef.current;
      hi.dragging = false;
      const handX = 78;
      const handY = 278;
      let dx = hi.dragCurX - handX;
      let dy = hi.dragCurY - handY;
      if (dx < -8) {
        dx = handX - hi.dragCurX;
        dy = handY - hi.dragCurY;
      }
      const len = Math.hypot(dx, dy);
      if (len > 12) {
        const angle = Math.max(0.32, Math.min(1.36, Math.atan2(-dy, Math.max(8, dx))));
        const power = Math.max(0.22, Math.min(1.0, len / 175));
        hi.aimAngle = angle;
        hi.chargePower = power;
        hi.triggerThrow = { angle, power };
      }
    }
  };

  const handleStartRound = () => {
    setGameOverTitle(null);
    setGameOverDetail(null);
    if (activeGame === 'hoops') {
      if (isMultiplayer) {
        onHoopsStart();
      } else {
        setLocalHoopsStarted(true);
        setRoundKey((k) => k + 1);
      }
      sound.playArcadeCoin();
    } else if (activeGame === 'whackamole') {
      if (isMultiplayer) {
        onMoleStart();
      } else {
        setLocalMoleStarted(true);
        setRoundKey((k) => k + 1);
      }
      sound.playArcadeCoin();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-2 sm:p-4">
      <div className="w-full max-w-2xl max-h-[94dvh] overflow-y-auto touch-pan-y rounded-2xl bg-slate-900 border-2 border-sky-400/70 shadow-2xl p-3 sm:p-5 text-white">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500 text-slate-950 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-sky-300 leading-tight">Pixel Arcade Center</h2>
              <p className="text-[11px] text-slate-400">{machine.title} · {machine.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLeaderboard((v) => !v)}
              className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                showLeaderboard
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-white/15'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Leaderboard</span>
            </button>
            <div className="px-2.5 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-bold tabular-nums flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              <span>{coins}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center"
              aria-label="Close Arcade"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cabinet Switcher Tabs with Live Seat Status */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          {ARCADE_MACHINES.map((m) => {
            let statusText = 'Free';
            if (m.id === 'airhockey') {
              const taken = (ah.seat0 ? 1 : 0) + (ah.seat1 ? 1 : 0);
              statusText = taken === 2 ? '2/2 Full' : `${taken}/2 Playing`;
            } else if (m.id === 'hoops') {
              statusText = hoopsState.playerId ? `In Use` : '1/1 Open';
            } else if (m.id === 'whackamole') {
              statusText = moleState.playerId ? `In Use` : '1/1 Open';
            }
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => switchTab(m.id)}
                className={`min-h-[48px] px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors flex flex-col items-center justify-center ${
                  activeGame === m.id
                    ? 'bg-sky-400 text-slate-950 border-white shadow-md'
                    : 'bg-slate-800 text-slate-200 border-white/10 hover:bg-slate-700'
                }`}
              >
                <span className="truncate max-w-full">{m.title}</span>
                <span className={`text-[10px] font-semibold ${activeGame === m.id ? 'text-slate-800' : 'text-slate-400'}`}>
                  {statusText}
                </span>
              </button>
            );
          })}
        </div>

        {/* Position & Seat Bar (Multiplayer Occupancy Controls) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-800/70 border border-white/10 mb-2.5 text-xs">
          {activeGame === 'airhockey' && (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <Users className="w-4 h-4 text-sky-300 shrink-0" />
                <button
                  type="button"
                  disabled={isMultiplayer && Boolean(ah.seat0) && ah.seat0 !== localPlayerId}
                  onClick={() => isMultiplayer && onSelectGame('airhockey', ah.seat0 === localPlayerId ? -1 : 0)}
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    amAhSeat0
                      ? 'bg-rose-500 text-white border-rose-300'
                      : ah.seat0
                        ? 'bg-slate-900 text-slate-400 border-white/10 opacity-75'
                        : 'bg-slate-700 hover:bg-rose-500/80 text-white border-white/20'
                  }`}
                >
                  P1: {isMultiplayer ? (ah.seat0Name || 'Join Seat 1') : 'You'}
                </button>
                <button
                  type="button"
                  disabled={isMultiplayer && Boolean(ah.seat1) && ah.seat1 !== localPlayerId}
                  onClick={() => isMultiplayer && onSelectGame('airhockey', ah.seat1 === localPlayerId ? -1 : 1)}
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    amAhSeat1
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : ah.seat1
                        ? 'bg-slate-900 text-slate-400 border-white/10 opacity-75'
                        : 'bg-slate-700 hover:bg-sky-500/80 text-white border-white/20'
                  }`}
                >
                  P2: {isMultiplayer ? (ah.seat1Name || 'Join Seat 2 (vs AI)') : 'Neon AI'}
                </button>
              </div>
              {amAhSpectator && (
                <span className="text-[11px] font-bold text-amber-300">Spectating (Both Seats Full)</span>
              )}
            </>
          )}

          {activeGame === 'hoops' && (
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-orange-400" />
                <span>
                  Station:{' '}
                  <strong className="text-orange-300">
                    {isMultiplayer
                      ? hoopsState.playerId
                        ? hoopsState.playerId === localPlayerId
                          ? 'Your Turn'
                          : `Occupied by ${hoopsState.playerName}`
                        : 'Open (Ready)'
                      : 'Solo Practice'}
                  </strong>
                </span>
              </div>
              {isMultiplayer && (
                <button
                  type="button"
                  disabled={Boolean(hoopsState.playerId && hoopsState.playerId !== localPlayerId)}
                  onClick={() => onSelectGame('hoops', hoopsState.playerId === localPlayerId ? -1 : 0)}
                  className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-50 font-bold"
                >
                  {hoopsState.playerId === localPlayerId ? 'Step Back' : hoopsState.playerId ? 'Spectating' : 'Claim Spot'}
                </button>
              )}
            </div>
          )}

          {activeGame === 'whackamole' && (
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-rose-400" />
                <span>
                  Station:{' '}
                  <strong className="text-rose-300">
                    {isMultiplayer
                      ? moleState.playerId
                        ? moleState.playerId === localPlayerId
                          ? 'Your Turn'
                          : `Occupied by ${moleState.playerName}`
                        : 'Open (Ready)'
                      : 'Solo Practice'}
                  </strong>
                </span>
              </div>
              {isMultiplayer && (
                <button
                  type="button"
                  disabled={Boolean(moleState.playerId && moleState.playerId !== localPlayerId)}
                  onClick={() => onSelectGame('whackamole', moleState.playerId === localPlayerId ? -1 : 0)}
                  className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-50 font-bold"
                >
                  {moleState.playerId === localPlayerId ? 'Step Back' : moleState.playerId ? 'Spectating' : 'Claim Spot'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Live Score, Personal Best & Room Best Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/85 border border-white/10 mb-3 text-xs">
          <div className="font-bold text-white tabular-nums">
            Score: <span className="text-amber-300">{hudScore}</span>
            {hudSub && <span className="text-slate-400 ml-2">({hudSub})</span>}
          </div>
          <div className="flex items-center gap-3 font-bold tabular-nums">
            <span className="text-emerald-300">PB: {personalBest}</span>
            <span className="flex items-center gap-1 text-amber-300">
              <Crown className="w-3.5 h-3.5" />
              Top: {highScore.score} ({highScore.playerName})
            </span>
          </div>
        </div>

        {/* Optional Expanded Per-Game Leaderboard */}
        {showLeaderboard && (
          <div className="mb-3 rounded-xl bg-slate-950/90 border border-amber-400/35 p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                <span>{machine.title} Leaderboard</span>
              </div>
              <span className="text-[11px] text-emerald-300 font-bold">Your Personal Best: {personalBest}</span>
            </div>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-slate-400">No scores recorded yet. Set the first record!</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {leaderboard.slice(0, 6).map((entry, idx) => (
                  <div
                    key={`${entry.playerId}-${idx}`}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs ${
                      entry.playerId === localPlayerId ? 'bg-sky-500/20 border border-sky-400/40' : 'bg-slate-900'
                    }`}
                  >
                    <span className="font-semibold truncate">
                      #{idx + 1} {entry.playerName}
                    </span>
                    <span className="font-bold text-amber-300 tabular-nums">{entry.score}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Interactive Game Canvas */}
        <div className="relative flex justify-center">
          <canvas
            ref={canvasRef}
            width={420}
            height={420}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            className="w-full max-w-[min(400px,56dvh)] aspect-square rounded-xl border-2 border-white/20 bg-slate-950 touch-none cursor-crosshair"
          />

          {gameOverTitle && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/84 rounded-xl p-5 text-center">
              <div className="font-display text-2xl font-bold text-amber-300 mb-1">{gameOverTitle}</div>
              {gameOverDetail && <p className="text-xs text-slate-200 mb-4 max-w-xs">{gameOverDetail}</p>}
              {(activeGame === 'airhockey' ? !amAhSpectator : activeGame === 'hoops' ? amHoopsOwner : amMoleOwner) && (
                <button
                  type="button"
                  onClick={() => {
                    setGameOverTitle(null);
                    setGameOverDetail(null);
                    if (activeGame === 'airhockey') {
                      if (isMultiplayer) onAirHockeyReset();
                      else setRoundKey((k) => k + 1);
                    } else {
                      handleStartRound();
                    }
                  }}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{activeGame === 'airhockey' ? 'Rematch' : 'Play Again'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Game-Specific Action & Touch Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {activeGame === 'airhockey' && (
            <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>Drag paddle on table or use WASD / Arrow keys. First to 5 wins!</span>
              <button
                type="button"
                disabled={amAhSpectator}
                onClick={() => {
                  setGameOverTitle(null);
                  setGameOverDetail(null);
                  if (isMultiplayer) onAirHockeyReset();
                  else setRoundKey((k) => k + 1);
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 font-bold text-white border border-white/15 shrink-0 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset / Rematch</span>
              </button>
            </div>
          )}

          {activeGame === 'hoops' && (
            <div className="w-full space-y-2">
              {canStartHoops ? (
                <button
                  type="button"
                  onClick={handleStartRound}
                  className="w-full min-h-[48px] rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-display font-bold text-base shadow-lg flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start 45s Shootout</span>
                </button>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onPointerDown={() => (touchFlagsRef.current.left = true)}
                    onPointerUp={() => (touchFlagsRef.current.left = false)}
                    onPointerLeave={() => (touchFlagsRef.current.left = false)}
                    className="min-h-[46px] rounded-xl bg-slate-800 active:bg-orange-500 font-bold text-xs border border-white/15"
                  >
                    Aim Higher (A)
                  </button>
                  <button
                    type="button"
                    disabled={!amHoopsOwner}
                    onPointerDown={() => (touchFlagsRef.current.shoot = true)}
                    onPointerUp={() => (touchFlagsRef.current.shoot = false)}
                    onPointerLeave={() => (touchFlagsRef.current.shoot = false)}
                    className="min-h-[46px] rounded-xl bg-orange-500 active:bg-orange-400 disabled:opacity-40 text-white font-bold text-xs shadow"
                  >
                    Hold & Throw (Space)
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => (touchFlagsRef.current.right = true)}
                    onPointerUp={() => (touchFlagsRef.current.right = false)}
                    onPointerLeave={() => (touchFlagsRef.current.right = false)}
                    className="min-h-[46px] rounded-xl bg-slate-800 active:bg-orange-500 font-bold text-xs border border-white/15"
                  >
                    Aim Lower (D)
                  </button>
                </div>
              )}
              <p className="text-[11px] text-slate-400 text-center">
                Drag/swipe on court to aim arc &amp; throw, or use A/D + Hold Space. Balls roll down the return ramp!
              </p>
            </div>
          )}

          {activeGame === 'whackamole' && (
            <div className="w-full space-y-2">
              {canStartMole ? (
                <button
                  type="button"
                  onClick={handleStartRound}
                  className="w-full min-h-[48px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-display font-bold text-base shadow-lg flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start 35s Whack-a-Mole!</span>
                </button>
              ) : (
                <p className="text-xs text-slate-300 text-center">
                  Tap/Click moles directly or press keys <span className="font-mono text-amber-300">QWE / ASD / ZXC</span> (or <span className="font-mono text-amber-300">1-9</span>). Avoid red TNT moles!
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
