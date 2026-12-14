import { describe, it, expect } from 'vitest';
import { WORKOUTS } from '../src/data/workouts';
import { buildSession, advance, initialEngineState } from '../src/lib/session';
import { CoachCaller } from '../src/lib/caller';
import { paceSeconds, gapAfterCombo, PACING_PRESETS, estimateSpeechSeconds } from '../src/lib/pacing';
import { createRng } from '../src/lib/random';

/**
 * Drive a whole session the way the player does: engine ticks every 50 ms,
 * fixed cues go to the caller, and speech "ends" either at the estimate
 * (virtual) or after a randomised real-world duration.
 */
function simulate(workout, { pace = 2.5, real = false, seed = 1, cues = true, pauseAt = null, pauseFor = 0 } = {}) {
  const session = buildSession(workout, { seed });
  const rng = createRng(seed);
  let st = initialEngineState();
  let caller = new CoachCaller(session.segments[0], { pace, technical: cues, motivation: cues });
  const log = [];
  let speakingEnd = null; // absolute time real speech ends
  let current = null;
  let clock = 0;
  const dt = 0.05;
  let paused = false;
  while (!st.finished && clock < 20000) {
    if (pauseAt !== null && !paused && clock >= pauseAt) {
      // Pause: speech is cancelled, engine does not advance for pauseFor seconds.
      paused = true;
      caller.interrupt(st.elapsed);
      if (current) current.end = clock;
      current = null;
      speakingEnd = null;
      clock += pauseFor;
      log.push({ type: 'pause', at: clock });
    }
    const { state, fired } = advance(session, st, dt);
    clock += dt;
    st = state;
    for (const ev of fired) {
      if (ev.type === 'segment') {
        caller = new CoachCaller(session.segments[st.segIndex], { pace, technical: cues, motivation: cues });
        if (current) current.end = Math.min(current.end, clock); // speech cut at segment change
        current = null;
        speakingEnd = null;
      } else if (ev.type === 'say') caller.enqueue(ev, st.elapsed);
    }
    if (st.finished) break;
    if (real && current && speakingEnd !== null && clock >= speakingEnd) {
      caller.speechEnded(st.elapsed);
      current = null;
      speakingEnd = null;
    }
    const action = caller.tick(st.elapsed);
    if (action) {
      const seg = session.segments[st.segIndex];
      const est = estimateSpeechSeconds(action.text);
      const dur = real ? est * (0.6 + rng() * 0.8) : est;
      caller.started(action, st.elapsed, { virtual: !real });
      current = { ...action, seg: st.segIndex, segKind: seg.kind, segStart: st.elapsed, start: clock, end: clock + dur };
      speakingEnd = real ? clock + dur : null;
      log.push(current);
    }
  }
  return { session, log };
}

const byId = (id) => WORKOUTS.find((w) => w.id === id);

describe('pacing helpers', () => {
  it('maps presets', () => {
    expect(paceSeconds('normal')).toBe(2.5);
    expect(paceSeconds('fast')).toBe(2);
    expect(paceSeconds('advanced')).toBe(1.5);
    expect(paceSeconds('beginner')).toBeGreaterThanOrEqual(3.5);
    expect(paceSeconds('beginner')).toBeLessThanOrEqual(4);
    expect(paceSeconds('custom', 5)).toBe(5);
    expect(paceSeconds('custom', 99)).toBe(8);
    expect(paceSeconds('custom', 'x')).toBe(2.5);
  });
  it('gives complex combinations more time than simple ones', () => {
    expect(gapAfterCombo(['jab', 'cross'], 2.5)).toBe(2.5);
    expect(gapAfterCombo(['jab', 'cross', 'lhook', 'rupper', 'lhook', 'rlow'], 2.5)).toBeGreaterThan(3.5);
  });
});

