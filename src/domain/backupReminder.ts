import type { DB } from '../types';

/** Use calendar dates so daylight saving changes never shorten a period. */
export function evaluateBackup(db: DB, today: string) {
  const completed = db.log.filter(h => h.finished);
  const baseline = [db.lastBackupAt, db.backupDismissedAt].filter((s): s is string => !!s).sort().pop();
  const allDates = [...db.log.map(h => h.d), ...Object.keys(db.diary), ...db.bw.map(b => b.d)];
  const from = baseline ?? allDates.sort()[0];
  const days = from ? (Date.parse(today) - Date.parse(from)) / 864e5 : 0;
  const workouts = completed.filter(h => !baseline || h.d > baseline).length;
  return { days, workouts, need: allDates.length > 0 && (days > 30 || workouts > 20) };
}
