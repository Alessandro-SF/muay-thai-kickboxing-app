import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, UserRound, Sparkles } from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { ChoiceCards, MultiChips, NameField } from '../components/ProfileFields';
import {
  LEVEL_OPTIONS, DISCIPLINE_OPTIONS, STANCE_OPTIONS, GOAL_OPTIONS, EQUIPMENT_OPTIONS, DURATION_OPTIONS, DAYS_OPTIONS,
} from '../data/profileOptions';
import { DEFAULT_ATHLETE, setAthlete, skipOnboarding, setPlan, setDemoMode, loadData } from '../lib/storage';
import { DEMO_ATHLETE } from '../lib/demoData';
import { generatePlan } from '../lib/planner';
import { useToast } from '../components/Toast';

const STEPS = [
  { title: 'About you', text: 'This tailors difficulty and how the coach talks to you.' },
  { title: 'Your style', text: 'Combinations are called for your discipline and stance.' },
  { title: 'Your goals', text: 'We use these to recommend workouts and build your week.' },
  { title: 'Your equipment', text: 'Only workouts you can actually do will be recommended.' },
  { title: 'Your schedule', text: 'Your weekly plan is built around this.' },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const existing = loadData().athlete;
  const [athlete, setDraft] = useState({ ...DEFAULT_ATHLETE, ...(existing ?? {}) });
  const [step, setStep] = useState(0);
  const set = (k) => (v) => setDraft((a) => ({ ...a, [k]: v }));

  const finish = (profile, mode) => {
    setAthlete(profile, mode);
    const data = loadData();
    setPlan(generatePlan(profile, { sessions: data.sessions, favorites: data.favorites }));
    toast(mode === 'demo' ? 'Demo profile loaded with sample progress data.' : 'Profile saved. Your weekly plan is ready.');
    navigate('/dashboard');
  };

  const skip = () => {
    skipOnboarding();
    navigate('/dashboard');
  };

  const useDemo = () => {
    setDemoMode(true);
    finish(DEMO_ATHLETE, 'demo');
  };

  const last = step === STEPS.length - 1;

  return (
    <div className="flex min-h-dvh flex-col bg-ink-950">
      <header className="container-page flex h-16 items-center justify-between">
        <LogoMark />
        <button type="button" onClick={skip} className="btn btn-ghost py-2 text-sm" data-testid="onboarding-skip">Skip for now</button>
      </header>

      <main className="container-page flex flex-1 flex-col py-6 sm:py-10">
        <div className="mx-auto w-full max-w-2xl">
          <div className="flex gap-1.5" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span key={s.title} className={`h-1.5 flex-1 rounded-full transition ${i <= step ? 'bg-brand-500' : 'bg-white/10'}`} />
            ))}
          </div>
          <p className="mt-6 text-sm font-semibold text-white/50">Step {step + 1} of {STEPS.length}</p>
          <h1 className="heading-lg mt-1" data-testid="onboarding-title">{STEPS[step].title}</h1>
          <p className="mt-2 text-white/60">{STEPS[step].text}</p>

          <div className="mt-8 grid gap-7 animate-fade-up" key={step}>
            {step === 0 && (
              <>
                <NameField value={athlete.name} onChange={set('name')} />
                <ChoiceCards label="Experience level" value={athlete.level} options={LEVEL_OPTIONS} onChange={set('level')} testid="level" />
              </>
            )}
            {step === 1 && (
              <>
                <ChoiceCards label="Preferred discipline" value={athlete.discipline} options={DISCIPLINE_OPTIONS} onChange={set('discipline')} columns="sm:grid-cols-2" testid="discipline" />
                <ChoiceCards label="Fighting stance" value={athlete.stance} options={STANCE_OPTIONS} onChange={set('stance')} columns="grid-cols-2" testid="stance" />
              </>
            )}
            {step === 2 && (
              <MultiChips label="Training goals" value={athlete.goals} options={GOAL_OPTIONS} onChange={set('goals')} testid="goal" hint="Choose as many as you like." />
            )}
            {step === 3 && (
              <MultiChips label="Available equipment" value={athlete.equipment} options={EQUIPMENT_OPTIONS} onChange={set('equipment')} exclusive={['none']} testid="equipment" hint="No equipment is fine — most sessions are shadowboxing-friendly." />
            )}
            {step === 4 && (
              <>
                <ChoiceCards label="Preferred workout length" value={athlete.duration} options={DURATION_OPTIONS} onChange={set('duration')} columns="grid-cols-3 sm:grid-cols-5" testid="duration" />
                <ChoiceCards label="Training days per week" value={athlete.daysPerWeek} options={DAYS_OPTIONS} onChange={set('daysPerWeek')} columns="grid-cols-4 sm:grid-cols-7" testid="days" />
              </>
            )}
          </div>

          <div className="mt-10 flex items-center justify-between gap-3">
            <button type="button" className="btn btn-secondary" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
            </button>
            {last ? (
              <button type="button" className="btn btn-primary px-7" onClick={() => finish(athlete, 'completed')} data-testid="onboarding-finish">
                <Check className="h-4 w-4" aria-hidden="true" /> Build my plan
              </button>
            ) : (
              <button type="button" className="btn btn-primary px-7" onClick={() => setStep((s) => s + 1)} data-testid="onboarding-next">
                Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="card mt-12 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-flame-400" aria-hidden="true" />
              <div>
                <p className="font-semibold">Just looking around?</p>
                <p className="text-sm text-white/55">Load a demo profile with sample progress data. Your own records stay separate, and you can switch it off in Settings.</p>
              </div>
            </div>
            <button type="button" className="btn btn-secondary shrink-0" onClick={useDemo} data-testid="onboarding-demo">
              <UserRound className="h-4 w-4" aria-hidden="true" /> Use demo profile
            </button>
          </div>
          <p className="mt-6 text-center text-xs text-white/40">Saved in this browser only. No account, email or password.</p>
        </div>
      </main>
    </div>
  );
}
