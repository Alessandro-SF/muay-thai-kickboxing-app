import { describe, it, expect } from 'vitest';
import { WORKOUTS } from '../src/data/workouts';
import { CATEGORIES, DURATIONS, FORMATS, INTENSITIES, EQUIPMENT, GOALS } from '../src/data/categories';
import { TECHNIQUES } from '../src/data/techniques';
import {
  buildSession, workoutTotalSeconds, advance, initialEngineState, elapsedTotal,
  roundsCompleted, skipSegment,
} from '../src/lib/session';
import { buildCustomWorkout, roundsForDuration, sanitizeQuickConfig } from '../src/lib/customWorkout';

describe('workout library', () => {
  it('has at least 50 distinct workouts with required fields', () => {
    expect(WORKOUTS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(WORKOUTS.map((w) => w.id)).size).toBe(WORKOUTS.length);
    expect(new Set(WORKOUTS.map((w) => w.title)).size).toBe(WORKOUTS.length);
    for (const w of WORKOUTS) {
      for (const k of ['title', 'description', 'category', 'topic', 'format', 'intensity', 'level', 'duration', 'focus', 'equipment', 'goals', 'objectives', 'rounds']) expect(w[k], `${w.id}.${k}`).toBeTruthy();
      expect(CATEGORIES.map((c) => c.id), w.id).toContain(w.category);
      expect(Object.keys(FORMATS), w.id).toContain(w.format);
      expect(Object.keys(INTENSITIES), w.id).toContain(w.intensity);
      for (const e of w.equipment) expect(Object.keys(EQUIPMENT), `${w.id} ${e}`).toContain(e);
      for (const g of w.goals) expect(Object.keys(GOALS), `${w.id} ${g}`).toContain(g);
      expect(w.pace, `${w.id} uses legacy pace`).toBeUndefined();
    }
  });

  it('keeps every v1 workout id', () => {
    const v1 = ['shadow-warmup-5', 'express-burnout-5', 'jab-cross-foundations', 'footwork-defense-lab', 'thai-tabata',
      'kickboxing-starter', 'thai-fundamentals-101', 'kicks-knees-arsenal', 'shadow-ring-general', 'boxing-power-rounds',
      'kickboxing-combo-flow', 'elbows-clinch-fundamentals', 'low-kick-hunter', 'heavy-bag-power', 'full-session-technical',
      'full-session-fight-night'];
    for (const id of v1) expect(WORKOUTS.some((w) => w.id === id), id).toBe(true);
  });

  it('covers every category, format, level and duration', () => {
    for (const c of CATEGORIES) expect(WORKOUTS.filter((w) => w.category === c.id).length, c.id).toBeGreaterThanOrEqual(5);
    for (const f of Object.keys(FORMATS)) expect(WORKOUTS.some((w) => w.format === f), f).toBe(true);
    for (const l of ['beginner', 'intermediate', 'advanced']) expect(WORKOUTS.filter((w) => w.level === l).length).toBeGreaterThanOrEqual(10);
    for (const d of DURATIONS) expect(WORKOUTS.some((w) => w.duration === d), `${d} min`).toBe(true);
  });

  it('nominal duration matches the actual timeline within a minute', () => {
    for (const w of WORKOUTS) expect(Math.abs(workoutTotalSeconds(w) - w.duration * 60), w.id).toBeLessThanOrEqual(60);
  });

  it('kickboxing workouts never call elbows or clinch', () => {
    for (const w of WORKOUTS.filter((x) => x.discipline === 'kickboxing')) {
      const s = buildSession(w, { seed: 3 });
      for (const seg of s.segments) {
        for (const c of seg.comboQueue ?? []) {
          for (const id of c.ids) expect(['elbow', 'clinch'], `${w.id}: ${c.text}`).not.toContain(TECHNIQUES[id].type);
        }
      }
    }
  });

  it('every workout builds a playable session with combinations or cues in each round', () => {
    for (const w of WORKOUTS) {
      const s = buildSession(w, { seed: 5 });
      const rounds = s.segments.filter((x) => x.kind === 'round');
      expect(rounds.length, w.id).toBe(w.rounds.length);
      for (const r of rounds) expect((r.comboQueue?.length ?? 0) + r.events.filter((e) => e.type === 'say').length, `${w.id} ${r.title}`).toBeGreaterThan(1);
    }
  });
});

