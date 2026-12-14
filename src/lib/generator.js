/**
 * Workout generator.
 *
 *  - parsePrompt(text)            plain-language request → builder settings (rule-based keyword parser)
 *  - generateWorkout(config)      settings → structured workout (rule-based, deterministic per seed)
 *  - validateGeneratedWorkout(o)  sanitize a workout produced by the AI endpoint before it can be played
 *
 * Output uses the same schema as the library, so it plays in the standard player.
 * Rule-based output is always labelled `generator.method: 'rule-based'`; only output
 * returned by the server-side AI endpoint and validated here is labelled 'ai'.
 */
import { parseCombo, validateCombo, isMuayThaiOnly, comboLibrary, comboTags } from './combos';
import { TECHNIQUES } from '../data/techniques';
import { createRng } from './random';
import { workoutTotalSeconds } from './session';
import { WARMUP_TIPS, COOLDOWN_TIPS, SPEED, POWER } from '../data/library/helpers';

export const GEN_FOCUS = [
  { id: 'mixed', label: 'All-round' },
  { id: 'boxing', label: 'Punching' },
  { id: 'kicks', label: 'Kicks' },
  { id: 'teeps', label: 'Teeps' },
  { id: 'knees', label: 'Knees' },
  { id: 'elbows', label: 'Elbows', muayThaiOnly: true },
  { id: 'clinch', label: 'Clinch', muayThaiOnly: true },
  { id: 'defense', label: 'Defense' },
  { id: 'footwork', label: 'Footwork' },
  { id: 'conditioning', label: 'Conditioning' },
];

export const GEN_TECHNIQUES = [
  'jab', 'cross', 'lhook', 'rupper', 'jabBody', 'lhookBody', 'rlow', 'llow', 'rbody', 'lbody', 'rhead', 'switchKick',
  'lteep', 'rteep', 'rknee', 'switchKnee', 'relbow', 'lelbow', 'slip', 'roll', 'lcheck', 'pivot',
];

export const DEFAULT_GEN_CONFIG = {
  discipline: 'muay-thai',
  level: 'beginner',
  duration: 20,
  rounds: 0, // 0 = fit to duration
  roundSeconds: 180,
  restSeconds: 60,
  focus: ['mixed'],
  equipment: ['none'],
  intensity: 'moderate',
  techniques: [],
  warmup: true,
  cooldown: true,
  pacing: '', // '' = use the athlete's saved pacing
};

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const INTENSITY = ['low', 'moderate', 'high', 'max'];
const MT_ONLY_FOCUS = ['elbows', 'clinch'];
const VALID_FOCUS = ['boxing', 'kicks', 'teeps', 'knees', 'elbows', 'defense', 'footwork', 'clinch', 'mixed'];
const EQUIP = ['none', 'heavy-bag', 'gloves', 'wraps', 'jump-rope', 'pads', 'shin-guards', 'other'];
const PACING = ['', 'beginner', 'normal', 'fast', 'advanced'];

const clamp = (n, lo, hi, d) => (Number.isFinite(Number(n)) ? Math.min(hi, Math.max(lo, Math.round(Number(n)))) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

export function sanitizeGenConfig(input = {}) {
  const c = { ...DEFAULT_GEN_CONFIG, ...input };
  c.discipline = pick(c.discipline, ['muay-thai', 'kickboxing'], 'muay-thai');
  c.level = pick(c.level, LEVELS, 'beginner');
  c.duration = clamp(c.duration, 5, 90, 20);
  c.rounds = clamp(c.rounds, 0, 20, 0);
  c.roundSeconds = clamp(c.roundSeconds, 30, 600, 180);
  c.restSeconds = clamp(c.restSeconds, 10, 180, 60);
  c.intensity = pick(c.intensity, INTENSITY, 'moderate');
  c.pacing = pick(c.pacing, PACING, '');
  const focusIds = GEN_FOCUS.map((f) => f.id);
  c.focus = [...new Set((Array.isArray(c.focus) ? c.focus : [c.focus]).filter((f) => focusIds.includes(f)))];
  if (c.discipline === 'kickboxing') c.focus = c.focus.filter((f) => !MT_ONLY_FOCUS.includes(f));
  if (!c.focus.length) c.focus = ['mixed'];
  c.equipment = [...new Set((Array.isArray(c.equipment) ? c.equipment : []).filter((e) => EQUIP.includes(e)))];
  if (!c.equipment.length) c.equipment = ['none'];
  c.techniques = [...new Set((Array.isArray(c.techniques) ? c.techniques : []).filter((t) => TECHNIQUES[t]))];
  if (c.discipline === 'kickboxing') c.techniques = c.techniques.filter((t) => !['elbow', 'clinch'].includes(TECHNIQUES[t].type));
  c.warmup = c.warmup !== false;
  c.cooldown = c.cooldown !== false;
  return c;
}

// ── Natural-language parser ─────────────────────────────────────────────────

const WORD_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, 'forty-five': 45, forty: 40, sixty: 60 };
const num = (s) => (WORD_NUM[s] ?? Number(s));
const NUM = '(\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty-five|forty|sixty)';

