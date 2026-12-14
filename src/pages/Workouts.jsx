import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, Search, Heart, ChevronDown, Wand2 } from 'lucide-react';
import WorkoutCard from '../components/WorkoutCard';
import CategoryIcon from '../components/CategoryIcon';
import { WORKOUTS } from '../data/workouts';
import {
  CATEGORIES, CATEGORY_BY_ID, DURATIONS, LEVEL_INFO, FORMATS, INTENSITIES, EQUIPMENT, GOALS, DISCIPLINES,
} from '../data/categories';
import { useAppData } from '../hooks/useAppData';

const LEVEL_ORDER = { beginner: 0, intermediate: 1, advanced: 2 };
const SORTS = {
  recommended: { label: 'Recommended', fn: null },
  short: { label: 'Shortest first', fn: (a, b) => a.duration - b.duration },
  long: { label: 'Longest first', fn: (a, b) => b.duration - a.duration },
  level: { label: 'Easiest first', fn: (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] },
};

/** Filter definitions: URL key → options. Each filter is single-select to keep the UI simple. */
const FILTERS = [
  { key: 'style', label: 'Discipline', options: Object.values(DISCIPLINES).map((d) => ({ value: d.id, label: d.name })), match: (w, v) => w.discipline === v },
  { key: 'level', label: 'Difficulty', options: Object.values(LEVEL_INFO).map((l) => ({ value: l.id, label: l.name })), match: (w, v) => w.level === v },
  { key: 'duration', label: 'Duration', options: DURATIONS.map((d) => ({ value: String(d), label: `${d} min` })), match: (w, v) => w.duration === Number(v) },
  { key: 'format', label: 'Format', options: Object.values(FORMATS).map((f) => ({ value: f.id, label: f.name })), match: (w, v) => w.format === v },
  { key: 'goal', label: 'Focus', options: Object.values(GOALS).filter((g) => g.id !== 'consistency').map((g) => ({ value: g.id, label: g.name })), match: (w, v) => w.goals?.includes(v) },
  { key: 'intensity', label: 'Intensity', options: Object.values(INTENSITIES).map((i) => ({ value: i.id, label: i.name })), match: (w, v) => w.intensity === v },
  {
    key: 'equipment',
    label: 'Equipment',
    options: Object.values(EQUIPMENT).filter((e) => !['wraps', 'gloves'].includes(e.id)).map((e) => ({ value: e.id, label: e.name })),
    match: (w, v) => w.equipment.includes(v),
  },
];

function ChipRow({ label, children }) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold tracking-wider text-white/45 uppercase">{label}</p>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">{children}</div>
    </div>
  );
}

