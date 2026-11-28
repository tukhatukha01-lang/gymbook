import { describe, it, expect } from 'vitest';
import { recommendProgramId } from '../src/domain/programs';
import { applyQuiz } from '../src/data/mutations';
import { defaultDB } from '../src/data/db';

describe('recommendProgramId', () => {
  const base = { sport: 'cf', lvl: 'mid', days: 3, place: 'gym' };

  it('похудение: дома → home3, в зале → metab3', () => {
    expect(recommendProgramId({ ...base, goal: 'loss', place: 'home' })).toBe('home3');
    expect(recommendProgramId({ ...base, goal: 'loss', place: 'gym' })).toBe('metab3');
  });

  it('поддержание → maint2', () => {
    expect(recommendProgramId({ ...base, goal: 'maintain' })).toBe('maint2');
  });

  it('сила: новичок → five5, средний → str4, опытный → pl4', () => {
    expect(recommendProgramId({ ...base, goal: 'strength', lvl: 'nov' })).toBe('five5');
    expect(recommendProgramId({ ...base, goal: 'strength', lvl: 'mid' })).toBe('str4');
    expect(recommendProgramId({ ...base, goal: 'strength', lvl: 'exp' })).toBe('pl4');
  });

  it('масса: опытный и 5+ дней → bb5, новичок → fb3', () => {
    expect(recommendProgramId({ ...base, goal: 'gain', lvl: 'exp', days: 5 })).toBe('bb5');
    expect(recommendProgramId({ ...base, goal: 'gain', lvl: 'nov' })).toBe('fb3');
  });

  it('спорт по виду', () => {
    expect(recommendProgramId({ ...base, goal: 'sport', sport: 'pl' })).toBe('pl4');
    expect(recommendProgramId({ ...base, goal: 'sport', sport: 'fight' })).toBe('fight3');
  });
});

describe('applyQuiz', () => {
  it('сохраняет профиль и сбрасывает ручную цель калорий', () => {
    const db = { ...defaultDB(), kcalGoal: 2000 };
    const next = applyQuiz(db, { sex: 'f', age: 30, w: 60, h: 165, goal: 'loss', act: 1.2 });
    expect(next.profile.sex).toBe('f');
    expect(next.kcalGoal).toBeNull();
    expect(next.onb.quiz).toBe(1);
  });
});
