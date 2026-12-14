import { estimateSpeechSeconds, gapAfterCombo } from './pacing';

/**
 * CoachCaller decides WHEN to speak during one session segment.
 *
 * Times are segment-relative seconds from the workout engine, so the caller
 * stops whenever the timer stops (pause) and never runs into the next segment.
 *
 * Rules:
 *  - Only one instruction at a time. Nothing new starts until the current one
 *    has ended (reported by speechEnded, or by a watchdog/virtual estimate).
 *  - After a combination ends, wait the pacing window (adapted to its
 *    complexity) before the next call. After a cue, a short 1 s beat.
 *  - Fixed cues (round start, time calls, block changes) have priority; if a
 *    combination is mid-speech they go next. Stale queued cues are dropped.
 *  - A combination is not started if it would still be speaking when a fixed
 *    cue is due or within the last seconds of its window / the round.
 *  - Optional coaching cues are slotted in every ~25-35 s, cycling a shuffled
 *    list so phrases are not repeated back-to-back.
 *
 * Usage: call tick(t) frequently; it returns an action to speak or null.
 * The host must call started(action, t, { virtual }) when it speaks it, and
 * speechEnded(t) when the voice finishes. With voice muted, pass virtual: true
 * and the caller assumes the estimated speech length (so on-screen pacing
 * matches the spoken pacing).
 */
export class CoachCaller {
  constructor(segment, { pace = 2.5, rate = 1, technical = true, motivation = true } = {}) {
    this.segment = segment;
    this.pace = pace;
    this.rate = rate;
    this.technical = technical;
    this.motivation = motivation;
    this.queueIdx = 0;
    this.cueIdx = 0;
    this.priority = []; // [{ text, kind, at }]
    this.speaking = null; // { action, until, virtual }
    this.nextAt = 0;
    this.lastCueAt = 0;
    this.combosSinceCue = 0;
    this.nextCueGap = 26;
    this.fixedSays = segment.events.filter((e) => e.type === 'say').map((e) => e.at);
  }

  setPace(pace) {
    this.pace = pace;
  }

  setOptions({ technical, motivation, rate } = {}) {
    if (technical !== undefined) this.technical = technical;
    if (motivation !== undefined) this.motivation = motivation;
    if (rate !== undefined) this.rate = rate;
  }

  /** A fixed cue fired by the engine. Spoken as soon as the voice is free. */
  enqueue(ev, t) {
    if (t - ev.at > 2.5) return; // too late (e.g. tab was in the background) — skip
    this.priority.push({ text: ev.text, kind: ev.kind, at: ev.at });
  }

  isSpeaking() {
    return !!this.speaking;
  }

  /** Next combination in the sequence (for the optional preview). */
  peekNextCombo() {
    return this.segment.comboQueue[this.queueIdx] ?? null;
  }

  estimate(text) {
    return estimateSpeechSeconds(text, this.rate);
  }

  tick(t) {
    if (this.speaking) {
      if (t < this.speaking.until) return null;
      this.speechEnded(this.speaking.until); // watchdog / virtual end
    }

    // Drop cues that waited too long; speak the newest pending one.
    this.priority = this.priority.filter((p) => t - p.at <= 4);
    if (this.priority.length) {
      const p = this.priority.shift();
      return { type: 'say', text: p.text, kind: p.kind };
    }

    if (t < this.nextAt) return null;

    const queue = this.segment.comboQueue;
    if (!queue.length) return null;

    // Optional coaching cue between combinations.
    const cue = this.nextCoachingCue(t);
    if (cue) return cue;

    // Skip combos whose window has passed.
    while (this.queueIdx < queue.length && t >= queue[this.queueIdx].to - 3) this.queueIdx++;
    const combo = queue[this.queueIdx];
    if (!combo || t < combo.from) return null;

    const end = t + this.estimate(combo.text);
    if (end > combo.to - 2 || end > this.segment.duration - 2) return null;
    // Leave room for an upcoming fixed cue.
    if (this.fixedSays.some((at) => at > t - 0.05 && at < end + 0.4)) return null;

    return { type: 'combo', combo, text: combo.text };
  }

  nextCoachingCue(t) {
    const bank = this.segment.cueBank ?? [];
    if (!bank.length || (!this.technical && !this.motivation)) return null;
    if (t - this.lastCueAt < this.nextCueGap || this.combosSinceCue < 4) return null;
    if (t > this.segment.duration - 12) return null;
    for (let n = 0; n < bank.length; n++) {
      const c = bank[(this.cueIdx + n) % bank.length];
      if ((c.kind === 'technical' && this.technical) || (c.kind === 'motivation' && this.motivation)) {
        const end = t + this.estimate(c.text);
        if (this.fixedSays.some((at) => at > t - 0.05 && at < end + 0.4)) return null;
        this.cueIdx = (this.cueIdx + n + 1) % bank.length;
        return { type: 'say', text: c.text, kind: c.kind };
      }
    }
    return null;
  }

  /** Host confirms it started speaking `action` at time t. */
  started(action, t, { virtual = false } = {}) {
    const est = this.estimate(action.text);
    // Real speech: generous watchdog in case the browser never fires `end`.
    const until = t + (virtual ? est : est * 2 + 1.5);
    this.speaking = { action, until, virtual };
    if (action.type === 'combo') {
      this.queueIdx++;
      this.combosSinceCue++;
    } else if (action.kind === 'technical' || action.kind === 'motivation') {
      this.lastCueAt = t;
      this.combosSinceCue = 0;
      this.nextCueGap = 25 + ((this.cueIdx * 7) % 11); // 25-35 s, varied
    }
  }

  /** The voice finished (or the watchdog decided it did) at time t. */
  speechEnded(t) {
    if (!this.speaking) return;
    const { action } = this.speaking;
    this.speaking = null;
    const tempo = this.segment.tempo ?? 1;
    this.nextAt = action.type === 'combo' ? t + gapAfterCombo(action.combo.ids, this.pace) * tempo : t + 1;
  }

  /** Pause / interruption: forget the current utterance, resume after a beat. */
  interrupt(t) {
    this.speaking = null;
    this.priority = [];
    this.nextAt = Math.max(this.nextAt, t + 0.6);
  }
}
