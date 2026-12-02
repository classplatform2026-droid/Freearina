export type ControlLayoutMode = 'arc' | 'compact' | 'lefty';

export interface HudOffset {
  x: number;
  y: number;
}

export interface HudPreferences {
  hudVisible: boolean;
  controlLayout: ControlLayoutMode;
  buttonScale: number;
  joystickScale: number;
  hudOpacity: number;
  joystickOffset: HudOffset;
  actionsOffset: HudOffset;
  adaptiveQuality: boolean;
  showPerfOverlay: boolean;
}

const HUD_PREFS_STORAGE_KEY = 'chaos_arena_hud_prefs_v1';

export const DEFAULT_HUD_PREFERENCES: HudPreferences = {
  hudVisible: true,
  controlLayout: 'arc',
  buttonScale: 1.0,
  joystickScale: 1.0,
  hudOpacity: 0.88,
  joystickOffset: { x: 0, y: 0 },
  actionsOffset: { x: 0, y: 0 },
  adaptiveQuality: true,
  showPerfOverlay: false,
};

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function loadHudPreferences(): HudPreferences {
  try {
    const raw = localStorage.getItem(HUD_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_HUD_PREFERENCES };
    const p = JSON.parse(raw);
    const layout: ControlLayoutMode =
      p.controlLayout === 'compact' || p.controlLayout === 'lefty' ? p.controlLayout : 'arc';
    return {
      hudVisible: typeof p.hudVisible === 'boolean' ? p.hudVisible : true,
      controlLayout: layout,
      buttonScale: clampNum(p.buttonScale, 0.75, 1.3, 1.0),
      joystickScale: clampNum(p.joystickScale, 0.75, 1.3, 1.0),
      hudOpacity: clampNum(p.hudOpacity, 0.45, 1.0, 0.88),
      joystickOffset: {
        x: clampNum(p.joystickOffset?.x, -160, 160, 0),
        y: clampNum(p.joystickOffset?.y, -160, 80, 0),
      },
      actionsOffset: {
        x: clampNum(p.actionsOffset?.x, -160, 160, 0),
        y: clampNum(p.actionsOffset?.y, -160, 80, 0),
      },
      adaptiveQuality: typeof p.adaptiveQuality === 'boolean' ? p.adaptiveQuality : true,
      showPerfOverlay: typeof p.showPerfOverlay === 'boolean' ? p.showPerfOverlay : false,
    };
  } catch {
    return { ...DEFAULT_HUD_PREFERENCES };
  }
}

export function saveHudPreferences(prefs: HudPreferences): void {
  try {
    localStorage.setItem(HUD_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}
