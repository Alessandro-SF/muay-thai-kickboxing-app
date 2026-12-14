import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Workouts from './pages/Workouts';
import WorkoutDetail from './pages/WorkoutDetail';
import Player from './pages/Player';
import QuickTraining from './pages/QuickTraining';
import AICoach from './pages/AICoach';
import Pricing from './pages/Pricing';
import Settings from './pages/Settings';
import Plan from './pages/Plan';
import Onboarding from './pages/Onboarding';
import NotFound from './pages/NotFound';

// Heavier pages (charts, the workout builder) are loaded on demand.
const Progress = lazy(() => import('./pages/Progress'));
const Builder = lazy(() => import('./pages/Builder'));

function Loading() {
  return (
    <div className="container-page py-24 text-center text-white/50" role="status">
      Loading…
    </div>
  );
}

const lazyPage = (Page) => (
  <Suspense fallback={<Loading />}>
    <Page />
  </Suspense>
);

export default function App() {
  return (
    <Routes>
      <Route path="/play/:id" element={<Player />} />
      <Route path="/start" element={<Onboarding />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="workouts" element={<Workouts />} />
        <Route path="workouts/:id" element={<WorkoutDetail />} />
        <Route path="builder" element={lazyPage(Builder)} />
        <Route path="plan" element={<Plan />} />
        <Route path="quick" element={<QuickTraining />} />
        <Route path="ai-coach" element={<AICoach />} />
        <Route path="progress" element={lazyPage(Progress)} />
        <Route path="pricing" element={<Pricing />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