describe('session builder', () => {
  it('is deterministic for the same seed and differs for another seed', () => {
    const w = WORKOUTS.find((x) => x.id === 'kickboxing-combo-flow');
    const a = JSON.stringify(buildSession(w, { seed: 1 }));
    expect(JSON.stringify(buildSession(w, { seed: 1 }))).toBe(a);
    expect(JSON.stringify(buildSession(w, { seed: 2 }))).not.toBe(a);
  });

  it('includes round/rest structure and time calls', () => {
    const s = buildSession(WORKOUTS.find((w) => w.id === 'kicks-knees-arsenal'));
    const kinds = s.segments.map((x) => x.kind);
    expect(kinds[0]).toBe('prep');
    expect(kinds.filter((k) => k === 'round')).toHaveLength(5);
    expect(kinds.filter((k) => k === 'rest')).toHaveLength(4);
    const texts = s.segments.flatMap((seg) => seg.events.filter((e) => e.text).map((e) => e.text));
    expect(texts).toContain('Thirty seconds remaining.');
    expect(texts).toContain('Round complete. Good work, take a breath. Rest for 1 minute.');
    expect(texts).toContain('Get ready. Next round starts in ten seconds.');
  });
});

describe('engine', () => {
  const w = WORKOUTS.find((x) => x.id === 'shadow-warmup-5');
  const s = buildSession(w, { seed: 1 });

  it('runs to completion firing every event exactly once', () => {
    let st = initialEngineState();
    const fired = [];
    let guard = 0;
    while (!st.finished && guard++ < 100000) {
      const r = advance(s, st, 0.1);
      st = r.state;
      fired.push(...r.fired);
    }
    const expected = s.segments.reduce((n, seg) => n + seg.events.length, 0);
    expect(fired.filter((e) => !['segment', 'finish'].includes(e.type))).toHaveLength(expected);
    expect(fired.at(-1).type).toBe('finish');
    expect(roundsCompleted(s, st)).toBe(3);
    expect(Math.round(elapsedTotal(s, st))).toBe(s.totalSeconds);
  });

  it('does not progress while paused (no advance calls) and resumes exactly', () => {
    let { state } = advance(s, initialEngineState(), 12.5); // into round 1
    expect(state.segIndex).toBe(1);
    const paused = { ...state };
    // A paused player simply stops calling advance; resuming continues from the same point.
    const { state: resumed } = advance(s, paused, 0.5);
    expect(elapsedTotal(s, resumed)).toBeCloseTo(13, 5);
  });

  it('handles large time jumps (background tab) without losing segments', () => {
    const { state, fired } = advance(s, initialEngineState(), 200);
    expect(elapsedTotal(s, state)).toBeCloseTo(200, 5);
    expect(fired.filter((e) => e.type === 'segment').length).toBeGreaterThan(2);
  });

  it('skips a segment', () => {
    const st = skipSegment(s, initialEngineState());
    expect(st.segIndex).toBe(1);
    expect(st.elapsed).toBe(0);
  });
});

describe('quick training', () => {
  it('sanitizes input and builds consistent rounds', () => {
    const c = sanitizeQuickConfig({ discipline: 'kickboxing', focus: 'elbows', rounds: '99', roundSeconds: 'x' });
    expect(c.focus).toBe('mixed');
    expect(c.rounds).toBe(20);
    expect(c.roundSeconds).toBe(180);
    const w = buildCustomWorkout({ discipline: 'kickboxing', rounds: 6 });
    expect(w.rounds).toHaveLength(6);
    const s = buildSession(w, { seed: 99 });
    const combos = s.segments.flatMap((seg) => seg.comboQueue);
    expect(combos.length).toBeGreaterThan(10);
    for (const e of combos) expect(e.ids.join(' ')).not.toMatch(/elbow|clinch|turn/i);
  });

  it('computes rounds for a target duration', () => {
    expect(roundsForDuration(20, 180, 60)).toBe(5);
    expect(roundsForDuration(5, 180, 60)).toBe(1);
    expect(roundsForDuration(45, 120, 30)).toBe(18);
  });
});
