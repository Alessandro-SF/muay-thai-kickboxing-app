import {
  Hand, Zap, GraduationCap, Target, Ghost, Footprints, Swords, Shield, HeartPulse, Trophy, Dumbbell, Flame,
  Crosshair, Timer, Leaf, Users,
} from 'lucide-react';

const ICONS = { Hand, Zap, GraduationCap, Target, Ghost, Footprints, Swords, Shield, HeartPulse, Trophy, Flame, Crosshair, Timer, Leaf, Users };

export default function CategoryIcon({ name, ...props }) {
  const Icon = ICONS[name] || Dumbbell;
  return <Icon {...props} />;
}
