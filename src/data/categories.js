/** Primary workout categories (one per workout). */
export const CATEGORIES = [
  { id: 'fundamentals', name: 'Fundamentals', short: 'Fundamentals', icon: 'GraduationCap', blurb: 'Stance, guard, footwork and your first combinations.' },
  { id: 'boxing', name: 'Boxing', short: 'Boxing', icon: 'Hand', blurb: 'Jabs, crosses, hooks and uppercuts with the 1–6 system.' },
  { id: 'muay-thai', name: 'Muay Thai', short: 'Muay Thai', icon: 'Flame', blurb: 'Kicks, teeps, knees, elbows and the clinch.' },
  { id: 'kickboxing', name: 'Kickboxing', short: 'Kickboxing', icon: 'Zap', blurb: 'Punches flowing into kicks — no elbows, no clinch.' },
  { id: 'defense', name: 'Defense & Movement', short: 'Defense', icon: 'Shield', blurb: 'Slips, checks, distance, footwork and counters.' },
  { id: 'conditioning', name: 'Conditioning', short: 'Conditioning', icon: 'HeartPulse', blurb: 'HIIT, rope, power, speed and fight endurance.' },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

/** Training formats (how the session is run). */
export const FORMATS = {
  shadowboxing: { id: 'shadowboxing', name: 'Shadowboxing', icon: 'Ghost' },
  'heavy-bag': { id: 'heavy-bag', name: 'Heavy bag', icon: 'Target' },
  technical: { id: 'technical', name: 'Technical drills', icon: 'Crosshair' },
  quick: { id: 'quick', name: 'Quick session', icon: 'Timer' },
  'full-session': { id: 'full-session', name: 'Full session', icon: 'Trophy' },
  'low-intensity': { id: 'low-intensity', name: 'Low-intensity technique', icon: 'Leaf' },
  'fight-conditioning': { id: 'fight-conditioning', name: 'Fight conditioning', icon: 'HeartPulse' },
  pads: { id: 'pads', name: 'Partner pads', icon: 'Users' },
};

export const INTENSITIES = {
  low: { id: 'low', name: 'Low', bars: 1 },
  moderate: { id: 'moderate', name: 'Moderate', bars: 2 },
  high: { id: 'high', name: 'High', bars: 3 },
  max: { id: 'max', name: 'Max', bars: 4 },
};

export const EQUIPMENT = {
  none: { id: 'none', name: 'No equipment' },
  'heavy-bag': { id: 'heavy-bag', name: 'Heavy bag' },
  gloves: { id: 'gloves', name: 'Gloves' },
  wraps: { id: 'wraps', name: 'Hand wraps' },
  'jump-rope': { id: 'jump-rope', name: 'Jump rope' },
  pads: { id: 'pads', name: 'Pads + partner' },
  'shin-guards': { id: 'shin-guards', name: 'Shin guards' },
};

export const GOALS = {
  technique: { id: 'technique', name: 'Technique' },
  conditioning: { id: 'conditioning', name: 'Conditioning' },
  endurance: { id: 'endurance', name: 'Endurance' },
  speed: { id: 'speed', name: 'Speed' },
  power: { id: 'power', name: 'Power' },
  defense: { id: 'defense', name: 'Defense' },
  footwork: { id: 'footwork', name: 'Footwork' },
  fitness: { id: 'fitness', name: 'General fitness' },
  consistency: { id: 'consistency', name: 'Consistency' },
};

export const DISCIPLINES = {
  'muay-thai': { id: 'muay-thai', name: 'Muay Thai' },
  kickboxing: { id: 'kickboxing', name: 'Kickboxing' },
};

export const LEVEL_INFO = {
  beginner: { id: 'beginner', name: 'Beginner', dots: 1 },
  intermediate: { id: 'intermediate', name: 'Intermediate', dots: 2 },
  advanced: { id: 'advanced', name: 'Advanced', dots: 3 },
};

export const DURATIONS = [5, 10, 15, 20, 30, 45];

/** Human-readable equipment summary. 'none' alongside other tags means the rest are optional. */
export function equipmentLabel(tags = []) {
  const names = tags.filter((t) => t !== 'none').map((t) => EQUIPMENT[t]?.name ?? t);
  if (!names.length) return 'No equipment';
  if (tags.includes('none')) return `No equipment needed · optional: ${names.join(', ').toLowerCase()}`;
  return names.join(', ');
}

/** True when the workout can be done with the equipment the athlete owns. */
export function fitsEquipment(workout, owned = []) {
  if (workout.equipment.includes('none')) return true;
  const essentials = workout.equipment.filter((t) => !['wraps', 'shin-guards', 'gloves'].includes(t));
  return essentials.every((t) => owned.includes(t));
}
