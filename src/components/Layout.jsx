import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  LayoutDashboard, Dumbbell, Wand2, CalendarDays, AudioLines, ChartColumn, Menu, X, Settings, CreditCard, Play, Zap, House,
} from 'lucide-react';
import Logo from './Logo';
import { COACH, APP } from '../config';
import { useAppData } from '../hooks/useAppData';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { to: '/workouts', label: 'Workouts', icon: Dumbbell },
  { to: '/builder', label: 'Builder', short: 'Build', icon: Wand2 },
  { to: '/plan', label: 'Plan', icon: CalendarDays },
  { to: '/ai-coach', label: 'AI Coach', short: 'Coach', icon: AudioLines },
  { to: '/progress', label: 'Progress', icon: ChartColumn },
];

const BOTTOM_NAV = ['/dashboard', '/workouts', '/ai-coach', '/plan', '/progress'];

const MENU_EXTRA = [
  { to: '/quick', label: 'Quick Training', icon: Zap },
  { to: '/pricing', label: 'Pricing', icon: CreditCard },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/', label: 'About Thai Coach', icon: House },
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function DemoBanner() {
  const { demoMode } = useAppData();
  if (!demoMode) return null;
  return (
    <div className="border-b border-amber-400/20 bg-amber-400/10 text-amber-200" data-testid="demo-banner">
      <div className="container-page flex items-center justify-between gap-3 py-2 text-xs sm:text-sm">
        <span><strong className="font-semibold">Demo mode:</strong> statistics and history show sample data. Your own records are kept separately.</span>
        <Link to="/settings#data" className="shrink-0 font-semibold underline underline-offset-2">Turn off</Link>
      </div>
    </div>
  );
}

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { onboarding } = useAppData();
  const startHref = onboarding ? '/dashboard' : '/start';

  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-white/5 bg-ink-950/85 backdrop-blur-xl">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition ${isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:text-white'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <NavLink to="/pricing" className={({ isActive }) => `hidden rounded-lg px-3 py-2 text-sm font-semibold xl:block ${isActive ? 'text-white' : 'text-white/65 hover:text-white'}`}>
              Pricing
            </NavLink>
            <NavLink to="/settings" className="hidden h-10 w-10 items-center justify-center rounded-lg text-white/65 hover:bg-white/5 hover:text-white lg:flex" aria-label="Settings">
              <Settings className="h-5 w-5" aria-hidden="true" />
            </NavLink>
            <Link to={startHref} className="btn btn-primary hidden px-4 py-2.5 text-sm sm:inline-flex" data-testid="header-start">
              <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Start Training
            </Link>
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-white/80 hover:bg-white/5 lg:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              data-testid="menu-button"
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <DemoBanner />

      {menuOpen && (
        <div className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm lg:hidden" onClick={() => setMenuOpen(false)}>
          <nav
            id="mobile-menu"
            className="absolute inset-y-0 right-0 flex w-[min(20rem,85vw)] animate-fade-up flex-col overflow-y-auto border-l border-white/10 bg-ink-900 p-4"
            aria-label="Menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <Logo />
              <button type="button" className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-white/5" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <X className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-6 grid gap-1">
              {[...NAV_ITEMS, ...MENU_EXTRA].map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 font-semibold ${isActive ? 'bg-white/10 text-white' : 'text-white/75 hover:bg-white/5'}`}
                >
                  <Icon className="h-5 w-5 text-brand-400" aria-hidden="true" /> {label}
                </NavLink>
              ))}
            </div>
            <Link to={startHref} className="btn btn-primary mt-6"><Play className="h-4 w-4 fill-current" aria-hidden="true" /> Start Training</Link>
            <a href={COACH.telHref} className="mt-4 text-center text-sm text-white/55">Phone coach: <span className="font-semibold text-white">{COACH.phoneDisplay}</span></a>
          </nav>
        </div>
      )}

      <main id="main" className="flex-1 pb-24 lg:pb-0">
        <Outlet />
      </main>

      <footer className="border-t border-white/5 bg-ink-900 pb-24 lg:pb-0">
        <div className="container-page grid gap-8 py-10 md:grid-cols-[1.3fr_1fr_1fr_1.3fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-white/55">{APP.tagline}</p>
          </div>
          <div className="text-sm">
            <p className="font-semibold text-white">Train</p>
            <ul className="mt-3 grid gap-2 text-white/60">
              <li><Link to="/workouts" className="hover:text-white">Workout library</Link></li>
              <li><Link to="/builder" className="hover:text-white">Workout builder</Link></li>
              <li><Link to="/plan" className="hover:text-white">Weekly plan</Link></li>
              <li><Link to="/quick" className="hover:text-white">Quick Training</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="font-semibold text-white">Thai Coach</p>
            <ul className="mt-3 grid gap-2 text-white/60">
              <li><Link to="/ai-coach" className="hover:text-white">AI Coach</Link></li>
              <li><Link to="/pricing" className="hover:text-white">Pricing</Link></li>
              <li><Link to="/settings" className="hover:text-white">Settings &amp; data</Link></li>
              <li><a href={COACH.telHref} className="hover:text-white">Phone coach {COACH.phoneDisplay}</a></li>
            </ul>
          </div>
          <p className="text-xs leading-relaxed text-white/40">
            Thai Coach is a supplemental training tool. It provides general training guidance and does not assess your technique, diagnose
            injuries or replace a qualified instructor. Warm up properly, train within your limits and stop if you feel pain or dizziness.
            Your data stays in this browser — no account required.
          </p>
        </div>
      </footer>

      {/* Mobile bottom navigation */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-900/95 backdrop-blur-xl lg:hidden" aria-label="Quick navigation">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {NAV_ITEMS.filter((n) => BOTTOM_NAV.includes(n.to)).map(({ to, label, short, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition ${isActive ? 'text-brand-400' : 'text-white/55'}`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {short || label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
