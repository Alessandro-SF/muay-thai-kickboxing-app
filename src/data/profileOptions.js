export const LEVEL_OPTIONS = [
  { value: 'beginner', label: 'Beginner', hint: 'New, or under a year of training' },
  { value: 'intermediate', label: 'Intermediate', hint: 'Comfortable with combinations' },
  { value: 'advanced', label: 'Advanced', hint: 'Spars or competes regularly' },
];

export const DISCIPLINE_OPTIONS = [
  { value: 'muay-thai', label: 'Muay Thai', hint: 'Punches, kicks, knees, elbows, clinch' },
  { value: 'kickboxing', label: 'Kickboxing', hint: 'Punches, kicks and knees — no elbows or clinch' },
];

export const STANCE_OPTIONS = [
  { value: 'orthodox', label: 'Orthodox', hint: 'Left foot forward' },
  { value: 'southpaw', label: 'Southpaw', hint: 'Right foot forward' },
];

export const GOAL_OPTIONS = [
  { value: 'technique', label: 'Technique improvement' },
  { value: 'conditioning', label: 'Conditioning' },
  { value: 'endurance', label: 'Endurance' },
  { value: 'speed', label: 'Speed' },
  { value: 'power', label: 'Power' },
  { value: 'defense', label: 'Defense' },
  { value: 'footwork', label: 'Footwork' },
  { value: 'fitness', label: 'General fitness' },
  { value: 'consistency', label: 'Training consistency' },
];

export const EQUIPMENT_OPTIONS = [
  { value: 'none', label: 'No equipment' },
  { value: 'heavy-bag', label: 'Heavy bag' },
  { value: 'gloves', label: 'Boxing gloves' },
  { value: 'jump-rope', label: 'Jump rope' },
  { value: 'pads', label: 'Training pads + partner' },
  { value: 'other', label: 'Other (wraps, shin guards…)' },
];

export const DURATION_OPTIONS = [10, 15, 20, 30, 45].map((d) => ({ value: d, label: `${d} min` }));
export const DAYS_OPTIONS = [1, 2, 3, 4, 5, 6, 7].map((d) => ({ value: d, label: String(d) }));

export const labelFor = (options, value) => options.find((o) => o.value === value)?.label ?? value;