const FOCUS_WORDS = [
  [/\b(punch|punches|punching|hands|boxing|jab|cross|hook|uppercut)s?\b/, 'boxing'],
  [/\b(kick|kicks|kicking|roundhouse|low kicks?)\b/, 'kicks'],
  [/\b(teep|teeps|push kick)\b/, 'teeps'],
  [/\b(knee|knees)\b/, 'knees'],
  [/\b(elbow|elbows)\b/, 'elbows'],
  [/\b(clinch|clinching)\b/, 'clinch'],
  [/\b(defen[cs]e|defensive|slips?|blocks?|checks?|counter|counters|head movement)\b/, 'defense'],
  [/\b(footwork|movement|angles?|pivots?)\b/, 'footwork'],
  [/\b(conditioning|cardio|hiit|fitness|endurance|stamina|gas tank)\b/, 'conditioning'],
];

const TECHNIQUE_WORDS = [
  [/\bjab\b/, 'jab'], [/\bcross\b/, 'cross'], [/\b(left )?hook\b/, 'lhook'], [/\buppercut/, 'rupper'],
  [/\blow kick/, 'rlow'], [/\bbody kick/, 'rbody'], [/\bhead kick|high kick/, 'rhead'], [/\bswitch kick/, 'switchKick'],
  [/\bteep|push kick/, 'lteep'], [/\bswitch knee/, 'switchKnee'], [/\bknee/, 'rknee'], [/\belbow/, 'relbow'],
  [/\bslip/, 'slip'], [/\broll/, 'roll'], [/\bcheck/, 'lcheck'], [/\bpivot/, 'pivot'],
];

/**
 * Parse a request such as "20 minute kickboxing bag workout, focus on low kicks and defense, intermediate".
 * Returns { config, matched } where matched lists the recognized settings in plain English.
 */
