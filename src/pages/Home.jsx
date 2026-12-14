import { Link } from 'react-router-dom';
import {
  Play, ArrowRight, Volume2, Wand2, CalendarDays, ChartColumn, AudioLines, Phone, Check, X, Gauge, ShieldCheck,
  UserRound, ListChecks, Dumbbell, Lock,
} from 'lucide-react';
import HeroArt from '../components/HeroArt';
import CategoryIcon from '../components/CategoryIcon';
import { WORKOUTS } from '../data/workouts';
import { CATEGORIES } from '../data/categories';
import { useAppData } from '../hooks/useAppData';
import { APP, COACH, PRICING } from '../config';

const BEFORE = [
  'Unstructured solo training',
  'The same workout every time',
  'No coaching or direction between classes',
  'Private sessions that are expensive to book often',
  'Hard to stay consistent week to week',
  'Generic fitness apps that do not understand combat sports',
];

const AFTER = [
  'Structured workouts matched to your level, goals and equipment',
  'Interactive voice coaching in your browser or by phone',
  'Realistic combinations called continuously while you train',
  'A weekly plan that keeps you consistent',
  'Clear progress: minutes, rounds, streaks and records',
  'Supplemental guidance whenever you have time to train',
];

const STEPS = [
  { icon: UserRound, title: 'Tell us how you train', text: 'Level, discipline, stance, goals and equipment. Takes a minute — or skip it.' },
  { icon: ListChecks, title: 'Pick, build or plan', text: 'Choose from the library, generate a session, or follow your weekly plan.' },
  { icon: Volume2, title: 'Train with a voice in your ear', text: 'Combinations are called as you go, paced to give you time to throw them.' },
  { icon: ChartColumn, title: 'See yourself improve', text: 'Every completed session is logged so you can track consistency and progress.' },
];

const FEATURES = [
  { icon: Gauge, title: 'Combinations at fight pace', text: 'The next call starts a set time after the voice finishes — 2.5 seconds by default, adjustable from Beginner to Advanced. Longer combinations get more time.', to: '/workouts', cta: 'Explore Workouts' },
  { icon: Wand2, title: 'Workout builder', text: 'Describe the session you want or set the details yourself. Preview every round before you start, then save it to your library.', to: '/builder', cta: 'Build Your Workout' },
  { icon: CalendarDays, title: 'Weekly training plan', text: 'A schedule built around your available days, with recovery days and progress tracked on the calendar.', to: '/plan', cta: 'Start Your Training Plan' },
  { icon: AudioLines, title: 'Conversational AI coach', text: 'Ask about technique, combinations or how to structure your week — in your browser or by phone.', to: '/ai-coach', cta: 'Talk to Your AI Coach' },
];

const FAQ = [
  {
    q: 'Does Thai Coach replace my gym or my coach?',
    a: 'No. Thai Coach is built for the training you do between regular sessions — structured rounds, called combinations and a plan to keep you consistent. It cannot see you, so it does not assess your technique or diagnose injuries. Keep working with a qualified coach.',
  },
  {
    q: 'Do I need an account?',
    a: 'No. There is no signup, login or email. Your profile, saved workouts, plan and history are stored in this browser only. You can reset them at any time in Settings.',
  },
  {
    q: 'What equipment do I need?',
    a: 'Nothing to start. Many workouts are shadowboxing-only. If you have a heavy bag, gloves, a jump rope or pads, filter for workouts that use them.',
  },
  {
    q: 'What is the difference between Muay Thai and Kickboxing workouts?',
    a: 'Muay Thai sessions use all eight limbs — punches, kicks, knees, elbows and the clinch. Kickboxing sessions follow kickboxing rules: punches, kicks, knees and teeps, with no elbows and no clinch work.',
  },
  {
    q: 'How does the AI coach work?',
    a: `The AI coach is a voice assistant you can talk to from the AI Coach page in supported browsers (microphone permission required), or by calling ${COACH.phoneDisplay}. Browser sessions have a time limit per conversation. Standard carrier rates may apply to phone calls.`,
  },
  {
    q: 'Is Pro available to buy?',
    a: 'Not yet. The Free and Pro plans describe the proposed business model. No payments are processed and every feature is available to try today.',
  },
];

