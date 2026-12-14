/**
 * Guided workout library. Definitions live in ./library/* (one file per category);
 * see ./library/helpers.js for the schema.
 */
import { LIBRARY } from './library';

export const WORKOUTS = LIBRARY;

export const WORKOUT_BY_ID = Object.fromEntries(WORKOUTS.map((w) => [w.id, w]));

export const FEATURED_WORKOUT_IDS = [
  'thai-fundamentals-101',
  'kickboxing-combo-flow',
  'heavy-bag-power',
  'full-session-fight-night',
];
