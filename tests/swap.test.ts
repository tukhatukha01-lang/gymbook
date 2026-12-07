import { describe, it, expect } from 'vitest';
import { alternatives, applySwap, swapKey, type LibExercise } from '../src/domain/swap';
import { LIB } from '../src/data/programs';
import type { ExerciseSlot } from '../src/types';

const bench: ExerciseSlot = { n: 'Жим штанги лёжа', m: 'Грудь', eq: 'bar', sets: 3, minR: 6, maxR: 10, w: 60 };

describe('alternatives (G8: замена на сегодня)', () => {
  it('исключает само упражнение и берёт ту же группу мышц', () => {
    const list = alternatives(bench, LIB);
    expect(list.length).toBe(3);
    expect(list.every((x) => x.n !== bench.n)).toBe(true);
    expect(list.every((x) => x.m === 'Грудь')).toBe(true);
  });

  it('сначала предлагает тот же снаряд', () => {
    const lib: LibExercise[] = [
      { n: 'Жим гантелей', m: 'Грудь', eq: 'db' },
      { n: 'Жим в тренажёре', m: 'Грудь', eq: 'mach' },
      { n: 'Жим штанги', m: 'Грудь', eq: 'bar' },
    ];
    const list = alternatives({ ...bench, n: 'Другое' }, lib);
    expect(list[0].eq).toBe('bar');
  });

  it('не предлагает упражнения других групп', () => {
    const lib: LibExercise[] = [
      { n: 'Приседания', m: 'Ноги', eq: 'bar' },
      { n: 'Отжимания', m: 'Грудь', eq: 'bw' },
    ];
    expect(alternatives(bench, lib).map((x) => x.n)).toEqual(['Отжимания']);
  });

  it('уважает лимит', () => {
    expect(alternatives(bench, LIB, 2)).toHaveLength(2);
  });
});

describe('applySwap / swapKey', () => {
  it('подменяет название, группу, снаряд и стартовый вес', () => {
    const ex = applySwap(bench, { n: 'Жим гантелей лёжа', m: 'Грудь', eq: 'db' });
    expect(ex.n).toBe('Жим гантелей лёжа');
    expect(ex.eq).toBe('db');
    expect(ex.w).toBe(10); // STARTW.db
    expect(ex.sets).toBe(3); // подходы остаются из программы
    expect(ex.minR).toBe(6);
  });

  it('ключ слота с заменой отличается от исходного', () => {
    expect(swapKey('base')).toBe('base');
    expect(swapKey('base', 'Жим гантелей')).toBe('base~Жим гантелей');
    expect(swapKey('base', null)).toBe('base');
  });
});
