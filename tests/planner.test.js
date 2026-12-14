import { describe, it, expect } from 'vitest';
import { generatePlan, planStatus, mondayOf, rollPlanForward, isCurrentWeek, updateDay, DAY_PATTERNS } from '../src/lib/planner';
import { recommendWorkouts, scoreWorkout } from '../src/lib/recommend';
import { WORKOUT_BY_ID, WORKOUTS } from '../src/data/workouts';
import { dayKey } from '../src/lib/stats';

const athlete = { level: 'beginner', discipline: 'kickboxing', stance: 'orthodox', goals: ['technique'], equipment: ['none'], duration: 15, daysPerWeek: 3 };
const WED = new Date('2026-12-16T10:00:00');

describe('recommendations', () => {
  it('only recommends workouts the athlete can do with their equipment and level', () => {
    const recs = recommendWorkouts(athlete, { limit: 20, now: WED });
    expect(recs.length).toBeGreaterThan(5);
    for (const w of recs) {
      expect(w.equipment.includes('none')).toBe(true);
      expect(w.level).not.toBe('advanced');
    }
  });

  it('prefers the athlete level and discipline', () => {
    const top = recommendWorkouts(athlete, { limit: 5, now: WED });
    expect(top.filter((w) => w.level === 'beginner').length).toBeGreaterThanOrEqual(4);
    expect(scoreWorkout(WORKOUT_BY_ID['partner-pad-rounds'], athlete)).toBe(-Infinity);
  });

  it('penalises workouts done in the last few days', () => {
    const top = recommendWorkouts(athlete, { limit: 1, now: WED })[0];
    const sessions = [{ workoutId: top.id, startedAt: WED.toISOString(), status: 'completed' }];
    expect(recommendWorkouts(athlete, { limit: 1, now: WED, sessions })[0].id).not.toBe(top.id);
  });
});

describe('weekly planner', () => {
  it('schedules the requested number of training days from Monday', () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const plan = generatePlan({ ...athlete, daysPerWeek: n }, { date: WED, seed: 1 });
      expect(plan.days).toHaveLength(7);
      expect(plan.weekStart).toBe('2026-12-14');
      expect(plan.days.filter((d) => d.type === 'train')).toHaveLength(n);
      expect(DAY_PATTERNS[n]).toHaveLength(n);
      for (const d of plan.days.filter((x) => x.type === 'train')) expect(WORKOUT_BY_ID[d.workoutId]).toBeTruthy();
    }
  });

  it('varies workouts and avoids back-to-back hard sessions', () => {
    const plan = generatePlan({ ...athlete, level: 'advanced', equipment: ['heavy-bag'], daysPerWeek: 6 }, { date: WED, seed: 9 });
    const ids = plan.days.filter((d) => d.type === 'train').map((d) => d.workoutId);
    expect(new Set(ids).size).toBe(ids.length);
    const hard = plan.days.map((d) => d.type === 'train' && ['high', 'max'].includes(WORKOUT_BY_ID[d.workoutId].intensity));
    for (let i = 1; i < hard.length; i++) expect(hard[i] && hard[i - 1], `days ${i - 1}-${i}`).toBe(false);
  });

  it('derives completion only from completed sessions', () => {
    const plan = generatePlan(athlete, { date: WED, seed: 2 });
    const train = plan.days.filter((d) => d.type === 'train');
    const sessions = [
      { id: 'a', workoutId: train[0].workoutId, startedAt: `${train[0].date}T09:00:00`, status: 'completed', planDate: train[0].date },
      { id: 'b', workoutId: train[1].workoutId, startedAt: `${train[1].date}T09:00:00`, status: 'ended-early', planDate: train[1].date },
    ];
    const st = planStatus(plan, sessions, new Date(`${train[2].date}T08:00:00`));
    expect(st.completed).toBe(1);
    expect(st.days.find((d) => d.date === train[1].date).status).toBe('missed');
    expect(st.today.date).toBe(train[2].date);
    expect(st.percent).toBe(Math.round(100 / 3));
  });

  it('rolls a previous week forward and supports editing a day', () => {
    const old = generatePlan(athlete, { date: new Date('2026-12-02T10:00:00'), seed: 3 });
    expect(isCurrentWeek(old, WED)).toBe(false);
    const rolled = rollPlanForward(old, WED);
    expect(isCurrentWeek(rolled, WED)).toBe(true);
    expect(rolled.days.map((d) => d.workoutId)).toEqual(old.days.map((d) => d.workoutId));
    const edited = updateDay(rolled, rolled.days[0].date, { type: 'rest', workoutId: null });
    expect(edited.days[0].type).toBe('rest');
    expect(dayKey(mondayOf(WED))).toBe('2026-12-14');
  });

  it('references only real workouts', () => {
    const plan = generatePlan({ ...athlete, equipment: ['heavy-bag', 'jump-rope'], daysPerWeek: 5 }, { date: WED });
    for (const d of plan.days) if (d.workoutId) expect(WORKOUTS.some((w) => w.id === d.workoutId)).toBe(true);
  });
});
