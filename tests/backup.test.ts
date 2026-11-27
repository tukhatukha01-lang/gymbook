import { describe, it, expect } from 'vitest';
import { validateBackup } from '../src/domain/backup';

function valid(): any {
  return {
    profile: { sex: 'm', age: 25, w: 75, h: 175, goal: 'gain', act: 1.375 },
    settings: { mode: 'auto', maxR: 16, pct: 2, deload: 0, rest: 90 },
    program: {
      name: 'x',
      id: 'fb3',
      days: [{ n: 'A', ex: [{ n: 'Жим', m: 'Грудь', eq: 'bar', sets: 3, minR: 6, maxR: 10, w: 30 }] }],
    },
    log: [{ d: '2026-11-28', day: 'A', items: [{ n: 'Жим', w: 30, r: 8, s: 3, done: true }], finished: true }],
    foods: [{ n: 'Овсянка', k: 88, p: 3, f: 1.7, c: 15 }],
    diary: {
      '2026-11-28': { b: [{ n: 'Овсянка', g: 100, k: 88, p: 3, f: 1.7, c: 15 }], l: [], d: [], s: [] },
    },
    bw: [{ d: '2026-11-28', kg: 75 }],
  };
}

describe('validateBackup', () => {
  it('принимает корректную копию', () => {
    expect(validateBackup(valid())).toBe(true);
  });

  it('отклоняет примитивы и массивы', () => {
    expect(validateBackup(null)).toBe(false);
    expect(validateBackup(undefined)).toBe(false);
    expect(validateBackup([])).toBe(false);
    expect(validateBackup('x')).toBe(false);
  });

  it('отклоняет копию без program / profile / settings', () => {
    const a = valid();
    delete a.program;
    expect(validateBackup(a)).toBe(false);
    const b = valid();
    delete b.profile;
    expect(validateBackup(b)).toBe(false);
    const c = valid();
    delete c.settings;
    expect(validateBackup(c)).toBe(false);
  });

  it('отклоняет запись с нечисловым весом', () => {
    const a = valid();
    a.log[0].items[0].w = '30';
    expect(validateBackup(a)).toBe(false);
  });

  it('отклоняет дневник с неверной датой', () => {
    const a = valid();
    a.diary = { '28.11.2026': { b: [], l: [], d: [], s: [] } };
    expect(validateBackup(a)).toBe(false);
  });

  it('отклоняет bw с нечисловым весом', () => {
    const a = valid();
    a.bw = [{ d: '2026-11-28', kg: '75' }];
    expect(validateBackup(a)).toBe(false);
  });

  it('отклоняет слишком большой журнал', () => {
    const a = valid();
    a.log = new Array(20001).fill(a.log[0]);
    expect(validateBackup(a)).toBe(false);
  });
});
