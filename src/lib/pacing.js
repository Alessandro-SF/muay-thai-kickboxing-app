import { TECHNIQUES } from '../data/techniques';

/**
 * Combination pacing.
 *
 * `seconds` is the execution window the athlete gets AFTER the coach finishes
 * speaking a combination. Longer / more complex combinations get extra time
 * (see gapAfterCombo), so a two-strike call is quicker than a six-strike one.
 */
export const PACING_PRESETS = [
  { id: 'beginner', label: 'Beginner', seconds: 3.75, hint: '3.5–4 s' },
  { id: 'normal', label: 'Normal', seconds: 2.5, hint: '2.5 s' },
  { id: 'fast', label: 'Fast', seconds: 2, hint: '2 s' },
  { id: 'advanced', label: 'Advanced', seconds: 1.5, hint: '1.5 s' },
  { id: 'custom', label: 'Custom', seconds: null, hint: 'your choice' },
];

export const DEFAULT_PACING = 'normal';
export const CUSTOM_PACE_RANGE = { min: 0.8, max: 8, step: 0.1 };

/** Base execution window in seconds for a pacing id (+ custom value). */
export function paceSeconds(pacing = DEFAULT_PACING, customPace = 2.5) {
  if (pacing === 'custom') {
    const v = Number(customPace);
    if (!Number.isFinite(v)) return 2.5;
    return Math.min(CUSTOM_PACE_RANGE.max, Math.max(CUSTOM_PACE_RANGE.min, v));
  }
  return (PACING_PRESETS.find((p) => p.id === pacing) ?? PACING_PRESETS[1]).seconds;
}

const HEAVY_TYPES = ['kick', 'teep', 'knee', 'clinch'];

/**
 * Seconds to wait after a combination has been spoken before the next call.
 * base + 0.3 s per technique beyond two + 0.2 s per kick/knee/teep/clinch
 * (those take longer to execute and recover from), capped at +2.5 s.
 */
export function gapAfterCombo(ids, base) {
  const extraLength = Math.max(0, ids.length - 2) * 0.3;
  const heavy = ids.filter((id) => HEAVY_TYPES.includes(TECHNIQUES[id]?.type)).length * 0.2;
  return base + Math.min(2.5, extraLength + heavy);
}

/** Rough length of a spoken phrase at a given speech rate (fallback when no end event). */
export function estimateSpeechSeconds(text, rate = 1) {
  const words = String(text).trim().split(/\s+/).filter(Boolean).length;
  return 0.35 + words / (2.7 * Math.max(0.5, rate));
}