describe('caller', () => {
  for (const real of [false, true]) {
    it(`never overlaps speech across the whole library (${real ? 'real' : 'virtual'} speech)`, () => {
      for (const w of WORKOUTS) {
        const { log } = simulate(w, { real, seed: 3 });
        const spoken = log.filter((l) => l.type !== 'pause');
        for (let i = 1; i < spoken.length; i++) {
          expect(spoken[i].start, `${w.id}: "${spoken[i - 1].text}" → "${spoken[i].text}"`).toBeGreaterThanOrEqual(spoken[i - 1].end - 1e-6);
        }
      }
    });
  }

  it('waits the pacing window AFTER speech ends (normal = 2.5 s)', () => {
    const { log } = simulate(byId('kickboxing-combo-flow'), { pace: 2.5, real: true, cues: false });
    const spoken = log.filter((l) => l.type !== 'pause');
    let checked = 0;
    for (let i = 1; i < spoken.length; i++) {
      const a = spoken[i - 1];
      const b = spoken[i];
      if (a.type === 'combo' && b.type === 'combo' && a.seg === b.seg) {
        const gap = b.start - a.end;
        const expected = gapAfterCombo(a.combo.ids, 2.5);
        expect(gap).toBeGreaterThanOrEqual(expected - 0.06);
        expect(gap).toBeLessThan(expected + 0.15);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('faster presets call more combinations', () => {
    const count = (pace) => simulate(byId('kickboxing-combo-flow'), { pace, cues: false }).log.filter((l) => l.type === 'combo').length;
    const beginner = count(3.75);
    const normal = count(2.5);
    const fast = count(2);
    const advanced = count(1.5);
    expect(normal).toBeGreaterThan(beginner);
    expect(fast).toBeGreaterThan(normal);
    expect(advanced).toBeGreaterThan(fast);
  });

  it('never calls combinations during rest or prep, nor past the end of a round', () => {
    for (const w of WORKOUTS) {
      const { session, log } = simulate(w, { seed: 9 });
      for (const l of log.filter((x) => x.type === 'combo')) {
        expect(l.segKind).toBe('round');
        expect(l.segStart + estimateSpeechSeconds(l.text)).toBeLessThanOrEqual(session.segments[l.seg].duration - 2 + 1e-6);
      }
    }
  });

  it('speaks time calls and keeps motivational cues occasional and non-repeating', () => {
    const { log } = simulate(byId('heavy-bag-power'), { seed: 4 });
    const texts = log.map((l) => l.text);
    expect(texts).toContain('Thirty seconds remaining.');
    expect(texts).toContain('Ten seconds remaining. Finish strong!');
    const cues = log.filter((l) => l.kind === 'technical' || l.kind === 'motivation');
    const combos = log.filter((l) => l.type === 'combo');
    expect(cues.length).toBeGreaterThan(0);
    expect(cues.length).toBeLessThan(combos.length / 4);
    for (let i = 1; i < cues.length; i++) expect(cues[i].text).not.toBe(cues[i - 1].text);
  });

  it('cues can be switched off', () => {
    const { log } = simulate(byId('heavy-bag-power'), { cues: false });
    expect(log.some((l) => l.kind === 'technical' || l.kind === 'motivation')).toBe(false);
  });

  it('pause cancels speech and resumes the same sequence', () => {
    const w = byId('kickboxing-combo-flow');
    const plain = simulate(w, { seed: 5, cues: false }).log.filter((l) => l.type === 'combo').map((l) => l.combo.key);
    const paused = simulate(w, { seed: 5, cues: false, pauseAt: 40, pauseFor: 30 }).log.filter((l) => l.type === 'combo').map((l) => l.combo.key);
    // Same order of combinations (the paused run may skip at most the interrupted one).
    expect(paused.slice(0, 5)).toEqual(plain.slice(0, 5));
  });

  it('first combination comes quickly after the round call', () => {
    const { log } = simulate(byId('kickboxing-combo-flow'), { cues: false });
    const firstRound = log.filter((l) => l.segKind === 'round' && l.seg === 1);
    expect(firstRound[0].text).toMatch(/^Round 1\./);
    expect(firstRound[1].type).toBe('combo');
    expect(firstRound[1].start - firstRound[0].end).toBeLessThanOrEqual(1.2);
  });
});

it('exposes every pacing preset', () => {
  expect(PACING_PRESETS.map((p) => p.id)).toEqual(['beginner', 'normal', 'fast', 'advanced', 'custom']);
});
