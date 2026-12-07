// Валидатор резервной копии. Перенос validateBackup() из public/index.html
// 1:1, оформлен как чистая функция без DOM/глобального состояния.

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Версия схемы данных (для бэкапа/миграций). */
export const SCHEMA_VERSION = 6;

/** Машиночитаемые причины отказа импорта — текст берётся из i18n по ключу `backup.err.<code>`. */
export type BackupError = 'notJson' | 'notGymbook' | 'badSchema' | 'newerSchema';

const isObj = (v: unknown): v is Record<string, any> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

const isNum = (v: unknown): boolean => v == null || (typeof v === 'number' && Number.isFinite(v));
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length <= 200;

/** Структурная проверка файла резервной копии GymBook. */
export function validateBackup(d: unknown): boolean {
  if (!isObj(d) || !isObj(d.profile) || !isObj(d.settings) || !isObj(d.program)) return false;
  if (!Array.isArray(d.program.days) || d.program.days.length > 40) return false;
  if (!Array.isArray(d.log) || d.log.length > 20000 || !Array.isArray(d.foods) || d.foods.length > 10000) return false;
  if (!isObj(d.diary) || !Array.isArray(d.bw) || d.bw.length > 10000) return false;

  if (
    !d.program.days.every(
      (day: any) =>
        isObj(day) &&
        isStr(day.n) &&
        Array.isArray(day.ex) &&
        day.ex.length <= 200 &&
        day.ex.every((e: any) => isObj(e) && isStr(e.n) && isNum(e.w) && isNum(e.sets) && isNum(e.minR) && isNum(e.maxR)),
    )
  ) {
    return false;
  }

  if (
    !d.log.every(
      (h: any) =>
        isObj(h) &&
        isStr(h.d) &&
        Array.isArray(h.items) &&
        h.items.length <= 500 &&
        h.items.every(
          (i: any) =>
            isObj(i) &&
            isStr(i.n) &&
            isNum(i.w) &&
            isNum(i.r) &&
            isNum(i.s) &&
            (i.done == null || typeof i.done === 'boolean') &&
            (i.setsLog == null ||
              (Array.isArray(i.setsLog) &&
                i.setsLog.length <= 30 &&
                i.setsLog.every((s: any) => isObj(s) && isNum(s.w) && isNum(s.r)))),
        ),
    )
  ) {
    return false;
  }

  if (!d.foods.every((f: any) => isObj(f) && isStr(f.n) && isNum(f.k) && isNum(f.p) && isNum(f.f) && isNum(f.c))) {
    return false;
  }

  if (
    !Object.entries(d.diary).every(
      ([date, day]: [string, any]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        isObj(day) &&
        ['b', 'l', 'd', 's'].every(
          (m) =>
            day[m] == null ||
            (Array.isArray(day[m]) &&
              day[m].length <= 500 &&
              day[m].every((f: any) => isObj(f) && isStr(f.n) && isNum(f.g) && isNum(f.k) && isNum(f.p) && isNum(f.f) && isNum(f.c))),
        ),
    )
  ) {
    return false;
  }

  if (!d.bw.every((x: any) => isObj(x) && isStr(x.d) && isNum(x.kg))) return false;
  if (d.profile.age != null && !isNum(d.profile.age)) return false;
  if (d.profile.w != null && !isNum(d.profile.w)) return false;
  if (d.profile.h != null && !isNum(d.profile.h)) return false;

  return true;
}
