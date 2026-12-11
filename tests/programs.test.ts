import { describe, it, expect } from 'vitest';
import { PROGRAMS, seedProgram, libByName, EQN, muscleResolver } from '../src/data/programs';
import type { Program } from '../src/types';

describe('каталог программ', () => {
  it('содержит программы', () => {
    expect(PROGRAMS.length).toBeGreaterThan(10);
    expect(PROGRAMS[0].id).toBe('fb3');
  });

  it('seedProgram собирает упражнения со стартовыми весами', () => {
    const p = seedProgram('fb3')!;
    expect(p.name).toBe('Полный корпус · База');
    expect(p.days.length).toBe(2);
    const ex = p.days[0].ex[0];
    expect(ex.n).toBe('Приседания со штангой');
    expect(ex.eq).toBe('bar');
    expect(ex.sets).toBe(3);
    expect(ex.minR).toBe(6);
    expect(ex.maxR).toBe(8);
    expect(ex.w).toBe(30); // STARTW.bar
  });

  it('seedProgram возвращает null для неизвестного id', () => {
    expect(seedProgram('nope')).toBeNull();
  });

  it('libByName находит упражнение', () => {
    expect(libByName('Жим штанги лёжа')?.eq).toBe('bar');
    expect(EQN.bar).toBe('штанга');
  });
});

describe('muscleResolver', () => {
  const program = (ex: Program['days'][number]['ex']): Program => ({ name: 'P', id: 'p', days: [{ n: 'A', ex }] });

  it('находит группу по библиотеке и по слоту программы', () => {
    const resolve = muscleResolver(
      program([{ n: 'Жим штанги лёжа', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 30 }]),
    );
    expect(resolve('Жим штанги лёжа')).toBe('Грудь');
    expect(resolve('Планка')).toBe('Кор');
  });

  it('группа из программы переопределяет библиотеку', () => {
    const resolve = muscleResolver(
      program([{ n: 'Планка', m: 'Пресс', eq: 'bw', sets: 3, minR: 30, maxR: 45, w: 0 }]),
    );
    expect(resolve('Планка')).toBe('Пресс');
  });

  it('неизвестное упражнение возвращает undefined', () => {
    expect(muscleResolver(program([]))('Неизвестное упражнение')).toBeUndefined();
  });

  it('пустая строка и плейсхолдер «Своё» не переопределяют библиотеку', () => {
    const blank = muscleResolver(
      program([{ n: 'Планка', m: '   ', eq: 'bw', sets: 3, minR: 30, maxR: 45, w: 0 }]),
    );
    expect(blank('Планка')).toBe('Кор');

    const placeholder = muscleResolver(
      program([{ n: 'Неизвестное', m: 'Своё', eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 30 }]),
    );
    expect(placeholder('Неизвестное')).toBeUndefined();
  });

  it('нестроковый m из импорта игнорируется, без исключения', () => {
    const resolve = muscleResolver(
      program([
        { n: 'Жим штанги лёжа', m: 42 as unknown as string, eq: 'bar', sets: 3, minR: 8, maxR: 10, w: 30 },
      ]),
    );
    expect(resolve('Жим штанги лёжа')).toBe('Грудь');
  });
});