export function parsePrompt(text, base = DEFAULT_GEN_CONFIG) {
  const t = ` ${String(text || '').toLowerCase()} `;
  const config = { ...base };
  const matched = [];

  if (/muay\s*thai|thai boxing|eight limbs/.test(t)) { config.discipline = 'muay-thai'; matched.push('Muay Thai'); }
  else if (/kick\s*boxing|kickboxing|k-?1|dutch/.test(t)) { config.discipline = 'kickboxing'; matched.push('Kickboxing'); }

  if (/\b(beginner|new to|first time|novice|basic)\b/.test(t)) { config.level = 'beginner'; matched.push('Beginner'); }
  else if (/\b(intermediate)\b/.test(t)) { config.level = 'intermediate'; matched.push('Intermediate'); }
  else if (/\b(advanced|expert|pro|fighter|competition|fight camp)\b/.test(t)) { config.level = 'advanced'; matched.push('Advanced'); }

  let m = t.match(new RegExp(`${NUM}\\s*(?:-|\\s)?\\s*(?:rounds?)\\b`));
  if (m) { config.rounds = clamp(num(m[1]), 1, 20, 0); matched.push(`${config.rounds} rounds`); }

  m = t.match(new RegExp(`${NUM}\\s*(?:-|\\s)?\\s*(?:minute|min)s?\\s*rounds?`));
  if (m) { config.roundSeconds = clamp(num(m[1]) * 60, 30, 600, 180); matched.push(`${num(m[1])}-minute rounds`); }
  else {
    m = t.match(new RegExp(`rounds? of ${NUM}\\s*(minute|min|second|sec)`));
    if (m) { config.roundSeconds = clamp(num(m[1]) * (/^m/.test(m[2]) ? 60 : 1), 30, 600, 180); matched.push(`${config.roundSeconds}s rounds`); }
  }

  m = t.match(new RegExp(`${NUM}\\s*(?:-|\\s)?\\s*(second|sec|s|minute|min)s?\\s*(?:of\\s*)?(?:rest|break|recovery)`));
  if (m) { config.restSeconds = clamp(num(m[1]) * (/^m/.test(m[2]) ? 60 : 1), 10, 180, 60); matched.push(`${config.restSeconds}s rest`); }

  // Total duration: "20 minute workout", "30 min", "half an hour", "an hour"
  m = t.match(new RegExp(`${NUM}\\s*(?:-|\\s)?\\s*(?:minute|min)s?(?!\\s*rounds?)(?!\\s*(?:of\\s*)?(?:rest|break))`));
  if (m && !(config.rounds && /rounds?/.test(t.slice(m.index, m.index + 25)))) { config.duration = clamp(num(m[1]), 5, 90, 20); matched.push(`${config.duration} minutes`); }
  else if (/half an hour/.test(t)) { config.duration = 30; matched.push('30 minutes'); }
  else if (/\b(an|one) hour\b/.test(t)) { config.duration = 60; matched.push('60 minutes'); }

  const focus = [];
  for (const [re, tag] of FOCUS_WORDS) if (re.test(t) && !focus.includes(tag)) focus.push(tag);
  if (focus.length) { config.focus = focus; matched.push(`Focus: ${focus.join(', ')}`); }

  const techniques = [];
  for (const [re, id] of TECHNIQUE_WORDS) if (re.test(t) && !techniques.includes(id)) techniques.push(id);
  if (techniques.length) config.techniques = techniques;

  const equipment = [];
  if (/\b(heavy )?bag\b/.test(t)) equipment.push('heavy-bag');
  if (/\bjump rope|skipping|rope\b/.test(t)) equipment.push('jump-rope');
  if (/\bpads?\b|\bpartner\b/.test(t)) equipment.push('pads');
  if (/\bgloves?\b/.test(t)) equipment.push('gloves');
  if (/no equipment|without equipment|shadow ?box/.test(t)) equipment.splice(0, equipment.length, 'none');
  if (equipment.length) { config.equipment = equipment; matched.push(`Equipment: ${equipment.join(', ')}`); }

  if (/\b(easy|light|gentle|recovery|low intensity|relaxed)\b/.test(t)) { config.intensity = 'low'; matched.push('Low intensity'); }
  else if (/\b(brutal|all.out|max(imum)?|exhausting|insane)\b/.test(t)) { config.intensity = 'max'; matched.push('Max intensity'); }
  else if (/\b(hard|intense|tough|high intensity|sweat)\b/.test(t)) { config.intensity = 'high'; matched.push('High intensity'); }

  if (/\b(fast|quick) (pace|pacing|calls|combinations)\b|\bspeed\b/.test(t)) { config.pacing = 'fast'; matched.push('Fast pacing'); }
  else if (/\b(slow) (pace|pacing|calls)\b|more time between/.test(t)) { config.pacing = 'beginner'; matched.push('Relaxed pacing'); }

  if (/no warm.?up/.test(t)) { config.warmup = false; matched.push('No warm-up'); }
  if (/no cool.?down/.test(t)) { config.cooldown = false; matched.push('No cool-down'); }

  return { config: sanitizeGenConfig(config), matched };
}

// ── Rule-based generation ───────────────────────────────────────────────────

