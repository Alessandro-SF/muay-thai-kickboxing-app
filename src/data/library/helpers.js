/**
 * Authoring helpers for the workout library.
 *
 * Workout schema (times in seconds):
 *  id, title, discipline ('muay-thai' | 'kickboxing'), level, duration (nominal minutes)
 *  category   'fundamentals' | 'boxing' | 'muay-thai' | 'kickboxing' | 'defense' | 'conditioning'
 *  topic      short sub-category label shown on cards (e.g. "Teep training")
 *  format     'shadowboxing' | 'heavy-bag' | 'technical' | 'quick' | 'full-session' | 'low-intensity' | 'fight-conditioning' | 'pads'
 *  intensity  'low' | 'moderate' | 'high' | 'max'
 *  equipment  tags: 'none' | 'heavy-bag' | 'gloves' | 'wraps' | 'jump-rope' | 'pads' | 'shin-guards'
 *  goals      training goals served: technique, conditioning, endurance, speed, power, defense, footwork, fitness
 *  description, focus (short text), objectives[]
 *  roundSeconds, restSeconds, prepSeconds, rounds[]
 *
 *  rounds[] — each one of:
 *    combos(title, focusTags, instruction, { pool?, tempo?, seconds? })
 *        pool  = fixed list of combination strings (technique ids) instead of focus-based selection
 *        tempo = multiplier on the pacing window (0.8 = speed round, 1.3 = power round)
 *    tips(title, instruction, tipList)         freestyle round with spaced coaching tips
 *    blocks(title, [b(seconds, label, cue, { mode: 'combos', focus })])   timed intervals
 *
 *  Focus tags: boxing, kicks, teeps, knees, elbows, defense, footwork, clinch, mixed.
 *  Combinations are validated by tests (opposite-side kicks, no kick after elbow, Kickboxing rules).
 */

export const combos = (title, focus, instruction, extra = {}) => ({ title, mode: 'combos', focus, instruction, ...extra });
export const tips = (title, instruction, list, extra = {}) => ({ title, mode: 'tips', instruction, tips: list, ...extra });
export const blocks = (title, list, extra = {}) => ({ title, mode: 'blocks', blocks: list, ...extra });
export const b = (seconds, label, cue, extra = {}) => ({ seconds, label, cue, mode: 'cue', ...extra });
/** Interval block that calls combinations (from focus tags) during its window. */
export const bc = (seconds, label, cue, focus) => ({ seconds, label, cue, mode: 'combos', focus });

export const SPEED = 0.8;
export const POWER = 1.35;

export const SHADOW_TIPS = [
  'Hands up. Chin down.',
  'Exhale on every strike.',
  'Return to your guard after every combination.',
  'Stay light on the balls of your feet.',
  'Move your head after you punch.',
  'See your opponent in front of you.',
  'Turn the hip over on every kick.',
  'Relax your shoulders. Snap the punches.',
];

export const BAG_TIPS = [
  'Stay at your range. Do not push the bag.',
  'Sit down on the power shots.',
  'Circle the bag. Change angles.',
  'Exhale sharply on contact.',
  'Kick through the bag, not at it.',
];

export const WARMUP_TIPS = [
  'Easy bounce. Let the shoulders loosen.',
  'Roll the neck and shoulders between strikes.',
  'Light jabs. Build the rhythm slowly.',
  'Open the hips with slow knees.',
  'Breathe through the nose. Stay relaxed.',
  'Add a little speed each time.',
];

export const COOLDOWN_TIPS = [
  'Slow everything down. Perfect technique.',
  'Breathe deeply through the nose.',
  'Shake out the arms and legs.',
  'Slow-motion kicks. Feel the pivot.',
  'Great work. Stay loose.',
];

export const STANCE_TIPS = [
  'Feet shoulder-width apart. Lead foot pointing forward.',
  'Weight balanced. Knees soft.',
  'Hands at your cheekbones. Elbows in.',
  'Step and drag. Never cross your feet.',
  'Small steps. Keep your stance width.',
  'Pivot on the lead foot to change angles.',
];

export const ROPE_TIPS = [
  'Small jumps. Stay on the balls of your feet.',
  'Wrists turn the rope, not the shoulders.',
  'Breathe steady. Find the rhythm.',
  'Switch to alternate feet.',
  'Speed up for ten seconds.',
];
