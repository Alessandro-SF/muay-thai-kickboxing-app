import { Link } from 'react-router-dom';
import {
  Play, Zap, Wand2, AudioLines, CalendarDays, ArrowRight, Trophy, Clock, Repeat, Flame, Leaf, Moon, UserRound, Settings,
  CircleCheck, CircleDashed, Target,
} from 'lucide-react';
import WorkoutCard from '../components/WorkoutCard';
import StatCard from '../components/StatCard';
import WeekStrip from '../components/WeekStrip';
import LevelBadge from '../components/LevelBadge';
import IntensityMeter from '../components/IntensityMeter';
import { WORKOUT_BY_ID } from '../data/workouts';
import { DISCIPLINES } from '../data/categories';
import { GOAL_OPTIONS, labelFor } from '../data/profileOptions';
import { usePlan } from '../hooks/usePlan';
import { computeStats, dayKey } from '../lib/stats';
import { recommendWorkouts, recommendationReason } from '../lib/recommend';
import { generatePlan, mondayOf } from '../lib/planner';
import { setPlan } from '../lib/storage';
import { findWorkout } from '../lib/workoutRegistry';
import { useToast } from '../components/Toast';
import { COACH } from '../config';

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function GoalRing({ value, total }) {
  const pct = total ? Math.min(1, value / total) : 0;
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 80 80" className="h-24 w-24 shrink-0" role="img" aria-label={`${value} of ${total} training days completed this week`}>
      <circle cx="40" cy="40" r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="8" />
      <circle cx="40" cy="40" r={r} fill="none" stroke="url(#goal-grad)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 40 40)" />
      <defs>
        <linearGradient id="goal-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff4d2e" /><stop offset="1" stopColor="#ffb341" /></linearGradient>
      </defs>
      <text x="40" y="44" textAnchor="middle" className="fill-white font-display text-[18px] font-bold">{value}/{total}</text>
    </svg>
  );
}