const ROUND_PLANS = {
  boxing: [
    { title: 'Jab & Cross', instruction: 'Straight punches. Snap them back to guard.' },
    { title: 'Hooks & Uppercuts', instruction: 'Turn the hips. Short, tight shots.' },
    { title: 'Body & Head', instruction: 'Change levels with your legs.' },
    { title: 'Boxing Flow', instruction: 'Long combinations, steady rhythm.' },
  ],
  kicks: [
    { title: 'Kick Setups', instruction: 'Hands set up the kick — opposite side to the last punch.' },
    { title: 'Low & Body Kicks', instruction: 'Turn the hip over. Return to stance.' },
    { title: 'Kick Finishes', instruction: 'Every combination ends with a kick.' },
  ],
  teeps: [{ title: 'Teep Control', instruction: 'Teep to set distance, then attack.', focus: ['teeps', 'kicks'] }],
  knees: [
    { title: 'Knee Setups', instruction: 'Drive the hips through the knee.' },
    { title: 'Knee Combinations', instruction: 'Punches into knees.' },
  ],
  elbows: [
    { title: 'Elbow Entries', instruction: 'Close the distance and cut.' },
    { title: 'Punches to Elbows', instruction: 'Hands first, elbows to finish.' },
  ],
  clinch: [{ title: 'Clinch & Knees', instruction: 'Control the neck, knee to the body.', focus: ['clinch', 'knees'] }],
  defense: [
    { title: 'Defend & Counter', instruction: 'Defend first, then fire back.' },
    { title: 'Counter Fighter', instruction: 'Nothing goes unanswered.' },
  ],
  footwork: [{ title: 'Footwork & Angles', instruction: 'Strike, then move off the line.', focus: ['footwork', 'boxing'] }],
};

const TEMPO = { low: 1.25, moderate: 1, high: 0.9, max: 0.8 };
const LEVEL_DESC = { beginner: 'beginner', intermediate: 'intermediate', advanced: 'advanced' };

function finisher(intensity, discipline, rng) {
  const sets = {
    'muay-thai': [
      ['Fast knees', 'Fast knees! Go!'], ['Body kicks, both sides', 'Body kicks, both sides!'], ['Punches nonstop', 'Punches! Do not stop!'],
      ['Teeps', 'Teeps! Push!'], ['Clinch knees', 'Clinch knees!'], ['Elbows', 'Elbows! Short and sharp!'],
    ],
    kickboxing: [
      ['Fast knees', 'Fast knees! Go!'], ['Body kicks, both sides', 'Body kicks, both sides!'], ['Punches nonstop', 'Punches! Do not stop!'],
      ['Teeps', 'Teeps! Push!'], ['Low kicks, alternating', 'Low kicks, both legs!'], ['Hooks nonstop', 'Hooks! Nonstop!'],
    ],
  }[discipline];
  const shuffled = [...sets].sort(() => rng() - 0.5).slice(0, 2);
  const work = intensity === 'max' ? 30 : 20;
  return [
    { seconds: work, label: shuffled[0][0], cue: shuffled[0][1], mode: 'cue' },
    { seconds: 10, label: 'Recover', cue: 'Recover.', mode: 'cue' },
    { seconds: work, label: shuffled[1][0], cue: shuffled[1][1], mode: 'cue' },
    { seconds: 10, label: 'Recover', cue: 'Breathe.', mode: 'cue' },
    { seconds: work + 10, label: 'All-out', cue: 'All out! Finish strong!', mode: 'cue' },
  ];
}

/** Combination pool built around preferred techniques (valid for the discipline and level). */
export function techniquePool(techniques, discipline, level) {
  if (!techniques?.length) return null;
  const lib = comboLibrary({ discipline, level });
  const pool = lib.filter((c) => c.ids.some((id) => techniques.includes(id))).map((c) => c.key);
  return pool.length >= 3 ? pool.slice(0, 40) : null;
}

const WARMUP_SECONDS = 120;
const COOLDOWN_SECONDS = 90;

