#!/usr/bin/env node
/**
 * Независимый аудит i18n и форматирования (QA, вне src/).
 * Загружает словари и форматтеры через Vite ssrLoadModule, проверяет паритет,
 * переводы, использование ключей, хардкод кириллицы и граничные числа/даты.
 *
 * Запуск: node docs/qa/audit-i18n.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const out = { generatedAt: new Date().toISOString() };
const line = (s = '') => console.log(s);

const server = await createServer({ configFile: false, root: ROOT, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const load = (p) => server.ssrLoadModule(p);
const i18n = await load('/src/i18n/index.ts');
const { fmt, fmtWeight, parseNum } = await load('/src/format.ts');
const { DICTIONARIES, ALL_KEYS, t, setLang, locale, normalizeLang, defaultLang } = i18n;
const RU = DICTIONARIES.ru, EN = DICTIONARIES.en;

// ---------- паритет ----------
const ruKeys = Object.keys(RU), enKeys = Object.keys(EN);
const onlyRu = ruKeys.filter((k) => !(k in EN));
const onlyEn = enKeys.filter((k) => !(k in RU));
const empty = ALL_KEYS.filter((k) => !RU[k]?.trim() || !EN[k]?.trim());
const vars = (s) => (s.match(/\{\w+\}/g) || []).sort();
const placeholderMismatch = ALL_KEYS.filter((k) => JSON.stringify(vars(RU[k])) !== JSON.stringify(vars(EN[k])));
const cyrInEn = ALL_KEYS.filter((k) => /[А-Яа-яЁё]/.test(EN[k]));
const latInRu = ALL_KEYS.filter((k) => /[A-Za-z]{4,}/.test(RU[k].replace(/\{[^}]*\}/g, '')));

line('='.repeat(78));
line('i18n: паритет RU/EN');
line('='.repeat(78));
line(`ключей RU: ${ruKeys.length}, EN: ${enKeys.length}`);
line(`только RU: ${onlyRu.length}${onlyRu.length ? ' — ' + onlyRu.join(', ') : ''}`);
line(`только EN: ${onlyEn.length}${onlyEn.length ? ' — ' + onlyEn.join(', ') : ''}`);
line(`пустые значения: ${empty.length}${empty.length ? ' — ' + empty.join(', ') : ''}`);
line(`расхождение {плейсхолдеров}: ${placeholderMismatch.length}${placeholderMismatch.length ? ' — ' + placeholderMismatch.join(', ') : ''}`);
line(`кириллица в EN-значениях: ${cyrInEn.length}${cyrInEn.length ? ' — ' + cyrInEn.map((k) => k + '=' + EN[k]).join('; ') : ''}`);
line(`латиница (4+ букв) в RU-значениях: ${latInRu.length}${latInRu.length ? ' — ' + latInRu.join(', ') : ''}`);

const identical = ALL_KEYS.filter((k) => RU[k] === EN[k]);
const suspicious = identical.filter((k) => !/^[\d\s.,:+\-–—%°()/]+$/.test(RU[k]) && !/^(GymBook|RIR)/.test(RU[k]));
line(`\nRU=EN (потенциально непереведённые, ${suspicious.length}):`);
for (const k of suspicious) line(`  ${k}: «${RU[k]}»`);

out.parity = { ruKeys: ruKeys.length, enKeys: enKeys.length, onlyRu, onlyEn, empty, placeholderMismatch, cyrInEn, latInRu, identical: suspicious };

// ---------- использование ключей ----------
const walk = (dir, acc = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['i18n', 'node_modules'].includes(e.name)) walk(p, acc); }
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(p);
  }
  return acc;
};
const srcFiles = walk(path.join(ROOT, 'src'));
const used = new Set();
const usedDyn = new Set();
for (const f of srcFiles) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\bt\(\s*'([^']+)'/g)) used.add(m[1]);
  for (const m of src.matchAll(/\bt\(\s*\(\s*'([^']+)'\s*\+/g)) usedDyn.add(m[1]);
  for (const m of src.matchAll(/'([a-z]+\.[A-Za-z.]+)'\s*as\s*TKey/g)) used.add(m[1]);
}
const undeclared = [...used].filter((k) => !(k in RU));
const unused = ALL_KEYS.filter((k) => !used.has(k));
line(`\nключей вызывается в коде: ${used.size}; объявлено: ${ALL_KEYS.length}`);
line(`используются, но не объявлены (${undeclared.length}): ${undeclared.join(', ') || 'нет'}`);
line(`объявлены, но не встречаются как t('...') (${unused.length}):`);
for (const k of unused) line(`  ${k}`);
out.keys = { used: used.size, undeclared, unused };

// ---------- хардкод кириллицы вне словарей ----------
const hard = [];
for (const f of srcFiles) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  if (rel.startsWith('src/i18n/')) continue;
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  lines.forEach((ln, i) => {
    const start = ln.indexOf('//');
    const code = start >= 0 ? ln.slice(0, start) : ln;
    for (const m of code.matchAll(/'([^']*[А-Яа-яЁё][^']*)'|"([^"]*[А-Яа-яЁё][^"]*)"/g)) {
      const val = m[1] ?? m[2];
      if (!val || !/\S/.test(val)) continue;
      hard.push({ file: rel, line: i + 1, text: val.trim().slice(0, 100) });
    }
  });
}
line(`\nстроковые литералы с кириллицей вне i18n (должны быть в словарях или в данных) (${hard.length}):`);
for (const h of hard) line(`  ${h.file}:${h.line} — «${h.text}»`);
out.hardcoded = hard;

// ---------- форматирование ----------
line('\n' + '='.repeat(78));
line('Форматирование чисел/дат (фактические значения)');
line('='.repeat(78));
const numCases = [0, 0.5, 12.5, 12.25, 1000, 1234.56, 999999, 1e9, -0.5, Infinity, NaN];
const fmtOut = {};
for (const lang of ['ru', 'en']) {
  setLang(lang);
  fmtOut[lang] = { locale: locale(), rows: [], parse: {} };
  line(`\n[${lang}] locale=${locale()}`);
  for (const v of numCases) {
    line(`  fmt(${v}) = «${fmt(v)}»; fmtWeight(${v}) = «${fmtWeight(v)}»`);
    fmtOut[lang].rows.push({ v: String(v), fmt: fmt(v), fmtWeight: fmtWeight(v) });
  }
  for (const s of ['12,5', '12.5', '1 234', '', 'abc', '-5', '0', '1e3', ' 7 ']) {
    line(`  parseNum('${s}') = ${parseNum(s)}`);
    fmtOut[lang].parse[s] = parseNum(s);
  }
  const d = new Date(2026, 0, 5, 15, 30);
  line(`  дата: ${d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}`);
  line(`  дата2: ${d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}`);
  line(`  месяц: ${d.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}`);
}
setLang('ru');
out.format = fmtOut;

// ---------- конструкторы / дефолты ----------
setLang('en');
const saved = t('workout.title');
setLang('ru');
line(`\nпереключение языка: EN «${saved}» → RU «${t('workout.title')}»; defaultLang()=${defaultLang()}, normalizeLang('de')=${normalizeLang('de')}`);

fs.writeFileSync(path.join(HERE, 'final-i18n-audit.json'), JSON.stringify(out, null, 2), 'utf8');
line('\nJSON сохранён: docs/qa/i18n-audit.json');
await server.close();
