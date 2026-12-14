import { useSyncExternalStore } from 'react';
import { subscribe, getSnapshot, DEFAULT_ATHLETE } from '../lib/storage';
import { demoSessions } from '../lib/demoData';

/** Reactive access to locally stored progress and preferences. */
export function useAppData() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Data for statistics screens. In demo mode, sample sessions replace the real
 * history on screen (real records are untouched and come back when demo is off).
 */
export function useTrainingData() {
  const data = useAppData();
  const sessions = data.demoMode ? demoSessions() : data.sessions;
  return { ...data, sessions, isDemo: data.demoMode, athlete: data.athlete ?? DEFAULT_ATHLETE, hasProfile: !!data.athlete };
}
