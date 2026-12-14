import { describe, it, expect } from 'vitest';
import { parsePrompt, generateWorkout, validateGeneratedWorkout, sanitizeGenConfig, DEFAULT_GEN_CONFIG } from '../src/lib/generator';
import { workoutTotalSeconds, buildSession } from '../src/lib/session';
import { parseCombo, validateCombo } from '../src/lib/combos';
import { TECHNIQUES } from '../src/data/techniques';

describe('natural-language parser', () => {
  it('reads discipline, level, duration, focus and equipment', () => {
    const { config, matched } = parsePrompt('A 30 minute intermediate kickboxing bag workout focusing on low kicks and defense');
    expect(config.discipline).toBe('kickboxing');
    expect(config.level).toBe('intermediate');
    expect(config.duration).toBe(30);
    expect(config.focus).toEqual(expect.arrayContaining(['kicks', 'defense']));
    expect(config.equipment).toContain('heavy-bag');
    expect(matched.length).toBeGreaterThan(3);
  });

  it('reads rounds, round length and rest', () => {
    const { config } = parsePrompt('6 rounds of 2 minutes with 30 seconds rest, muay thai, hard');
    expect(config.rounds).toBe(6);
    expect(config.roundSeconds).toBe(120);
    expect(config.restSeconds).toBe(30);
    expect(config.intensity).toBe('high');
    expect(config.discipline).toBe('muay-thai');
  });

  it('understands "3-minute rounds" without mistaking it for the total duration', () => {
    const { config } = parsePrompt('20 minute session with 3 minute rounds');
    expect(config.duration).toBe(20);
    expect(config.roundSeconds).toBe(180);
  });

  it('removes Muay Thai-only focus for kickboxing', () => {
    const { config } = parsePrompt('kickboxing elbows and knees');
    expect(config.focus).not.toContain('elbows');
    expect(config.focus).toContain('knees');
  });

  it('keeps defaults when nothing is recognized', () => {
    const { config, matched } = parsePrompt('something good please');
    expect(matched).toEqual([]);
    expect(config).toEqual(sanitizeGenConfig(DEFAULT_GEN_CONFIG));
  });
});

describe('rule-based generator', () => {
  const configs = [
    {},
    { discipline: 'kickboxing', level: 'advanced', duration: 45, intensity: 'max', focus: ['kicks', 'conditioning'] },
    { discipline: 'muay-thai', level: 'intermediate', duration: 15, focus: ['elbows', 'clinch'], warmup: false, cooldown: false },
    { duration: 10, rounds: 4, roundSeconds: 90, restSeconds: 30, techniques: ['rlow', 'lteep'] },
    { duration: 30, focus: ['conditioning'], intensity: 'high' },
  ];

  it('produces playable workouts close to the requested length', () => {
    for (const c of configs) {
      const w = generateWorkout(c, { seed: 7 });
      expect(w.rounds.length).toBeGreaterThan(0);
      expect(w.generator.method).toBe('rule-based');
      const s = buildSession(w, { seed: 1 });
      expect(s.segments.length).toBeGreaterThan(1);
      if (!c.rounds) expect(Math.abs(workoutTotalSeconds(w) - (c.duration ?? 20) * 60), JSON.stringify(c)).toBeLessThanOrEqual(150);
    }
  });

  it('is deterministic for a seed', () => {
    expect(JSON.stringify({ ...generateWorkout(configs[1], { seed: 3 }), generator: null })).toBe(JSON.stringify({ ...generateWorkout(configs[1], { seed: 3 }), generator: null }));
  });

  it('never calls elbows or clinch in generated kickboxing sessions', () => {
    const w = generateWorkout({ discipline: 'kickboxing', focus: ['mixed'], duration: 30 }, { seed: 2 });
    for (const seg of buildSession(w, { seed: 4 }).segments) {
      for (const c of seg.comboQueue ?? []) for (const id of c.ids) expect(['elbow', 'clinch']).not.toContain(TECHNIQUES[id].type);
    }
  });

  it('builds technique pools that follow the combination rules', () => {
    const w = generateWorkout({ techniques: ['rlow', 'lteep'], duration: 20 }, { seed: 1 });
    const pooled = w.rounds.filter((r) => r.pool);
    expect(pooled.length).toBeGreaterThan(0);
    for (const r of pooled) for (const c of r.pool) expect(validateCombo(parseCombo(c))).toEqual([]);
  });
});

describe('AI output validation', () => {
  it('accepts a well-formed workout and labels it as AI', () => {
    const { workout, warnings } = validateGeneratedWorkout({
      title: 'Teep & Kick Builder', discipline: 'muay-thai', level: 'beginner', roundSeconds: 120, restSeconds: 30,
      rounds: [
        { title: 'Warm-up', mode: 'tips', tips: ['Bounce lightly.'] },
        { title: 'Teeps', mode: 'combos', focus: ['teeps'], combos: ['lteep', 'lteep jab', 'jab rteep'] },
        { title: 'Finisher', mode: 'blocks', blocks: [{ seconds: 30, label: 'Knees', cue: 'Knees!' }] },
      ],
    });
    expect(warnings).toEqual([]);
    expect(workout.generator.method).toBe('ai');
    expect(workout.rounds[1].pool).toEqual(['lteep', 'lteep jab', 'jab rteep']);
  });

  it('drops invalid or rule-breaking combinations and unknown focus', () => {
    const { workout, warnings } = validateGeneratedWorkout({
      discipline: 'kickboxing', rounds: [{ mode: 'combos', focus: ['elbows', 'hacking'], combos: ['jab llow', 'jab cross lelbow', 'banana', 'jab cross', 'jab rlow'] }],
    });
    expect(warnings.length).toBe(3);
    expect(workout.rounds[0].focus).toEqual(['mixed']);
    expect(workout.rounds[0].pool).toEqual(['jab cross', 'jab rlow']);
  });

  it('clamps sizes and rejects empty or absurd output', () => {
    expect(() => validateGeneratedWorkout(null)).toThrow();
    expect(() => validateGeneratedWorkout({ rounds: [] })).toThrow();
    expect(() => validateGeneratedWorkout({ roundSeconds: 600, restSeconds: 180, rounds: Array.from({ length: 20 }, () => ({ mode: 'combos', seconds: 600 })) })).toThrow();
    const { workout } = validateGeneratedWorkout({ roundSeconds: 99999, restSeconds: -5, title: 'x'.repeat(500), rounds: [{ mode: 'combos' }] });
    expect(workout.roundSeconds).toBe(600);
    expect(workout.restSeconds).toBe(10);
    expect(workout.title.length).toBeLessThanOrEqual(60);
  });
});
