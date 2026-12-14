import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CalendarDays, RefreshCw, Play, Check, Moon, Leaf, Dumbbell, Pencil, X, Clock, Target, CircleCheck, CircleX,
} from 'lucide-react';
import { usePlan } from '../hooks/usePlan';
import { WORKOUTS } from '../data/workouts';
import { CATEGORIES } from '../data/categories';
import { findWorkout } from '../lib/workoutRegistry';
import { generatePlan, updateDay, parsePlanDay } from '../lib/planner';
import { setPlan } from '../lib/storage';
import { workoutTotalSeconds } from '../lib/session';
import LevelBadge from '../components/LevelBadge';
import IntensityMeter from '../components/IntensityMeter';
import { useToast } from '../components/Toast';

const STATUS_LABEL = { done: 'Completed', missed: 'Missed', today: 'Today', upcoming: 'Planned', rested: 'Rest' };

function DayEditor({ day, customWorkouts, onSave, onClose }) {
  const [type, setType] = useState(day.type);
  const [workoutId, setWorkoutId] = useState(day.workoutId ?? '');
  const [category, setCategory] = useState('');
  const options = [...customWorkouts, ...WORKOUTS].filter((w) => !category || w.category === category || (category === 'custom' && w.id.startsWith('custom-')));
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Edit day" onClick={onClose}>
      <div className="card max-h-[88dvh] w-full max-w-lg animate-pop overflow-y-auto rounded-b-none bg-ink-850 p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{parsePlanDay(day.date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</h2>
          <button type="button" className="btn btn-ghost h-10 w-10 p-0" onClick={onClose} aria-label="Close"><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Day type">
          {[['train', 'Training', Dumbbell], ['recovery', 'Recovery', Leaf], ['rest', 'Rest', Moon]].map(([v, l, Icon]) => (
            <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(v)} className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-sm font-semibold ${type === v ? 'border-brand-500 bg-brand-500/15' : 'border-white/10 hover:border-white/25'}`}>
              <Icon className="h-5 w-5" aria-hidden="true" /> {l}
            </button>
          ))}
        </div>
        {type !== 'rest' && (
          <div className="mt-5 grid gap-3">
            <label className="grid gap-1.5 text-sm">
              <span className="font-semibold text-white/80">Filter</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-white/10 bg-ink-900 px-3 py-3 focus:border-brand-500 focus:outline-none">
                <option value="">All categories</option>
                {customWorkouts.length > 0 && <option value="custom">My saved workouts</option>}
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-semibold text-white/80">Workout{type === 'recovery' ? ' (optional)' : ''}</span>
              <select value={workoutId} onChange={(e) => setWorkoutId(e.target.value)} className="rounded-xl border border-white/10 bg-ink-900 px-3 py-3 focus:border-brand-500 focus:outline-none" data-testid="day-workout-select">
                {type === 'recovery' && <option value="">None — rest and mobility</option>}
                {type === 'train' && !workoutId && <option value="">Choose a workout…</option>}
                {options.map((w) => (
                  <option key={w.id} value={w.id}>{w.title} · {w.duration ?? Math.round(workoutTotalSeconds(w) / 60)} min · {w.level}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={type === 'train' && !workoutId}
            onClick={() => onSave({
              type,
              workoutId: type === 'rest' ? null : workoutId || null,
              note: type === 'rest' ? 'Rest day. Sleep, hydrate and recover.' : type === 'recovery' ? 'Optional light technique work, mobility or a walk.' : '',
            })}
            data-testid="day-save"
          >
            <Check className="h-4 w-4" aria-hidden="true" /> Save day
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Plan() {
  const { athlete, hasProfile, plan, status, sessions, favorites, customWorkouts, isDemo } = usePlan();
  const { toast } = useToast();
  const { hash } = useLocation();
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (hash) document.getElementById(`day-${hash.slice(1)}`)?.scrollIntoView({ block: 'center' });
  }, [hash, status]);

  const regenerate = () => {
    setPlan(generatePlan(athlete, { sessions, favorites, seed: Date.now() }));
    toast(plan ? 'New plan generated for this week.' : 'Your weekly plan is ready.');
  };

  if (!plan || !status) {
    return (
      <div className="container-page py-10 sm:py-16">
        <p className="eyebrow">Weekly planner</p>
        <h1 className="heading-xl mt-3">Your training week</h1>
        <div className="card mt-8 max-w-2xl p-6 sm:p-8" data-testid="plan-empty">
          <CalendarDays className="h-8 w-8 text-brand-400" aria-hidden="true" />
          <p className="mt-4 text-lg font-semibold">Plan your week in one click</p>
          <p className="mt-2 text-white/60">
            Thai Coach spreads {athlete.daysPerWeek} training {athlete.daysPerWeek === 1 ? 'day' : 'days'} across the week with rest and recovery in between,
            mixing categories and avoiding back-to-back hard sessions. You can change any day afterwards.
          </p>
          {!hasProfile && <p className="mt-3 text-sm text-amber-200/80">Using default settings. <Link to="/start" className="underline">Set up your profile</Link> for a plan matched to your level and equipment.</p>}
          <button type="button" className="btn btn-primary mt-6" onClick={regenerate} data-testid="plan-generate">
            <CalendarDays className="h-4 w-4" aria-hidden="true" /> Start Your Training Plan
          </button>
        </div>
      </div>
    );
  }

  const planned = status.days.filter((d) => d.type === 'train').map((d) => findWorkout(d.workoutId)).filter(Boolean);
  const plannedMinutes = Math.round(planned.reduce((m, w) => m + workoutTotalSeconds(w), 0) / 60);
  const weekLabel = `${parsePlanDay(status.days[0].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${parsePlanDay(status.days[6].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;

  return (
    <div className="container-page py-8 sm:py-12">
      <p className="eyebrow">Weekly planner</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="heading-xl">This week</h1>
          <p className="mt-2 text-white/60">{weekLabel}</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={regenerate} data-testid="plan-regenerate">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Regenerate
        </button>
      </div>

      {/* Summary */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="plan-summary">
        {[
          { label: 'Sessions done', value: `${status.completed}/${status.planned}`, icon: CircleCheck },
          { label: 'Weekly goal', value: `${status.percent}%`, icon: Target },
          { label: 'Planned time', value: `${plannedMinutes} min`, icon: Clock },
          { label: 'Remaining', value: status.remaining, icon: CalendarDays },
        ].map((s) => (
          <div key={s.label} className="card p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-white/45 uppercase"><s.icon className="h-3.5 w-3.5 text-brand-400" aria-hidden="true" /> {s.label}</p>
            <p className="mt-1 font-display text-2xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/5" aria-hidden="true">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-flame-400 transition-all" style={{ width: `${status.percent}%` }} />
      </div>
      {isDemo && <p className="mt-3 text-xs text-amber-300/80">Demo mode is on: completion is matched against sample data.</p>}

      {/* Days */}
      <ol className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {status.days.map((d) => {
          const w = d.workoutId ? findWorkout(d.workoutId) : null;
          const date = parsePlanDay(d.date);
          const isToday = d.status === 'today';
          const rest = d.type !== 'train';
          return (
            <li
              key={d.date}
              id={`day-${d.date}`}
              className={`card flex flex-col p-5 ${isToday ? 'border-brand-500/60 shadow-lg shadow-brand-900/30' : ''} ${d.status === 'missed' ? 'opacity-70' : ''}`}
              data-testid="plan-day"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-display text-lg font-bold tracking-wide uppercase">
                  {date.toLocaleDateString(undefined, { weekday: 'long' })}
                  <span className="ml-2 font-sans text-sm font-normal text-white/45 normal-case">{date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                </p>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${d.status === 'done' ? 'bg-emerald-400/10 text-emerald-300' : isToday ? 'bg-brand-500/20 text-brand-200' : d.status === 'missed' ? 'bg-white/5 text-white/45' : 'bg-white/5 text-white/60'}`}>
                  {d.status === 'done' ? <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" /> : d.status === 'missed' ? <CircleX className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  {rest && d.status !== 'done' && !isToday ? (d.type === 'recovery' ? 'Recovery' : 'Rest') : STATUS_LABEL[d.status]}
                </span>
              </div>

              {rest ? (
                <div className="mt-3 flex-1">
                  <p className="flex items-center gap-2 font-semibold text-white/80">
                    {d.type === 'recovery' ? <Leaf className="h-4 w-4 text-emerald-300" aria-hidden="true" /> : <Moon className="h-4 w-4 text-white/50" aria-hidden="true" />}
                    {d.type === 'recovery' ? 'Recovery day' : 'Rest day'}
                  </p>
                  <p className="mt-1 text-sm text-white/50">{d.note}</p>
                  {w && <p className="mt-2 text-sm text-white/65">Optional: {w.title} ({w.duration ?? Math.round(workoutTotalSeconds(w) / 60)} min)</p>}
                </div>
              ) : w ? (
                <div className="mt-3 flex-1">
                  <p className="font-semibold">{w.title}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-white/60">
                    <LevelBadge level={w.level} />
                    <span>{w.duration ?? Math.round(workoutTotalSeconds(w) / 60)} min</span>
                    {w.intensity && <IntensityMeter intensity={w.intensity} showLabel={false} />}
                  </div>
                  {w.focus && <p className="mt-2 text-sm text-white/50">{w.focus}</p>}
                </div>
              ) : (
                <p className="mt-3 flex-1 text-sm text-amber-200/80">This workout is no longer available. Choose another.</p>
              )}

              <div className="mt-4 flex gap-2">
                {w && d.status !== 'done' && (
                  <Link to={`/play/${w.id}?plan=${d.date}`} className={`btn flex-1 py-2.5 ${isToday && !rest ? 'btn-primary' : 'btn-secondary'}`} data-testid="plan-start">
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Start
                  </Link>
                )}
                {w && d.status === 'done' && (
                  <Link to={`/play/${w.id}`} className="btn btn-secondary flex-1 py-2.5"><Play className="h-4 w-4" aria-hidden="true" /> Train again</Link>
                )}
                <button type="button" className={`btn btn-ghost py-2.5 ${!w ? 'flex-1 border border-white/10' : ''}`} onClick={() => setEditing(d)} aria-label={`Change ${date.toLocaleDateString(undefined, { weekday: 'long' })}`} data-testid="plan-edit">
                  <Pencil className="h-4 w-4" aria-hidden="true" /> {w ? '' : 'Change'}
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mt-8 text-sm text-white/45">
        A day is marked complete only when you finish its workout (or the same workout that day). Ending a session early does not count. Next week
        your layout carries over automatically — regenerate for new workouts.
      </p>

      {editing && (
        <DayEditor
          day={editing}
          customWorkouts={customWorkouts}
          onClose={() => setEditing(null)}
          onSave={(fields) => {
            setPlan(updateDay(plan, editing.date, fields));
            setEditing(null);
            toast('Day updated.');
          }}
        />
      )}
    </div>
  );
}
