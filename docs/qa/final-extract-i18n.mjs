// Временный скрипт аудита: вывести EN-строки нужных ключей для селекторов.
import fs from 'node:fs';

const src = fs.readFileSync('src/i18n/core.ts', 'utf8') + fs.readFileSync('src/i18n/frag-screens-a.ts', 'utf8') + fs.readFileSync('src/i18n/frag-screens-b.ts', 'utf8') + fs.readFileSync('src/i18n/frag-components.ts', 'utf8');
const ruStart = src.indexOf('export const DICTIONARIES');
const enStart = src.indexOf('en: {', ruStart);
const en = enStart >= 0 ? src.slice(enStart) : src;

const keys = process.argv.slice(2);
for (const k of keys) {
  const re = new RegExp("['\"]" + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "['\"]\\s*:\\s*'([^']*)'");
  const m = en.match(re);
  console.log(k + ' => ' + (m ? m[1] : '??'));
}
