// Хранилище Coach: контракт репозитория и in-memory реализация.
// IndexedDB-адаптер лежит в idb.ts (та же схема coach.v1); бизнес-логика не зависит
// от того, где лежат данные, поэтому импортёр работает с этим интерфейсом.
// Репозиторий отдаёт копии: мутация результата не должна менять хранилище.

import type { CoachSnapshotV1 } from '../../src/domain/coachSnapshot';

export interface CoachClient {
  id: string;
  label: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSnapshot {
  id: string;
  clientId: string;
  importedAt: string;
  period: { from: string; to: string };
  /** false — данные импортированы принудительно, агрегаты не сошлись при пересчёте. */
  verified: boolean;
  snapshot: CoachSnapshotV1;
}

export interface CoachRepo {
  listClients(): Promise<CoachClient[]>;
  getClient(id: string): Promise<CoachClient | null>;
  createClient(label: string, now: string): Promise<CoachClient>;
  deleteClient(id: string): Promise<void>;
  touchClient(id: string, at: string): Promise<void>;
  addSnapshot(snapshot: StoredSnapshot): Promise<void>;
  /**
   * Поиск уже импортированного снимка. `clientId` — если импорт идёт в известного
   * клиента; без него дедупликация глобальная (файл без identity клиента).
   */
  findSnapshot(
    exportedAt: string,
    period: { from: string; to: string },
    clientId?: string,
  ): Promise<StoredSnapshot | null>;
  listSnapshots(clientId: string): Promise<StoredSnapshot[]>;
}

export function newId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function cloneClient(c: CoachClient): CoachClient {
  return { ...c };
}

function cloneStored(s: StoredSnapshot): StoredSnapshot {
  return {
    ...s,
    period: { ...s.period },
    snapshot: JSON.parse(JSON.stringify(s.snapshot)) as CoachSnapshotV1,
  };
}

/** Простая реализация для тестов и офлайн-режима до появления IndexedDB. */
export class MemoryCoachRepo implements CoachRepo {
  private clients: CoachClient[] = [];
  private snapshots: StoredSnapshot[] = [];

  async listClients(): Promise<CoachClient[]> {
    return [...this.clients].map(cloneClient).sort((a, b) => a.label.localeCompare(b.label));
  }

  async getClient(id: string): Promise<CoachClient | null> {
    const c = this.clients.find((x) => x.id === id);
    return c ? cloneClient(c) : null;
  }

  async createClient(label: string, now: string): Promise<CoachClient> {
    const client: CoachClient = { id: newId(), label, createdAt: now, updatedAt: now };
    this.clients.push(client);
    return cloneClient(client);
  }

  async deleteClient(id: string): Promise<void> {
    this.clients = this.clients.filter((c) => c.id !== id);
    this.snapshots = this.snapshots.filter((s) => s.clientId !== id);
  }

  async touchClient(id: string, at: string): Promise<void> {
    const c = this.clients.find((x) => x.id === id);
    if (c) c.updatedAt = at;
  }

  async addSnapshot(snapshot: StoredSnapshot): Promise<void> {
    this.snapshots.push(cloneStored(snapshot));
  }

  async findSnapshot(
    exportedAt: string,
    period: { from: string; to: string },
    clientId?: string,
  ): Promise<StoredSnapshot | null> {
    const found =
      this.snapshots.find(
        (s) =>
          s.snapshot.exportedAt === exportedAt &&
          s.period.from === period.from &&
          s.period.to === period.to &&
          (clientId === undefined || s.clientId === clientId),
      ) ?? null;
    return found ? cloneStored(found) : null;
  }

  async listSnapshots(clientId: string): Promise<StoredSnapshot[]> {
    return this.snapshots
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