export function mainRoundCount(c) {
  if (c.rounds) return c.rounds;
  const fixed = 10 + (c.warmup ? WARMUP_SECONDS + c.restSeconds : 0) + (c.cooldown ? COOLDOWN_SECONDS + c.restSeconds : 0);
  const n = Math.round((c.duration * 60 - fixed + c.restSeconds) / (c.roundSeconds + c.restSeconds));
  return Math.max(1, Math.min(15, n));
}

function titleFor(c) {
  const disc = c.discipline === 'kickboxing' ? 'Kickboxing' : 'Muay Thai';
  const f = c.focus.filter((x) => x !== 'mixed');
  const label = { boxing: 'Hands', kicks: 'Kicks', teeps: 'Teeps', knees: 'Knees', elbows: 'Elbows', clinch: 'Clinch', defense: 'Defense', footwork: 'Footwork', conditioning: 'Conditioning' };
  const lead = f.length ? f.slice(0, 2).map((x) => label[x]).join(' & ') : 'All-Round';
  const fmt = c.equipment.includes('heavy-bag') ? 'Bag Session' : c.equipment.includes('pads') ? 'Pad Rounds' : 'Session';
  return `${lead} ${disc} ${fmt}`;
}

export function generateWorkout(input, { seed = Date.now(), prompt = '' } = {}) {
  const c = sanitizeGenConfig(input);
  const rng = createRng(seed);
  const tempo = TEMPO[c.intensity];
  const rounds = [];

  if (c.warmup) {
    rounds.push({ title: 'Warm-Up', mode: 'tips', instruction: 'Light shadowboxing. Loosen up and build the pace gradually.', tips: WARMUP_TIPS, seconds: WARMUP_SECONDS });
  }

  const focusList = c.focus.includes('mixed') ? ['boxing', 'kicks', 'knees', c.discipline === 'muay-thai' ? 'elbows' : 'teeps', 'defense'] : c.focus.filter((f) => f !== 'conditioning');
  const conditioning = c.focus.includes('conditioning');
  const pool = techniquePool(c.techniques, c.discipline, c.level);
  const main = mainRoundCount(c);
  const used = new Map();

  for (let i = 0; i < main; i++) {
    const last = i === main - 1 && main > 1;
    if ((conditioning || ['high', 'max'].includes(c.intensity)) && last) {
      rounds.push({ title: 'Finisher', mode: 'blocks', blocks: finisher(c.intensity, c.discipline, rng) });
      continue;
    }
    if (conditioning && !focusList.length) {
      rounds.push({
        title: i % 2 ? 'Combination Intervals' : 'Striking Intervals',
        mode: 'blocks',
        blocks: i % 2
          ? [{ seconds: 40, label: 'Called combinations', cue: 'Combinations!', mode: 'combos', focus: ['mixed'] }, { seconds: 20, label: 'Recover', cue: 'Recover.', mode: 'cue' }]
          : finisher(c.intensity, c.discipline, rng),
      });
      continue;
    }
    if (last && c.focus.includes('mixed')) {
      rounds.push({ title: c.discipline === 'kickboxing' ? 'Full Kickboxing' : 'Eight Limbs', mode: 'combos', focus: ['mixed'], instruction: 'Everything together.', tempo });
      continue;
    }
    if (pool && i % 2 === 1) {
      rounds.push({ title: 'Your Techniques', mode: 'combos', focus: ['mixed'], instruction: 'Combinations built around the techniques you chose.', pool, tempo });
      continue;
    }
    const tag = focusList[i % focusList.length] ?? 'boxing';
    const plans = ROUND_PLANS[tag] ?? ROUND_PLANS.boxing;
    const n = used.get(tag) ?? 0;
    used.set(tag, n + 1);
    const p = plans[n % plans.length];
    const variant = c.intensity === 'high' && i % 3 === 2 ? POWER : c.intensity === 'max' && i % 2 ? SPEED : tempo;
    rounds.push({ title: p.title, mode: 'combos', focus: p.focus ?? [tag], instruction: p.instruction, tempo: variant });
  }

  if (c.cooldown) {
    rounds.push({ title: 'Cool-Down', mode: 'tips', instruction: 'Slow, technical shadowboxing. Bring the heart rate down.', tips: COOLDOWN_TIPS, seconds: COOLDOWN_SECONDS });
  }

  const workout = {
    id: 'pending',
    title: titleFor(c),
    category: c.discipline === 'kickboxing' ? 'kickboxing' : 'muay-thai',
    topic: 'Custom session',
    format: c.equipment.includes('heavy-bag') ? 'heavy-bag' : c.equipment.includes('pads') ? 'pads' : conditioning ? 'fight-conditioning' : 'shadowboxing',
    intensity: c.intensity,
    discipline: c.discipline,
    level: c.level,
    description: `A ${LEVEL_DESC[c.level]} ${c.discipline === 'kickboxing' ? 'Kickboxing' : 'Muay Thai'} session built from your settings: ${main} main ${main === 1 ? 'round' : 'rounds'}${c.warmup ? ', a warm-up' : ''}${c.cooldown ? ' and a cool-down' : ''}.`,
    focus: c.focus.map((f) => GEN_FOCUS.find((g) => g.id === f)?.label ?? f).join(', '),
    equipment: c.equipment.map((e) => (e === 'other' ? 'none' : e)).filter((e, i, a) => a.indexOf(e) === i),
    goals: deriveGoals(c),
    objectives: objectivesFor(c),
    roundSeconds: c.roundSeconds,
    restSeconds: c.restSeconds,
    prepSeconds: 10,
    rounds,
    custom: true,
    source: 'generated',
    pacing: c.pacing || undefined,
    generator: { method: 'rule-based', config: c, prompt: prompt || '', seed, createdAt: new Date().toISOString() },
  };
  workout.duration = Math.round(workoutTotalSeconds(workout) / 60);
  return workout;
}

