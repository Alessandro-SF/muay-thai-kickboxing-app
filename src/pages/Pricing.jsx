import { Link } from 'react-router-dom';
import { Check, Minus, Info, Play, Sparkles } from 'lucide-react';
import { PRICING } from '../config';
import { useAppData } from '../hooks/useAppData';

const COMPARISON = [
  { group: 'Training', rows: [
    ['Guided workout library', 'Core sessions', 'Full library incl. premium content'],
    ['Round timers, rest countdowns, bells', true, true],
    ['Spoken combinations', true, true],
    ['Adjustable combination pacing', true, true],
    ['Workout customization', 'Basic', 'Additional options'],
  ] },
  { group: 'Personalization', rows: [
    ['Personalized workout generation', false, true],
    ['Weekly training plans', false, true],
  ] },
  { group: 'AI coach', rows: [
    ['Conversational AI coach', 'Limited access', 'Personalized coaching'],
    ['AI voice allowance', 'Limited', 'Expanded'],
  ] },
  { group: 'Progress', rows: [
    ['Progress tracking', 'Basic', 'Advanced analytics'],
  ] },
];

function Cell({ value }) {
  if (value === true) return <Check className="mx-auto h-5 w-5 text-brand-400" aria-label="Included" />;
  if (value === false) return <Minus className="mx-auto h-5 w-5 text-white/25" aria-label="Not included" />;
  return <span className="text-sm text-white/75">{value}</span>;
}

export default function Pricing() {
  const { onboarding } = useAppData();
  const startHref = onboarding ? '/dashboard' : '/start';
  return (
    <div className="container-page py-10 sm:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">Pricing</p>
        <h1 className="heading-xl mt-3">Simple plans for serious training</h1>
        <p className="mt-4 text-lg text-white/65">Start free. Pro adds personal coaching, planning and analytics for athletes who train most days.</p>
      </div>

      <div className="mx-auto mt-8 flex max-w-3xl gap-3 rounded-2xl border border-sky-400/25 bg-sky-400/10 p-4 text-sm text-sky-100" role="note" data-testid="pricing-note">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" aria-hidden="true" />
        <p>
          These plans show Thai Coach's <strong>proposed business model</strong>. Paid subscriptions are not being processed: there is no checkout
          and no payment details are ever collected. Every feature, including Pro features, is open to try today, with fair-use limits on AI voice
          sessions.
        </p>
      </div>

      <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-2">
        {PRICING.map((plan) => {
          const pro = plan.id === 'pro';
          return (
            <section
              key={plan.id}
              className={`card relative flex flex-col p-6 sm:p-8 ${pro ? 'border-brand-500/50 bg-gradient-to-b from-brand-700/20 to-ink-850 shadow-2xl shadow-brand-900/30' : ''}`}
              aria-labelledby={`plan-${plan.id}`}
              data-testid={`plan-${plan.id}`}
            >
              {pro && (
                <span className="absolute -top-3 left-6 inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-3 py-1 text-xs font-bold tracking-wider uppercase">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Most complete
                </span>
              )}
              <h2 id={`plan-${plan.id}`} className="font-display text-3xl font-bold tracking-wide uppercase">{plan.name}</h2>
              <p className="mt-2 text-white/60">{plan.blurb}</p>
              <p className="mt-6">
                <span className="font-display text-5xl font-bold">${plan.price === 0 ? '0' : plan.price.toFixed(2)}</span>
                <span className="ml-1 text-white/50">/ month</span>
              </p>
              <ul className="mt-6 grid flex-1 gap-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-3 text-white/80">
                    <Check className={`mt-0.5 h-5 w-5 shrink-0 ${pro ? 'text-brand-400' : 'text-white/50'}`} aria-hidden="true" /> {f}
                  </li>
                ))}
              </ul>
              {pro ? (
                <div className="mt-8">
                  <Link to="/builder" className="btn btn-primary w-full py-3.5" data-testid="pro-cta">Try Pro features free</Link>
                  <p className="mt-2 text-center text-xs text-white/45">Demonstration access. No payment, no signup.</p>
                </div>
              ) : (
                <div className="mt-8">
                  <Link to={startHref} className="btn btn-secondary w-full py-3.5" data-testid="free-cta"><Play className="h-4 w-4 fill-current" aria-hidden="true" /> Start Training</Link>
                  <p className="mt-2 text-center text-xs text-white/45">No account required.</p>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <section className="mx-auto mt-16 max-w-4xl" aria-labelledby="compare-heading">
        <h2 id="compare-heading" className="heading-lg text-center">Compare plans</h2>
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left">
            <thead>
              <tr className="border-b border-white/10 text-sm">
                <th scope="col" className="p-4 font-semibold text-white/60">Feature</th>
                <th scope="col" className="w-36 p-4 text-center font-display text-lg tracking-wide uppercase">Free</th>
                <th scope="col" className="w-36 p-4 text-center font-display text-lg tracking-wide text-brand-300 uppercase">Pro</th>
              </tr>
            </thead>
            {COMPARISON.map((g) => (
              <tbody key={g.group}>
                <tr>
                  <th scope="rowgroup" colSpan={3} className="bg-white/[0.03] px-4 py-2 text-xs font-bold tracking-wider text-white/45 uppercase">{g.group}</th>
                </tr>
                {g.rows.map(([label, free, pro]) => (
                  <tr key={label} className="border-t border-white/5">
                    <th scope="row" className="p-4 text-sm font-medium text-white/85">{label}</th>
                    <td className="p-4 text-center"><Cell value={free} /></td>
                    <td className="p-4 text-center"><Cell value={pro} /></td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        <p className="mt-4 text-center text-sm text-white/45">
          AI voice sessions are time-limited per conversation in both plans. Thai Coach does not offer unlimited voice usage.
        </p>
      </section>
    </div>
  );
}
