#!/usr/bin/env node
/**
 * Проверка собранного приложения GymBook 2.0 в public/:
 * обязательные файлы, манифест, service worker, подстановка путей.
 * Запуск: npm run check (после npm run build).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
let errors = 0;
let checks = 0;

function ok(name) { checks++; console.log('  ok  ' + name); }
function fail(name, detail) { errors++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
function assert(cond, name, detail) { cond ? ok(name) : fail(name, detail); }

function exists(rel) {
  const p = path.join(PUBLIC, rel);
  return fs.existsSync(p) && fs.statSync(p).isFile();
}

console.log('Файлы собранного приложения:');
for (const f of [
  'index.html', 'manifest.webmanifest', 'sw.js', 'registerSW.js', 'robots.txt', '404.html',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
]) {
  assert(exists(f), f);
}
assert(exists('assets') === false && fs.readdirSync(path.join(PUBLIC, 'assets')).some((f) => f.endsWith('.js')), 'bundle assets/*.js');
assert(fs.readdirSync(PUBLIC).some((f) => /^workbox-.*\.js$/.test(f)), 'workbox-*.js');

console.log('\nМанифест:');
const manifest = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'manifest.webmanifest'), 'utf8'));
assert(manifest.name && manifest.short_name, 'name / short_name');
assert(manifest.start_url === './' && manifest.scope === './', 'start_url и scope относительные');
assert(manifest.display === 'standalone', 'display=standalone');
assert(Array.isArray(manifest.icons) && manifest.icons.length >= 3, 'иконки 192/512/maskable');
for (const icon of manifest.icons || []) assert(exists(icon.src), 'иконка ' + icon.src);
for (const sc of manifest.shortcuts || []) assert(exists(sc.icons[0].src), 'shortcut ' + sc.url);

console.log('\nindex.html:');
const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
assert(/<link rel="manifest" href="\.\/manifest\.webmanifest">/.test(html), 'подключён манифест (относительно)');
assert(/registerSW\.js/.test(html), 'регистрация service worker');
assert(!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(html), 'нет внешних шрифтов Google');

console.log('\nService worker:');
const sw = fs.readFileSync(path.join(PUBLIC, 'sw.js'), 'utf8');
try { new Function(sw); ok('синтаксис sw.js'); } catch (e) { fail('синтаксис sw.js', e.message); }

console.log(`\nИтог: ${checks - errors}/${checks} проверок пройдено`);
process.exit(errors ? 1 : 0);