function deriveGoals(c) {
  const g = new Set();
  for (const f of c.focus) {
    if (['boxing', 'kicks', 'teeps', 'knees', 'elbows', 'clinch', 'mixed'].includes(f)) g.add('technique');
    if (f === 'defense') g.add('defense');
    if (f === 'footwork') g.add('footwork');
    if (f === 'conditioning') { g.add('conditioning'); g.add('endurance'); }
  }
  if (['high', 'max'].includes(c.intensity)) g.add('conditioning');
  return [...g];
}

function objectivesFor(c) {
  const out = [];
  if (c.warmup) out.push('Warm up properly');
  const f = c.focus.filter((x) => !['mixed', 'conditioning'].includes(x));
  if (f.length) out.push(`Sharpen ${f.join(' and ')}`);
  else out.push('Work every weapon');
  out.push(c.intensity === 'low' ? 'Clean technique at an easy pace' : c.intensity === 'max' ? 'Push your output to the limit' : 'Hold good form under fatigue');
  return out;
}

// ── Validation of AI-generated workouts ─────────────────────────────────────

const MAX_TOTAL_SECONDS = 90 * 60;

/**
 * Turn untrusted JSON (from the AI endpoint) into a safe, playable workout.
 * Invalid combinations are dropped; impossible structures throw.
 */
