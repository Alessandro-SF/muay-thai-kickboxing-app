import { comboLibrary, filterByFocus, createComboPicker, parseCombo, comboTags, spokenCombo } from './combos';
import { createRng } from './random';
import { estimateSpeechSeconds } from './pacing';
import { TECHNICAL_CUES, MOTIVATIONAL_CUES, DISCIPLINE_CUES } from '../data/coachingCues';

export { estimateSpeechSeconds };

export function describeSeconds(sec) {
  if (sec >= 60 && sec % 60 === 0) {
    const m = sec / 60;
    return `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  }
  return `${sec} seconds`;
}

/** Total planned length of a workout in seconds (prep + rounds + rests). */
export function workoutTotalSeconds(workout) {
  const rounds = workout.rounds.reduce((sum, r) => sum + (r.seconds ?? workout.roundSeconds), 0);
  return (workout.prepSeconds ?? 10) + rounds + workout.restSeconds * Math.max(0, workout.rounds.length - 1);
}

function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Build a fully specified, deterministic session from a workout definition.
 *
 * Fixed-time events (bells, beeps, block changes, time calls, rest cues) are
 * scheduled up front. Combination callouts are NOT given fixed times: each round
 * carries an ordered `comboQueue`, and the runtime caller (lib/caller.js) speaks
 * the next one only after the previous instruction has finished plus the
 * selected pacing window. The sequence itself is fixed by the seed, so pausing,
 * resuming or restarting never changes what gets called.
 *
 * @param workout  workout definition (data/workouts.js, generator, Quick Training)
 * @param options  { stance: 'orthodox'|'southpaw', seed }
 */
export function buildSession(workout, { stance = 'orthodox', seed = workout.id } = {}) {
  const rng = createRng(`${workout.id}:${seed}`);
  const level = workout.level;
  const library = comboLibrary({ discipline: workout.discipline, level });
  const totalRounds = workout.rounds.length;
  const cueSource = [
    ...TECHNICAL_CUES.map((text) => ({ text, kind: 'technical' })),
    ...(DISCIPLINE_CUES[workout.discipline] ?? []).map((text) => ({ text, kind: 'technical' })),
    ...MOTIVATIONAL_CUES.map((text) => ({ text, kind: 'motivation' })),
  ];
  const segments = [];

  // ── Prep ────────────────────────────────────────────────
  const prep = workout.prepSeconds ?? 10;
  if (prep > 0) {
    const first = workout.rounds[0];
    segments.push({
      kind: 'prep',
      duration: prep,
      roundIndex: 0,
      label: 'Get ready',
      next: first.title,
      nextInstruction: first.instruction ?? '',
      events: [say(0, `Get ready. Round one: ${first.title}.`, 'cue'), ...countdownBeeps(prep)],
      comboQueue: [],
      cueBank: [],
    });
  }

  workout.rounds.forEach((round, i) => {
    const duration = round.seconds ?? workout.roundSeconds;
    const isLast = i === totalRounds - 1;
    const events = [];
    const cueTimes = [];

    const blockList = round.mode === 'blocks' ? scaleBlocks(round.blocks, duration) : [];

    const opener = `Round ${i + 1}. ${round.title}.${blockList[0] ? ` ${blockList[0].cue}` : ' Fight!'}`;
    events.push({ at: 0, type: 'bell', sound: 'start' });
    events.push(say(0.2, opener, 'cue'));
    cueTimes.push(0.2);
    if (blockList[0]) events.push({ at: 0, type: 'block', index: 0, label: blockList[0].label });

    blockList.slice(1).forEach((blk, idx) => {
      events.push({ at: blk.start, type: 'block', index: idx + 1, label: blk.label });
      events.push(say(blk.start, blk.cue, 'cue'));
      cueTimes.push(blk.start);
    });

    // Time calls (skipped if they would land on top of a block change).
    if (duration >= 75) addTimeCall(events, cueTimes, duration - 30, 'Thirty seconds remaining.');
    if (duration >= 40) addTimeCall(events, cueTimes, duration - 10, 'Ten seconds remaining. Finish strong!');
    events.push(...countdownBeeps(duration));
    events.push({ at: duration, type: 'bell', sound: 'end' });

    // Freestyle rounds: coaching tips at fixed, well-spaced times.
    if (round.mode === 'tips') {
      const order = shuffle(round.tips, rng);
      let t = 8;
      let k = 0;
      while (t < duration - 14 && order.length) {
        if (!cueTimes.some((c) => Math.abs(c - t) < 6)) events.push(say(round1(t), order[k++ % order.length], 'tip'));
        t += 18 + rng() * 6;
      }
    }

    // Ordered combination sequence for the round (timing decided at runtime).
    const comboQueue = [];
    const addCombos = (pool, from, to) => {
      const pick = createComboPicker(pool, rng);
      const count = Math.ceil((to - from) / 1.8) + 2;
      for (let n = 0; n < count; n++) {
        const c = pick();
        comboQueue.push({ key: c.key, ids: c.ids, text: spokenCombo(c.ids, stance), from, to });
      }
    };
    if (round.mode === 'combos') {
      const pool = round.pool
        ? round.pool.map((key) => ({ key, ids: parseCombo(key), tags: comboTags(parseCombo(key)), weight: 1 }))
        : filterByFocus(library, round.focus);
      addCombos(pool, 0, duration);
    }
    for (const blk of blockList) {
      if (blk.mode === 'combos') addCombos(filterByFocus(library, blk.focus), blk.start, blk.end);
    }

    segments.push({
      kind: 'round',
      duration,
      roundIndex: i,
      label: round.title,
      mode: round.mode,
      focus: round.focus ?? [],
      tempo: round.tempo ?? 1,
      instruction: round.instruction ?? '',
      blocks: blockList,
      isLast,
      events: sortEvents(events),
      comboQueue,
      cueBank: round.mode === 'combos' || blockList.some((b) => b.mode === 'combos') ? shuffle(cueSource, rng) : [],
    });

    // ── Rest ──────────────────────────────────────────────
    if (!isLast && workout.restSeconds > 0) {
      const rest = workout.restSeconds;
      const next = workout.rounds[i + 1];
      const restEvents = [say(0.6, `Round complete. Good work, take a breath. Rest for ${describeSeconds(rest)}.`, 'cue')];
      if (rest >= 30) restEvents.push(say(Math.min(rest / 2, rest - 16), `Next round: ${next.title}.`, 'tip'));
      if (rest >= 15) restEvents.push(say(rest - 10, 'Get ready. Next round starts in ten seconds.', 'cue'));
      restEvents.push(...countdownBeeps(rest));
      segments.push({
        kind: 'rest',
        duration: rest,
        roundIndex: i,
        label: 'Rest',
        next: next.title,
        nextInstruction: next.instruction ?? '',
        events: sortEvents(restEvents),
        comboQueue: [],
        cueBank: [],
      });
    }
  });

  return {
    workoutId: workout.id,
    title: workout.title,
    discipline: workout.discipline,
    level,
    stance,
    seed,
    totalRounds,
    totalSeconds: segments.reduce((s, seg) => s + seg.duration, 0),
    segments,
  };
}

function addTimeCall(events, cueTimes, at, text) {
  if (cueTimes.some((c) => Math.abs(c - at) < 4)) return;
  events.push(say(at, text, 'time'));
  cueTimes.push(at);
}

function say(at, text, kind) {
  return { at, type: 'say', text, kind };
}

function countdownBeeps(duration) {
  if (duration < 6) return [];
  return [3, 2, 1].map((n) => ({ at: duration - n, type: 'beep', count: n }));
}

function sortEvents(events) {
  return events.map((e, i) => [e, i]).sort((a, b) => a[0].at - b[0].at || a[1] - b[1]).map(([e]) => e);
}

function scaleBlocks(list, duration) {
  const total = list.reduce((s, blk) => s + blk.seconds, 0);
  const factor = total > 0 ? duration / total : 1;
  let cursor = 0;
  return list.map((blk) => {
    const start = cursor;
    cursor += blk.seconds * factor;
    return { ...blk, start: round1(start), end: round1(cursor) };
  });
}

const round1 = (n) => Math.round(n * 10) / 10;

// ── Engine (fixed-time events) ───────────────────────────────────────────

export function initialEngineState() {
  return { segIndex: 0, elapsed: 0, eventIdx: 0, finished: false };
}

/**
 * Advance the engine by `dt` seconds. Pure: returns the next state and the
 * fixed events that became due (each tagged with `late` = seconds behind).
 */
export function advance(session, state, dt) {
  if (state.finished) return { state, fired: [] };
  let { segIndex, elapsed, eventIdx } = state;
  let finished = false;
  elapsed += dt;
  const fired = [];

  for (let guard = 0; guard < 10000; guard++) {
    const seg = session.segments[segIndex];
    while (eventIdx < seg.events.length && seg.events[eventIdx].at <= elapsed) {
      const ev = seg.events[eventIdx];
      fired.push({ ...ev, segIndex, late: elapsed - ev.at });
      eventIdx++;
    }
    if (elapsed < seg.duration) break;
    while (eventIdx < seg.events.length) {
      const ev = seg.events[eventIdx++];
      fired.push({ ...ev, segIndex, late: elapsed - ev.at });
    }
    elapsed -= seg.duration;
    segIndex++;
    eventIdx = 0;
    if (segIndex >= session.segments.length) {
      finished = true;
      segIndex = session.segments.length - 1;
      elapsed = session.segments[segIndex].duration;
      eventIdx = session.segments[segIndex].events.length;
      fired.push({ type: 'finish', segIndex, late: 0 });
      break;
    }
    fired.push({ type: 'segment', segIndex, late: elapsed });
  }
  return { state: { segIndex, elapsed, eventIdx, finished }, fired };
}

/** Jump to the start of the next segment (used to skip prep or rest). */
export function skipSegment(session, state) {
  const next = state.segIndex + 1;
  if (next >= session.segments.length) return { ...state };
  return { segIndex: next, elapsed: 0, eventIdx: 0, finished: false };
}

export function elapsedTotal(session, state) {
  let total = 0;
  for (let i = 0; i < state.segIndex; i++) total += session.segments[i].duration;
  return total + state.elapsed;
}

/** Seconds of actual round (work) time completed — excludes prep and rest. */
export function workSeconds(session, state) {
  let total = 0;
  session.segments.forEach((seg, i) => {
    if (seg.kind !== 'round') return;
    if (i < state.segIndex || (i === state.segIndex && state.finished)) total += seg.duration;
    else if (i === state.segIndex) total += state.elapsed;
  });
  return total;
}

export function roundsCompleted(session, state) {
  let count = 0;
  session.segments.forEach((seg, i) => {
    if (seg.kind !== 'round') return;
    if (i < state.segIndex || (i === state.segIndex && state.finished)) count++;
  });
  return count;
}
