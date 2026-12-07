import { describe, it, expect } from 'vitest';
import { dkey, isoDayKey } from '../src/domain/dates';

describe('даты (B-12)', () => {
  it('dkey даёт локальную YYYY-MM-DD', () => {
    expect(dkey(new Date(2026, 11, 8, 1, 30))).toBe('2026-12-08');
  });

  it('isoDayKey переводит UTC-строку снимка в локальную дату', () => {
    const local = new Date(2026, 11, 8, 1, 30); // 08.12 01:30 локально
    expect(isoDayKey(local.toISOString())).toBe('2026-12-08');
  });

  it('битая ISO-строка → пустая', () => {
    expect(isoDayKey('not-a-date')).toBe('');
  });
});
