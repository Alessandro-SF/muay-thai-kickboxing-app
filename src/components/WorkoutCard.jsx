import { Link } from 'react-router-dom';
import { Clock, Repeat, Play, Dumbbell } from 'lucide-react';
import { CATEGORY_BY_ID, DISCIPLINES, FORMATS, equipmentLabel } from '../data/categories';
import CategoryIcon from './CategoryIcon';
import LevelBadge from './LevelBadge';
import IntensityMeter from './IntensityMeter';
import FavoriteButton from './FavoriteButton';

const GRADIENTS = {
  beginner: 'from-emerald-500/20 via-ink-800 to-ink-850',
  intermediate: 'from-flame-500/25 via-ink-800 to-ink-850',
  advanced: 'from-brand-600/35 via-ink-800 to-ink-850',
};

export default function WorkoutCard({ workout, index = 0, compact = false }) {
  const category = CATEGORY_BY_ID[workout.category] ?? { name: 'Custom', icon: 'Dumbbell' };
  const format = FORMATS[workout.format];
  const detailHref = workout.id.startsWith('custom-') ? `/builder?edit=${workout.id}` : `/workouts/${workout.id}`;
  return (
    <article
      className="card group relative flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-white/20 hover:shadow-2xl hover:shadow-black/50 animate-fade-up"
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
      data-testid="workout-card"
    >
      <Link to={detailHref} className={`relative block bg-gradient-to-br ${GRADIENTS[workout.level]} p-5 pb-4`}>
        <div className="bg-grid absolute inset-0 opacity-50" />
        <div className="relative flex items-start justify-between gap-3 pr-10">
          <span className="inline-flex items-center gap-2 rounded-lg bg-black/40 px-2.5 py-1.5 text-xs font-semibold text-white/85 backdrop-blur">
            <CategoryIcon name={category.icon} className="h-4 w-4 text-flame-400" aria-hidden="true" />
            {category.name}
          </span>
          <span className="rounded-lg bg-black/40 px-2.5 py-1.5 font-display text-sm font-semibold tracking-wide backdrop-blur">
            {workout.duration} MIN
          </span>
        </div>
        <h3 className="relative mt-5 font-display text-2xl leading-tight font-bold tracking-wide uppercase group-hover:text-brand-50">
          {workout.title}
        </h3>
        <p className="relative mt-1 text-sm text-white/60">
          {DISCIPLINES[workout.discipline]?.name}{format ? ` · ${format.name}` : ''}{workout.topic ? ` · ${workout.topic}` : ''}
        </p>
      </Link>
      <FavoriteButton workoutId={workout.id} title={workout.title} className="absolute top-3.5 right-3.5 h-10 w-10 bg-black/40 backdrop-blur" />

      <div className="flex flex-1 flex-col p-5 pt-4">
        {!compact && <p className="line-clamp-2 text-sm leading-relaxed text-white/70">{workout.description}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/70">
          <LevelBadge level={workout.level} />
          {workout.intensity && <IntensityMeter intensity={workout.intensity} showLabel={false} />}
          <span className="flex items-center gap-1.5"><Repeat className="h-4 w-4 text-white/40" aria-hidden="true" />{workout.rounds.length} rounds</span>
          <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-white/40" aria-hidden="true" />{workout.duration} min</span>
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-xs text-white/50">
          <Dumbbell className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {equipmentLabel(workout.equipment)}
        </p>
        <div className="mt-auto flex gap-2 pt-5">
          <Link to={`/play/${workout.id}`} className="btn btn-primary flex-1 py-2.5" data-testid="start-workout">
            <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Start
          </Link>
          <Link to={detailHref} className="btn btn-secondary py-2.5" aria-label={`Details for ${workout.title}`}>
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}
