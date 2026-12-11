// IndexedDB-адаптер Coach (схема coach.v1).
// Данные тренера локальные: клиенты и импортированные снимки. Пользовательские
// тренировки consumer-приложения сюда не попадают — только то, что тренер импортировал.
// Контракт — CoachRepo, чтобы импортёр и тесты не зависели от хранилища.

import type { CoachClient, CoachRepo, StoredSnapshot } from './store';
import { newId } from './store';

export const COACH_DB_NAME = 'gymbook-coach';
export const COACH_SCHEMA_VERSION = 1;

function cloneClient(c: CoachClient): CoachClient {
  return { ...c };
}

function cloneStored(s: StoredSnapshot): StoredSnapshot {
  return { ...s, period: { ...s.period }, snapshot: JSON.parse(JSON.stringify(s.snapshot)) };
}

function req<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('idb request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('idb transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('idb transaction aborted'));
  });
}

/** Открывает базу и создаёт схему coach.v1 при первом запуске. */
export function openCoachDb(factory: IDBFactory = indexedDB): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(COACH_DB_NAME, COACH_SCHEMA_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('clients')) {
        db.createObjectStore('clients', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('snapshots')) {
        db.createObjectStore('snapshots', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('idb open failed'));
  });
}

/** Репозиторий поверх IndexedDB. Все методы отдают копии, как и MemoryCoachRepo. */
export class IdbCoachRepo implements CoachRepo {
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  private db(): Promise<IDBDatabase> {
    if (!this.dbPromise) this.dbPromise = openCoachDb(this.factory);
    return this.dbPromise;
  }

  async listClients(): Promise<CoachClient[]> {
    const db = await this.db();
    const tx = db.transaction('clients', 'readonly');
    const all = await req(tx.objectStore('clients').getAll() as IDBRequest<CoachClient[]>);
    return all.map(cloneClient).sort((a, b) => a.label.localeCompare(b.label));
  }

  async getClient(id: string): Promise<CoachClient | null> {
    const db = await this.db();
    const tx = db.transaction('clients', 'readonly');
    const found = await req(tx.objectStore('clients').get(id) as IDBRequest<CoachClient | undefined>);
    return found ? cloneClient(found) : null;
  }

  async createClient(label: string, now: string): Promise<CoachClient> {
    const db = await this.db();
    const client: CoachClient = {
      id: newId(),
      label,
      createdAt: now,
      updatedAt: now,
    };
    const tx = db.transaction('clients', 'readwrite');
    tx.objectStore('clients').put(client);
    await txDone(tx);
    return cloneClient(client);
  }

  async deleteClient(id: string): Promise<void> {
    const db = await this.db();
    // Две транзакции: прочитать снимки клиента, затем удалить их и клиента.
    // Ожидание запроса внутри одной readwrite-транзакции может её преждевременно закрыть.
    const readTx = db.transaction('snapshots', 'readonly');
    const all = await req(readTx.objectStore('snapshots').getAll() as IDBRequest<StoredSnapshot[]>);
    const ids = all.filter((s) => s.clientId === id).map((s) => s.id);

    const tx = db.transaction(['clients', 'snapshots'], 'readwrite');
    tx.objectStore('clients').delete(id);
    for (const snapshotId of ids) tx.objectStore('snapshots').delete(snapshotId);
    await txDone(tx);
  }

  async touchClient(id: string, at: string): Promise<void> {
    const db = await this.db();
    const readTx = db.transaction('clients', 'readonly');
    const found = await req(readTx.objectStore('clients').get(id) as IDBRequest<CoachClient | undefined>);
    if (!found) return;
    const tx = db.transaction('clients', 'readwrite');
    tx.objectStore('clients').put({ ...found, updatedAt: at });
    await txDone(tx);
  }

  async addSnapshot(snapshot: StoredSnapshot): Promise<void> {
    const db = await this.db();
    const tx = db.transaction('snapshots', 'readwrite');
    tx.objectStore('snapshots').put(cloneStored(snapshot));
    await txDone(tx);
  }

  async findSnapshot(
    exportedAt: string,
    period: { from: string; to: string },
    clientId?: string,
  ): Promise<StoredSnapshot | null> {
    const db = await this.db();
    const tx = db.transaction('snapshots', 'readonly');
    const all = await req(tx.objectStore('snapshots').getAll() as IDBRequest<StoredSnapshot[]>);
    const found =
      all.find(
        (s) =>
          s.snapshot.exportedAt === exportedAt &&
          s.period.from === period.from &&
          s.period.to === period.to &&
          (clientId === undefined || s.clientId === clientId),
      ) ?? null;
    return found ? cloneStored(found) : null;
  }

  async listSnapshots(clientId: string): Promise<StoredSnapshot[]> {
    const db = await this.db();
    const tx = db.transaction('snapshots', 'readonly');
    const all = await req(tx.objectStore('snapshots').getAll() as IDBRequest<StoredSnapshot[]>);
    return all
      .filter((s) => s.clientId === clientId)
      .map(cloneStored)
      .sort(
        (a, b) =>
          b.snapshot.period.to.localeCompare(a.snapshot.period.to) ||
          b.importedAt.localeCompare(a.importedAt) ||
          b.snapshot.exportedAt.localeCompare(a.snapshot.exportedAt),
      );
  }
}
