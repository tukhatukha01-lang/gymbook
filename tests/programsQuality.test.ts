import { describe, it, expect } from 'vitest';
import { PROGRAMS, LIB, PROGRAM_FILTERS, CATEGORY_LABELS } from '../src/data/programs';

const LIB_NAMES = new Set(LIB.map((x) => x.n));
const FILTER_IDS = new Set(PROGRAM_FILTERS.map(([id]) => id).concat(Object.keys(CATEGORY_LABELS)));

describe('каталог программ', () => {
  it('у программ уникальные id', () => {
    const ids = PROGRAMS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('все упражнения программ есть в библиотеке', () => {
    for (const p of PROGRAMS) {
      for (const d of p.days) {
        for (const [name] of d.ex) {
          expect(LIB_NAMES.has(name), `${p.name} / ${d.n}: ${name}`).toBe(true);
        }
      }
    }
  });

  it('структура программ реалистична', () => {
    const bad: string[] = [];
    for (const p of PROGRAMS) {
      // daysN — число тренировок в неделю; шаблон может быть A/B (2 дня в шаблоне, 3 в неделю).
      if (p.days.length < 2 || p.days.length > 7) bad.push(`${p.id}: дней ${p.days.length}`);
      if (p.daysN < 2 || p.daysN > 7) bad.push(`${p.id}: daysN=${p.daysN}`);
      for (const d of p.days) {
        if (d.ex.length < 3 || d.ex.length > 8) bad.push(`${p.id}/${d.n}: упражнений ${d.ex.length}`);
        for (const [, sets, minR, maxR] of d.ex) {
          if (sets < 1 || sets > 6) bad.push(`${p.id}: подходов ${sets}`);
          // maxR > 30 — упражнения на время/секунды (планка, кардио), это допустимо до 90.
          if (minR < 3 || minR > maxR || maxR > 90) bad.push(`${p.id}: повторы ${minR}-${maxR}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('категории программ известны фильтрам', () => {
    for (const p of PROGRAMS) {
      for (const c of p.cat) {
        expect(FILTER_IDS.has(c), `${p.name}: ${c}`).toBe(true);
      }
    }
  });

  it('названия и описания заполнены', () => {
    for (const p of PROGRAMS) {
      expect(p.name.trim().length).toBeGreaterThan(2);
      expect(p.desc.trim().length).toBeGreaterThan(10);
      expect(p.why.trim().length).toBeGreaterThan(10);
    }
  });
});
