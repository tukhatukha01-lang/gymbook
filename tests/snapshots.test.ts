import { describe, it, expect } from 'vitest';
import { pushSnapshot, latestSnapshot, snapshotsBytes, type Snapshot } from '../src/data/snapshots';
import { defaultDB } from '../src/data/db';

const db = defaultDB();
const snap = (at: string): Snapshot => ({ at, db });

describe('pushSnapshot (авто-снимки)', () => {
  it('добавляет снимок, если сегодняшнего нет', () => {
    const out = pushSnapshot([], db, '2026-12-07T10:00:00.000Z');
    expect(out).toHaveLength(1);
    expect(out[0].at).toBe('2026-12-07T10:00:00.000Z');
  });

  it('не добавляет второй снимок за тот же день', () => {
    const first = pushSnapshot([], db, '2026-12-07T10:00:00.000Z');
    const second = pushSnapshot(first, db, '2026-12-07T18:00:00.000Z');
    expect(second).toHaveLength(1);
    expect(second[0].at).toBe('2026-12-07T10:00:00.000Z');
  });

  it('новый день добавляет снимок', () => {
    const list = pushSnapshot([snap('2026-12-06T10:00:00.000Z')], db, '2026-12-07T10:00:00.000Z');
    expect(list).toHaveLength(2);
  });

  it('хранит только последние 3 снимка', () => {
    let list: Snapshot[] = [];
    for (const d of ['04', '05', '06', '07']) {
      list = pushSnapshot(list, db, `2026-12-${d}T10:00:00.000Z`);
    }
    expect(list).toHaveLength(3);
    expect(list[0].at.slice(0, 10)).toBe('2026-12-05');
  });
});

describe('latestSnapshot / размер', () => {
  it('возвращает последний снимок', () => {
    expect(latestSnapshot([])).toBeNull();
    const list = [snap('2026-12-05T10:00:00.000Z'), snap('2026-12-07T10:00:00.000Z')];
    expect(latestSnapshot(list)!.at).toBe('2026-12-07T10:00:00.000Z');
  });

  it('считает размер снимков', () => {
    expect(snapshotsBytes([])).toBe(2); // "[]"
    expect(snapshotsBytes([snap('2026-12-07T10:00:00.000Z')])).toBeGreaterThan(100);
  });
});
