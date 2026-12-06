import type { Settings } from '../types';

export function restForExercise(settings: Settings, name: string): number {
  const seconds = settings.restByExercise?.[name];
  return typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0 ? seconds : Math.max(0, settings.rest || 0);
}