export function validateGeneratedWorkout(raw, { prompt = '', config = {} } = {}) {
  if (!raw || typeof raw !== 'object') throw new Error('The generated workout was empty.');
  const warnings = [];
  const discipline = pick(raw.discipline, ['muay-thai', 'kickboxing'], config.discipline ?? 'muay-thai');
  const level = pick(raw.level, LEVELS, config.level ?? 'beginner');
  const roundSeconds = clamp(raw.roundSeconds, 30, 600, 180);
  const restSeconds = clamp(raw.restSeconds, 10, 180, 60);
  const text = (v, max, d = '') => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : d);

  if (!Array.isArray(raw.rounds) || !raw.rounds.length) throw new Error('The generated workout had no rounds.');
  const rounds = [];
  for (const r of raw.rounds.slice(0, 20)) {
    if (!r || typeof r !== 'object') continue;
    const title = text(r.title, 40, `Round ${rounds.length + 1}`);
    const seconds = r.seconds != null ? clamp(r.seconds, 30, 600, roundSeconds) : undefined;
    const instruction = text(r.instruction, 160, 'Stay sharp.');
    if (r.mode === 'tips') {
      const tipsList = (Array.isArray(r.tips) ? r.tips : []).map((t) => text(t, 90)).filter(Boolean).slice(0, 8);
      rounds.push({ title, mode: 'tips', instruction, tips: tipsList.length ? tipsList : WARMUP_TIPS, ...(seconds ? { seconds } : {}) });
      continue;
    }
    if (r.mode === 'blocks' && Array.isArray(r.blocks)) {
      const blocks = r.blocks.slice(0, 10).map((b) => ({
        seconds: clamp(b?.seconds, 5, 300, 30),
        label: text(b?.label, 40, 'Work'),
        cue: text(b?.cue, 80, text(b?.label, 40, 'Go!')),
        mode: 'cue',
      }));
      if (blocks.length) { rounds.push({ title, mode: 'blocks', blocks, ...(seconds ? { seconds } : {}) }); continue; }
    }
    let focus = (Array.isArray(r.focus) ? r.focus : []).filter((f) => VALID_FOCUS.includes(f));
    if (discipline === 'kickboxing') focus = focus.filter((f) => !MT_ONLY_FOCUS.includes(f));
    if (!focus.length) focus = ['mixed'];
    let pool;
    if (Array.isArray(r.combos)) {
      pool = [];
      for (const str of r.combos.slice(0, 30)) {
        try {
          const ids = parseCombo(String(str));
          if (ids.length > 7) throw new Error('too long');
          if (validateCombo(ids).length) throw new Error('rule');
          if (discipline === 'kickboxing' && isMuayThaiOnly(ids)) throw new Error('kickboxing rules');
          pool.push(ids.join(' '));
        } catch {
          warnings.push(`Dropped an invalid combination: ${String(str).slice(0, 40)}`);
        }
      }
      if (pool.length < 2) pool = undefined;
    }
    const tempo = Number(r.tempo);
    rounds.push({
      title,
      mode: 'combos',
      focus,
      instruction,
      ...(pool ? { pool } : {}),
      ...(Number.isFinite(tempo) ? { tempo: Math.min(1.5, Math.max(0.7, tempo)) } : {}),
      ...(seconds ? { seconds } : {}),
    });
  }
  if (!rounds.length) throw new Error('None of the generated rounds were usable.');

  const workout = {
    id: 'pending',
    title: text(raw.title, 60, 'AI Workout'),
    category: discipline === 'kickboxing' ? 'kickboxing' : 'muay-thai',
    topic: 'Custom session',
    format: 'shadowboxing',
    intensity: pick(raw.intensity, INTENSITY, config.intensity ?? 'moderate'),
    discipline,
    level,
    description: text(raw.description, 300, 'A custom session generated for you.'),
    focus: text(raw.focus, 80, 'Custom'),
    equipment: (Array.isArray(raw.equipment) ? raw.equipment : config.equipment ?? ['none']).filter((e) => EQUIP.includes(e) && e !== 'other'),
    goals: [],
    objectives: (Array.isArray(raw.objectives) ? raw.objectives : []).map((o) => text(o, 60)).filter(Boolean).slice(0, 4),
    roundSeconds,
    restSeconds,
    prepSeconds: 10,
    rounds,
    custom: true,
    source: 'generated',
    generator: { method: 'ai', config, prompt, createdAt: new Date().toISOString(), warnings },
  };
  if (!workout.equipment.length) workout.equipment = ['none'];
  if (workoutTotalSeconds(workout) > MAX_TOTAL_SECONDS) throw new Error('The generated workout was longer than 90 minutes.');
  workout.duration = Math.round(workoutTotalSeconds(workout) / 60);
  return { workout, warnings };
}

/** Tags of a combo string, for previews. */
export function comboPreviewTags(str) {
  try {
    return comboTags(parseCombo(str));
  } catch {
    return [];
  }
}
