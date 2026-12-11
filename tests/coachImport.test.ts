import { describe, it, expect } from 'vitest';
import { buildCoachSnapshot } from '../src/domain/coachSnapshot';
import { importCoachSnapshot, recomputeMismatches } from '../coach/src/importer';
import { MemoryCoachRepo } from '../coach/src/store';
import { defaultDB } from '../src/data/db';
import type { DB, LogEntry } from '../src/types';

const end = new Date(2026, 11, 9);
const now = new Date(2026, 11, 11, 12, 0, 0);

function session(d: string): LogEntry {
  return {
    d,
    day: 'Верх',
    finished: true,
    items: [
      { n: 'Жим штанги лёжа', w: 100, r: 5, s: 3, done: true },
      { n: 'Планка', w: 0, r: 30, s: 3, done: true },
    ],
  };
}

function makeDb(): DB {
  const db = defaultDB();
  db.log = [session('2026-12-01'), session('2026-12-08')];
  db.bw = [{ d: '2026-12-08', kg: 81.2 }];
  return db;
}

const resolve = (n: string): string | undefined => (n === 'Жим штанги лёжа' ? 'Грудь' : 'Кор');

function makeSnapshot() {
  return buildCoachSnapshot(makeDb(), { weeks: 2, end, resolveMuscle: resolve });
}

describe('recomputeMismatches', () => {
  it('на чистом снимке расхождений нет', () => {
    expect(recomputeMismatches(makeSnapshot())).toEqual([]);
  });

  it('ловит подмену тоннажа, подходов и e1RM', () => {
    const tampered = JSON.parse(JSON.stringify(makeSnapshot()));
    tampered.aggregates.tonnageByWeek[0].tonnage += 100;
    tampered.aggregates.hardSets += 1;
    tampered.aggregates.e1rmByExercise['Жим штанги лёжа'] += 5;
    const out = recomputeMismatches(tampered);
    expect(out).toContain('hardSets');
    expect(out.some((m) => m.startsWith('tonnage:'))).toBe(true);
    expect(out).toContain('e1rm:Жим штанги лёжа');
  });
});

describe('importCoachSnapshot', () => {
  it('импортирует снимок, создаёт клиента и сохраняет проверенный снимок', async () => {
    const repo = new MemoryCoachRepo();
    const res = await importCoachSnapshot(makeSnapshot(), repo, { label: 'Аня', now });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.createdClient).toBe(true);
    expect(res.verified).toBe(true);
    expect(res.mismatches).toEqual([]);
    expect(res.client.label).toBe('Аня');

    const clients = await repo.listClients();
    expect(clients).toHaveLength(1);
    const snaps = await repo.listSnapshots(res.client.id);
    expect(snaps).toHaveLength(1);
    expect(snaps[0].verified).toBe(true);
  });

  it('повторный импорт того же файла отклоняется как дубликат', async () => {
    const repo = new MemoryCoachRepo();
    const first = await importCoachSnapshot(makeSnapshot(), repo, { label: 'Аня', now });
    expect(first.ok).toBe(true);
    const second = await importCoachSnapshot(makeSnapshot(), repo, { label: 'Аня', now });
    expect(second).toEqual({ ok: false, error: 'already-imported', snapshotId: expect.any(String) });
  });

  it('несошедшиеся агрегаты по умолчанию — отказ, без записи', async () => {
    const repo = new MemoryCoachRepo();
    const tampered = JSON.parse(JSON.stringify(makeSnapshot()));
    tampered.aggregates.hardSets = 999;

    const res = await importCoachSnapshot(tampered, repo, { label: 'Аня', now });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error).toBe('aggregates-mismatch');
    expect(res.mismatches).toContain('hardSets');
    expect(await repo.listClients()).toHaveLength(0);
  });

  it('force сохраняет снимок как непроверенный', async () => {
    const repo = new MemoryCoachRepo();
    const tampered = JSON.parse(JSON.stringify(makeSnapshot()));
    tampered.aggregates.hardSets = 999;

    const res = await importCoachSnapshot(tampered, repo, { label: 'Аня', now, force: true });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.verified).toBe(false);
    expect(res.mismatches).toContain('hardSets');
    const snaps = await repo.listSnapshots(res.client.id);
    expect(snaps[0].verified).toBe(false);
  });

  it('пишет в существующего клиента и не создаёт дубль', async () => {
    const repo = new MemoryCoachRepo();
    const client = await repo.createClient('Аня', now.toISOString());
    const res = await importCoachSnapshot(makeSnapshot(), repo, { clientId: client.id, now });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.createdClient).toBe(false);
    expect(res.client.id).toBe(client.id);
    expect(await repo.listClients()).toHaveLength(1);
  });

  it('отклоняет битый JSON и неизвестного клиента', async () => {
    const repo = new MemoryCoachRepo();
    expect(await importCoachSnapshot({ format: 'nope' }, repo, { now })).toMatchObject({
      ok: false,
      error: 'invalid-snapshot',
    });
    expect(await importCoachSnapshot('{"format":"x"}', repo, { now })).toMatchObject({
      ok: false,
      error: 'invalid-snapshot',
    });
    expect(await importCoachSnapshot(makeSnapshot(), repo, { clientId: 'missing', now })).toEqual({
      ok: false,
      error: 'client-not-found',
    });
  });
});

