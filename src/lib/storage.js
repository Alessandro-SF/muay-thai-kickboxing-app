/**
 * Local persistence (no accounts, no server).
 *
 * Everything lives under one versioned key. Version history:
 *   1 → sessions, preferences, profile { id, createdAt }
 *   2 → adds athlete profile (onboarding), favorites, saved custom workouts,
 *       weekly plan, pacing/cue preferences and demo mode. v1 data is migrated
 *       in place; existing workout history is kept untouched.
 *
 * Records keep stable ids and a `syncedAt` field so cloud sync can be added later.
 */

const KEY = 'thaicoach:v1';
export const SCHEMA_VERSION = 2;

export const DEFAULT_PREFERENCES = {
  stance: 'orthodox',
  audio: true,
  voiceURI: '',
  voiceRate: 1.05,
  volume: 1,
  sounds: true,
  pacing: 'normal',
  customPace: 2.5,
  cuesTechnical: true,
  cuesMotivation: true,
  showNext: true,
};

export const DEFAULT_ATHLETE = {
  name: '',
  level: 'beginner',
  discipline: 'muay-thai',
  stance: 'orthodox',
  goals: ['technique', 'consistency'],
  equipment: ['none'],
  duration: 20,
  daysPerWeek: 3,
};

const listeners = new Set();
let cache = null;

export function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function emptyData() {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { id: uid(), createdAt: new Date().toISOString() },
    athlete: null,
    onboarding: null, // null = not seen, 'completed' | 'skipped' | 'demo'
    sessions: [],
    preferences: { ...DEFAULT_PREFERENCES },
    favorites: [],
    customWorkouts: [],
    plan: null,
    demoMode: false,
  };
}

/** Bring any stored shape up to the current schema without losing data. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.sessions)) return emptyData();
  const base = emptyData();
  const data = { ...base, ...raw };
  data.profile = raw.profile && raw.profile.id ? raw.profile : base.profile;
  data.preferences = { ...DEFAULT_PREFERENCES, ...(raw.preferences || {}) };
  data.favorites = Array.isArray(raw.favorites) ? raw.favorites.filter((f) => typeof f === 'string') : [];
  data.customWorkouts = Array.isArray(raw.customWorkouts) ? raw.customWorkouts.filter((w) => w && w.id && Array.isArray(w.rounds)) : [];
  data.athlete = raw.athlete ? { ...DEFAULT_ATHLETE, ...raw.athlete } : null;
  data.sessions = raw.sessions.filter((s) => s && s.id && s.startedAt);
  data.demoMode = !!raw.demoMode;
  data.schemaVersion = SCHEMA_VERSION;
  return data;
}

function safeStorage() {
  try {
    const s = window.localStorage;
    const probe = '__thaicoach_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function loadData() {
  if (cache) return cache;
  const storage = safeStorage();
  let raw = null;
  if (storage) {
    try {
      const text = storage.getItem(KEY);
      if (text) raw = JSON.parse(text);
    } catch {
      raw = null; // corrupted JSON → start fresh rather than crash
    }
  }
  cache = migrate(raw);
  return cache;
}

function save(next) {
  cache = next;
  const storage = safeStorage();
  if (storage) {
    try {
      storage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Quota exceeded or private mode: keep working in memory.
    }
  }
  listeners.forEach((fn) => fn());
}

function patch(fields) {
  save({ ...loadData(), ...fields });
}

export function subscribe(fn) {
  listeners.add(fn);
  const onStorage = (e) => {
    if (e.key === KEY) {
      cache = null;
      fn();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
}

export function getSnapshot() {
  return loadData();
}

// ── Sessions ─────────────────────────────────────────────

export function startSessionRecord(meta) {
  const data = loadData();
  const now = new Date().toISOString();
  const record = {
    id: uid(),
    workoutId: meta.workoutId,
    title: meta.title,
    category: meta.category ?? null,
    focusTags: meta.focusTags ?? [],
    intensity: meta.intensity ?? null,
    discipline: meta.discipline,
    level: meta.level,
    custom: !!meta.custom,
    source: meta.source ?? 'library',
    stance: meta.stance ?? 'orthodox',
    planDate: meta.planDate ?? null,
    startedAt: now,
    updatedAt: now,
    endedAt: null,
    status: 'in-progress',
    plannedSeconds: meta.plannedSeconds,
    elapsedSeconds: 0,
    roundsCompleted: 0,
    totalRounds: meta.totalRounds,
    syncedAt: null,
  };
  save({ ...data, sessions: [record, ...data.sessions].slice(0, 1000) });
  return record.id;
}

/** status: 'in-progress' | 'completed' | 'ended-early' */
export function updateSessionRecord(id, fields) {
  const data = loadData();
  const now = new Date().toISOString();
  const sessions = data.sessions.map((s) => {
    if (s.id !== id) return s;
    const next = { ...s, ...fields, updatedAt: now };
    if (fields.status && fields.status !== 'in-progress' && !s.endedAt) next.endedAt = now;
    return next;
  });
  save({ ...data, sessions });
}

