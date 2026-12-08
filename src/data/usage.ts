// DATA-8: реальный объём localStorage-записей приложения (база + снимки + recovery + таймер).

import { usageFromEntries, type UsageReport } from '../domain/storage';

export function usageReport(): UsageReport {
  const entries: Array<[string, string | null]> = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      entries.push([key, localStorage.getItem(key)]);
    }
  } catch {
    /* доступ к хранилищу закрыт — отдаём нулевой отчёт */
  }
  return usageFromEntries(entries);
}