describe('целостность снимка: что именно проверяется', () => {
  it('ловит завышенное число сессий', () => {
    const tampered = JSON.parse(JSON.stringify(makeSnapshot()));
    tampered.aggregates.sessions = 777;
    expect(recomputeMismatches(tampered)).toContain('sessions:count');
  });

  it('ловит неверную дату начала недели', () => {
    const tampered = JSON.parse(JSON.stringify(makeSnapshot()));
    tampered.aggregates.tonnageByWeek[0].from = '2020-01-06';
    expect(recomputeMismatches(tampered).some((m) => m.startsWith('tonnage:from:'))).toBe(true);
  });

  it('ловит сдвинутый period.from (скрытые сессии вне окна)', () => {
    const tampered = JSON.parse(JSON.stringify(makeSnapshot()));
    tampered.period.from = '2026-11-16';
    expect(recomputeMismatches(tampered)).toContain('period:from');
  });

  it('ловит несогласованные суммы по мышцам', () => {
    const tampered = JSON.parse(JSON.stringify(makeSnapshot()));
    tampered.aggregates.muscleVolumeByWeek[0].muscles[0].sets += 1;
    tampered.aggregates.muscleVolumeByWeek[0].muscles[0].tonnage += 100;
    const out = recomputeMismatches(tampered);
    expect(out.some((m) => m.startsWith('muscle:sets:'))).toBe(true);
    expect(out.some((m) => m.startsWith('muscle:tonnage:'))).toBe(true);
  });

  it('ловит недостающие недели в muscleVolumeByWeek', () => {
    const tampered = JSON.parse(JSON.stringify(makeSnapshot()));
    tampered.aggregates.muscleVolumeByWeek.pop();
    expect(recomputeMismatches(tampered)).toContain('muscle:length');
  });

  it('пустой лог импортируется как проверенный', async () => {
    const repo = new MemoryCoachRepo();
    const db = defaultDB();
    db.log = [];
    const snap = buildCoachSnapshot(db, { weeks: 2, end, resolveMuscle: resolve });
    const res = await importCoachSnapshot(snap, repo, { label: 'Пустой', now });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.verified).toBe(true);
  });
});

describe('надёжность импортёра', () => {
  it('не мутирует входной объект', async () => {
    const repo = new MemoryCoachRepo();
    const raw = makeSnapshot();
    const before = JSON.stringify(raw);
    await importCoachSnapshot(raw, repo, { label: 'Аня', now });
    expect(JSON.stringify(raw)).toBe(before);
  });

  it('повторный импорт не плодит снимки', async () => {
    const repo = new MemoryCoachRepo();
    const first = await importCoachSnapshot(makeSnapshot(), repo, { label: 'Аня', now });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    await importCoachSnapshot(makeSnapshot(), repo, { label: 'Аня', now });
    expect(await repo.listSnapshots(first.client.id)).toHaveLength(1);
  });

  it('разные периоды при одном exportedAt — разные снимки', async () => {
    const repo = new MemoryCoachRepo();
    const client = await repo.createClient('A', now.toISOString());
    const a = makeSnapshot();
    const b = buildCoachSnapshot(makeDb(), { weeks: 1, end, resolveMuscle: resolve });
    b.exportedAt = a.exportedAt;
    expect((await importCoachSnapshot(a, repo, { clientId: client.id, now })).ok).toBe(true);
    expect((await importCoachSnapshot(b, repo, { clientId: client.id, now })).ok).toBe(true);
    expect(await repo.listSnapshots(client.id)).toHaveLength(2);
  });

  it('дедупликация scoped: тот же файл можно завести второму клиенту по clientId', async () => {
    const repo = new MemoryCoachRepo();
    const a = await importCoachSnapshot(makeSnapshot(), repo, { label: 'A', now });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    const bClient = await repo.createClient('B', now.toISOString());
    const b = await importCoachSnapshot(makeSnapshot(), repo, { clientId: bClient.id, now });
    expect(b.ok).toBe(true);
  });

  it('при сбое записи снимка созданный клиент откатывается', async () => {
    const repo = new FailingRepo();
    const res = await importCoachSnapshot(makeSnapshot(), repo, { label: 'Аня', now });
    expect(res).toEqual({ ok: false, error: 'storage-failed' });
    expect(await repo.listClients()).toHaveLength(0);
  });

  it('репозиторий отдаёт копии, а не внутренние ссылки', async () => {
    const repo = new MemoryCoachRepo();
    const client = await repo.createClient('Аня', now.toISOString());
    client.label = 'ХАК';
    expect((await repo.listClients())[0].label).toBe('Аня');

    const imported = await importCoachSnapshot(makeSnapshot(), repo, { clientId: client.id, now });
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    const snaps = await repo.listSnapshots(client.id);
    snaps[0].verified = false;
    expect((await repo.listSnapshots(client.id))[0].verified).toBe(true);
  });
});

  it('сбой touchClient не отменяет уже сохранённый снимок', async () => {
    const repo = new TouchFailRepo();
    const res = await importCoachSnapshot(makeSnapshot(), repo, { label: 'Аня', now });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(await repo.listSnapshots(res.client.id)).toHaveLength(1);
  });

class FailingRepo extends MemoryCoachRepo {
  override async addSnapshot(): Promise<void> {
    throw new Error('disk-full');
  }
}

class TouchFailRepo extends MemoryCoachRepo {
  override async touchClient(): Promise<void> {
    throw new Error('no-touch');
  }
}
