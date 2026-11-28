import { describe, it, expect } from 'vitest';
import { externalToProgram, type ExternalProgram } from '../src/domain/programsExternal';

const ext: ExternalProgram = {
  id: 'test-prog',
  name: 'Test Program',
  desc: '',
  url: null,
  freq: 3,
  goal: 'strength',
  days: [
    {
      n: 'Workout A',
      ex: [{ n: 'Приседания со штангой', en: 'Squat', eq: 'bar', sets: 3, minR: 5, maxR: 5, w: 60 }],
    },
  ],
};

describe('externalToProgram', () => {
  it('конвертирует внешнюю программу в Program', () => {
    const p = externalToProgram(ext);
    expect(p.id).toBe('ext:test-prog');
    expect(p.name).toBe('Test Program');
    expect(p.days).toHaveLength(1);
    const ex = p.days[0].ex[0];
    expect(ex.n).toBe('Приседания со штангой');
    expect(ex.eq).toBe('bar');
    expect(ex.sets).toBe(3);
    expect(ex.w).toBe(60);
  });
});