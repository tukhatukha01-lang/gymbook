#!/usr/bin/env node
/**
 * Временный скрипт независимого ревью Stage 0 (GymBook 2.1).
 * Загружает реальные модули через Vite ssrLoadModule (без сборки) и проверяет
 * краевые случаи: recovery (DATA-1), десятичный ввод (DATA-2), границы (DATA-3),
 * принудительные снимки (DATA-7), миграции старых схем после смены loadDB.
 *
 * Запуск: node docs/qa/review-stage0-modules.mjs
 * Пишет только в stdout, ничего не меняет в src/.
 */
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');

const server = await createServer({
  configFile: false,
  root: ROOT,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
const load = (p) => server.ssrLoadModule(p);

const { defaultDB, parseStoredDB, normalizeDB, loadDB, saveDB } = await load('/src/data/db.ts');
const { validateBackup, SCHEMA_VERSION } = await load('/src/domain/backup.ts');
const { migrateDB, MIGRATIONS } = await load('/src/domain/migrations.ts');
const { pushSnapshot, autoSnapshot, listSnapshots } = await load('/src/data/snapshots.ts');
const { sanitizeDecimal, commitDecimal, displayDecimal } = await load('/src/ui/decimal.ts');
const { addSet, updateSet, itemSets, MAX_WEIGHT, MAX_REPS, MAX_GRAMS } = await load('/src/domain/sets.ts');
const { fromFood } = await load('/src/data/mutations.ts');
const { fmtWeight, parseNum } = await load('/src/format.ts');

// Простой in-memory localStorage для loadDB/saveDB/autoSnapshot.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
};

let pass = 0;
let fail = 0;
const results = [];
function check(name, fn) {
  try {
    const r = fn();
    if (r === true) {
      pass++;
      results.push({ name, ok: true });
    } else {
      fail++;
      results.push({ name, ok: false, detail: String(r) });
    }
  } catch (e) {
    fail++;
    results.push({ name, ok: false, detail: 'THROW ' + e.message });
  }
}
function eq(actual, expected) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  return a === b ? true : `expected ${b}, got ${a}`;
}
function label(code) {
  return code || '(none)';
}

// ---------- helpers ----------
const validDB = () => {
  const db = defaultDB();
  db.log = [{ d: '2026-11-20', day: 'A', finished: true, items: [{ n: 'Жим', w: 50, r: 8, s: 3, done: true }] }];
  return db;
};
const rawOf = (db) => JSON.stringify(db);

// ============================================================================
// 1. DATA-1: parseStoredDB / loadDB
// ============================================================================
console.log('\n=== DATA-1: parseStoredDB recovery ===');

check('valid DB → без recovery, данные на месте', () => {
  const r = parseStoredDB(rawOf(validDB()));
  return r.recovery === null && r.db.log.length === 1 ? true : eq(r.recovery, null);
});

check('пустое хранилище → default без recovery', () => {
  const r = parseStoredDB(null);
  return r.recovery === null && r.db.log.length === 0;
});

check('битый JSON → recovery.error, raw сохранён', () => {
  const raw = '{"profile": "broken"';
  const r = parseStoredDB(raw);
  return r.recovery && r.recovery.code === 'error' && r.recovery.raw === raw;
});

check('future schema → recovery.future, raw сохранён', () => {
  const raw = rawOf({ ...validDB(), schemaVersion: SCHEMA_VERSION + 5 });
  const r = parseStoredDB(raw);
  return r.recovery && r.recovery.code === 'future' && r.recovery.raw === raw;
});

check('структурно invalid → recovery.invalid', () => {
  const r = parseStoredDB(rawOf({ ...validDB(), program: { name: '', id: '', days: 'oops' } }));
  return r.recovery && r.recovery.code === 'invalid';
});

check('JSON-массив → recovery.invalid (не молчаливый default)', () => {
  const r = parseStoredDB('[1,2,3]');
  return r.recovery && r.recovery.code === 'invalid';
});

check('literal null → recovery.invalid, raw "null"', () => {
  const r = parseStoredDB('null');
  return r.recovery && r.recovery.code === 'invalid' && r.recovery.raw === 'null';
});

// Миграции старых схем: все версии 1..5 должны читаться без recovery.
for (const v of [1, 2, 3, 4, 5]) {
  check(`старая схема v${v} мигрирует до v${SCHEMA_VERSION} без recovery`, () => {
    const db = validDB();
    db.schemaVersion = v;
    const r = parseStoredDB(rawOf(db));
    return r.recovery === null && r.db.schemaVersion === SCHEMA_VERSION;
  });
}

check('v1 без полей новых версий: settings/onb/swaps/notes заполняются', () => {
  // Реалистичная «сырая» v1-база: нет schemaVersion, новых настроек и замечаний.
  const db = validDB();
  delete db.schemaVersion;
  delete db.notes;
  delete db.swaps;
  db.settings = { rest: 90, mode: 'auto', pct: 2 };
  const r = parseStoredDB(rawOf(db));
  return r.recovery === null && r.db.schemaVersion === SCHEMA_VERSION && r.db.settings.rest === 90 && r.db.settings.rir === 0;
});

