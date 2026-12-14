import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Save, UserRound, Volume2, Database, Download, Trash2, RotateCcw, Sparkles, TriangleAlert } from 'lucide-react';
import { ProfileForm } from '../components/ProfileFields';
import PacingControl from '../components/PacingControl';
import AudioSettings from '../components/AudioSettings';
import { useAppData } from '../hooks/useAppData';
import { DEFAULT_ATHLETE, setAthlete, setPreferences, setDemoMode, clearHistory, resetAll, setPlan, loadData } from '../lib/storage';
import { generatePlan } from '../lib/planner';
import { useToast } from '../components/Toast';

function Section({ id, icon: Icon, title, text, children }) {
  return (
    <section id={id} className="card scroll-mt-24 p-5 sm:p-7" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="flex items-center gap-2 font-display text-xl font-bold tracking-wide uppercase">
        <Icon className="h-5 w-5 text-brand-400" aria-hidden="true" /> {title}
      </h2>
      {text && <p className="mt-1 text-sm text-white/55">{text}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function ConfirmButton({ label, confirmLabel, onConfirm, icon: Icon, testid }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn btn-secondary" onClick={() => setAsking(true)} data-testid={testid}>
        <Icon className="h-4 w-4" aria-hidden="true" /> {label}
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 p-2 pl-3" role="alertdialog" aria-label={confirmLabel}>
      <span className="flex items-center gap-1.5 text-sm text-red-200"><TriangleAlert className="h-4 w-4" aria-hidden="true" /> {confirmLabel}</span>
      <button type="button" className="btn bg-red-600 px-3 py-2 text-sm hover:bg-red-500" onClick={() => { onConfirm(); setAsking(false); }} data-testid={`${testid}-confirm`}>Yes, delete</button>
      <button type="button" className="btn btn-ghost px-3 py-2 text-sm" onClick={() => setAsking(false)}>Cancel</button>
    </div>
  );
}

export default function Settings() {
  const data = useAppData();
  const { toast } = useToast();
  const { hash } = useLocation();
  const [athlete, setDraft] = useState(() => ({ ...DEFAULT_ATHLETE, ...(data.athlete ?? {}) }));
  const dirty = JSON.stringify(athlete) !== JSON.stringify({ ...DEFAULT_ATHLETE, ...(data.athlete ?? {}) });

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const saveProfile = () => {
    const scheduleChanged = !data.athlete || data.athlete.daysPerWeek !== athlete.daysPerWeek;
    setAthlete(athlete, data.onboarding === 'demo' ? 'demo' : 'completed');
    if (scheduleChanged || !data.plan) {
      const d = loadData();
      setPlan(generatePlan(athlete, { sessions: d.sessions, favorites: d.favorites }));
      toast('Profile saved. Your weekly plan was rebuilt for the new schedule.');
    } else {
      toast('Profile saved.');
    }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(loadData(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thai-coach-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="container-page py-8 sm:py-12">
      <p className="eyebrow">Settings</p>
      <h1 className="heading-xl mt-3">Your setup</h1>
      <p className="mt-3 max-w-2xl text-white/60">Everything is stored in this browser. No account, no email — clear it any time.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <Section id="profile" icon={UserRound} title="Training profile" text="Used for recommendations, your weekly plan and to personalize the AI coach.">
          <ProfileForm athlete={athlete} onChange={setDraft} />
          <div className="sticky bottom-20 mt-8 flex flex-wrap items-center gap-3 rounded-xl bg-ink-850/95 py-2 backdrop-blur lg:bottom-4">
            <button type="button" className="btn btn-primary" onClick={saveProfile} disabled={!dirty && !!data.athlete} data-testid="save-profile">
              <Save className="h-4 w-4" aria-hidden="true" /> Save profile
            </button>
            {dirty && <span className="text-sm text-amber-300">Unsaved changes</span>}
            <Link to="/start" className="btn btn-ghost text-sm">Run setup again</Link>
          </div>
        </Section>

        <div className="grid gap-6">
          <Section id="audio" icon={Volume2} title="Workout audio" text="Defaults for every workout. You can also change these during a session.">
            <PacingControl prefs={data.preferences} />
            <div className="mt-6">
              <AudioSettings prefs={data.preferences} onChange={setPreferences} showStance={false} />
            </div>
            <div className="mt-6 grid gap-2">
              {[
                ['cuesTechnical', 'Technical cues (guard, balance, form)'],
                ['cuesMotivation', 'Motivational cues'],
                ['showNext', 'Show next combination'],
              ].map(([field, label]) => (
                <label key={field} className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.03] px-4 py-3 text-sm">
                  <span>{label}</span>
                  <input type="checkbox" className="h-5 w-5 accent-brand-500" checked={!!data.preferences[field]} onChange={(e) => setPreferences({ [field]: e.target.checked })} />
                </label>
              ))}
            </div>
          </Section>

          <Section id="data" icon={Database} title="Data & demo mode">
            <label className="flex items-start justify-between gap-4 rounded-xl bg-white/[0.03] p-4">
              <span>
                <span className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" /> Demo mode</span>
                <span className="mt-1 block text-sm text-white/55">Show sample training history in Progress and the dashboard. Your real records are kept separately and are not changed.</span>
              </span>
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-brand-500"
                checked={data.demoMode}
                onChange={(e) => { setDemoMode(e.target.checked); toast(e.target.checked ? 'Demo mode on: showing sample data.' : 'Demo mode off: showing your own data.', { type: 'info' }); }}
                data-testid="demo-toggle"
              />
            </label>
            <p className="mt-4 text-sm text-white/55">
              {data.sessions.length} sessions, {data.customWorkouts.length} saved workouts and {data.favorites.length} favorites stored on this device.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" className="btn btn-secondary" onClick={exportData}><Download className="h-4 w-4" aria-hidden="true" /> Export data</button>
              <ConfirmButton label="Clear history" confirmLabel="Delete all workout history?" icon={Trash2} testid="clear-history" onConfirm={() => { clearHistory(); toast('Workout history cleared.'); }} />
              <ConfirmButton label="Reset everything" confirmLabel="Erase profile, plan, saved workouts and history?" icon={RotateCcw} testid="reset-all" onConfirm={() => { resetAll(); setDraft({ ...DEFAULT_ATHLETE }); toast('All Thai Coach data was erased from this browser.'); }} />
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
