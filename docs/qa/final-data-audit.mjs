#!/usr/bin/env node
/**
 * Независимый аудит данных GymBook (QA, вне src/).
 * Загружает реальные модули через Vite ssrLoadModule (без сборки приложения),
 * проверяет базы продуктов/программ/рационов и печатает отчёт + JSON для bug-report.
 *
 * Запуск: node docs/qa/audit-data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const out = { generatedAt: new Date().toISOString() };
const line = (s = '') => console.log(s);
const pct = (a, b) => (b > 0 ? (Math.abs(a - b) / b) * 100 : 0);
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

const server = await createServer({
  configFile: false,
  root: ROOT,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
const load = (p) => server.ssrLoadModule(p);

const { CURATED_FOODS } = await load('/src/data/foods.ts');
const foodsJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/foods-rf.json'), 'utf8'));
const { PROGRAMS, LIB, PROGRAM_FILTERS, CATEGORY_LABELS } = await load('/src/data/programs.ts');
const programsJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/programs-ru.json'), 'utf8'));
const { MEAL_PLANS } = await load('/src/data/mealPlans.ts');
const { planTotals, planDeviation } = await load('/src/domain/mealPlans.ts');
const { recommendProgramId } = await load('/src/domain/programs.ts');

const FOOD_CATS = new Set([
  'Мясо/рыба', 'Молочное/йца'.replace('йца', 'яйца'), 'Крупы/гарниры', 'Овощи/фрукты', 'Хлеб/выпечка',
  'Масло/орехи/сладкое', 'Напитки/фастфуд', 'Блюда', 'Соусы',
]);
const isAlcohol = (n) => /пиво|вино|водка|коньяк|виски|алкоголь/i.test(n);

// ================= ПРОДУКТЫ =================
line('='.repeat(78));
line('ПРОДУКТЫ: foods-rf.json + кураторские (foods.ts)');
line('='.repeat(78));

const foodIssues = [];
const namesExact = new Map();
const namesNorm = new Map();
for (const f of CURATED_FOODS) {
  if (!f.n || !String(f.n).trim()) foodIssues.push({ kind: 'empty-name', food: f });
  namesExact.set(f.n, (namesExact.get(f.n) || 0) + 1);
  namesNorm.set(f.n.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' '), (namesNorm.get(f.n.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ')) || 0) + 1);
  for (const key of ['k', 'p', 'f', 'c']) {
    const v = f[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) foodIssues.push({ kind: 'bad-number', food: f.n, field: key, value: v });
    else if (v < 0) foodIssues.push({ kind: 'negative', food: f.n, field: key, value: v });
    else if (v > 900) foodIssues.push({ kind: 'too-large', food: f.n, field: key, value: v });
  }
  if (!f.cat || !FOOD_CATS.has(f.cat)) foodIssues.push({ kind: 'bad-cat', food: f.n, cat: f.cat });
  if (f.p > 100 || f.f > 100 || f.c > 100) foodIssues.push({ kind: 'macro>100g', food: f.n, p: f.p, f: f.f, c: f.c });
}
const dupExact = [...namesExact.entries()].filter(([, c]) => c > 1).map(([n, c]) => ({ n, c }));
const dupNorm = [...namesNorm.entries()].filter(([, c]) => c > 1).map(([n, c]) => ({ n, c }));

const kcalChecks = CURATED_FOODS
  .filter((f) => !isAlcohol(f.n) && f.k >= 15)
  .map((f) => {
    const calc = 4 * f.p + 9 * f.f + 4 * f.c;
    const diff = calc - f.k;
    const tol = Math.max(30, f.k * 0.2);
    return { food: f.n, kcal: f.k, calc: round(calc, 1), diff: round(diff, 1), absDiff: round(Math.abs(diff), 1), pct: round(pct(calc, f.k), 1), tol: round(tol, 1), overTol: Math.abs(diff) > tol };
  })
  .sort((a, b) => b.pct - a.pct);
const overTol = kcalChecks.filter((x) => x.overTol);
const byAbs = [...kcalChecks].sort((a, b) => b.absDiff - a.absDiff);

out.foods = {
  total: CURATED_FOODS.length,
  curatedFromTs: CURATED_FOODS.length - foodsJson.length,
  rfJson: foodsJson.length,
  categories: [...new Set(CURATED_FOODS.map((f) => f.cat))].sort(),
  categoryCounts: Object.fromEntries([...new Set(CURATED_FOODS.map((f) => f.cat))].map((c) => [c, CURATED_FOODS.filter((f) => f.cat === c).length])),
  dupExact, dupNorm, issues: foodIssues, overTolerance: overTol, top10WorstKcal: kcalChecks.slice(0, 10), top10ByAbs: byAbs.slice(0, 10),
  skippedAlcoholOrLowKcal: CURATED_FOODS.filter((f) => isAlcohol(f.n) || f.k < 15).map((f) => f.n),
};
line(`всего продуктов: ${out.foods.total} (в foods-rf.json ${out.foods.rfJson}, в foods.ts ${out.foods.curatedFromTs})`);
line(`категорий: ${out.foods.categories.length}; неизвестных категорий: ${foodIssues.filter((i) => i.kind === 'bad-cat').length}`);
line(`распределение: ${Object.entries(out.foods.categoryCounts).map(([k, v]) => k + '=' + v).join(', ')}`);
line(`дублей точных: ${dupExact.length}, после нормализации (регистр/ё/пробелы): ${dupNorm.length}`);
line(`аномалий чисел/категорий: ${foodIssues.length}`);
line(`исключено из проверки ккал (алкоголь или <15 ккал): ${out.foods.skippedAlcoholOrLowKcal.length}`);
line(`расхождений ккал > допуска max(30, 20%): ${overTol.length}`);
line('\nТОП-10 худших по относительному отклонению 4Б+9Ж+4У от ккал:');
for (const x of kcalChecks.slice(0, 10)) {
  line(`  ${String(x.pct).padStart(6)}%  ${x.food} — ккал ${x.kcal}, по БЖУ ${x.calc} (Δ ${x.diff}); допуск ${x.tol}${x.overTol ? '  ← ВНЕ ДОПУСКА' : ''}`);
}
line('\nТОП-10 по абсолютному отклонению (ккал):');
for (const x of byAbs.slice(0, 10)) line(`  ${String(x.absDiff).padStart(7)} ккал  ${x.food} — ${x.kcal} vs ${x.calc} (${x.pct}%)`);

// ================= ПРОГРАММЫ =================
line('\n' + '='.repeat(78));
line('ПРОГРАММЫ: programs-ru.json + кураторские (programs.ts)');
line('='.repeat(78));

const LIB_NAMES = new Set(LIB.map((x) => x.n));
const FILTER_IDS = new Set([...PROGRAM_FILTERS.map(([id]) => id), ...Object.keys(CATEGORY_LABELS)]);
const progIssues = [];
const seenIds = new Map();
for (const p of PROGRAMS) seenIds.set(p.id, (seenIds.get(p.id) || 0) + 1);
for (const p of PROGRAMS) {
  if (!p.id) progIssues.push({ kind: 'no-id', program: p.name });
  if (!p.name || p.name.trim().length < 3) progIssues.push({ kind: 'bad-name', id: p.id });
  if (!p.desc || p.desc.trim().length < 10) progIssues.push({ kind: 'bad-desc', id: p.id });
  if (!p.why || p.why.trim().length < 10) progIssues.push({ kind: 'bad-why', id: p.id });
  if (!Array.isArray(p.cat) || !p.cat.length) progIssues.push({ kind: 'no-cat', id: p.id });
  else for (const c of p.cat) if (!FILTER_IDS.has(c)) progIssues.push({ kind: 'bad-cat', id: p.id, cat: c });
  if (p.days.length < 2 || p.days.length > 7) progIssues.push({ kind: 'days-count', id: p.id, days: p.days.length });
  if (!(p.daysN >= 2 && p.daysN <= 7)) progIssues.push({ kind: 'daysN', id: p.id, daysN: p.daysN });
  for (const d of p.days) {
    if (!d.n || !d.n.trim()) progIssues.push({ kind: 'empty-day', id: p.id });
    if (!Array.isArray(d.ex) || !d.ex.length) progIssues.push({ kind: 'empty-day-ex', id: p.id, day: d.n });
    const seen = new Set();
    for (const tuple of d.ex || []) {
      if (!Array.isArray(tuple) || tuple.length !== 4) { progIssues.push({ kind: 'bad-ex-tuple', id: p.id, day: d.n, tuple }); continue; }
      const [n, sets, minR, maxR] = tuple;
      if (!LIB_NAMES.has(n)) progIssues.push({ kind: 'exercise-not-in-lib', id: p.id, day: d.n, exercise: n });
      if (!(sets >= 1 && sets <= 6)) progIssues.push({ kind: 'sets', id: p.id, exercise: n, sets });
      if (!(minR >= 1) || !(maxR >= minR) || maxR > 90) progIssues.push({ kind: 'reps', id: p.id, exercise: n, minR, maxR });
      if (seen.has(n)) progIssues.push({ kind: 'dup-ex-in-day', id: p.id, day: d.n, exercise: n });
      seen.add(n);
    }
  }
}
const refIds = new Set();
for (const goal of ['loss', 'gain', 'maintain', 'strength', 'sport']) {
  for (const lvl of ['nov', 'mid', 'exp']) {
    for (const days of [2, 3, 4, 5, 6]) {
      for (const place of ['gym', 'home']) {
        for (const sport of ['cf', 'pl', 'bb', 'run', 'fight']) {
          const id = recommendProgramId({ goal, sport, lvl, days, place });
          if (id) refIds.add(id);
        }
      }
    }
  }
}
const missingRef = [...refIds].filter((id) => !progIssues.length && !PROGRAMS.some((p) => p.id === id));
const missingRefAlways = [...refIds].filter((id) => !PROGRAMS.some((p) => p.id === id));

out.programs = {
  total: PROGRAMS.length,
  curated: PROGRAMS.length - programsJson.length,
  rf: programsJson.length,
  duplicateIds: [...seenIds.entries()].filter(([, c]) => c > 1),
  issues: progIssues,
  levels: [...new Set(PROGRAMS.map((p) => p.lv))].sort(),
  daysNvsDays: PROGRAMS.map((p) => ({ id: p.id, daysN: p.daysN, days: p.days.length })).filter((x) => x.daysN !== x.days),
  referencedByQuiz: [...refIds].sort(),
  missingReferenced: missingRefAlways,
  librarySize: LIB.length,
  usedExercises: new Set(PROGRAMS.flatMap((p) => p.days.flatMap((d) => d.ex.map((e) => e[0])))).size,
};
line(`программ: ${out.programs.total} (кураторских ${out.programs.curated}, РФ ${out.programs.rf}); упражнений в LIB: ${LIB.length}, используется: ${out.programs.usedExercises}`);
line(`дубли id: ${out.programs.duplicateIds.length ? JSON.stringify(out.programs.duplicateIds) : 'нет'}`);
line(`нарушений структуры/библиотеки: ${progIssues.length}`);
for (const i of progIssues.slice(0, 30)) line('  ' + JSON.stringify(i));
line(`уровни (lv, выводятся как есть без перевода): ${out.programs.levels.join(' | ')}`);
line(`daysN ≠ days.length: ${out.programs.daysNvsDays.length ? out.programs.daysNvsDays.map((x) => `${x.id} (${x.daysN}/${x.days})`).join(', ') : 'нет'}`);
line(`id, которые может вернуть анкета: ${out.programs.referencedByQuiz.join(', ')}`);
line(`из них отсутствуют в каталоге: ${missingRefAlways.length ? missingRefAlways.join(', ') : 'нет'}`);

// ================= РАЦИОНЫ =================
line('\n' + '='.repeat(78));
line('РАЦИОНЫ: mealPlans.json против базы продуктов');
line('='.repeat(78));

const planIssues = [];
const planRows = [];
for (const p of MEAL_PLANS) {
  if (!p.id) planIssues.push({ kind: 'no-id', name: p.name });
  if (!['loss', 'maintain', 'gain'].includes(p.goal)) planIssues.push({ kind: 'bad-goal', id: p.id, goal: p.goal });
  if (!(p.kcal > 0)) planIssues.push({ kind: 'bad-kcal', id: p.id });
  for (const m of p.meals || []) {
    if (!['b', 'l', 'd', 's'].includes(m.meal)) planIssues.push({ kind: 'bad-meal', id: p.id, meal: m.meal });
    for (const [name, grams] of m.items || []) {
      if (!CURATED_FOODS.some((f) => f.n === name)) planIssues.push({ kind: 'missing-food', id: p.id, food: name });
      if (!(grams > 0)) planIssues.push({ kind: 'bad-grams', id: p.id, food: name, grams });
    }
  }
  const totals = planTotals(p, CURATED_FOODS);
  if (!totals) { planIssues.push({ kind: 'totals-null', id: p.id }); continue; }
  const d = planDeviation(p, totals);
  const calcFromMacros = 4 * p.p + 9 * p.f + 4 * p.c;
  planRows.push({
    id: p.id, name: p.name, goal: p.goal,
    declared: { kcal: p.kcal, p: p.p, f: p.f, c: p.c },
    actual: { kcal: round(totals.k, 1), p: round(totals.p, 1), f: round(totals.f, 1), c: round(totals.c, 1) },
    devPct: { kcal: round(d.kcal, 2), p: round(d.p, 2), f: round(d.f, 2), c: round(d.c, 2) },
    declaredKcalVsMacros: { calc: round(calcFromMacros, 1), diffPct: round(pct(calcFromMacros, p.kcal), 1) },
    exceed: { kcal: d.kcal > 5, p: d.p > 10, f: d.f > 10, c: d.c > 10 },
    items: p.meals.reduce((a, m) => a + m.items.length, 0),
  });
}
const worstKcal = [...planRows].sort((a, b) => b.devPct.kcal - a.devPct.kcal).slice(0, 10);
const exceed = planRows.filter((r) => r.exceed.kcal || r.exceed.p || r.exceed.f || r.exceed.c);

out.mealPlans = { total: MEAL_PLANS.length, issues: planIssues, rows: planRows, worstKcal, exceed };
line(`рационов: ${MEAL_PLANS.length}; нарушений: ${planIssues.length}`);
for (const i of planIssues) line('  ' + JSON.stringify(i));
line('\nВсе рационы: заявлено vs факт (отклонения %):');
for (const r of planRows) {
  line(`  ${r.id.padEnd(16)} ккал ${String(r.actual.kcal).padStart(6)} / ${r.declared.kcal} (${r.devPct.kcal.toFixed(1)}%)  Б ${r.actual.p}/${r.declared.p} (${r.devPct.p.toFixed(1)}%)  Ж ${r.actual.f}/${r.declared.f} (${r.devPct.f.toFixed(1)}%)  У ${r.actual.c}/${r.declared.c} (${r.devPct.c.toFixed(1)}%)${r.exceed.kcal || r.exceed.p || r.exceed.f || r.exceed.c ? '  ← ВНЕ ДОПУСКА' : ''}`);
}
line(`\nвне допуска (±5% ккал / ±10% макросы): ${exceed.length}`);
line('\nЗаявленные ккал против 4Б+9Ж+4У целей:');
for (const r of planRows) line(`  ${r.id.padEnd(16)} ${r.declared.kcal} ккал vs ${r.declaredKcalVsMacros.calc} по макросам (${r.declaredKcalVsMacros.diffPct}%)`);

fs.writeFileSync(path.join(HERE, 'final-data-audit.json'), JSON.stringify(out, null, 2), 'utf8');
line('\nJSON сохранён: docs/qa/data-audit.json');
await server.close();
