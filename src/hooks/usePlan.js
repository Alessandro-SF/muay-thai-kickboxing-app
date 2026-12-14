import { useEffect } from 'react';
import { useTrainingData } from './useAppData';
import { isCurrentWeek, rollPlanForward, planStatus } from '../lib/planner';
import { setPlan } from '../lib/storage';

/**
 * The current week's plan plus derived status. A plan from an earlier week is
 * carried forward automatically (same weekday layout and workouts).
 */
export function usePlan() {
  const data = useTrainingData();
  const { plan, sessions } = data;
  const stale = plan && !isCurrentWeek(plan);

  useEffect(() => {
    if (stale) setPlan(rollPlanForward(plan));
  }, [stale, plan]);

  const current = plan && !stale ? plan : null;
  return { ...data, plan: current, status: current ? planStatus(current, sessions) : null };
}
