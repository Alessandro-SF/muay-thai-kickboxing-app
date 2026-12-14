/**
 * Weekly training planner (rule-based, stored locally).
 *
 * Plan shape:
 *   { id, createdAt, weekStart: 'YYYY-MM-DD' (Monday), seed,
 *     days: [{ date, type: 'train' | 'recovery' | 'rest', workoutId | null, note }] }
 *
 * Completion is never stored on the plan — it is derived from completed session
 * records (matching planDate, or the same workout on the same day), so an
 * abandoned session never marks a day as done.
 */
import { WORKOUTS, WORKOUT_BY_ID } from '../data/workouts';
import { DEFAULT_ATHLETE, uid } from './storage';
import { recommendWorkouts } from './recommend';
import { dayKey } from './stats';
import { createRng } from './random';

/** Training-day patterns (0 = Monday) that keep rest days spread out. */
export const DAY_PATTERNS = {
  1: [2],
  2: [1, 4],
  3: [0, 2, 4],
  4: [0, 1, 3, 5],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

const HARD = ['high', 'max'];
const RECOVERY_IDS = ['recovery-technique-flow', 'shadow-warmup-5', 'guard-and-block', 'jump-rope-primer'];

export function mondayOf(date = new Date()) {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return d;
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

const parseDay = (key) => new Date(`${key}T12:00:00`);

/** Build a plan for the week containing `date`. Deterministic for a given seed. */
export function generatePlan(athlete = DEFAULT_ATHLETE, { date = new Date(), seed = Date.now(), sessions = [], favorites = [] } = {}) {
  const a = { ...DEFAULT_ATHLETE, ...athlete };
  const days = Math.min(7, Math.max(1, Number(a.daysPerWeek) || 3));
  const pattern = DAY_PATTERNS[days];
  const start = mondayOf(date);
  const rng = createRng(seed);

  const ranked = recommendWorkouts(a, { sessions, favorites, limit: 24, now: start });
  const pool = ranked.length ? ranked : WORKOUTS.filter((w) => w.level === 'beginner');
  const picked = [];
  const usedCategories = new Map();
  let lastHard = false;

  for (let i = 0; i < pattern.length; i++) {
    // Prefer variety: unused categories, and never two hard sessions in a row.
    let available = pool.filter((w) => !picked.includes(w.id));
    if (lastHard && available.some((w) => !HARD.includes(w.intensity))) available = available.filter((w) => !HARD.includes(w.intensity));
    const candidates = available
      .map((w) => {
        let s = -pool.indexOf(w);
        s -= (usedCategories.get(w.category) ?? 0) * 4;
        return { w, s: s + rng() * 2 };
      })
      .sort((x, y) => y.s - x.s);
    const choice = (candidates[0] ?? { w: pool[i % pool.length] }).w;
    picked.push(choice.id);
    usedCategories.set(choice.category, (usedCategories.get(choice.category) ?? 0) + 1);
    lastHard = HARD.includes(choice.intensity) && pattern[i + 1] === pattern[i] + 1;
  }

  const recovery = RECOVERY_IDS.find((id) => WORKOUT_BY_ID[id]) ?? null;
  let recoveryUsed = false;
  const list = [];
  for (let d = 0; d < 7; d++) {
    const key = dayKey(addDays(start, d));
    const idx = pattern.indexOf(d);
    if (idx >= 0) {
      list.push({ date: key, type: 'train', workoutId: picked[idx], note: '' });
    } else if (!recoveryUsed && days <= 5 && d > 0 && pattern.includes(d - 1)) {
      recoveryUsed = true;
      list.push({ date: key, type: 'recovery', workoutId: recovery, note: 'Optional light technique work, mobility or a walk.' });
    } else {
      list.push({ date: key, type: 'rest', workoutId: null, note: 'Rest day. Sleep, hydrate and recover.' });
    }
  }

  return { id: uid(), createdAt: new Date().toISOString(), weekStart: dayKey(start), seed, daysPerWeek: days, days: list };
}

/** Is the stored plan for the current week? */
export function isCurrentWeek(plan, now = new Date()) {
  return !!plan && plan.weekStart === dayKey(mondayOf(now));
}

/** Carry a plan's structure forward into the current week (same weekday layout). */
export function rollPlanForward(plan, now = new Date()) {
  const start = mondayOf(now);
  return {
    ...plan,
    id: uid(),
    createdAt: new Date().toISOString(),
    weekStart: dayKey(start),
    days: plan.days.map((d, i) => ({ ...d, date: dayKey(addDays(start, i)) })),
  };
}

export function updateDay(plan, date, fields) {
  return { ...plan, days: plan.days.map((d) => (d.date === date ? { ...d, ...fields } : d)) };
}

/** Completed session that satisfies a plan day, if any. */
export function completionFor(day, sessions) {
  return (
    sessions.find(
      (s) => s.status === 'completed' && (s.planDate === day.date || (day.workoutId && s.workoutId === day.workoutId && dayKey(s.startedAt) === day.date)),
    ) ?? null
  );
}

export function planStatus(plan, sessions, now = new Date()) {
  const today = dayKey(now);
  const days = plan.days.map((d) => {
    const done = completionFor(d, sessions);
    let status = 'upcoming';
    if (done) status = 'done';
    else if (d.type !== 'train') status = d.date < today ? 'rested' : d.date === today ? 'today' : 'upcoming';
    else if (d.date < today) status = 'missed';
    else if (d.date === today) status = 'today';
    return { ...d, status, sessionId: done?.id ?? null };
  });
  const training = days.filter((d) => d.type === 'train');
  const completed = training.filter((d) => d.status === 'done').length;
  return {
    days,
    planned: training.length,
    completed,
    percent: training.length ? Math.round((completed / training.length) * 100) : 0,
    today: days.find((d) => d.date === today) ?? null,
    remaining: training.filter((d) => d.status === 'today' || d.status === 'upcoming').length,
  };
}

export function parsePlanDay(key) {
  return parseDay(key);
}