export default function Dashboard() {
  const { athlete, hasProfile, onboarding, sessions, favorites, status, isDemo } = usePlan();
  const { toast } = useToast();
  const stats = computeStats(sessions);
  const recommended = recommendWorkouts(athlete, { sessions, favorites, limit: 3 });

  // This week's training days (from completed sessions), for the weekly goal.
  const weekStart = dayKey(mondayOf());
  const trainedDays = new Set(sessions.filter((s) => s.status === 'completed' && dayKey(s.startedAt) >= weekStart).map((s) => dayKey(s.startedAt)));
  const weekTarget = athlete.daysPerWeek;
  const thisWeekMinutes = Math.round(sessions.filter((s) => dayKey(s.startedAt) >= weekStart).reduce((m, s) => m + (s.elapsedSeconds || 0), 0) / 60);

  const today = status?.today;
  const todayWorkout = today?.workoutId ? findWorkout(today.workoutId) : null;
  const suggestion = todayWorkout ?? recommended[0];
  const playHref = (w, date) => `/play/${w.id}${date ? `?plan=${date}` : ''}`;

  const createPlan = () => {
    setPlan(generatePlan(athlete, { sessions, favorites }));
    toast('Weekly plan created.');
  };

  const recent = sessions.slice(0, 5);

  return (
    <div className="container-page py-8 sm:py-10">
      {/* Welcome */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-white/50">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 className="heading-lg mt-1" data-testid="dashboard-title">
            {greeting()}{athlete.name ? `, ${athlete.name}` : ''}
          </h1>
          {hasProfile && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-white/60">
              <LevelBadge level={athlete.level} />
              <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs font-semibold">{DISCIPLINES[athlete.discipline].name}</span>
              <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs font-semibold capitalize">{athlete.stance}</span>
              <Link to="/settings" className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-white/50 hover:text-white"><Settings className="h-3.5 w-3.5" aria-hidden="true" /> Edit profile</Link>
            </div>
          )}
        </div>
        <Link to="/quick" className="btn btn-secondary self-start sm:self-auto" data-testid="quick-start"><Zap className="h-4 w-4 text-flame-400" aria-hidden="true" /> Quick Start</Link>
      </div>

      {!hasProfile && (
        <div className="card mt-6 flex flex-col gap-4 border-brand-500/30 p-5 sm:flex-row sm:items-center sm:justify-between" data-testid="profile-prompt">
          <div className="flex gap-3">
            <UserRound className="mt-0.5 h-5 w-5 shrink-0 text-brand-400" aria-hidden="true" />
            <div>
              <p className="font-semibold">{onboarding === 'skipped' ? 'Personalize your training' : 'Set up your training profile'}</p>
              <p className="text-sm text-white/60">One minute of questions gives you matched workouts and a weekly plan. Showing beginner defaults for now.</p>
            </div>
          </div>
          <Link to="/start" className="btn btn-primary shrink-0">Set up profile</Link>
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        {/* Today */}
        <section className="card relative overflow-hidden p-5 sm:p-7" aria-labelledby="today-heading" data-testid="today-card">
          <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-brand-600/20 blur-3xl" />
          <p id="today-heading" className="eyebrow relative">Today's session</p>
          {today && today.type !== 'train' && today.status !== 'done' ? (
            <div className="relative mt-3">
              <h2 className="flex items-center gap-2 font-display text-3xl font-bold tracking-wide uppercase">
                {today.type === 'recovery' ? <Leaf className="h-7 w-7 text-emerald-300" aria-hidden="true" /> : <Moon className="h-7 w-7 text-white/60" aria-hidden="true" />}
                {today.type === 'recovery' ? 'Recovery day' : 'Rest day'}
              </h2>
              <p className="mt-2 max-w-lg text-white/65">{today.note}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                {todayWorkout && (
                  <Link to={playHref(todayWorkout, today.date)} className="btn btn-secondary"><Play className="h-4 w-4 fill-current" aria-hidden="true" /> Optional: {todayWorkout.title}</Link>
                )}
                <Link to="/plan" className="btn btn-ghost">View week <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </div>
            </div>
          ) : suggestion ? (
            <div className="relative mt-3">
              {today?.status === 'done' && (
                <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300"><CircleCheck className="h-4 w-4" aria-hidden="true" /> Completed today — nice work</p>
              )}
              <h2 className="font-display text-3xl font-bold tracking-wide uppercase sm:text-4xl">{suggestion.title}</h2>
              <p className="mt-2 max-w-xl text-white/65">{suggestion.description}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/65">
                <LevelBadge level={suggestion.level} />
                <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-white/40" aria-hidden="true" />{suggestion.duration} min</span>
                <span className="flex items-center gap-1.5"><Repeat className="h-4 w-4 text-white/40" aria-hidden="true" />{suggestion.rounds.length} rounds</span>
                {suggestion.intensity && <IntensityMeter intensity={suggestion.intensity} />}
              </div>
              <p className="mt-3 text-xs text-white/45">{todayWorkout ? 'From your weekly plan' : recommendationReason(suggestion, athlete)}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to={playHref(suggestion, todayWorkout ? today.date : null)} className="btn btn-primary px-7 py-3.5 text-lg" data-testid="today-start">
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" /> {today?.status === 'done' ? 'Train again' : 'Start session'}
                </Link>
                {!suggestion.id.startsWith('custom-') && suggestion.id !== 'pending' && (
                  <Link to={`/workouts/${suggestion.id}`} className="btn btn-secondary">Details</Link>
                )}
              </div>
            </div>
          ) : null}
        </section>

        {/* Weekly goal */}
        <section className="card p-5 sm:p-6" aria-labelledby="goal-heading">
          <div className="flex items-center justify-between">
            <h2 id="goal-heading" className="flex items-center gap-2 font-semibold"><Target className="h-4 w-4 text-brand-400" aria-hidden="true" /> Weekly goal</h2>
            <Link to="/settings" className="text-xs font-semibold text-white/45 hover:text-white">Change</Link>
          </div>
          <div className="mt-4 flex items-center gap-5">
            <GoalRing value={Math.min(trainedDays.size, weekTarget)} total={weekTarget} />
            <div>
              <p className="font-display text-2xl font-bold">{Math.round(Math.min(1, trainedDays.size / weekTarget) * 100)}%</p>
              <p className="text-sm text-white/60">{trainedDays.size >= weekTarget ? 'Goal reached this week.' : `${weekTarget - trainedDays.size} more training ${weekTarget - trainedDays.size === 1 ? 'day' : 'days'} to hit your goal.`}</p>
              <p className="mt-1 text-xs text-white/40">{thisWeekMinutes} min trained this week</p>
            </div>
          </div>
          {athlete.goals?.length > 0 && (
            <div className="mt-5 border-t border-white/5 pt-4">
              <p className="text-xs font-bold tracking-wider text-white/45 uppercase">Focus areas</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {athlete.goals.map((g) => <li key={g} className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-white/70">{labelFor(GOAL_OPTIONS, g)}</li>)}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Week */}
      <section className="card mt-5 p-5 sm:p-6" aria-labelledby="week-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="week-heading" className="flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4 text-brand-400" aria-hidden="true" /> This week</h2>
          {status && <p className="text-sm text-white/55">{status.completed} of {status.planned} planned sessions done</p>}
          <Link to="/plan" className="btn btn-ghost py-1.5 text-sm">Open planner <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
        {status ? (
          <div className="mt-4"><WeekStrip days={status.days} /></div>
        ) : (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-dashed border-white/15 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-white/60">No plan for this week yet. Build one around your {athlete.daysPerWeek} training days.</p>
            <button type="button" className="btn btn-primary shrink-0" onClick={createPlan} data-testid="create-plan">Start Your Training Plan</button>
          </div>
        )}
      </section>

      {/* Stats */}
      <section className="mt-8" aria-labelledby="stats-heading">
        <div className="flex items-end justify-between gap-4">
          <h2 id="stats-heading" className="font-display text-2xl font-bold tracking-wide uppercase">Your training{isDemo && <span className="ml-2 align-middle text-xs font-semibold text-amber-300 normal-case">sample data</span>}</h2>
          <Link to="/progress" className="btn btn-ghost py-1.5 text-sm">Progress <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard icon={Trophy} label="Completed" value={stats.completedWorkouts} hint="workouts finished" />
          <StatCard icon={Clock} label="Minutes" value={stats.totalMinutes} hint="time trained" accent="text-flame-400" />
          <StatCard icon={Repeat} label="Rounds" value={stats.totalRounds} hint="rounds completed" accent="text-sky-400" />
          <StatCard icon={Flame} label="Streak" value={`${stats.currentStreak}d`} hint={`best ${stats.bestStreak} days`} accent="text-amber-400" />
        </div>
      </section>

      {/* Recommended */}
      <section className="mt-10" aria-labelledby="rec-heading">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="rec-heading" className="font-display text-2xl font-bold tracking-wide uppercase">Recommended for you</h2>
            <p className="text-sm text-white/50">Matched to your level, goals, equipment and recent sessions.</p>
          </div>
          <Link to="/workouts" className="btn btn-ghost py-1.5 text-sm">All workouts <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recommended.map((w, i) => <WorkoutCard key={w.id} workout={w} index={i} compact />)}
        </div>
      </section>

      <div className="mt-10 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        {/* Recent */}
        <section className="card p-5 sm:p-6" aria-labelledby="recent-heading">
          <div className="flex items-center justify-between">
            <h2 id="recent-heading" className="font-semibold">Recent activity</h2>
            {recent.length > 0 && <Link to="/progress#history" className="text-xs font-semibold text-white/45 hover:text-white">Full history</Link>}
          </div>
          {recent.length ? (
            <ul className="mt-3 divide-y divide-white/5" data-testid="recent-activity">
              {recent.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  {s.status === 'completed' ? <CircleCheck className="h-5 w-5 shrink-0 text-emerald-400" aria-label="Completed" /> : <CircleDashed className="h-5 w-5 shrink-0 text-white/35" aria-label="Not finished" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{s.title}</p>
                    <p className="text-xs text-white/45">
                      {new Date(s.startedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · {Math.round((s.elapsedSeconds || 0) / 60)} min · {s.roundsCompleted}/{s.totalRounds} rounds
                      {s.status !== 'completed' && ' · not finished'}
                    </p>
                  </div>
                  {WORKOUT_BY_ID[s.workoutId] && (
                    <Link to={`/play/${s.workoutId}`} className="btn btn-ghost h-9 w-9 shrink-0 p-0" aria-label={`Train ${s.title} again`}><Play className="h-4 w-4" aria-hidden="true" /></Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-white/15 p-5 text-sm text-white/55">
              Nothing logged yet. Finish a workout and it will show up here.
            </div>
          )}
        </section>

        {/* Shortcuts */}
        <div className="grid gap-5">
          <Link to="/ai-coach" className="card group flex gap-4 p-5 transition hover:border-brand-500/40" data-testid="dash-ai-coach">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300"><AudioLines className="h-5 w-5" aria-hidden="true" /></span>
            <div className="flex-1">
              <p className="font-semibold">Talk to your AI coach</p>
              <p className="text-sm text-white/55">Ask about technique, combinations or your week. Or call {COACH.phoneDisplay}.</p>
            </div>
            <ArrowRight className="h-5 w-5 self-center text-white/30 transition group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
          </Link>
          <Link to="/builder" className="card group flex gap-4 p-5 transition hover:border-brand-500/40" data-testid="dash-builder">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-flame-500/15 text-flame-400"><Wand2 className="h-5 w-5" aria-hidden="true" /></span>
            <div className="flex-1">
              <p className="font-semibold">Build a custom workout</p>
              <p className="text-sm text-white/55">Describe what you want or set the details. Preview, save and train.</p>
            </div>
            <ArrowRight className="h-5 w-5 self-center text-white/30 transition group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
