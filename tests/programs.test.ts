import { describe, it, expect } from 'vitest';
import { PROGRAMS, seedProgram, libByName, EQN, muscleResolver } from '../src/data/programs';
import { EXTERNAL_MUSCLES, externalMuscle } from '../src/data/externalMuscles';
import EXTERNAL from '../src/data/programs-external.json';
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

const program = (ex: Program['days'][number]['ex']): Program => ({ name: 'P', id: 'p', days: [{ n: 'A', ex }] });

describe('muscleResolver', () => {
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

describe('externalMuscles', () => {
  it('покрывает имена встроенных внешних программ', () => {
    expect(EXTERNAL_MUSCLES.size).toBeGreaterThanOrEqual(60);
    expect(externalMuscle('Тяга к лицу')).toBe('Плечи');
    expect(externalMuscle('Chest Dip')).toBe('Грудь');
    expect(externalMuscle('hyp: Hack Squat')).toBe('Ноги');
    expect(externalMuscle('Bicep Curl, EZ Bar')).toBe('Руки');
  });

  it('плейсхолдеры без смысла остаются без группы', () => {
    expect(externalMuscle('accA')).toBeUndefined();
    expect(externalMuscle('acc')).toBeUndefined();
  });

  it('карта синхронна с programs-external.json', () => {
    const names = new Set<string>();
    for (const p of EXTERNAL as { days: { ex: { n: string }[] }[] }[]) {
      for (const d of p.days) for (const e of d.ex) names.add(e.n);
    }
    expect(names.size).toBe(70);
    for (const key of EXTERNAL_MUSCLES.keys()) expect(names.has(key)).toBe(true);
    expect(EXTERNAL_MUSCLES.size).toBe(67);
    // Единственные непокрытые — бессмысленные плейсхолдеры. Если в каталог добавят
    // новое имя без записи в карте, этот тест упадёт (иначе покрытие тихо просядет).
    expect([...names].filter((n) => !EXTERNAL_MUSCLES.has(n)).sort()).toEqual(['acc', 'accA', 'accB']);
  });

  it('резолвер использует внешнюю карту, но программа важнее', () => {
    expect(muscleResolver(program([]))('Тяга к лицу')).toBe('Плечи');
    const custom = muscleResolver(
      program([{ n: 'Тяга к лицу', m: 'Спина', eq: 'cable', sets: 3, minR: 12, maxR: 15, w: 10 }]),
    );
    expect(custom('Тяга к лицу')).toBe('Спина');
  });
});
