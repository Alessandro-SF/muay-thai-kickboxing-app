import { Check } from 'lucide-react';
import {
  LEVEL_OPTIONS, DISCIPLINE_OPTIONS, STANCE_OPTIONS, GOAL_OPTIONS, EQUIPMENT_OPTIONS, DURATION_OPTIONS, DAYS_OPTIONS,
} from '../data/profileOptions';

/** Large single-choice cards (radio group). */
export function ChoiceCards({ label, value, options, onChange, columns = 'sm:grid-cols-3', testid }) {
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-semibold text-white/80">{label}</legend>
      <div className={`grid gap-2.5 ${columns}`} role="radiogroup" aria-label={label}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.value)}
              className={`rounded-xl border p-3.5 text-left transition ${active ? 'border-brand-500 bg-brand-500/15' : 'border-white/10 bg-white/[0.03] hover:border-white/25'}`}
              data-testid={testid ? `${testid}-${o.value}` : undefined}
            >
              <span className="block font-semibold">{o.label}</span>
              {o.hint && <span className="mt-0.5 block text-xs text-white/50">{o.hint}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Multi-select chips. `exclusive` values clear the others when chosen. */
export function MultiChips({ label, value, options, onChange, exclusive = [], testid, hint }) {
  const toggle = (v) => {
    if (value.includes(v)) {
      const next = value.filter((x) => x !== v);
      onChange(next.length ? next : value);
      return;
    }
    if (exclusive.includes(v)) onChange([v]);
    else onChange([...value.filter((x) => !exclusive.includes(x)), v]);
  };
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold text-white/80">{label}</legend>
      {hint && <p className="mb-3 text-xs text-white/45">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = value.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(o.value)}
              className={`chip ${active ? 'chip-active' : ''}`}
              data-testid={testid ? `${testid}-${o.value}` : undefined}
            >
              {active && <Check className="h-4 w-4 text-brand-300" aria-hidden="true" />} {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function NameField({ value, onChange }) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-semibold text-white/80">Name <span className="font-normal text-white/40">(optional)</span></span>
      <input
        type="text"
        value={value}
        maxLength={40}
        autoComplete="given-name"
        onChange={(e) => onChange(e.target.value)}
        placeholder="What should the coach call you?"
        className="rounded-xl border border-white/10 bg-ink-900 px-4 py-3 placeholder:text-white/35 focus:border-brand-500 focus:outline-none"
        data-testid="field-name"
      />
    </label>
  );
}

/** Every profile field, for the settings page. */
export function ProfileForm({ athlete, onChange }) {
  const set = (k) => (v) => onChange({ ...athlete, [k]: v });
  return (
    <div className="grid gap-7">
      <NameField value={athlete.name} onChange={set('name')} />
      <ChoiceCards label="Experience level" value={athlete.level} options={LEVEL_OPTIONS} onChange={set('level')} testid="level" />
      <ChoiceCards label="Preferred discipline" value={athlete.discipline} options={DISCIPLINE_OPTIONS} onChange={set('discipline')} columns="sm:grid-cols-2" testid="discipline" />
      <ChoiceCards label="Stance" value={athlete.stance} options={STANCE_OPTIONS} onChange={set('stance')} columns="grid-cols-2" testid="stance" />
      <MultiChips label="Training goals" value={athlete.goals} options={GOAL_OPTIONS} onChange={set('goals')} testid="goal" hint="Choose as many as you like." />
      <MultiChips label="Available equipment" value={athlete.equipment} options={EQUIPMENT_OPTIONS} onChange={set('equipment')} exclusive={['none']} testid="equipment" />
      <ChoiceCards label="Preferred workout length" value={athlete.duration} options={DURATION_OPTIONS} onChange={set('duration')} columns="grid-cols-3 sm:grid-cols-5" testid="duration" />
      <ChoiceCards label="Training days per week" value={athlete.daysPerWeek} options={DAYS_OPTIONS} onChange={set('daysPerWeek')} columns="grid-cols-4 sm:grid-cols-7" testid="days" />
    </div>
  );
}
