import { Link } from 'react-router-dom';
import { Check, Moon, Leaf, Circle, X } from 'lucide-react';
import { WORKOUT_BY_ID } from '../data/workouts';
import { parsePlanDay } from '../lib/planner';
import { loadData } from '../lib/storage';

const STATUS = {
  done: { icon: Check, cls: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300', label: 'Done' },
  missed: { icon: X, cls: 'border-white/10 bg-white/[0.02] text-white/35', label: 'Missed' },
  today: { icon: Circle, cls: 'border-brand-500 bg-brand-500/15 text-brand-200', label: 'Today' },
  upcoming: { icon: Circle, cls: 'border-white/10 bg-white/[0.03] text-white/70', label: 'Planned' },
  rested: { icon: Moon, cls: 'border-white/5 bg-transparent text-white/35', label: 'Rest' },
};

export function workoutTitle(id) {
  if (!id) return null;
  return WORKOUT_BY_ID[id]?.title ?? loadData().customWorkouts.find((w) => w.id === id)?.title ?? 'Removed workout';
}

/** Seven-day plan summary. Each day links to the planner. */
export default function WeekStrip({ days }) {
  return (
    <ol className="grid grid-cols-7 gap-1.5 sm:gap-2" data-testid="week-strip">
      {days.map((d) => {
        const date = parsePlanDay(d.date);
        const rest = d.type !== 'train';
        const st = d.status === 'done' ? STATUS.done : rest ? (d.status === 'today' ? STATUS.today : STATUS.rested) : STATUS[d.status];
        const Icon = d.status === 'done' ? Check : rest ? (d.type === 'recovery' ? Leaf : Moon) : st.icon;
        const title = rest ? (d.type === 'recovery' ? 'Recovery' : 'Rest') : workoutTitle(d.workoutId);
        return (
          <li key={d.date}>
            <Link
              to={`/plan#${d.date}`}
              className={`flex h-full flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 text-center transition hover:border-white/30 ${st.cls}`}
              title={`${date.toLocaleDateString(undefined, { weekday: 'long' })}: ${title} (${st.label})`}
            >
              <span className="text-[11px] font-bold uppercase">{date.toLocaleDateString(undefined, { weekday: 'narrow' })}<span className="hidden sm:inline">{date.toLocaleDateString(undefined, { weekday: 'short' }).slice(1)}</span></span>
              <Icon className={`h-4 w-4 ${d.status === 'today' && !rest ? 'fill-current' : ''}`} aria-hidden="true" />
              <span className="text-[11px] tabular-nums opacity-70">{date.getDate()}</span>
              <span className="sr-only">{title}, {st.label}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
