// Минимальный in-memory IndexedDB для юнит-тестов адаптера Coach.
// Поддерживает только то, что использует coach/src/idb.ts: open/upgrade,
// objectStoreNames.contains/createObjectStore, transaction, get/put/getAll/delete.
// Не является полной реализацией IndexedDB; для e2e используется настоящий браузер.

type Handler = ((ev?: unknown) => void) | null;

class FakeRequest<T> {
  onsuccess: Handler = null;
  onerror: Handler = null;
  onupgradeneeded: Handler = null;
  result!: T;
  error: Error | null = null;
}

class FakeStore {
  data = new Map<string, unknown>();

  constructor(
    private readonly db: FakeDB,
    readonly name: string,
  ) {}

  put(value: { id: string }): FakeRequest<void> {
    this.data.set(value.id, structuredClone(value));
    const r = new FakeRequest<void>();
    queueMicrotask(() => r.onsuccess?.());
    this.db.scheduleComplete();
    return r;
  }

  get(key: string): FakeRequest<unknown> {
    const r = new FakeRequest<unknown>();
    queueMicrotask(() => {
      r.result = this.data.has(key) ? structuredClone(this.data.get(key)) : undefined;
      r.onsuccess?.();
    });
    this.db.scheduleComplete();
    return r;
  }

  getAll(): FakeRequest<unknown[]> {
    const r = new FakeRequest<unknown[]>();
    queueMicrotask(() => {
      r.result = [...this.data.values()].map((v) => structuredClone(v));
      r.onsuccess?.();
    });
    this.db.scheduleComplete();
    return r;
  }

  delete(key: string): FakeRequest<void> {
    this.data.delete(key);
    const r = new FakeRequest<void>();
    queueMicrotask(() => r.onsuccess?.());
    this.db.scheduleComplete();
    return r;
  }
}

class FakeTransaction {
  oncomplete: Handler = null;
  onerror: Handler = null;
  onabort: Handler = null;

  constructor(private readonly db: FakeDB) {
    // Завершение — после обработчиков запросов (микрозадач), но в том же тике.
    setTimeout(() => this.oncomplete?.(), 0);
  }

  objectStore(name: string): FakeStore {
    const store = this.db.stores.get(name);
    if (!store) throw new Error('no object store: ' + name);
    return store;
  }
}

class FakeDB {
  stores = new Map<string, FakeStore>();
  objectStoreNames = { contains: (name: string) => this.stores.has(name) };

  createObjectStore(name: string): FakeStore {
    const store = new FakeStore(this, name);
    this.stores.set(name, store);
    return store;
  }

  transaction(): FakeTransaction {
    return new FakeTransaction(this);
  }

  scheduleComplete(): void {
    /* завершение транзакции уже запланировано в конструкторе */
  }
}

class FakeFactory {
  private dbs = new Map<string, FakeDB>();

  open(name: string): FakeRequest<FakeDB> {
    const r = new FakeRequest<FakeDB>();
    setTimeout(() => {
      let db = this.dbs.get(name);
      const isNew = !db;
      if (!db) {
        db = new FakeDB();
        this.dbs.set(name, db);
      }
      r.result = db;
      if (isNew) r.onupgradeneeded?.();
      r.onsuccess?.();
    }, 0);
    return r;
  }
}

/** Устанавливает фейковый IndexedDB в globalThis; возвращает функцию восстановления. */
export function installFakeIndexedDb(): () => void {
  const previous = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  const factory = new FakeFactory();
  (globalThis as { indexedDB?: IDBFactory }).indexedDB = factory as unknown as IDBFactory;
  return () => {
    (globalThis as { indexedDB?: IDBFactory }).indexedDB = previous;
  };
}