export function clearHistory() {
  patch({ sessions: [] });
}

// ── Preferences & profile ────────────────────────────────

export function getPreferences() {
  return loadData().preferences;
}

export function setPreferences(fields) {
  const data = loadData();
  save({ ...data, preferences: { ...data.preferences, ...fields } });
}

export function setAthlete(athlete, onboarding = 'completed') {
  const data = loadData();
  const merged = { ...DEFAULT_ATHLETE, ...(data.athlete || {}), ...athlete };
  save({
    ...data,
    athlete: merged,
    onboarding,
    preferences: { ...data.preferences, stance: merged.stance },
  });
}

export function skipOnboarding() {
  patch({ onboarding: 'skipped' });
}

export function setDemoMode(on) {
  patch({ demoMode: !!on });
}

/** Erase everything stored by Thai Coach in this browser. */
export function resetAll() {
  save(emptyData());
}

// ── Favorites ────────────────────────────────────────────

export function toggleFavorite(workoutId) {
  const data = loadData();
  const has = data.favorites.includes(workoutId);
  save({ ...data, favorites: has ? data.favorites.filter((f) => f !== workoutId) : [workoutId, ...data.favorites] });
  return !has;
}

// ── Saved custom / generated workouts ────────────────────

export function saveCustomWorkout(workout) {
  const data = loadData();
  const now = new Date().toISOString();
  const id = workout.id && workout.id.startsWith('custom-') ? workout.id : `custom-${uid()}`;
  const record = { ...workout, id, custom: true, createdAt: workout.createdAt ?? now, updatedAt: now };
  const exists = data.customWorkouts.some((w) => w.id === id);
  const customWorkouts = exists ? data.customWorkouts.map((w) => (w.id === id ? record : w)) : [record, ...data.customWorkouts].slice(0, 100);
  save({ ...data, customWorkouts });
  return record;
}

export function renameCustomWorkout(id, title) {
  const data = loadData();
  save({ ...data, customWorkouts: data.customWorkouts.map((w) => (w.id === id ? { ...w, title, updatedAt: new Date().toISOString() } : w)) });
}

export function duplicateCustomWorkout(id) {
  const original = loadData().customWorkouts.find((w) => w.id === id);
  if (!original) return null;
  const { id: _old, createdAt: _c, ...rest } = original;
  return saveCustomWorkout({ ...rest, title: `${original.title} (copy)` });
}

export function deleteCustomWorkout(id) {
  const data = loadData();
  save({
    ...data,
    customWorkouts: data.customWorkouts.filter((w) => w.id !== id),
    favorites: data.favorites.filter((f) => f !== id),
  });
}

export function getCustomWorkout(id) {
  return loadData().customWorkouts.find((w) => w.id === id) ?? null;
}

// ── Weekly plan ──────────────────────────────────────────

export function setPlan(plan) {
  patch({ plan });
}

/** Test helper: drop the in-memory cache. */
export function _resetCache() {
  cache = null;
}
