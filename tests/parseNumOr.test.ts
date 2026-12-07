import { describe, it, expect } from 'vitest';
import { parseNumOr } from '../src/format';

describe('parseNumOr (A-3: пустое поле — дефолт, не минимум)', () => {
  it('пустая строка → fallback', () => {
    expect(parseNumOr('', 25)).toBe(25);
    expect(parseNumOr('   ', 75)).toBe(75);
    expect(parseNumOr(null, 175)).toBe(175);
  });

  it('числа и дроби парсятся как обычно', () => {
    expect(parseNumOr('80,5', 75)).toBe(80.5);
    expect(parseNumOr('0', 75)).toBe(0);
  });
});
