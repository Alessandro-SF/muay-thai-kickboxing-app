/**
 * Sample training history for demo mode. Clearly labelled in the UI and kept
 * separate from the athlete's real records (never written to storage).
 */
import { WORKOUTS } from '../data/workouts';
import { createRng } from './random';
import { workoutTotalSeconds } from './session';

export const DEMO_ATHLETE = {
  name: 'Demo Athlete',
  level: 'intermediate',
  discipline: 'muay-thai',
  stance: 'orthodox',
  goals: ['technique', 'conditioning', 'power'],
  equipment: ['heavy-bag', 'gloves', 'jump-rope'],
  duration: 20,
  daysPerWeek: 4,
};

let cached = null;

export function demoSessions(now = new Date()) {
  const key = now.toDateString();
  if (cached?.key === key) return cached.list;
  const rng = createRng(`demo:${key}`);
  const pool = WORKOUTS.filter((w) => w.level !== 'advanced' || rng() < 0.3);
  const list = [];
  for (let back = 55; back >= 0; back--) {
    const train = back === 0 ? false : rng() < (back < 14 ? 0.62 : 0.48);
    if (!train) continue;
    const w = pool[Math.floor(rng() * pool.length)];
    const start = new Date(now);
    start.setDate(start.getDate() - back);
    start.setHours(7 + Math.floor(rng() * 12), Math.floor(rng() * 60), 0, 0);
    const finished = rng() > 0.1;
    const planned = workoutTotalSeconds(w);
    const elapsed = finished ? planned : Math.round(planned * (0.3 + rng() * 0.4));
    const roundsDone = finished ? w.rounds.length : Math.floor(w.rounds.length * (elapsed / planned));
    const end = new Date(start.getTime() + elapsed * 1000);
    list.push({
      id: `demo-${back}-${w.id}`,
      workoutId: w.id,
      title: w.title,
      category: w.category,
      focusTags: [...new Set(w.rounds.flatMap((r) => r.focus ?? []))],
      intensity: w.intensity,
      discipline: w.discipline,
      level: w.level,
      custom: false,
      source: 'library',
      stance: 'orthodox',
      planDate: null,
      startedAt: start.toISOString(),
      updatedAt: end.toISOString(),
      endedAt: end.toISOString(),
      status: finished ? 'completed' : 'ended-early',
      plannedSeconds: planned,
      elapsedSeconds: elapsed,
      workSeconds: Math.round(elapsed * 0.78),
      roundsCompleted: roundsDone,
      totalRounds: w.rounds.length,
      demo: true,
    });
  }
  list.reverse(); // newest first, like real records
  cached = { key, list };
  return list;
}
