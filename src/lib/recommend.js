/**
 * Rule-based workout recommendations from the athlete profile and history.
 * Transparent scoring — no AI involved.
 */
import { WORKOUTS } from '../data/workouts';
import { fitsEquipment } from '../data/categories';
import { DEFAULT_ATHLETE } from './storage';
import { dayKey } from './stats';
import { hashSeed } from './random';

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const CROSS_DISCIPLINE = ['fundamentals', 'boxing', 'defense', 'conditioning'];

/** Score one workout for an athlete. Higher is better; -Infinity means unsuitable. */
export function scoreWorkout(workout, athlete = DEFAULT_ATHLETE, { recentIds = [], favorites = [] } = {}) {
  const a = { ...DEFAULT_ATHLETE, ...athlete };
  if (!fitsEquipment(workout, a.equipment)) return -Infinity;
  if (workout.equipment.includes('pads') && !a.equipment.includes('pads')) return -Infinity;

  const levelGap = LEVELS.indexOf(workout.level) - LEVELS.indexOf(a.level);
  if (levelGap > 1) return -Infinity; // two levels above: not recommended
  let score = 0;
  score += levelGap === 0 ? 4 : levelGap === 1 ? -1 : -1.5;

  if (workout.discipline === a.discipline) score += 3;
  else if (CROSS_DISCIPLINE.includes(workout.category)) score += 1.5;
  else score -= 2;

  const durGap = Math.abs(workout.duration - a.duration);
  score += Math.max(0, 3 - durGap / 5);

  const goals = a.goals ?? [];
  score += (workout.goals ?? []).filter((g) => goals.includes(g)).length * 1.5;
  if (goals.includes('consistency') && workout.duration <= a.duration) score += 0.5;
  if (goals.includes('fitness') && ['conditioning'].includes(workout.category)) score += 1;

  if (recentIds.includes(workout.id)) score -= 3;
  if (favorites.includes(workout.id)) score += 1;
  if (!a.equipment.includes('none') && workout.equipment.some((e) => a.equipment.includes(e) && e !== 'none')) score += 1;
  return score;
}

function recentWorkoutIds(sessions, now, days = 4) {
  const cutoff = now.getTime() - days * 86400000;
  return sessions.filter((s) => new Date(s.startedAt).getTime() >= cutoff).map((s) => s.workoutId);
}

/**
 * Ranked recommendations. `date` seeds a small, stable daily shuffle among
 * near-equal scores so the list does not look identical every day.
 */
export function recommendWorkouts(athlete, { sessions = [], favorites = [], limit = 6, now = new Date(), pool = WORKOUTS } = {}) {
  const recentIds = recentWorkoutIds(sessions, now);
  const day = dayKey(now);
  return pool
    .map((w) => ({ workout: w, score: scoreWorkout(w, athlete, { recentIds, favorites }) + (hashSeed(`${day}:${w.id}`) % 100) / 100 }))
    .filter((r) => Number.isFinite(r.score))
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((r) => r.workout);
}

/** Plain-language reason shown under a recommendation. */
export function recommendationReason(workout, athlete = DEFAULT_ATHLETE) {
  const a = { ...DEFAULT_ATHLETE, ...athlete };
  const parts = [];
  if (workout.level === a.level) parts.push(`${a.level} level`);
  const shared = (workout.goals ?? []).filter((g) => a.goals.includes(g));
  if (shared.length) parts.push(`builds ${shared.slice(0, 2).join(' & ')}`);
  if (Math.abs(workout.duration - a.duration) <= 5) parts.push(`fits your ${a.duration}-minute sessions`);
  return parts.length ? `Matches: ${parts.join(', ')}` : 'A good variation for your training';
}
