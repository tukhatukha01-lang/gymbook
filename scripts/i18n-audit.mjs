#!/usr/bin/env node
/**
 * Аудит i18n: находит объявленные, но не используемые ключи.
 * Динамические ключи перечислены в DYNAMIC_PREFIXES (их нельзя найти литералом).
 * Exit 1 при находках — можно включать в CI как гейт.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DICTS = [
  'src/i18n/core.ts',
  'src/i18n/frag-screens-a.ts',
  'src/i18n/frag-screens-b.ts',
  'src/i18n/frag-components.ts',
];

/** Префиксы, которые собираются в рантайме (`t(('settings.hint.' + level) as TKey)`). */
const DYNAMIC_PREFIXES = ['settings.hint.', 'cat.', 'eq.', 'settings.activity.', 'muscle.'];

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (path.relative(ROOT, file) === path.join('src', 'i18n')) continue; // словари — не потребители
      walk(file);
    } else if (/\.(ts|tsx)$/.test(entry.name)) files.push(file);
  }
})(path.join(ROOT, 'src'));

const source = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const used = new Set();

// t('literal') и t("literal")
for (const m of source.matchAll(/\bt\(\s*['"]([A-Za-z0-9_.]+)['"]/g)) used.add(m[1]);
// строковые литералы-ключи в объектах (ERROR_KEY, EQ_KEY, MEAL_KEYS и т. п.)
for (const m of source.matchAll(/'([a-z][A-Za-z0-9_.]+\.[A-Za-z0-9_.]+)'/g)) used.add(m[1]);

const declared = new Map();
for (const rel of DICTS) {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  for (const m of text.matchAll(/'([A-Za-z0-9_.]+)':/g)) declared.set(m[1], rel);
}

const unused = [...declared.keys()].filter((key) => !used.has(key) && !DYNAMIC_PREFIXES.some((p) => key.startsWith(p)));

if (unused.length) {
  console.error(`Неиспользуемые i18n-ключи: ${unused.length}`);
  for (const key of unused) console.error(`  ${key}  (${declared.get(key)})`);
  process.exit(1);
}
console.log(`i18n: все ${declared.size} ключей используются`);