// loadDB (новый контракт {db, recovery}) + saveDB.
check('loadDB возвращает {db, recovery}', () => {
  mem.clear();
  mem.set('gymbook.v1', rawOf(validDB()));
  const r = loadDB();
  return r && typeof r === 'object' && 'db' in r && 'recovery' in r && r.recovery === null && r.db.log.length === 1;
});

check('saveDB/loadDB round-trip', () => {
  mem.clear();
  saveDB(validDB());
  const r = loadDB();
  return r.recovery === null && r.db.log.length === 1;
});

// РЕГРЕССИЯ-КАНДИДАТ: данные, которые старый loadDB принимал, а новый считает invalid.
// Валидатор теперь проверяет диапазоны при КАЖДОЙ загрузке, а не только при импорте.
console.log('\n=== DATA-3 ∩ DATA-1: старые данные вне новых границ ===');
for (const [name, mutate] of [
  ['вес подхода 1200 кг (было допустимо) → recovery invalid', (db) => (db.log[0].items[0].w = 1200)],
  ['повторы 1500 (было допустимо) → recovery invalid', (db) => (db.log[0].items[0].r = 1500)],
  ['подходов 25 (было допустимо) → recovery invalid', (db) => (db.log[0].items[0].s = 25)],
  ['дневник 6000 г (было допустимо) → recovery invalid', (db) => (db.diary = { '2026-11-20': { b: [{ n: 'Банан', g: 6000, k: 96, p: 1.5, f: 0.2, c: 21 }] } })],
  ['вес тела 600 кг (было допустимо) → recovery invalid', (db) => (db.bw = [{ d: '2026-11-20', kg: 600 }])],
]) {
  check(name, () => {
    const db = validDB();
    mutate(db);
    const r = parseStoredDB(rawOf(db));
    return r.recovery && r.recovery.code === 'invalid';
  });
}

// ============================================================================
// 2. DATA-3: границы
// ============================================================================
console.log('\n=== DATA-3: границы в валидаторе и мутациях ===');

const itemDB = (patch) => {
  const db = validDB();
  Object.assign(db.log[0].items[0], patch);
  return db;
};

