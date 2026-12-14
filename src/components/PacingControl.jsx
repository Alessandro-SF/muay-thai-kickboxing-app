import { Gauge } from 'lucide-react';
import { PACING_PRESETS, CUSTOM_PACE_RANGE } from '../lib/pacing';
import { setPreferences } from '../lib/storage';

/** Pacing presets + custom value. Shared by the player and pre-workout settings. */
export default function PacingControl({ prefs, className = '' }) {
  return (
    <fieldset className={className}>
      <legend className="flex items-center gap-1.5 text-sm font-semibold text-white/80"><Gauge className="h-4 w-4" aria-hidden="true" /> Combination pacing</legend>
      <p className="mt-1 text-xs text-white/45">Time to execute after each call ends. Longer combinations automatically get extra time.</p>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Combination pacing">
        {PACING_PRESETS.map((p) => {
          const active = prefs.pacing === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPreferences({ pacing: p.id })}
              className={`rounded-xl border px-2 py-2.5 text-center transition ${active ? 'border-brand-500 bg-brand-500/15' : 'border-white/10 bg-white/[0.03] hover:border-white/25'}`}
              data-testid={`pace-${p.id}`}
            >
              <span className="block text-sm font-semibold">{p.label}</span>
              <span className="block text-[11px] text-white/50">{p.id === 'custom' ? `${prefs.customPace.toFixed(1)} s` : p.hint}</span>
            </button>
          );
        })}
      </div>
      {prefs.pacing === 'custom' && (
        <label className="mt-3 grid gap-2 text-sm">
          <span className="flex justify-between text-white/70"><span>Custom interval</span><span>{prefs.customPace.toFixed(1)} s</span></span>
          <input
            type="range"
            min={CUSTOM_PACE_RANGE.min}
            max={CUSTOM_PACE_RANGE.max}
            step={CUSTOM_PACE_RANGE.step}
            value={prefs.customPace}
            onChange={(e) => setPreferences({ customPace: Number(e.target.value) })}
            className="accent-brand-500"
            aria-label="Custom pacing interval in seconds"
          />
        </label>
      )}
    </fieldset>
  );
}
