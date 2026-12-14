import { WORKOUT_BY_ID } from '../data/workouts';
import { buildCustomWorkout, sanitizeQuickConfig } from './customWorkout';
import { getCustomWorkout, getPreferences } from './storage';
import { newSeed } from './random';

const PENDING_KEY = 'thaicoach:pending';

/** Keep an unsaved generated workout so the player can open it (this tab only). */
export function setPendingWorkout(workout) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(workout));
    return true;
  } catch {
    return false;
  }
}

export function getPendingWorkout() {
  try {
    const w = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null');
    return w && Array.isArray(w.rounds) && w.rounds.length ? w : null;
  } catch {
    return null;
  }
}

/** Any workout the app knows about: library, saved custom or pending generated. */
export function findWorkout(id) {
  if (!id) return null;
  if (WORKOUT_BY_ID[id]) return WORKOUT_BY_ID[id];
  if (id.startsWith('custom-')) return getCustomWorkout(id);
  if (id === 'pending') return getPendingWorkout();
  return null;
}

/** Union of focus tags used by a workout's rounds (for analytics). */
export function workoutFocusTags(workout) {
  const tags = new Set();
  for (const r of workout.rounds) {
    (r.focus ?? []).forEach((t) => tags.add(t));
    (r.blocks ?? []).forEach((b) => (b.focus ?? []).forEach((t) => tags.add(t)));
    if (r.mode === 'blocks' && !(r.blocks ?? []).some((b) => b.focus)) tags.add('conditioning');
    if (r.mode === 'tips') tags.add('shadowboxing');
  }
  tags.delete('mixed');
  return [...tags];
}

/** Resolve the player's workout + options from the route id and URL params. */
export function resolvePlayerSetup(id, params) {
  const prefs = getPreferences();
  const seed = Number(params.get('seed')) || newSeed();
  const planDate = params.get('plan') || null;
  if (id === 'quick') {
    const config = sanitizeQuickConfig(Object.fromEntries(params));
    return { workout: buildCustomWorkout(config), stance: config.stance, audio: config.audio, seed, planDate };
  }
  const workout = findWorkout(id);
  if (!workout) return null;
  return {
    workout,
    stance: (params.get('stance') ?? prefs.stance) === 'southpaw' ? 'southpaw' : 'orthodox',
    audio: params.has('audio') ? params.get('audio') !== '0' : prefs.audio,
    seed,
    planDate,
  };
}
