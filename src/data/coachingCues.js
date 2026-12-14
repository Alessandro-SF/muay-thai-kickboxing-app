/**
 * Coaching cues spoken occasionally between combinations (optional in settings).
 * `technical` cues are about form; `motivational` cues are about effort.
 * The caller cycles through a shuffled list so phrases don't repeat back-to-back.
 */
export const TECHNICAL_CUES = [
  'Keep your guard up.',
  'Chin down.',
  'Return to your guard after every combination.',
  'Stay balanced.',
  'Focus on your form.',
  'Turn the hip over on your kicks.',
  'Exhale on every strike.',
  'Maintain your technique.',
  'Relax your shoulders.',
  'Move your head.',
];

export const MOTIVATIONAL_CUES = [
  'Keep moving.',
  'Control your breathing.',
  'Stay light on your feet.',
  'Stay consistent.',
  'Good work. Keep it sharp.',
  'Push the pace.',
  'Stay focused.',
  'Nice. Keep working.',
];

export const DISCIPLINE_CUES = {
  'muay-thai': ['Tall stance. Stay ready to check.', 'Lead leg light.'],
  kickboxing: ['Keep the hands flowing into the kicks.', 'Stay tight between combinations.'],
};