export default function Workouts() {
  const [params, setParams] = useSearchParams();
  const { favorites } = useAppData();
  const [panelOpen, setPanelOpen] = useState(false);

  const category = CATEGORY_BY_ID[params.get('category')] ? params.get('category') : '';
  const query = params.get('q') ?? '';
  const favOnly = params.get('fav') === '1';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'recommended';
  const active = Object.fromEntries(
    FILTERS.map((f) => [f.key, f.options.some((o) => o.value === params.get(f.key)) ? params.get(f.key) : '']),
  );

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (!value || next.get(key) === String(value)) next.delete(key);
    else next.set(key, String(value));
    setParams(next, { replace: true });
  };
  const clearAll = () => setParams(new URLSearchParams(), { replace: true });

  // 60 workouts: filtering on every render is cheap and avoids stale memo deps.
  const results = (() => {
    const q = query.trim().toLowerCase();
    const list = WORKOUTS.filter(
      (w) =>
        (!category || w.category === category) &&
        (!favOnly || favorites.includes(w.id)) &&
        FILTERS.every((f) => !active[f.key] || f.match(w, active[f.key])) &&
        (!q || `${w.title} ${w.description} ${w.focus} ${w.topic} ${w.objectives?.join(' ')}`.toLowerCase().includes(q)),
    );
    return SORTS[sort].fn ? [...list].sort(SORTS[sort].fn) : list;
  })();

  const advancedCount = Object.values(active).filter(Boolean).length;
  const anyFilter = advancedCount > 0 || category || query || favOnly;

  return (
    <div className="container-page py-8 sm:py-12">
      <p className="eyebrow">Guided workout library</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading-xl">Workouts</h1>
        <Link to="/builder" className="btn btn-secondary py-2.5 text-sm"><Wand2 className="h-4 w-4" aria-hidden="true" /> Build your own</Link>
      </div>
      <p className="mt-3 max-w-2xl text-white/65">
        {WORKOUTS.length} guided sessions with spoken combinations, round timers and rest countdowns. Every one is playable right now.
      </p>

      {/* Category tabs */}
      <div className="no-scrollbar -mx-4 mt-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Category">
        <button type="button" onClick={() => update('category', '')} className={`chip ${!category ? 'chip-active' : ''}`} aria-pressed={!category}>
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => update('category', c.id)}
            className={`chip ${category === c.id ? 'chip-active' : ''}`}
            aria-pressed={category === c.id}
            data-testid={`filter-category-${c.id}`}
          >
            <CategoryIcon name={c.icon} className="h-4 w-4" aria-hidden="true" /> {c.name}
          </button>
        ))}
      </div>

      <div className="card mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search workouts</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-white/40" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => update('q', e.target.value)}
              placeholder="Search by name, technique or goal…"
              className="w-full rounded-xl border border-white/10 bg-ink-900 py-3 pr-4 pl-10 text-sm placeholder:text-white/35 focus:border-brand-500 focus:outline-none"
              data-testid="search"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => update('fav', favOnly ? '' : '1')} className={`chip ${favOnly ? 'chip-active' : ''}`} aria-pressed={favOnly} data-testid="filter-favorites">
              <Heart className={`h-4 w-4 ${favOnly ? 'fill-current text-brand-400' : ''}`} aria-hidden="true" /> Favorites{favorites.length ? ` (${favorites.length})` : ''}
            </button>
            <button type="button" onClick={() => setPanelOpen((o) => !o)} className={`chip ${panelOpen || advancedCount ? 'chip-active' : ''}`} aria-expanded={panelOpen} aria-controls="filter-panel" data-testid="toggle-filters">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Filters{advancedCount ? ` (${advancedCount})` : ''}
              <ChevronDown className={`h-4 w-4 transition ${panelOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            <label className="relative">
              <span className="sr-only">Sort</span>
              <select
                value={sort}
                onChange={(e) => update('sort', e.target.value === 'recommended' ? '' : e.target.value)}
                className="chip appearance-none pr-8"
              >
                {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k} className="bg-ink-900">{s.label}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-white/50" aria-hidden="true" />
            </label>
          </div>
        </div>

        {panelOpen && (
          <div id="filter-panel" className="grid gap-4 border-t border-white/5 pt-4 lg:grid-cols-2">
            {FILTERS.map((f) => (
              <ChipRow key={f.key} label={f.label}>
                <button type="button" className={`chip ${!active[f.key] ? 'chip-active' : ''}`} onClick={() => update(f.key, '')} aria-pressed={!active[f.key]}>
                  Any
                </button>
                {f.options.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    className={`chip ${active[f.key] === o.value ? 'chip-active' : ''}`}
                    onClick={() => update(f.key, o.value)}
                    aria-pressed={active[f.key] === o.value}
                    data-testid={`filter-${f.key}-${o.value}`}
                  >
                    {o.label}
                  </button>
                ))}
              </ChipRow>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="flex items-center gap-2 text-sm text-white/60" aria-live="polite" data-testid="result-count">
          {results.length} {results.length === 1 ? 'workout' : 'workouts'}
        </p>
        {anyFilter && (
          <button type="button" className="btn btn-ghost py-2 text-sm" onClick={clearAll}>
            <X className="h-4 w-4" aria-hidden="true" /> Clear all
          </button>
        )}
      </div>

      {results.length > 0 ? (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((w, i) => (
            <WorkoutCard key={w.id} workout={w} index={i} />
          ))}
        </div>
      ) : (
        <div className="card mt-5 p-10 text-center" data-testid="empty-results">
          {favOnly && favorites.length === 0 ? (
            <>
              <Heart className="mx-auto h-8 w-8 text-white/30" aria-hidden="true" />
              <p className="mt-3 font-semibold">No favorites yet</p>
              <p className="mt-1 text-sm text-white/60">Tap the heart on any workout to save it here.</p>
            </>
          ) : (
            <>
              <p className="font-semibold">No workouts match these filters.</p>
              <p className="mt-1 text-sm text-white/60">Loosen a filter, or build a session with exactly what you need.</p>
            </>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn btn-secondary" onClick={clearAll}>Show all workouts</button>
            <Link to="/builder" className="btn btn-primary"><Wand2 className="h-4 w-4" aria-hidden="true" /> Build Your Workout</Link>
          </div>
        </div>
      )}
    </div>
  );
}
