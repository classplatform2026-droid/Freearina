import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crosshair,
  Flame,
  Hand,
  LogOut,
  Move,
  Repeat,
  Rocket,
  RotateCcw,
  RotateCw,
  Sparkles,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { WEAPONS, WeaponId, isMeleeWeapon } from '../shared/gameConfig';
import { ControlLayoutMode, HudPreferences } from '../shared/hudPreferences';

interface MobileControlsProps {
  visible: boolean;
  exploreMode: boolean;
  nearbyDoorLabel: string | null;
  interactActionLabel: string | null;
  holdingBall: boolean;
  ridingSkateboard: boolean;
  holdingItem: boolean;
  isRiding: boolean;
  ridePhase: string | null;
  rideThirdPerson: boolean;
  currentWeapon: WeaponId;
  hudPrefs: HudPreferences;
  customizing: boolean;
  onUpdateHudPrefs: (patch: Partial<HudPreferences>) => void;
  onResetHudPrefs: () => void;
  onCloseCustomizer: () => void;
  onJoystick: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onShootChange: (shooting: boolean) => void;
  onShootBall: () => void;
  onSkateTrick: () => void;
  onUseHeldItem: () => void;
  onToggleRideCamera: () => void;
  onLaunchRide: () => void;
  onJump: () => void;
  onReload: () => void;
  onCycleWeapon: () => void;
  onSprintChange: (sprinting: boolean) => void;
  onInteractDoor: () => void;
  inKart: boolean;
  isRaceMode: boolean;
  kartBoostFuel: number;
  kartDrifting: boolean;
  kartBoosting: boolean;
  onKartInput: (patch: Partial<{ steer: number; throttle: number; brake: number; handbrake: boolean; boost: boolean }>) => void;
  onExitKart: () => void;
  isFerrisRide?: boolean;
  ferrisPosture?: 'sit' | 'stand';
  onFerrisSitStand?: () => void;
  onFerrisNextCabin?: () => void;
}

