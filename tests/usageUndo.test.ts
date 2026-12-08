import { describe, it, expect } from 'vitest';
import { defaultDB } from '../src/data/db';
import { usageFromEntries } from '../src/domain/storage';
import { removeWorkoutItem, restoreWorkoutItem } from '../src/data/workout';
import type { LogEntry } from '../src/types';

const today = '2026-12-08';

function dbWithEntry(): ReturnType<typeof defaultDB> {
  const db = defaultDB();
  db.program.days = [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', w: 40, sets: 3, minR: 8, maxR: 12 }] }];
  db.log = [
    {
      d: today,
      day: 'A',
      finished: false,
      items: [{ n: 'Жим', k: 'P::0::A::Жим::1', w: 40, r: 10, s: 3, done: true }],
    },
  ];
  return db;
}

describe('usageFromEntries (DATA-8: реальный объём хранилища)', () => {
  it('считает базу, снимки и recovery, а не только одну запись', () => {
    const entries: Array<[string, string | null]> = [
      ['gymbook.v1', 'a'.repeat(100)],
      ['gymbook.snaps.v1', 'b'.repeat(200)],
      ['gymbook.recovery', 'c'.repeat(50)],
      ['gymbook.rest', '123'],
      ['other-app', 'x'.repeat(1000)],
    ];
    const report = usageFromEntries(entries);
    // (len(key)+len(value))*2 для трёх ключей gymbook.*
    expect(report.pieces).toHaveLength(4);
    expect(report.bytes).toBeGreaterThan(700);
    expect(report.bytes).toBeLessThan(1000);
    expect(report.nearLimit).toBe(false);
  });

  it('чьи-то ключи не учитываются, пустое хранилище даёт ноль', () => {
    expect(usageFromEntries([['other', 'x']]).bytes).toBe(0);
    expect(usageFromEntries([]).bytes).toBe(0);
    expect(usageFromEntries([]).nearLimit).toBe(false);
  });

  it('nearLimit срабатывает при 80% лимита', () => {
    const huge = 'x'.repeat(2 * 1024 * 1024);
    const report = usageFromEntries([['gymbook.v1', huge]]);
    expect(report.nearLimit).toBe(true);
    expect(report.ratio).toBeGreaterThanOrEqual(0.8);
  });
});

describe('restoreWorkoutItem (UNDO-1: точечный undo)', () => {
  it('возвращает только удалённый элемент и не откатывает другие правки', () => {
    const db = dbWithEntry();
    const removed = removeWorkoutItem(db, today, 'P::0::A::Жим::1', 'Жим', 'A');
    expect(removed.log[0].items).toHaveLength(0);

    // Посторонняя правка после удаления — не должна откатиться вместе с undo.
    const withNote = { ...removed, notes: { Жим: 'плечо' } };
    const restored = restoreWorkoutItem(withNote, today, db.log[0].items![0] as NonNullable<LogEntry['items']>[number]);
    expect(restored.log[0].items).toHaveLength(1);
    expect(restored.log[0].items![0].n).toBe('Жим');
    expect(restored.notes).toEqual({ Жим: 'плечо' });
  });

  it('повторное восстановление не дублирует элемент', () => {
    const db = dbWithEntry();
    const item = db.log[0].items![0] as NonNullable<LogEntry['items']>[number];
    const once = restoreWorkoutItem(db, today, item);
    const twice = restoreWorkoutItem(once, today, item);
    expect(twice.log[0].items).toHaveLength(1);
  });

  it('без записи за сегодня — no-op', () => {
    const db = dbWithEntry();
    const item = db.log[0].items![0] as NonNullable<LogEntry['items']>[number];
    expect(restoreWorkoutItem(db, '2026-12-09', item)).toBe(db);
  });
});
