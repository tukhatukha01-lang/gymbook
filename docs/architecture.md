# Архитектура GymBook 2.1

## Слои
```
src/
  types.ts            модель данных (DB, LogItem, SetEntry, Settings…)
  domain/             чистая логика без DOM: даты, подходы, прогрессия, статистика,
                      аналитика (тоннаж, e1RM, объём по мышцам), бэкап/валидатор/миграции,
                      CSV, КБЖУ, каталог упражнений
  data/               состояние и побочные эффекты: load/save localStorage, мутации,
                      снимки, импорт/merge бэкапа, статические каталоги (foods/programs/планы)
  ui/                 Preact-экраны, компоненты, store (AppCtx), i18n-строки через t()
  i18n/               словари RU/EN + locale()/fmt
  styles/             токены дизайна и CSS
public/               собранное приложение (Vite -> PWA), ассеты каталогов JSON
```

Правило направленности зависимостей: `ui → data → domain → types`. Домен не знает про DOM,
localStorage и i18n-текст (возвращает коды/ключи).

## Хранение и сохранность
- Один ключ `localStorage['gymbook.v1']` (модель `DB`), `schemaVersion = 7`.
- `loadDB()` → `parseStoredDB()`: миграции v2→v7; при структурной ошибке/будущей схеме —
  `recovery` (сырые данные сохраняются в `gymbook.recovery`), UI предлагает скачать/восстановить.
- Валидные старые данные с числами вне границ мягко обрезаются (`clampDBNumbers`), а не теряются.
- Авто-снимки: `gymbook.snaps.v1`, максимум 3, раз в день; перед replace/reset/restore — принудительный.
- Бэкап JSON: merge/replace; merge сохраняет историю, продукты, дневник, вес, `notes`, `swaps`.
- Ошибка сохранения (квота) не затирает старую запись: `saveDB` возвращает false, UI предупреждает.

## Посерийная запись
`LogItem.setsLog: SetEntry[]` — каждый подход со своим весом/повторами; агрегаты `w/r/s`
синхронизируются (`syncAggregates`), у старых записей без `setsLog` подходы разворачиваются из `s`.
Границы: weight ≤1000, reps ≤999, sets ≤20, grams ≤5000.

## PWA / офлайн
`vite-plugin-pwa` (generateSW): precache JS/CSS/HTML/иконок **и JSON-каталогов**, runtime-cache
`/assets/*.json`; `navigateFallback` на index.html. Пользовательские данные в SW не кэшируются.
Обновление SW — autoUpdate, данные в localStorage не страдают.

## Безопасность
Полный набор заголовков (CSP, X-Frame-Options, Referrer-Policy, Permissions-Policy) задан в
`deploy/default.conf.template`, `_headers` и `scripts/serve.js`. GitHub Pages не отдаёт
HTTP-заголовки, поэтому в `index.html` добавлен CSP через `<meta>` (script/style self+inline,
img self/data/blob/jsdelivr, object/base/form — none; `frame-ancestors` в meta не поддерживается —
на хостингах с заголовками он действует). E2E `security.spec.ts` проверяет meta и блокировку
внешнего скрипта.

## i18n
Словари `src/i18n/frag-*.ts` (RU/EN, паритет ключей проверяется тестом), доступ к строкам только
через `t(key, vars)`. Динамические ключи: `settings.hint.*`, `cat.*`, `eq.*`, `settings.activity.*`.
Аудит неиспользуемых ключей: `node scripts/i18n-audit.mjs`.

## Тестирование
- Unit: Vitest (node), 293 теста: домен, миграции, бэкапы/мердж, посерийный лог, i18n-паритет,
  данные, decimal, плюрализация.
- Coverage: v8, пороги 85/75 (факт ~89.7/81.1).
- E2E: Playwright, 45 сценариев (лог, бэкап, офлайн, recovery, a11y, RU/EN, программы, питание).\n- A11y: axe-core (WCAG A/AA) на 5 экранах и 2 листах — `e2e/a11y-axe.spec.ts`, 0 нарушений; исправлены безымянные `select`, контраст ghost-кнопок, пустые ячейки календаря.
- Аудит UX: `scripts/audit-ux.mjs` (тапы ≥44, контраст AA, бюджет DOM каталога).
- Проверка прод-сборки: `scripts/check.js` (25 проверок), `scripts/smoke-prod.mjs`.