export default function Home() {
  const { onboarding } = useAppData();
  const startHref = onboarding ? '/dashboard' : '/start';

  return (
    <div>
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="absolute -top-40 left-1/2 h-96 w-[48rem] -translate-x-1/2 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="container-page relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <div className="animate-fade-up">
            <p className="eyebrow">Muay Thai · Kickboxing · Voice coaching</p>
            <h1 className="heading-xl mt-4">
              Your personal combat sports coach.
              <br />
              <span className="text-gradient">Anytime. Anywhere.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/70">
              Structured Muay Thai and Kickboxing sessions with combinations called out loud, a plan for your week, and an AI coach you can talk
              to — for the training you do between gym sessions.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to={startHref} className="btn btn-primary px-7 py-4 text-lg" data-testid="start-training">
                <Play className="h-5 w-5 fill-current" aria-hidden="true" /> Start Training
              </Link>
              <Link to="/workouts" className="btn btn-secondary px-7 py-4 text-lg" data-testid="explore-workouts">
                Explore Workouts
              </Link>
            </div>
            <Link to="/ai-coach" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white/70 hover:text-white" data-testid="hero-ai-coach">
              <AudioLines className="h-4 w-4 text-brand-400" aria-hidden="true" /> Talk to Your AI Coach <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <p className="mt-8 flex items-center gap-2 text-sm text-white/50">
              <Lock className="h-4 w-4" aria-hidden="true" /> No account, no signup. Free to use.
            </p>
          </div>
          <div className="relative mx-auto w-full max-w-md animate-pop lg:max-w-none">
            <HeroArt className="w-full drop-shadow-[0_30px_60px_rgba(229,52,26,0.25)]" />
            <PlayerPreview />
          </div>
        </div>
      </section>

      {/* ── Before / after ──────────────────────────────── */}
      <section className="container-page py-14 sm:py-20" aria-labelledby="transform-heading">
        <p className="eyebrow">Why Thai Coach</p>
        <h2 id="transform-heading" className="heading-lg mt-2 max-w-3xl">From training alone to training with a plan</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="card p-6 sm:p-8">
            <p className="text-sm font-bold tracking-wider text-white/45 uppercase">Without structure</p>
            <ul className="mt-5 grid gap-3.5">
              {BEFORE.map((t) => (
                <li key={t} className="flex gap-3 text-white/65">
                  <X className="mt-0.5 h-5 w-5 shrink-0 text-white/30" aria-hidden="true" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="card relative overflow-hidden border-brand-500/30 bg-gradient-to-br from-brand-700/20 to-ink-850 p-6 sm:p-8">
            <p className="text-sm font-bold tracking-wider text-brand-300 uppercase">With Thai Coach</p>
            <ul className="mt-5 grid gap-3.5">
              {AFTER.map((t) => (
                <li key={t} className="flex gap-3">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-brand-400" aria-hidden="true" /> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── How it works ────────────────────────────────── */}
      <section className="border-y border-white/5 bg-ink-900/60" aria-labelledby="how-heading">
        <div className="container-page py-14 sm:py-20">
          <p className="eyebrow">How it works</p>
          <h2 id="how-heading" className="heading-lg mt-2">Four steps to your next session</h2>
          <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card p-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300"><s.icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="font-display text-3xl font-bold text-white/10">0{i + 1}</span>
                </div>
                <p className="mt-4 font-semibold">{s.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/60">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Features ────────────────────────────────────── */}
      <section className="container-page py-14 sm:py-20" aria-labelledby="features-heading">
        <p className="eyebrow">What you get</p>
        <h2 id="features-heading" className="heading-lg mt-2">Built for how fighters actually train</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="card flex flex-col p-6 sm:p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-flame-500/15 text-flame-400"><f.icon className="h-5 w-5" aria-hidden="true" /></span>
              <h3 className="mt-4 font-display text-xl font-bold tracking-wide uppercase">{f.title}</h3>
              <p className="mt-2 flex-1 text-white/65">{f.text}</p>
              <Link to={f.to} className="btn btn-ghost mt-4 -ml-3 self-start text-brand-300">
                {f.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* ── Categories ──────────────────────────────────── */}
      <section className="container-page pb-14 sm:pb-20" aria-labelledby="cat-heading">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Training library</p>
            <h2 id="cat-heading" className="heading-lg mt-2">{WORKOUTS.length} guided workouts</h2>
            <p className="mt-2 max-w-xl text-white/60">Beginner to advanced, 5 to 45 minutes. Shadowboxing, heavy bag, technical drills, partner pads and fight conditioning.</p>
          </div>
          <Link to="/workouts" className="btn btn-secondary text-sm">Explore Workouts <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((c) => {
            const count = WORKOUTS.filter((w) => w.category === c.id).length;
            return (
              <Link
                key={c.id}
                to={`/workouts?category=${c.id}`}
                className="card group p-4 transition hover:border-brand-500/40 hover:bg-ink-800"
                data-testid="category-link"
              >
                <CategoryIcon name={c.icon} className="h-6 w-6 text-brand-400 transition group-hover:scale-110" aria-hidden="true" />
                <p className="mt-3 font-semibold">{c.name}</p>
                <p className="mt-1 text-xs leading-snug text-white/50">{c.blurb}</p>
                <p className="mt-2 text-xs font-semibold text-white/40">{count} workouts</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── AI coach ────────────────────────────────────── */}
      <section className="container-page pb-14 sm:pb-20" aria-labelledby="coach-heading">
        <div className="card relative grid gap-8 overflow-hidden p-6 sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="relative">
            <p className="eyebrow">AI coach</p>
            <h2 id="coach-heading" className="heading-lg mt-2">Ask a coach between rounds</h2>
            <p className="mt-4 max-w-xl text-white/70">
              Talk through what to work on next, get combination ideas for your level, or plan your training week. Start a voice conversation in
              your browser, or call the coaching line from any phone.
            </p>
            <ul className="mt-5 grid gap-2 text-sm text-white/65">
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-400" aria-hidden="true" /> Knows your level, goals and equipment if you share a profile</li>
              <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-400" aria-hidden="true" /> Every conversation starts only when you press the button</li>
              <li className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-brand-400" aria-hidden="true" /> General guidance only — it cannot see you, assess technique or diagnose injuries</li>
            </ul>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link to="/ai-coach" className="btn btn-primary px-6 py-3.5"><AudioLines className="h-5 w-5" aria-hidden="true" /> Talk to Your AI Coach</Link>
              <a href={COACH.telHref} className="btn btn-secondary px-6 py-3.5"><Phone className="h-5 w-5 text-brand-400" aria-hidden="true" /> {COACH.phoneDisplay}</a>
            </div>
          </div>
          <div className="relative grid gap-3" aria-hidden="true">
            {['What combinations should I practice as a beginner?', 'Help me structure my weekly training.', 'How can I improve my roundhouse kick?'].map((q, i) => (
              <div key={q} className={`rounded-2xl border border-white/10 bg-ink-900/80 px-4 py-3 text-sm text-white/75 ${i % 2 ? 'ml-8' : 'mr-8'}`}>
                “{q}”
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing overview ────────────────────────────── */}
      <section className="border-y border-white/5 bg-ink-900/60" aria-labelledby="pricing-heading">
        <div className="container-page py-14 sm:py-20">
          <p className="eyebrow">Pricing</p>
          <h2 id="pricing-heading" className="heading-lg mt-2">Start free. Upgrade when you train most days.</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {PRICING.map((plan) => (
              <div key={plan.id} className={`card p-6 sm:p-7 ${plan.id === 'pro' ? 'border-brand-500/40' : ''}`}>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-display text-2xl font-bold tracking-wide uppercase">{plan.name}</p>
                  <p><span className="font-display text-3xl font-bold">${plan.price === 0 ? '0' : plan.price}</span><span className="text-sm text-white/50">/month</span></p>
                </div>
                <p className="mt-2 text-sm text-white/60">{plan.blurb}</p>
                <ul className="mt-4 grid gap-2 text-sm text-white/75">
                  {plan.features.slice(0, 4).map((f) => (
                    <li key={f} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-400" aria-hidden="true" /> {f}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-white/50">Proposed business model. No payments are processed — every feature is open to try.</p>
            <Link to="/pricing" className="btn btn-secondary text-sm">Compare plans <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────── */}
      <section className="container-page py-14 sm:py-20" aria-labelledby="faq-heading">
        <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 id="faq-heading" className="heading-lg mt-2">Questions</h2>
          </div>
          <div className="grid gap-3">
            {FAQ.map((f) => (
              <details key={f.q} className="card group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {f.q}
                  <span className="text-2xl leading-none text-brand-400 transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-white/65">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ───────────────────────────────────── */}
      <section className="container-page pb-16">
        <div className="card relative overflow-hidden bg-gradient-to-r from-brand-700/30 to-ink-850 p-6 sm:p-10">
          <div className="bg-grid absolute inset-0 opacity-40" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-wide uppercase">Your next session starts here.</h2>
              <p className="mt-2 max-w-xl text-white/70">{APP.name} plans your week around the days you can train. Pick a start day and go.</p>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <Link to="/plan" className="btn btn-primary px-6 py-3.5" data-testid="cta-plan"><CalendarDays className="h-5 w-5" aria-hidden="true" /> Start Your Training Plan</Link>
              <Link to="/builder" className="btn btn-secondary px-6 py-3.5" data-testid="cta-builder"><Dumbbell className="h-5 w-5" aria-hidden="true" /> Build Your Workout</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Static illustration of the workout player (decorative). */
function PlayerPreview() {
  return (
    <div className="card absolute right-0 bottom-2 left-6 mx-auto max-w-[19rem] bg-ink-900/90 p-4 backdrop-blur sm:right-auto sm:left-0" aria-hidden="true">
      <div className="flex items-center justify-between text-xs font-semibold text-white/50 uppercase">
        <span className="text-brand-300">Round 3 / 5</span>
        <span>Teep Control</span>
      </div>
      <p className="mt-2 font-display text-5xl font-bold tabular-nums">2:14</p>
      <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-white/50 uppercase"><Volume2 className="h-4 w-4 text-brand-400" /> Coach calls</p>
      <p className="mt-1 font-display text-xl font-semibold tracking-wide">Jab, cross, left kick.</p>
      <p className="mt-2 text-xs text-white/45">Next: Left teep, right body kick</p>
    </div>
  );
}
