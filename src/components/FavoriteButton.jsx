import { Heart } from 'lucide-react';
import { toggleFavorite } from '../lib/storage';
import { useAppData } from '../hooks/useAppData';

export default function FavoriteButton({ workoutId, title, className = '', withLabel = false }) {
  const { favorites } = useAppData();
  const active = favorites.includes(workoutId);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(workoutId);
      }}
      aria-pressed={active}
      aria-label={active ? `Remove ${title} from favorites` : `Save ${title} to favorites`}
      className={`inline-flex items-center justify-center gap-2 rounded-xl transition ${active ? 'text-brand-400' : 'text-white/60 hover:text-white'} ${className}`}
      data-testid="favorite"
    >
      <Heart className={`h-5 w-5 ${active ? 'fill-current' : ''}`} aria-hidden="true" />
      {withLabel && <span className="text-sm font-semibold">{active ? 'Saved' : 'Save'}</span>}
    </button>
  );
}
