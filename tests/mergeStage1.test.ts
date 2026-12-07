import { describe, it, expect } from 'vitest';
import { mergeDB, mergeLog } from '../src/data/backup';
import { defaultDB } from '../src/data/db';
import type { LogEntry } from '../src/types';

const entry = (items: LogEntry['items'], d = '2026-11-20'): LogEntry => ({ d, day: 'A', finished: true, items });

describe('Stage 1: mergeDB сохраняет notes/swaps', () => {
  it('сливает заметки: текущие приоритетнее, недостающие добавляются', () => {
    const cur = defaultDB();
    cur.notes = { Жим: 'моя заметка' };
    const imp = defaultDB();
    imp.notes = { Жим: 'старая', Тяга: 'импортированная' };
    const m = mergeDB(cur, imp);
    expect(m.notes).toEqual({ Жим: 'моя заметка', Тяга: 'импортированная' });
  });

  it('сливает замены упражнений', () => {
    const cur = defaultDB();
    cur.swaps = { a: 'Жим гантелей' };
    const imp = defaultDB();
    imp.swaps = { a: 'Другое', b: 'Тяга гантели' };
    const m = mergeDB(cur, imp);
    expect(m.swaps).toEqual({ a: 'Жим гантелей', b: 'Тяга гантели' });
  });

  it('не переносит чужие профиль/настройки', () => {
    const cur = defaultDB();
    cur.profile.age = 30;
    const imp = defaultDB();
    imp.profile.age = 50;
    expect(mergeDB(cur, imp).profile.age).toBe(30);
  });
});

describe('Stage 1: mergeLog выбирает более полную версию дня', () => {
  it('больше отмеченных упражнений — побеждает', () => {
    const a = [entry([{ n: 'Жим', w: 50, r: 8, s: 3, done: true, setsLog: [{ w: 50, r: 8 }] }])];
    const b = [
      entry([
        { n: 'Жим', w: 50, r: 8, s: 3, done: true, setsLog: [{ w: 50, r: 8 }] },
        { n: 'Тяга', w: 40, r: 10, s: 3, done: true, setsLog: [{ w: 40, r: 10 }] },
      ]),
    ];
    expect(mergeLog(a, b)).toHaveLength(1);
    expect(mergeLog(a, b)[0].items).toHaveLength(2);
  });

  it('при равном числе упражнений сравнивается объём подходов', () => {
    const a = [entry([{ n: 'Жим', w: 50, r: 8, s: 1, done: true, setsLog: [{ w: 50, r: 8 }] }])];
    const b = [
      entry([
        {
          n: 'Жим',
          w: 50,
          r: 8,
          s: 3,
          done: true,
          setsLog: [{ w: 50, r: 8 }, { w: 50, r: 8 }, { w: 50, r: 8 }],
        },
      ]),
    ];
    const merged = mergeLog(a, b);
    expect(merged[0].items[0].setsLog).toHaveLength(3);
  });

  it('одинаковые данные — остаётся текущая запись', () => {
    const a = [entry([{ n: 'Жим', w: 50, r: 8, s: 1, done: true }])];
    const b = [entry([{ n: 'Жим', w: 50, r: 8, s: 1, done: true }])];
    expect(mergeLog(a, b)[0]).toBe(a[0]);
  });
});
