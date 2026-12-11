import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installFakeIndexedDb } from './helpers/fakeIdb';
import { IdbCoachRepo } from '../coach/src/idb';
import type { StoredSnapshot } from '../coach/src/store';
import type { CoachSnapshotV1 } from '../src/domain/coachSnapshot';

let restore: () => void;

beforeEach(() => {
  restore = installFakeIndexedDb();
});

afterEach(() => {
  restore();
});

function snapshot(exportedAt: string, from: string, to: string): CoachSnapshotV1 {
  return {
    format: 'gymbook-coach-client',
    version: 1,
    exportedAt,
    period: { from, to },
    client: {},
    aggregates: { tonnageByWeek: [], muscleVolumeByWeek: [], e1rmByExercise: {}, hardSets: 0, sessions: 0 },
    sessions: [],
    bodyWeight: [],
  };
}

function stored(id: string, clientId: string, exportedAt = '2026-12-11T12:00:00.000Z', importedAt = '2026-12-11T12:00:00.000Z'): StoredSnapshot {
  return {
    id,
    clientId,
    importedAt,
    period: { from: '2026-11-30', to: '2026-12-11' },
    verified: true,
    snapshot: snapshot(exportedAt, '2026-11-30', '2026-12-11'),
  };
}

describe('IdbCoachRepo', () => {
  it('создаёт, читает и перечисляет клиентов, отдавая копии', async () => {
    const repo = new IdbCoachRepo();
    const created = await repo.createClient('Аня', '2026-12-11T12:00:00.000Z');
    created.label = 'ХАК';

    const list = await repo.listClients();
    expect(list).toHaveLength(1);
    expect(list[0].label).toBe('Аня');
    expect((await repo.getClient(list[0].id))?.label).toBe('Аня');
    expect(await repo.getClient('missing')).toBeNull();
  });

  it('сохраняет снимки, находит дубликат и фильтрует по клиенту', async () => {
    const repo = new IdbCoachRepo();
    const a = await repo.createClient('A', '2026-12-11T12:00:00.000Z');
    const b = await repo.createClient('B', '2026-12-11T12:00:00.000Z');

    await repo.addSnapshot(stored('s1', a.id));
    await repo.addSnapshot(stored('s2', b.id));

    expect(await repo.listSnapshots(a.id)).toHaveLength(1);
    expect((await repo.listSnapshots(b.id))[0].id).toBe('s2');

    const found = await repo.findSnapshot('2026-12-11T12:00:00.000Z', { from: '2026-11-30', to: '2026-12-11' }, a.id);
    expect(found?.id).toBe('s1');
    expect(
      await repo.findSnapshot('2026-12-11T12:00:00.000Z', { from: '2026-11-30', to: '2026-12-11' }, b.id),
    ).toMatchObject({ id: 's2' });
    expect(
      await repo.findSnapshot('2026-12-11T12:00:00.000Z', { from: '2026-11-30', to: '2026-12-11' }),
    ).not.toBeNull();
  });

  it('touchClient обновляет updatedAt, deleteClient удаляет и снимки', async () => {
    const repo = new IdbCoachRepo();
    const client = await repo.createClient('Аня', '2026-12-11T12:00:00.000Z');
    await repo.addSnapshot(stored('s1', client.id));

    await repo.touchClient(client.id, '2026-12-12T09:00:00.000Z');
    expect((await repo.getClient(client.id))?.updatedAt).toBe('2026-12-12T09:00:00.000Z');

    await repo.deleteClient(client.id);
    expect(await repo.listClients()).toEqual([]);
    expect(await repo.listSnapshots(client.id)).toEqual([]);
  });

  it('данные переживают пересоздание репозитория (та же база)', async () => {
    const repo1 = new IdbCoachRepo();
    const client = await repo1.createClient('Аня', '2026-12-11T12:00:00.000Z');
    await repo1.addSnapshot(stored('s1', client.id));

    const repo2 = new IdbCoachRepo();
    expect(await repo2.listClients()).toHaveLength(1);
    expect(await repo2.listSnapshots(client.id)).toHaveLength(1);
  });

  it('мутация возвращённого снимка не меняет хранилище', async () => {
    const repo = new IdbCoachRepo();
    const client = await repo.createClient('Аня', '2026-12-11T12:00:00.000Z');
    await repo.addSnapshot(stored('s1', client.id));

    const list = await repo.listSnapshots(client.id);
    list[0].verified = false;
    list[0].snapshot.period.from = '1999-01-01';
    const again = await repo.listSnapshots(client.id);
    expect(again[0].verified).toBe(true);
    expect(again[0].snapshot.period.from).toBe('2026-11-30');
  });

  it('при одинаковом периоде порядок детерминирован по importedAt', async () => {
    const repo = new IdbCoachRepo();
    const client = await repo.createClient('Аня', '2026-12-11T12:00:00.000Z');
    await repo.addSnapshot(stored('old', client.id, '2026-12-11T09:00:00.000Z', '2026-12-11T09:00:00.000Z'));
    await repo.addSnapshot(stored('new', client.id, '2026-12-11T10:00:00.000Z', '2026-12-11T10:00:00.000Z'));
    expect((await repo.listSnapshots(client.id)).map((s) => s.id)).toEqual(['new', 'old']);
  });
});
