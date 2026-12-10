import { DEFAULT_PREFS, SCHEMA_VERSION } from './config/defaults.js';
import { deepMerge, isObject } from './utils.js';

export const KEYS = {
  version: 'pomo.version',
  prefs: 'pomo.prefs',
  sessions: 'pomo.sessions',
  customPalettes: 'pomo.customPalettes',
};

const SESSION_TYPES = ['work', 'short_break', 'long_break'];
const memory = new Map();
let persistent = true;

function read(key) {
  try {
    const raw = persistent ? localStorage.getItem(key) : memory.get(key);
    return raw == null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function write(key, value) {
  const raw = JSON.stringify(value);
  try {
    if (persistent) localStorage.setItem(key, raw);
    else memory.set(key, raw);
    return true;
  } catch (err) {
    console.warn(`[storage] could not save ${key}`, err);
    return false;
  }
}
export function initStorage() {
  try {
    const probe = '__pomo_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
  } catch {
    persistent = false;
    console.warn('[storage] localStorage unavailable — data will not be saved after this visit.');
  }

  const version = read(KEYS.version);
  if (version == null) {
    write(KEYS.version, SCHEMA_VERSION);
  } else if (version < SCHEMA_VERSION) {
    migrate(version);
  }
  return { persistent };
}

function migrate(fromVersion) {
  write(KEYS.version, SCHEMA_VERSION);
  console.info(`[storage] migrated data from v${fromVersion} to v${SCHEMA_VERSION}`);
}

// prefs
const SOURCE_KINDS = ['none', 'builtin', 'upload'];
function mergePrefs(saved) {
  const prefs = deepMerge(DEFAULT_PREFS, isObject(saved) ? saved : {});
  const src = saved?.audio?.source;
  if (isObject(src) && SOURCE_KINDS.includes(src.kind)) {
    prefs.audio.source = src.kind !== 'none' && typeof src.trackId === 'string'
      ? { kind: src.kind, trackId: src.trackId }
      : { kind: 'none' };
  }
  return prefs;
}

export function loadPrefs() {
  return mergePrefs(read(KEYS.prefs));
}

export function savePrefs(prefs) {
  return write(KEYS.prefs, prefs);
}

// sessions
export function isValidSession(s) {
  return isObject(s)
    && typeof s.id === 'string'
    && SESSION_TYPES.includes(s.type)
    && typeof s.plannedMin === 'number'
    && !Number.isNaN(Date.parse(s.startedAt))
    && !Number.isNaN(Date.parse(s.endedAt))
    && typeof s.completed === 'boolean';
}

export function loadSessions() {
  const all = read(KEYS.sessions);
  return Array.isArray(all) ? all.filter(isValidSession) : [];
}

export function addSession(session) {
  if (!isValidSession(session)) {
    console.warn('[storage] refusing to save invalid session', session);
    return false;
  }
  const all = loadSessions();
  all.push(session);
  return write(KEYS.sessions, all);
}

export function clearSessions() {
  return write(KEYS.sessions, []);
}

// palettes

export function loadCustomPalettes() {
  const all = read(KEYS.customPalettes);
  return Array.isArray(all) ? all : [];
}

export function saveCustomPalettes(palettes) {
  return write(KEYS.customPalettes, palettes);
}

// export
export function exportData() {
  return JSON.stringify({
    app: 'mypomo',
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    prefs: loadPrefs(),
    sessions: loadSessions(),
    customPalettes: loadCustomPalettes(),
  }, null, 2);
}

// import
export function importData(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  if (!isObject(data) || data.app !== 'mypomo') {
    throw new Error("That file isn't a MyPomo export.");
  }
  if (typeof data.version !== 'number' || data.version > SCHEMA_VERSION) {
    throw new Error('That export comes from a newer version of MyPomo.');
  }

  const prefs = mergePrefs(data.prefs);
  const rawSessions = Array.isArray(data.sessions) ? data.sessions : [];
  const sessions = rawSessions.filter(isValidSession);
  const palettes = Array.isArray(data.customPalettes) ? data.customPalettes : [];

  write(KEYS.prefs, prefs);
  write(KEYS.sessions, sessions);
  write(KEYS.customPalettes, palettes);

  return { prefs, imported: sessions.length, skipped: rawSessions.length - sessions.length };
}

export function resetAll() {
  for (const key of Object.values(KEYS)) {
    try { persistent ? localStorage.removeItem(key) : memory.delete(key); } catch { /* ignore */ }
  }
  write(KEYS.version, SCHEMA_VERSION);
}
