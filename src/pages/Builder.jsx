import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Wand2, SlidersHorizontal, Play, Save, RefreshCw, Copy, Trash2, Pencil, ArrowUp, ArrowDown, Plus, X, Sparkles,
  Cpu, Clock, Layers, Info, Check, FolderOpen, CircleAlert,
} from 'lucide-react';
import {
  DEFAULT_GEN_CONFIG, GEN_FOCUS, parsePrompt, generateWorkout, sanitizeGenConfig, validateGeneratedWorkout,
} from '../lib/generator';
import { workoutTotalSeconds } from '../lib/session';
import { setPendingWorkout } from '../lib/workoutRegistry';
import {
  saveCustomWorkout, renameCustomWorkout, duplicateCustomWorkout, deleteCustomWorkout, getCustomWorkout,
} from '../lib/storage';
import { useAppData } from '../hooks/useAppData';
import { useToast } from '../components/Toast';
import { ChoiceCards, MultiChips } from '../components/ProfileFields';
import FavoriteButton from '../components/FavoriteButton';
import LevelBadge from '../components/LevelBadge';
import { newSeed } from '../lib/random';

const AI_ENDPOINT = '/api/ai-workout';

const EXAMPLES = [
  '20 minute Muay Thai bag workout, intermediate, focus on kicks and knees',
  'Beginner kickboxing shadowboxing, 15 minutes, no equipment',
  '6 rounds of 3 minutes with 1 minute rest, defense and counters, advanced',
  'Hard 30 minute conditioning session with a heavy bag',
];

const DISCIPLINES = [{ value: 'muay-thai', label: 'Muay Thai' }, { value: 'kickboxing', label: 'Kickboxing' }];
const LEVELS = [{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'advanced', label: 'Advanced' }];
const INTENSITIES = [{ value: 'low', label: 'Low' }, { value: 'moderate', label: 'Moderate' }, { value: 'high', label: 'High' }, { value: 'max', label: 'Max' }];
const EQUIPMENT = [
  { value: 'none', label: 'No equipment' }, { value: 'heavy-bag', label: 'Heavy bag' }, { value: 'gloves', label: 'Gloves' },
  { value: 'jump-rope', label: 'Jump rope' }, { value: 'pads', label: 'Pads / partner' },
];
const PACING = [
  { value: '', label: 'My setting' }, { value: 'beginner', label: 'Relaxed' }, { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' }, { value: 'advanced', label: 'Advanced' },
];

const minutes = (w) => Math.round(workoutTotalSeconds(w) / 60);
const roundLabel = (r) => (r.mode === 'tips' ? 'Guided' : r.mode === 'blocks' ? 'Intervals' : 'Combinations');

/** Whether the server-side AI generator is configured (never assumed). */
function useAiStatus() {
  const [status, setStatus] = useState('checking'); // checking | available | unavailable
  useEffect(() => {
    let alive = true;
    fetch(AI_ENDPOINT, { method: 'GET', headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && setStatus(j?.enabled === true ? 'available' : 'unavailable'))
      .catch(() => alive && setStatus('unavailable'));
    return () => {
      alive = false;
    };
  }, []);
  return status;
}

function MethodBadge({ method }) {
  if (method === 'ai') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-2.5 py-1 text-xs font-semibold text-violet-200" data-testid="method-badge">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> AI-generated · validated
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/75" data-testid="method-badge">
      <Cpu className="h-3.5 w-3.5" aria-hidden="true" /> Rule-based generator
    </span>
  );
}

function NumberField({ label, value, onChange, min, max, step = 1, suffix, testid }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold text-white/80">{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          className="w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 focus:border-brand-500 focus:outline-none"
          data-testid={testid}
        />
        {suffix && <span className="shrink-0 text-white/50">{suffix}</span>}
      </span>
    </label>
  );
}

