import { describe, it, expect } from 'vitest';
import { PROGRAMS, seedProgram, libByName, EQN } from '../src/data/programs';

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
