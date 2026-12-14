import { INTENSITIES } from '../data/categories';

/** Four-bar intensity indicator with a text label (never colour alone). */
export default function IntensityMeter({ intensity, showLabel = true, className = '' }) {
  const info = INTENSITIES[intensity] ?? INTENSITIES.moderate;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-white/70 ${className}`}>
      <span className="flex items-end gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={`w-1 rounded-sm ${n <= info.bars ? 'bg-flame-400' : 'bg-white/15'}`} style={{ height: `${4 + n * 2.5}px` }} />
        ))}
      </span>
      {showLabel ? `${info.name} intensity` : <span className="sr-only">{info.name} intensity</span>}
    </span>
  );
}