function DetailsForm({ config, setConfig }) {
  const set = (k) => (v) => setConfig((c) => ({ ...c, [k]: v }));
  const focusOptions = GEN_FOCUS.filter((f) => !(config.discipline === 'kickboxing' && f.muayThaiOnly)).map((f) => ({ value: f.id, label: f.label }));
  return (
    <div className="grid gap-6">
      <ChoiceCards label="Discipline" value={config.discipline} options={DISCIPLINES} onChange={set('discipline')} columns="grid-cols-2" testid="gen-discipline" />
      <ChoiceCards label="Level" value={config.level} options={LEVELS} onChange={set('level')} testid="gen-level" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumberField label="Total length" value={config.duration} onChange={set('duration')} min={5} max={90} suffix="min" testid="gen-duration" />
        <NumberField label="Main rounds" value={config.rounds} onChange={set('rounds')} min={0} max={20} suffix={config.rounds ? '' : 'auto'} testid="gen-rounds" />
        <NumberField label="Round length" value={config.roundSeconds} onChange={set('roundSeconds')} min={30} max={600} step={15} suffix="sec" />
        <NumberField label="Rest" value={config.restSeconds} onChange={set('restSeconds')} min={10} max={180} step={5} suffix="sec" />
      </div>
      <p className="-mt-3 text-xs text-white/45">Set main rounds to 0 to fit the rounds to the total length.</p>
      <MultiChips label="Focus" value={config.focus} options={focusOptions} onChange={set('focus')} exclusive={['mixed']} testid="gen-focus" />
      <MultiChips label="Equipment" value={config.equipment} options={EQUIPMENT} onChange={set('equipment')} exclusive={['none']} testid="gen-equipment" />
      <ChoiceCards label="Intensity" value={config.intensity} options={INTENSITIES} onChange={set('intensity')} columns="grid-cols-2 sm:grid-cols-4" testid="gen-intensity" />
      <ChoiceCards label="Combination pacing" value={config.pacing} options={PACING} onChange={set('pacing')} columns="grid-cols-2 sm:grid-cols-5" testid="gen-pacing" />
      <div className="flex flex-wrap gap-5 text-sm">
        {[['warmup', 'Include warm-up'], ['cooldown', 'Include cool-down']].map(([k, l]) => (
          <label key={k} className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={config[k]} onChange={(e) => set(k)(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand-500)]" />
            {l}
          </label>
        ))}
      </div>
    </div>
  );
}

