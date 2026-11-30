// Lightweight localStorage helpers for the mock session + UI settings.

const SESSION_KEY = "musiclab.session";
/** Settings are stored per account under `musiclab.settings.<userId>`; the bare key is the old global one. */
const SETTINGS_KEY = "musiclab.settings";

export interface AppSettings {
  emailNotifications: boolean;
  defaultPrivacy: "public" | "private";
  snapToGrid: boolean;
  autoScroll: boolean;
  hqPreview: boolean;
  /** Admin-only preferences */
  adminAlerts?: boolean;
  compactTables?: boolean;
  autoRefreshDashboard?: boolean;
  enhancedAuditTrail?: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  emailNotifications: true,
  defaultPrivacy: "public",
  snapToGrid: true,
  autoScroll: true,
  hqPreview: true,
  adminAlerts: true,
  compactTables: false,
  autoRefreshDashboard: true,
  enhancedAuditTrail: false,
};

export function getSessionUserId(): string | null {
  return localStorage.getItem(SESSION_KEY);
}

export function setSessionUserId(id: string | null) {
  if (id) localStorage.setItem(SESSION_KEY, id);
  else localStorage.removeItem(SESSION_KEY);
}

function settingsKey(userId: string): string {
  return `${SETTINGS_KEY}.${userId}`;
}

function parseSettings(raw: string | null): AppSettings | null {
  if (!raw) return null;
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return null;
  }
}

/**
 * Settings of the signed-in account. Signed out → defaults.
 * The old single global key is handed to the first account that reads settings, then removed.
 */
export function getSettings(): AppSettings {
  const userId = getSessionUserId();
  if (!userId) return { ...DEFAULT_SETTINGS };
  const own = parseSettings(localStorage.getItem(settingsKey(userId)));
  if (own) return own;
  const legacyRaw = localStorage.getItem(SETTINGS_KEY);
  const legacy = parseSettings(legacyRaw);
  if (legacy && legacyRaw) {
    localStorage.setItem(settingsKey(userId), legacyRaw);
    localStorage.removeItem(SETTINGS_KEY);
    return legacy;
  }
  return { ...DEFAULT_SETTINGS };
}

/** Write settings for a specific account (used to hydrate from the server after login). */
export function writeSettingsFor(userId: string, settings: Partial<AppSettings>) {
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  localStorage.setItem(settingsKey(userId), JSON.stringify(merged));
  window.dispatchEvent(new Event("musiclab-settings"));
}

export function saveSettings(settings: AppSettings) {
  const userId = getSessionUserId();
  if (!userId) return;
  writeSettingsFor(userId, settings);
}