function clampOffset(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(-160, Math.min(160, Math.round(x))),
    y: Math.max(-160, Math.min(80, Math.round(y))),
  };
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  exploreMode,
  nearbyDoorLabel,
  interactActionLabel,
  holdingBall,
  ridingSkateboard,
  holdingItem,
  isRiding,
  ridePhase,
  rideThirdPerson,
  currentWeapon,
  hudPrefs,
  customizing,
  onUpdateHudPrefs,
  onResetHudPrefs,
  onCloseCustomizer,
  onJoystick,
  onLookDelta,
  onShootChange,
  onShootBall,
  onSkateTrick,
  onUseHeldItem,
  onToggleRideCamera,
  onLaunchRide,
  onJump,
  onReload,
  onCycleWeapon,
  onSprintChange,
  onInteractDoor,
  inKart,
  isRaceMode,
  kartBoostFuel,
  kartDrifting,
  kartBoosting,
  onKartInput,
  onExitKart,
  isFerrisRide = false,
  ferrisPosture = 'sit',
  onFerrisSitStand,
  onFerrisNextCabin,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });
  const [sprintOn, setSprintOn] = useState(false);
  const [shooting, setShooting] = useState(false);
  const [steerLeftHeld, setSteerLeftHeld] = useState(false);
  const [steerRightHeld, setSteerRightHeld] = useState(false);
  const [gasHeld, setGasHeld] = useState(false);
  const [brakeHeld, setBrakeHeld] = useState(false);
  const [driftHeld, setDriftHeld] = useState(false);
  const [nitroHeld, setNitroHeld] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  const dragTargetRef = useRef<'joystick' | 'actions' | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragStartRef = useRef({ clientX: 0, clientY: 0, baseX: 0, baseY: 0 });
  const onKartInputRef = useRef(onKartInput);
  onKartInputRef.current = onKartInput;

  useEffect(() => {
    if (!inKart || customizing) {
      setSteerLeftHeld(false);
      setSteerRightHeld(false);
      setGasHeld(false);
      setBrakeHeld(false);
      setDriftHeld(false);
      setNitroHeld(false);
      onKartInputRef.current({ steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false });
    }
  }, [inKart, customizing]);

  if (!visible && !customizing) return null;

  const isLefty = hudPrefs.controlLayout === 'lefty';
  const isCompact = hudPrefs.controlLayout === 'compact';
  const maxRadius = 38;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (customizing) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragTargetRef.current = 'joystick';
      dragPointerIdRef.current = e.pointerId;
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        baseX: hudPrefs.joystickOffset.x,
        baseY: hudPrefs.joystickOffset.y,
      };
      return;
    }
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const dx = cx - joyOrigin.current.x;
    const dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky, active: true });
    onJoystick(kx / maxRadius, ky / maxRadius);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (customizing && dragTargetRef.current === 'joystick' && dragPointerIdRef.current === e.pointerId) {
      e.stopPropagation();
      const dx = e.clientX - dragStartRef.current.clientX;
      const dy = e.clientY - dragStartRef.current.clientY;
      onUpdateHudPrefs({
        joystickOffset: clampOffset(dragStartRef.current.baseX + dx, dragStartRef.current.baseY + dy),
      });
      return;
    }
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (customizing && dragTargetRef.current === 'joystick' && dragPointerIdRef.current === e.pointerId) {
      e.stopPropagation();
      dragTargetRef.current = null;
      dragPointerIdRef.current = null;
      return;
    }
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onJoystick(0, 0);
  };

  const handleActionsDragDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!customizing) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragTargetRef.current = 'actions';
    dragPointerIdRef.current = e.pointerId;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      baseX: hudPrefs.actionsOffset.x,
      baseY: hudPrefs.actionsOffset.y,
    };
  };

  const handleActionsDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!customizing || dragTargetRef.current !== 'actions' || dragPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    onUpdateHudPrefs({
      actionsOffset: clampOffset(dragStartRef.current.baseX + dx, dragStartRef.current.baseY + dy),
    });
  };

  const handleActionsDragUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!customizing || dragTargetRef.current !== 'actions' || dragPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    dragTargetRef.current = null;
    dragPointerIdRef.current = null;
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (customizing || lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx * 1.4, dy * 1.4);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const showControls = visible || customizing;
  const controlOpacity = customizing ? 0.95 : hudPrefs.hudOpacity;
  const btnBase =
    'rounded-full bg-slate-950/65 backdrop-blur-sm border border-white/20 text-white shadow-md flex items-center justify-center active:scale-95 transition-transform';

  const contextButtons = (
    <div className={`flex items-center gap-1.5 ${isLefty ? 'justify-start' : 'justify-end'}`}>
      {(interactActionLabel || nearbyDoorLabel) && (
        <button
          type="button"
          onPointerDown={(e) => {
            if (customizing) return;
            e.stopPropagation();
            onInteractDoor();
          }}
          className="h-10 min-w-[44px] px-3 rounded-full bg-amber-400/90 border border-white/40 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95"
        >
          <Hand className="w-3.5 h-3.5" />
          <span>{interactActionLabel || 'Use'}</span>
        </button>
      )}

      {holdingItem && !isRiding && (
        <button
          type="button"
          onPointerDown={(e) => {
            if (customizing) return;
            e.stopPropagation();
            onUseHeldItem();
          }}
          className="h-10 min-w-[44px] px-3 rounded-full bg-emerald-400/90 border border-white/40 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Use</span>
        </button>
      )}

      {!isRiding && interactActionLabel === 'Board Cabin' && onFerrisNextCabin && (
        <button
          type="button"
          onPointerDown={(e) => {
            if (customizing) return;
            e.stopPropagation();
            onFerrisNextCabin();
          }}
          className="h-10 min-w-[44px] px-3 rounded-full bg-sky-400 border border-white/40 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95"
        >
          <Repeat className="w-3.5 h-3.5" />
          <span>Next</span>
        </button>
      )}

      {isRiding && isFerrisRide && onFerrisSitStand && (
        <button
          type="button"
          onPointerDown={(e) => {
            if (customizing) return;
            e.stopPropagation();
            onFerrisSitStand();
          }}
          className="h-10 min-w-[44px] px-3 rounded-full bg-violet-400 border border-white/40 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95"
        >
          <span>{ferrisPosture === 'sit' ? 'Stand' : 'Sit'}</span>
        </button>
      )}

      {isRiding && (
        <button
          type="button"
          onPointerDown={(e) => {
            if (customizing) return;
            e.stopPropagation();
            onToggleRideCamera();
          }}
          className="h-10 min-w-[44px] px-3 rounded-full bg-sky-400/90 border border-white/40 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95"
        >
          <Video className="w-3.5 h-3.5" />
          <span>{rideThirdPerson ? '1st' : '3rd'}</span>
        </button>
      )}

      {isRiding && ridePhase === 'boarding' && (
        <button
          type="button"
          onPointerDown={(e) => {
            if (customizing) return;
            e.stopPropagation();
            onLaunchRide();
          }}
          className="h-10 min-w-[44px] px-3 rounded-full bg-emerald-400/90 border border-white/40 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>Go</span>
        </button>
      )}

      {ridingSkateboard && !isRiding && (
        <button
          type="button"
          onPointerDown={(e) => {
            if (customizing) return;
            e.stopPropagation();
            onSkateTrick();
          }}
          className="h-10 min-w-[44px] px-3 rounded-full bg-sky-400/90 border border-white/40 text-slate-950 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Flip</span>
        </button>
      )}
    </div>
  );

  const primaryFireButton = holdingBall ? (
    <button
      type="button"
      aria-label="Shoot basketball"
      onPointerDown={(e) => {
        if (customizing) return;
        e.stopPropagation();
        onShootBall();
      }}
      className="w-[60px] h-[60px] rounded-full bg-orange-500/85 border-2 border-white/55 text-white font-display font-bold text-xs flex flex-col items-center justify-center shadow-lg active:scale-95"
    >
      <Crosshair className="w-5 h-5" />
      <span className="text-[10px]">Shoot</span>
    </button>
  ) : !exploreMode ? (
    <button
      type="button"
      aria-label="Fire"
      onPointerDown={(e) => {
        if (customizing) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setShooting(true);
        onShootChange(true);
      }}
      onPointerUp={(e) => {
        if (customizing) return;
        e.stopPropagation();
        setShooting(false);
        onShootChange(false);
      }}
      onPointerCancel={() => {
        setShooting(false);
        onShootChange(false);
      }}
      className={`w-[60px] h-[60px] rounded-full border-2 border-white/50 text-white flex flex-col items-center justify-center shadow-lg transition-transform ${
        shooting ? 'bg-rose-600/95 scale-95' : 'bg-rose-500/80'
      }`}
    >
      <Crosshair className="w-6 h-6" />
    </button>
  ) : null;

  const jumpButton = (
    <button
      type="button"
      aria-label={ridingSkateboard ? 'Ollie' : 'Jump'}
      onPointerDown={(e) => {
        if (customizing) return;
        e.stopPropagation();
        onJump();
      }}
      className={`${btnBase} w-[46px] h-[46px]`}
    >
      <ArrowUp className="w-5 h-5 text-sky-300" />
    </button>
  );

  const sprintButton = (
    <button
      type="button"
      aria-label="Sprint"
      onPointerDown={(e) => {
        if (customizing) return;
        e.stopPropagation();
        const next = !sprintOn;
        setSprintOn(next);
        onSprintChange(next);
      }}
      className={`w-[44px] h-[44px] rounded-full border backdrop-blur-sm flex items-center justify-center shadow-md active:scale-95 transition-colors ${
        sprintOn
          ? 'bg-emerald-500/85 border-white/60 text-slate-950'
          : 'bg-slate-950/65 border-white/20 text-white/90'
      }`}
    >
      <Zap className="w-4 h-4" />
    </button>
  );

  const reloadButton =
    !exploreMode && !isRiding && !isMeleeWeapon(currentWeapon) ? (
      <button
        type="button"
        aria-label="Reload"
        onPointerDown={(e) => {
          if (customizing) return;
          e.stopPropagation();
          onReload();
        }}
        className={`${btnBase} w-[44px] h-[44px]`}
      >
        <RotateCw className="w-4 h-4 text-amber-300" />
      </button>
    ) : null;

  const swapButton =
    !exploreMode && !isRiding ? (
      <button
        type="button"
        aria-label="Switch weapon"
        onPointerDown={(e) => {
          if (customizing) return;
          e.stopPropagation();
          onCycleWeapon();
        }}
        className={`${btnBase} h-[44px] min-w-[44px] px-2.5 gap-1`}
      >
        <Repeat className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        <span className="text-[10px] font-bold text-white whitespace-nowrap">{WEAPONS[currentWeapon].shortName}</span>
      </button>
    ) : null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none touch-none">
      {/* Look Swipe Half-Screen Surface (Right half normally, Left half in left-handed mode) */}
      {visible && !customizing && (
        <div
          className={`absolute top-0 bottom-0 w-1/2 pointer-events-auto touch-none ${isLefty ? 'left-0' : 'right-0'}`}
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookUp}
          onPointerCancel={handleLookUp}
        />
      )}

      {showControls && inKart && !customizing ? (
        <>
          {/* Go-Kart Left/Right Steering Controls */}
          <div
            style={{ opacity: controlOpacity }}
            className="absolute bottom-[max(1.1rem,env(safe-area-inset-bottom))] left-[max(0.9rem,env(safe-area-inset-left))] flex items-center gap-2.5 pointer-events-auto touch-none"
          >
            <button
              type="button"
              aria-label="Steer Left"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setSteerLeftHeld(true);
                onKartInput({ steer: steerRightHeld ? 0 : -1 });
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setSteerLeftHeld(false);
                onKartInput({ steer: steerRightHeld ? 1 : 0 });
              }}
              onPointerCancel={() => {
                setSteerLeftHeld(false);
                onKartInput({ steer: steerRightHeld ? 1 : 0 });
              }}
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center shadow-lg transition-transform ${
                steerLeftHeld
                  ? 'bg-sky-400 border-white text-slate-950 scale-95'
                  : 'bg-slate-950/70 backdrop-blur-sm border-white/25 text-white'
              }`}
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              aria-label="Steer Right"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setSteerRightHeld(true);
                onKartInput({ steer: steerLeftHeld ? 0 : 1 });
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setSteerRightHeld(false);
                onKartInput({ steer: steerLeftHeld ? -1 : 0 });
              }}
              onPointerCancel={() => {
                setSteerRightHeld(false);
                onKartInput({ steer: steerLeftHeld ? -1 : 0 });
              }}
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center shadow-lg transition-transform ${
                steerRightHeld
                  ? 'bg-sky-400 border-white text-slate-950 scale-95'
                  : 'bg-slate-950/70 backdrop-blur-sm border-white/25 text-white'
              }`}
            >
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>

          {/* Go-Kart Right Pedals, Drift, Nitro & Optional Exit */}
          <div
            style={{ opacity: controlOpacity }}
            className="absolute bottom-[max(1.1rem,env(safe-area-inset-bottom))] right-[max(0.9rem,env(safe-area-inset-right))] flex flex-col items-end gap-2 pointer-events-auto touch-none"
          >
            <div className="flex items-center gap-2">
              {!isRaceMode && (
                <button
                  type="button"
                  aria-label="Exit Kart"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onExitKart();
                  }}
                  className="h-10 px-3 rounded-xl bg-slate-950/75 backdrop-blur-sm border border-white/20 text-amber-300 font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              )}

              <button
                type="button"
                aria-label="Drift"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDriftHeld(true);
                  onKartInput({ handbrake: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setDriftHeld(false);
                  onKartInput({ handbrake: false });
                }}
                onPointerCancel={() => {
                  setDriftHeld(false);
                  onKartInput({ handbrake: false });
                }}
                className={`h-11 px-3.5 rounded-xl border font-bold text-[11px] shadow-md transition-transform ${
                  driftHeld || kartDrifting
                    ? 'bg-amber-400 border-white text-slate-950 scale-95'
                    : 'bg-slate-950/70 backdrop-blur-sm border-white/25 text-amber-300'
                }`}
              >
                DRIFT
              </button>

              <button
                type="button"
                aria-label="Nitro Boost"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setNitroHeld(true);
                  onKartInput({ boost: true });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setNitroHeld(false);
                  onKartInput({ boost: false });
                }}
                onPointerCancel={() => {
                  setNitroHeld(false);
                  onKartInput({ boost: false });
                }}
                className={`h-11 px-3 rounded-xl border font-bold text-[11px] flex items-center gap-1 shadow-md transition-transform ${
                  nitroHeld || kartBoosting
                    ? 'bg-sky-400 border-white text-slate-950 scale-95'
                    : kartBoostFuel > 8
                      ? 'bg-slate-950/70 backdrop-blur-sm border-sky-400/50 text-sky-300'
                      : 'bg-slate-950/50 border-white/10 text-slate-500'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>NITRO</span>
              </button>
            </div>

            <div className="flex items-end gap-2">
              <button
                type="button"
                aria-label="Brake or Reverse"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setBrakeHeld(true);
                  onKartInput({ brake: 1 });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setBrakeHeld(false);
                  onKartInput({ brake: 0 });
                }}
                onPointerCancel={() => {
                  setBrakeHeld(false);
                  onKartInput({ brake: 0 });
                }}
                className={`w-13 h-13 rounded-2xl border-2 font-bold text-[11px] flex items-center justify-center shadow-lg transition-transform ${
                  brakeHeld
                    ? 'bg-rose-500 border-white text-white scale-95'
                    : 'bg-slate-950/70 backdrop-blur-sm border-rose-400/50 text-rose-300'
                }`}
              >
                BRK
              </button>

              <button
                type="button"
                aria-label="Gas Pedal"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setGasHeld(true);
                  onKartInput({ throttle: 1 });
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setGasHeld(false);
                  onKartInput({ throttle: 0 });
                }}
                onPointerCancel={() => {
                  setGasHeld(false);
                  onKartInput({ throttle: 0 });
                }}
                className={`w-16 h-16 rounded-2xl border-2 font-display font-bold text-xs flex items-center justify-center shadow-lg transition-transform ${
                  gasHeld
                    ? 'bg-emerald-400 border-white text-slate-950 scale-95'
                    : 'bg-emerald-500/80 border-white/55 text-slate-950'
                }`}
              >
                GAS
              </button>
            </div>
          </div>
        </>
      ) : (
        showControls && (
          <>
            {/* Compact Virtual Movement Joystick */}
            <div
              style={{
                opacity: controlOpacity,
                transform: `translate(${hudPrefs.joystickOffset.x}px, ${hudPrefs.joystickOffset.y}px) scale(${hudPrefs.joystickScale})`,
                transformOrigin: isLefty ? 'bottom right' : 'bottom left',
              }}
              className={`absolute bottom-[max(1.1rem,env(safe-area-inset-bottom))] ${
                isLefty
                  ? 'right-[max(0.9rem,env(safe-area-inset-right))]'
                  : 'left-[max(0.9rem,env(safe-area-inset-left))]'
              } w-24 h-24 rounded-full border bg-slate-950/35 backdrop-blur-[2px] flex items-center justify-center pointer-events-auto touch-none ${
                customizing ? 'border-amber-400 ring-2 ring-amber-400/40 cursor-grab' : 'border-white/20'
              }`}
              onPointerDown={handleJoyDown}
              onPointerMove={handleJoyMove}
              onPointerUp={handleJoyUp}
              onPointerCancel={handleJoyUp}
            >
              {customizing && (
                <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-bold flex items-center gap-0.5 whitespace-nowrap">
                  <Move className="w-2.5 h-2.5" /> Move
                </span>
              )}
              <div
                className={`w-10 h-10 rounded-full border shadow-md transition-transform duration-75 ${
                  knob.active ? 'bg-amber-400/95 border-white scale-105' : 'bg-white/75 border-white/60'
                }`}
                style={{
                  transform: `translate(${knob.x}px, ${knob.y}px)`,
                }}
              />
            </div>

            {/* Compact Action Buttons Cluster */}
            <div
              onPointerDown={handleActionsDragDown}
              onPointerMove={handleActionsDragMove}
              onPointerUp={handleActionsDragUp}
              onPointerCancel={handleActionsDragUp}
              style={{
                opacity: controlOpacity,
                transform: `translate(${hudPrefs.actionsOffset.x}px, ${hudPrefs.actionsOffset.y}px) scale(${hudPrefs.buttonScale})`,
                transformOrigin: isLefty ? 'bottom left' : 'bottom right',
              }}
              className={`absolute bottom-[max(1.1rem,env(safe-area-inset-bottom))] ${
                isLefty
                  ? 'left-[max(0.9rem,env(safe-area-inset-left))]'
                  : 'right-[max(0.9rem,env(safe-area-inset-right))]'
              } pointer-events-auto touch-none ${
                customizing ? 'p-2 rounded-2xl border border-dashed border-sky-400 bg-slate-950/35 cursor-grab' : ''
              }`}
            >
              {customizing && (
                <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-sky-400 text-slate-950 text-[9px] font-bold flex items-center gap-0.5 whitespace-nowrap">
                  <Move className="w-2.5 h-2.5" /> Buttons
                </span>
              )}

              {isCompact ? (
                <div className={`flex flex-col gap-2 ${isLefty ? 'items-start' : 'items-end'}`}>
                  {contextButtons}
                  <div className="flex items-center gap-2">
                    {sprintButton}
                    {swapButton}
                    {reloadButton}
                  </div>
                  {!isRiding && (
                    <div className="flex items-end gap-2.5">
                      {jumpButton}
                      {primaryFireButton}
                    </div>
                  )}
                </div>
              ) : (
                /* Ergonomic Arc Layout (or Mirrored Lefty Arc) */
                <div className="relative w-[178px] h-[156px]">
                  <div className={`absolute bottom-[122px] ${isLefty ? 'left-0' : 'right-0'}`}>
                    {contextButtons}
                  </div>

                  {!isRiding && (
                    <>
                      <div className={`absolute bottom-0 ${isLefty ? 'left-0' : 'right-0'}`}>{primaryFireButton}</div>
                      <div className={`absolute bottom-[4px] ${isLefty ? 'left-[70px]' : 'right-[70px]'}`}>
                        {jumpButton}
                      </div>
                    </>
                  )}

                  <div className={`absolute bottom-[6px] ${isLefty ? 'left-[124px]' : 'right-[124px]'}`}>
                    {sprintButton}
                  </div>

                  {reloadButton && (
                    <div className={`absolute bottom-[58px] ${isLefty ? 'left-[60px]' : 'right-[60px]'}`}>
                      {reloadButton}
                    </div>
                  )}

                  {swapButton && (
                    <div className={`absolute bottom-[68px] ${isLefty ? 'left-0' : 'right-0'}`}>{swapButton}</div>
                  )}
                </div>
              )}
            </div>
          </>
        )
      )}

      {/* HUD Customization Floating Panel */}
      {customizing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none p-3">
          <div className="pointer-events-auto w-full max-w-xs rounded-xl bg-slate-950/92 backdrop-blur-md border border-white/15 p-3.5 shadow-2xl text-white space-y-3 max-h-[82dvh] overflow-y-auto touch-pan-y">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div>
                <h3 className="font-display text-sm font-bold text-white">Customize HUD</h3>
                <p className="text-[10px] text-slate-400">Drag joystick &amp; buttons directly on screen</p>
              </div>
              <button
                type="button"
                onClick={onCloseCustomizer}
                aria-label="Close HUD Customizer"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-300 mb-1.5">Control Layout</div>
              <div className="grid grid-cols-3 gap-1.5">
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
                    className={`h-8 rounded-lg text-[11px] font-semibold border transition-colors ${
                      hudPrefs.controlLayout === item.id
                        ? 'bg-sky-400 border-white/50 text-slate-950 font-bold'
                        : 'bg-slate-900 border-white/12 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-[11px]">
              <div>
                <div className="flex justify-between text-slate-300 mb-0.5">
                  <span>Button Size</span>
                  <span className="font-mono-nums text-white">{Math.round(hudPrefs.buttonScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.75"
                  max="1.3"
                  step="0.05"
                  value={hudPrefs.buttonScale}
                  onChange={(e) => onUpdateHudPrefs({ buttonScale: Number(e.target.value) })}
                  className="w-full accent-sky-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-0.5">
                  <span>Joystick Size</span>
                  <span className="font-mono-nums text-white">{Math.round(hudPrefs.joystickScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.75"
                  max="1.3"
                  step="0.05"
                  value={hudPrefs.joystickScale}
                  onChange={(e) => onUpdateHudPrefs({ joystickScale: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-0.5">
                  <span>HUD Opacity</span>
                  <span className="font-mono-nums text-white">{Math.round(hudPrefs.hudOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.45"
                  max="1.0"
                  step="0.05"
                  value={hudPrefs.hudOpacity}
                  onChange={(e) => onUpdateHudPrefs({ hudOpacity: Number(e.target.value) })}
                  className="w-full accent-emerald-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={onResetHudPrefs}
                className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={onCloseCustomizer}
                className="h-8 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