function RoundEditor({ rounds, onChange }) {
  const move = (i, d) => {
    const next = [...rounds];
    const [r] = next.splice(i, 1);
    next.splice(i + d, 0, r);
    onChange(next);
  };
  return (
    <ol className="grid gap-2" data-testid="round-list">
      {rounds.map((r, i) => (
        <li key={i} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/5 text-sm font-bold text-white/60">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <input
              value={r.title}
              maxLength={40}
              onChange={(e) => onChange(rounds.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
              aria-label={`Round ${i + 1} title`}
              className="w-full truncate bg-transparent font-semibold focus:outline-none focus:ring-0"
            />
            <p className="truncate text-xs text-white/50">
              {roundLabel(r)}
              {r.focus && !r.focus.includes('mixed') ? ` · ${r.focus.join(', ')}` : ''}
              {r.seconds ? ` · ${Math.round(r.seconds / 60 * 10) / 10} min` : ''}
              {r.instruction ? ` · ${r.instruction}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center">
            <button type="button" className="btn btn-ghost h-9 w-9 p-0" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move round ${i + 1} up`}><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" className="btn btn-ghost h-9 w-9 p-0" disabled={i === rounds.length - 1} onClick={() => move(i, 1)} aria-label={`Move round ${i + 1} down`}><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" className="btn btn-ghost h-9 w-9 p-0" disabled={rounds.length === 1} onClick={() => onChange(rounds.filter((_, j) => j !== i))} aria-label={`Remove round ${i + 1}`} data-testid="remove-round"><X className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Preview({ workout, setWorkout, onStart, onSave, onRegenerate, onDiscard, saving }) {
  const method = workout.generator?.method ?? 'rule-based';
  const total = minutes(workout);
  const warnings = workout.generator?.warnings ?? [];
  return (
    <section className="card p-5 sm:p-6" aria-labelledby="preview-title" data-testid="workout-preview">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="preview-title" className="eyebrow">{workout.id.startsWith('custom-') ? 'Editing saved workout' : 'Preview'}</h2>
        <MethodBadge method={method} />
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Workout name</span>
        <input
          value={workout.title}
          maxLength={60}
          onChange={(e) => setWorkout({ ...workout, title: e.target.value })}
          className="w-full rounded-xl border border-transparent bg-transparent px-1 py-1 text-2xl font-extrabold tracking-tight hover:border-white/10 focus:border-brand-500 focus:outline-none"
          data-testid="preview-title"
        />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-white/65">
        <LevelBadge level={workout.level} />
        <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" /> {total} min</span>
        <span className="inline-flex items-center gap-1"><Layers className="h-4 w-4" aria-hidden="true" /> {workout.rounds.length} rounds · {workout.roundSeconds}s / {workout.restSeconds}s rest</span>
        {workout.pacing && <span className="chip py-0.5 text-xs">Pacing: {PACING.find((p) => p.value === workout.pacing)?.label}</span>}
      </div>
      <p className="mt-3 text-sm text-white/60">{workout.description}</p>
      {method === 'rule-based' && (
        <p className="mt-2 flex items-start gap-2 text-xs text-white/45">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Built by Thai Coach&apos;s rule-based generator from your settings, not by an AI model.
        </p>
      )}
      {warnings.length > 0 && (
        <p className="mt-2 flex items-start gap-2 text-xs text-flame-400">
          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {warnings.length} suggested {warnings.length === 1 ? 'combination was' : 'combinations were'} removed because {warnings.length === 1 ? 'it' : 'they'} broke the technique rules.
        </p>
      )}

      <div className="mt-5">
        <RoundEditor rounds={workout.rounds} onChange={(rounds) => setWorkout({ ...workout, rounds })} />
        <button
          type="button"
          className="btn btn-ghost mt-2 w-full border border-dashed border-white/15"
          disabled={workout.rounds.length >= 20}
          onClick={() => setWorkout({ ...workout, rounds: [...workout.rounds, { title: 'Extra Round', mode: 'combos', focus: ['mixed'], instruction: 'Everything together.' }] })}
          data-testid="add-round"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a combination round
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={onStart} data-testid="preview-start"><Play className="h-4 w-4" aria-hidden="true" /> Start workout</button>
        <button type="button" className="btn btn-secondary" onClick={onSave} disabled={saving || !workout.title.trim()} data-testid="preview-save"><Save className="h-4 w-4" aria-hidden="true" /> {workout.id.startsWith('custom-') ? 'Save changes' : 'Save to My Workouts'}</button>
        {onRegenerate && <button type="button" className="btn btn-ghost" onClick={onRegenerate} data-testid="preview-regenerate"><RefreshCw className="h-4 w-4" aria-hidden="true" /> Regenerate</button>}
        <button type="button" className="btn btn-ghost" onClick={onDiscard}><X className="h-4 w-4" aria-hidden="true" /> Close</button>
      </div>
    </section>
  );
}

function SavedList({ workouts, onEdit }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [renaming, setRenaming] = useState(null);
  const [name, setName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  if (!workouts.length) {
    return (
      <div className="card flex flex-col items-center p-8 text-center" data-testid="saved-empty">
        <FolderOpen className="h-8 w-8 text-white/30" aria-hidden="true" />
        <p className="mt-3 font-semibold">No saved workouts yet</p>
        <p className="mt-1 max-w-sm text-sm text-white/55">Generate a workout above and save it. Saved workouts stay on this device and can be played, renamed, copied or added to your weekly plan.</p>
      </div>
    );
  }
  return (
    <ul className="grid gap-3" data-testid="saved-list">
      {workouts.map((w) => (
        <li key={w.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center" data-testid="saved-workout">
          <div className="min-w-0 flex-1">
            {renaming === w.id ? (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!name.trim()) return;
                  renameCustomWorkout(w.id, name.trim().slice(0, 60));
                  setRenaming(null);
                  toast('Workout renamed');
                }}
              >
                <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-label="New name" className="w-full rounded-lg border border-white/15 bg-ink-900 px-3 py-2 focus:border-brand-500 focus:outline-none" data-testid="rename-input" />
                <button type="submit" className="btn btn-primary h-10 px-3" aria-label="Save name"><Check className="h-4 w-4" aria-hidden="true" /></button>
                <button type="button" className="btn btn-ghost h-10 px-3" onClick={() => setRenaming(null)} aria-label="Cancel rename"><X className="h-4 w-4" aria-hidden="true" /></button>
              </form>
            ) : (
              <p className="truncate font-semibold">{w.title}</p>
            )}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-white/50">
              <span>{minutes(w)} min</span>·<span className="capitalize">{w.level}</span>·<span>{w.category === 'kickboxing' ? 'Kickboxing' : 'Muay Thai'}</span>·
              <span>{w.generator?.method === 'ai' ? 'AI-generated' : 'Rule-based'}</span>
            </p>
          </div>
          {confirmDelete === w.id ? (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-white/70">Delete this workout?</span>
              <button type="button" className="btn h-9 bg-red-600 px-3 text-white hover:bg-red-500" onClick={() => { deleteCustomWorkout(w.id); setConfirmDelete(null); toast('Workout deleted', { type: 'info' }); }} data-testid="confirm-delete">Delete</button>
              <button type="button" className="btn btn-ghost h-9 px-3" onClick={() => setConfirmDelete(null)}>Cancel</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              <button type="button" className="btn btn-primary h-9 px-3 text-sm" onClick={() => navigate(`/play/${w.id}`)} data-testid="saved-play"><Play className="h-4 w-4" aria-hidden="true" /> Play</button>
              <FavoriteButton workoutId={w.id} title={w.title} className="h-9 w-9" />
              <button type="button" className="btn btn-ghost h-9 w-9 p-0" onClick={() => onEdit(w)} aria-label={`Edit ${w.title}`} data-testid="saved-edit"><SlidersHorizontal className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" className="btn btn-ghost h-9 w-9 p-0" onClick={() => { setRenaming(w.id); setName(w.title); }} aria-label={`Rename ${w.title}`} data-testid="saved-rename"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" className="btn btn-ghost h-9 w-9 p-0" onClick={() => { duplicateCustomWorkout(w.id); toast('Copy created'); }} aria-label={`Duplicate ${w.title}`} data-testid="saved-duplicate"><Copy className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" className="btn btn-ghost h-9 w-9 p-0 hover:text-red-400" onClick={() => setConfirmDelete(w.id)} aria-label={`Delete ${w.title}`} data-testid="saved-delete"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function Builder() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { toast } = useToast();
  const { customWorkouts, athlete, preferences } = useAppData();
  const aiStatus = useAiStatus();

  const baseConfig = useMemo(
    () => sanitizeGenConfig({
      ...DEFAULT_GEN_CONFIG,
      ...(athlete ? { discipline: athlete.discipline === 'kickboxing' ? 'kickboxing' : 'muay-thai', level: athlete.level, duration: athlete.sessionMinutes ?? 20 } : {}),
    }),
    [athlete],
  );

  const [tab, setTab] = useState('describe');
  const [prompt, setPrompt] = useState('');
  const [matched, setMatched] = useState(null);
  const [config, setConfig] = useState(baseConfig);
  const [workout, setWorkout] = useState(null);
  const [useAi, setUseAi] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // ?edit=custom-id opens a saved workout in the editor.
  const editId = params.get('edit');
  useEffect(() => {
    if (!editId) return;
    const saved = getCustomWorkout(editId);
    if (saved) {
      setWorkout(structuredClone(saved));
      if (saved.generator?.config) setConfig(sanitizeGenConfig(saved.generator.config));
    } else {
      toast('That saved workout no longer exists.', { type: 'error' });
    }
    setParams({}, { replace: true });
  }, [editId]); // eslint-disable-line react-hooks/exhaustive-deps

  const aiReady = aiStatus === 'available';

  async function generateAi(text, cfg) {
    const res = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: text, config: cfg, pacing: preferences.pacing }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `The AI generator returned an error (${res.status}).`);
    const { workout: w } = validateGeneratedWorkout(body.workout, { prompt: text, config: cfg });
    return w;
  }

  async function run({ fromPrompt }) {
    setError('');
    let cfg = config;
    let text = '';
    if (fromPrompt) {
      text = prompt.trim();
      if (text.length < 3) {
        setError('Describe the workout you want, for example “20 minute bag workout focused on kicks”.');
        return;
      }
      const parsed = parsePrompt(text, baseConfig);
      cfg = parsed.config;
      setConfig(cfg);
      setMatched(parsed.matched);
    } else {
      cfg = sanitizeGenConfig(config);
      setConfig(cfg);
    }
    setBusy(true);
    try {
      if (fromPrompt && aiReady && useAi) {
        try {
          setWorkout(await generateAi(text, cfg));
          return;
        } catch (e) {
          toast(`${e.message} Used the rule-based generator instead.`, { type: 'error', duration: 6000 });
        }
      }
      setWorkout(generateWorkout(cfg, { seed: newSeed(), prompt: text }));
    } finally {
      setBusy(false);
    }
  }

  function regenerate() {
    if (!workout) return;
    if (workout.generator?.method === 'ai' && aiReady && workout.generator.prompt) {
      setBusy(true);
      generateAi(workout.generator.prompt, workout.generator.config ?? config)
        .then(setWorkout)
        .catch((e) => toast(e.message, { type: 'error' }))
        .finally(() => setBusy(false));
      return;
    }
    const cfg = workout.generator?.config ?? config;
    const fresh = generateWorkout(cfg, { seed: newSeed(), prompt: workout.generator?.prompt ?? '' });
    // Keep the saved identity and name when regenerating a saved workout.
    setWorkout(workout.id.startsWith('custom-') ? { ...fresh, id: workout.id, title: workout.title, createdAt: workout.createdAt } : fresh);
  }

  const finalize = (w) => ({ ...w, title: w.title.trim() || 'My Workout', duration: minutes(w) });

  function start() {
    const w = finalize(workout);
    if (w.id.startsWith('custom-')) {
      saveCustomWorkout(w);
      navigate(`/play/${w.id}`);
      return;
    }
    if (!setPendingWorkout(w)) {
      toast('Could not open the workout in this browser. Save it first, then press Play.', { type: 'error' });
      return;
    }
    navigate('/play/pending');
  }

  function save() {
    const record = saveCustomWorkout(finalize(workout));
    setWorkout(structuredClone(record));
    toast(`Saved “${record.title}” to My Workouts`);
  }

  return (
    <div className="container-page py-8 sm:py-12">
      <header className="max-w-2xl">
        <p className="eyebrow">Workout builder</p>
        <h1 className="heading-lg mt-2">Build your workout</h1>
        <p className="mt-3 text-white/65">
          Describe the session you want or set the details yourself. You can edit every round before you start, and save the
          result to replay later.
        </p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="card p-5 sm:p-6" aria-label="Generator">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1" role="tablist" aria-label="How to build">
            {[['describe', 'Describe it', Wand2], ['details', 'Set details', SlidersHorizontal]].map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${tab === id ? 'bg-ink-700 text-white shadow' : 'text-white/60 hover:text-white'}`}
                data-testid={`tab-${id}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          {tab === 'describe' ? (
            <form className="mt-5 grid gap-4" onSubmit={(e) => { e.preventDefault(); run({ fromPrompt: true }); }}>
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-white/80">What do you want to train?</span>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value.slice(0, 500))}
                  rows={4}
                  placeholder="e.g. 25 minute Muay Thai heavy bag session, intermediate, lots of body kicks and knees"
                  className="w-full resize-y rounded-xl border border-white/10 bg-ink-900 px-4 py-3 focus:border-brand-500 focus:outline-none"
                  data-testid="gen-prompt"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button key={ex} type="button" className="chip text-left text-xs" onClick={() => setPrompt(ex)}>{ex}</button>
                ))}
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm" data-testid="ai-status">
                {aiStatus === 'checking' && <p className="text-white/55">Checking whether the AI generator is available…</p>}
                {aiStatus === 'unavailable' && (
                  <p className="flex items-start gap-2 text-white/65">
                    <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-white/50" aria-hidden="true" />
                    <span>AI generation is not configured on this deployment, so your description is read by Thai Coach&apos;s <strong className="text-white">rule-based generator</strong>. It recognizes length, level, discipline, rounds, rest, focus, equipment and intensity.</span>
                  </p>
                )}
                {aiReady && (
                  <label className="flex cursor-pointer items-start gap-2 text-white/75">
                    <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--color-brand-500)]" data-testid="use-ai" />
                    <span>
                      <strong className="text-white">Use AI generation</strong> — your description is sent to the server and turned into a workout by an AI model. Every combination is checked against the technique rules before you can play it. Untick to use the rule-based generator.
                    </span>
                  </label>
                )}
              </div>

              {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
              <button type="submit" className="btn btn-primary" disabled={busy} data-testid="generate">
                {busy ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="h-4 w-4" aria-hidden="true" />}
                {busy ? 'Building…' : 'Generate workout'}
              </button>
              {matched && (
                <p className="text-xs text-white/50" data-testid="matched">
                  Understood: {matched.length ? matched.join(' · ') : 'no specific settings — using your profile defaults'}. Adjust them under “Set details”.
                </p>
              )}
            </form>
          ) : (
            <form className="mt-5 grid gap-6" onSubmit={(e) => { e.preventDefault(); run({ fromPrompt: false }); }}>
              <DetailsForm config={config} setConfig={setConfig} />
              <button type="submit" className="btn btn-primary" disabled={busy} data-testid="generate-details">
                <Wand2 className="h-4 w-4" aria-hidden="true" /> Generate workout
              </button>
            </form>
          )}
        </section>

        <div className="grid content-start gap-6">
          {workout ? (
            <Preview
              workout={workout}
              setWorkout={setWorkout}
              onStart={start}
              onSave={save}
              onRegenerate={workout.generator ? regenerate : null}
              onDiscard={() => setWorkout(null)}
              saving={busy}
            />
          ) : (
            <div className="card grid place-items-center p-10 text-center" data-testid="preview-empty">
              <Wand2 className="h-9 w-9 text-brand-400" aria-hidden="true" />
              <p className="mt-3 font-semibold">Your workout preview appears here</p>
              <p className="mt-1 max-w-sm text-sm text-white/55">Generate a workout to review its rounds, rename it, reorder or remove rounds, then start or save it.</p>
              <Link to="/workouts" className="btn btn-ghost mt-4 text-sm">Or browse the workout library</Link>
            </div>
          )}
        </div>
      </div>

      <section className="mt-12" aria-labelledby="saved-title">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="saved-title" className="text-xl font-bold">My Workouts</h2>
            <p className="text-sm text-white/55">Saved on this device. {customWorkouts.length} of 100.</p>
          </div>
        </div>
        <div className="mt-4">
          <SavedList
            workouts={customWorkouts}
            onEdit={(w) => {
              setWorkout(structuredClone(w));
              if (w.generator?.config) setConfig(sanitizeGenConfig(w.generator.config));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      </section>
    </div>
  );
}