check('validate: w=1000 ок, w=1000.5 нет', () => validateBackup(itemDB({ w: 1000 })) === true && validateBackup(itemDB({ w: 1000.5 })) === false);
check('validate: r=999 ок, r=1000 нет', () => validateBackup(itemDB({ r: 999 })) === true && validateBackup(itemDB({ r: 1000 })) === false);
check('validate: s=20 ок, s=21 нет', () => validateBackup(itemDB({ s: 20 })) === true && validateBackup(itemDB({ s: 21 })) === false);
check('validate: setsLog вне границ отклоняется', () => validateBackup(itemDB({ setsLog: [{ w: 1001, r: 10 }] })) === false && validateBackup(itemDB({ setsLog: [{ w: 1000, r: 999 }] })) === true);
check('validate: diary g=5000 ок, g=5001 нет', () => {
  const a = validDB();
  a.diary = { '2026-11-20': { b: [{ n: 'X', g: 5000, k: 1, p: 1, f: 1, c: 1 }] } };
  const b = validDB();
  b.diary = { '2026-11-20': { b: [{ n: 'X', g: 5001, k: 1, p: 1, f: 1, c: 1 }] } };
  return validateBackup(a) === true && validateBackup(b) === false;
});
check('validate: bw kg=500 ок, 501 нет', () => {
  const a = validDB();
  a.bw = [{ d: '2026-11-20', kg: 500 }];
  const b = validDB();
  b.bw = [{ d: '2026-11-20', kg: 501 }];
  return validateBackup(a) === true && validateBackup(b) === false;
});
check('ГЭП: program.ex.w=99999 проходит валидацию импорта (не ограничен)', () => {
  const db = validDB();
  db.program = { name: 'P', id: 'p', days: [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', w: 99999, sets: 3, minR: 8, maxR: 10 }] }] };
  return validateBackup(db) === true;
});
check('ГЭП: program.ex.sets=99999 проходит валидацию импорта', () => {
  const db = validDB();
  db.program = { name: 'P', id: 'p', days: [{ n: 'A', ex: [{ n: 'Жим', eq: 'bar', w: 50, sets: 99999, minR: 8, maxR: 10 }] }] };
  return validateBackup(db) === true;
});
check('ГЭП: rir не проверяется валидатором (99 проходит)', () => {
  const db = validDB();
  db.log[0].items[0].rir = 99;
  return validateBackup(db) === true;
});
check('addSet: w=99999→1000, r=99999→999', () => {
  const it = addSet({ k: 'x', n: 'X', w: 0, r: 0, s: 0, setsLog: [] }, { w: 99999, r: 99999 });
  return eq(it.setsLog[0], { w: 1000, r: 999 });
});
check('updateSet: w=-10→0, r=5000→999', () => {
  const it = updateSet({ k: 'x', n: 'X', w: 50, r: 8, s: 1, setsLog: [{ w: 50, r: 8 }] }, 0, { w: -10, r: 5000 });
  return eq(it.setsLog[0], { w: 0, r: 999 });
});
check('fromFood: граммы NaN→100, 0→1, 6000→5000, 150.5 без искажений', () => {
  const per = { k: 96, p: 1.5, f: 0.2, c: 21 };
  return eq([fromFood('X', NaN, per).g, fromFood('X', 0, per).g, fromFood('X', 6000, per).g, fromFood('X', 150.5, per).g], [100, 1, 5000, 150.5]);
});

// ============================================================================
// 3. DATA-2: десятичный ввод (чистая логика)
// ============================================================================
console.log('\n=== DATA-2: sanitize/commit ===');
check('sanitize: "12,"→"12,", "12,5"→"12,5", "12.5"→"12,5"', () =>
  eq([sanitizeDecimal('12,'), sanitizeDecimal('12,5'), sanitizeDecimal('12.5')], ['12,', '12,5', '12,5']));
check('sanitize: ",5"→",5" (ведущий разделитель не съедается)', () => eq(sanitizeDecimal(',5'), ',5'));
check('sanitize: "12,,5"→"12,5"', () => eq(sanitizeDecimal('12,,5'), '12,5'));
check('sanitize: "12,5,6"→"12,56"', () => eq(sanitizeDecimal('12,5,6'), '12,56'));
check('sanitize: "-3"→"3", "abc"→""', () => eq([sanitizeDecimal('-3'), sanitizeDecimal('abc')], ['3', '']));
check('sanitize: вставка "12,5" одним событием → "12,5"', () => eq(sanitizeDecimal('12,5'), '12,5'));
check('sanitize integer: "12,5"→"125" (разделитель выкидывается)', () => eq(sanitizeDecimal('12,5', { integer: true }), '125'));
check('commit: ",5"→0.5, "12,5"→12.5', () => eq([commitDecimal(',5'), commitDecimal('12,5')], [0.5, 12.5]));
check('commit: пустое → fallback; "99999"→max', () => eq([commitDecimal('', { min: 0, fallback: 0 }), commitDecimal('99999', { max: 1000 })], [0, 1000]));
check('displayDecimal: 12.5→"12,5", 12.5 integer→"13"', () => eq([displayDecimal(12.5), displayDecimal(12.5, true)], ['12,5', '13']));
check('EN-локаль: displayDecimal всё равно даёт запятую (потенциальный дефект)', () => displayDecimal(12.5) === '12.5');
check('parseNum("12,5")=12.5, fmtWeight(12.5) ru="12,5"', () => eq([parseNum('12,5'), fmtWeight(12.5)], [12.5, '12,5']));

// ============================================================================
// 4. DATA-7: снимки force
// ============================================================================
console.log('\n=== DATA-7: pushSnapshot force ===');
const snapDB = validDB();
check('обычный pushSnapshot: второй снимок в тот же день не добавляется', () => {
  const a = pushSnapshot([], snapDB, '2026-12-07T10:00:00.000Z');
  const b = pushSnapshot(a, snapDB, '2026-12-07T12:00:00.000Z');
  return eq(b.length, 1);
});
check('force: снимок в тот же день добавляется', () => {
  const a = pushSnapshot([], snapDB, '2026-12-07T10:00:00.000Z');
  const b = pushSnapshot(a, snapDB, '2026-12-07T12:00:00.000Z', true);
  return eq([b.length, b[1].at], [2, '2026-12-07T12:00:00.000Z']);
});
check('force: лимит MAX_SNAPS=3 соблюдается', () => {
  let list = [];
  for (let i = 0; i < 5; i++) list = pushSnapshot(list, snapDB, `2026-12-0${i + 1}T10:00:00.000Z`, true);
  return eq([list.length, list[2].at], [3, '2026-12-05T10:00:00.000Z']);
});
check('autoSnapshot(force) пишет в localStorage (stub)', () => {
  mem.clear();
  autoSnapshot(snapDB, '2026-12-07T10:00:00.000Z');
  autoSnapshot(snapDB, '2026-12-07T11:00:00.000Z', true);
  return eq(listSnapshots().length, 2);
});
check('autoSnapshot без force в тот же день повторно не добавляет', () => {
  mem.clear();
  autoSnapshot(snapDB, '2026-12-07T10:00:00.000Z');
  autoSnapshot(snapDB, '2026-12-07T11:00:00.000Z');
  return eq(listSnapshots().length, 1);
});

// ============================================================================
// 5. Итоги
// ============================================================================
console.log('\n' + '='.repeat(78));
for (const r of results) console.log((r.ok ? '  ok  ' : '  FAIL ') + r.name + (r.ok ? '' : ' — ' + r.detail));
console.log('='.repeat(78));
console.log(`ИТОГО: ${pass}/${pass + fail} проверок пройдено, провалов: ${fail}`);

// JSON для отчёта
const fs = await import('node:fs');
fs.writeFileSync(
  path.join(HERE, 'review-stage0-modules-results.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), pass, fail, results }, null, 2),
);

await server.close();
process.exit(fail ? 1 : 0);
