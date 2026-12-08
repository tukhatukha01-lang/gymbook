# AGENTS.md — GymBook (DSH / coding agents)

GymBook 2.x — офлайн-дневник тренировок и питания: **PWA на Vite + TypeScript + Preact**,
без бэкенда и аккаунтов. Все данные — в `localStorage['gymbook.v1']`.
Живой сайт: https://tukhatukha01-lang.github.io/gymbook/ · Репозиторий: https://github.com/tukhatukha01-lang/gymbook

Этот файл читает каждый агент в этой папке. Перед задачей также открой
`docs/architecture.md`, `docs/agents/README.md` и `docs/automation/open-issues.md`.

## Инварианты

1. **Offline-first и local-first.** Никаких сетевых вызовов для рабочих данных, никакого
   бэкенда/аккаунтов; пользовательские данные не покидают браузер. Новые внешние запросы
   допустимы только для статики с явного решения человека.
2. **Направление зависимостей:** `ui → data → domain → types`. `domain/` не знает про DOM,
   `localStorage` и i18n — только чистые функции, коды и ключи.
3. **Сохранность данных важнее фич.** Миграции только вперёд (`schemaVersion`), старые данные
   читаются; повреждённая/будущая база не затирается, а уходит в recovery. Перед
   replace/reset/restore — принудительный авто-снимок. Границы чисел: вес ≤1000 кг,
   повторы ≤999, подходов ≤20, граммовка ≤5000 г — и в UI, и в валидаторе импорта.
4. **Все строки UI — через `t(key, vars)`** из `src/i18n/`; RU/EN-паритет ключей обязателен.
   Динамические ключи: `settings.hint.*`, `cat.*`, `eq.*`, `settings.activity.*`.
5. **Доступность:** тапы ≥44 px, контраст WCAG AA, `prefers-reduced-motion`, focus-trap и
   `inert` в листах; это проверяет `npm run audit:ux`, регрессии недопустимы.
6. **Не переформатировать чужие файлы** и не менять зависимости без причины: каждая новая
   зависимость — отдельное решение (размер бандла, офлайн, CSP).

## Команды

| Задача | Команда |
|---|---|
| Dev-сервер (HMR, :5173) | `npm run dev` |
| Сборка PWA в `public/` | `npm run build` |
| Прод-предпросмотр | `npm run preview` / `npm start` (:4173) |
| Типы | `npm run typecheck` |
| Юнит-тесты (Vitest) | `npm test` |
| Покрытие (порог 85/75) | `npm run test:coverage` |
| E2E (Playwright, 47 сценариев) | `npm run test:e2e` (сначала build) |
| Статические проверки сборки (25) | `npm run check` |
| Аудит i18n (неиспользуемые ключи = ошибка) | `npm run audit:i18n` |
| UX/a11y-аудит (тапы, контраст, DOM) | `npm run audit:ux` |
| Деплой на GitHub Pages | `npm run deploy` — **только с явного разрешения человека** |

Перед первым запуском: `npm install` (один раз). Node ≥18; CI использует Node 22.

## Определение готовности (Definition of Done)

Минимальный набор для любой правки:

1. `npm run typecheck` — чисто.
2. Релевантные юнит-тесты: `npx vitest run tests/<file>` или весь `npm test`; новая логика
   в `domain/` обязана иметь тесты на краевые случаи.
3. Если менялись строки/экраны: `npm run audit:i18n` и `npm run build && npm run check`.
4. Если менялся UI/поток: `npm run test:e2e` (или точечный spec) и, где уместно,
   `npm run audit:ux`.
5. Прогнать `git diff --stat` и убедиться, что не затронуты несвязанные файлы.

Порог покрытия — statements 85 %, branches 75 %. CI-конвейер (`.github/workflows/ci.yml`)
прогоняет типы → юниты → i18n → покрытие → build+check → e2e → UX/a11y; локально повторяй
тот же порядок.

## Карта проекта

```
src/types.ts        модель DB/LogItem/SetEntry/Settings
src/domain/         чистая логика: progression, sets, stats, calories, plates, foodText,
                    programs, dates, backup, migrations, storage
src/data/           db (load/save localStorage), мутации, снимки, импорт/merge, каталоги
src/ui/             Preact: App, screens/*, components/*, store.ts, decimal.ts
src/i18n/           RU/EN словари (core + frag-screens-*, frag-components)
src/styles/         tokens.css + app.css (дизайн-система)
tests/              Vitest; e2e/ — Playwright; scripts/ — serve/check/audit/deploy
public/             собранное приложение; коммитится (источник gh-pages)
docs/               architecture, agents (роли), audit, qa, release, research, automation
```

Ключевые факты: один ключ `localStorage['gymbook.v1']`, `schemaVersion = 6`; посерийная
запись `LogItem.setsLog: SetEntry[]` с синхронизацией агрегатов `w/r/s`; PWA через
`vite-plugin-pwa` (precache JSON-каталогов, autoUpdate); CSP через `<meta>` в `index.html`
(script/style self+inline, img self/data/blob/jsdelivr).

## Параллельная работа нескольких агентов

Один писатель на файл. Lead фиксирует список файлов до старта; аудит/ревью — read-only, их
артефакты в `docs/qa/**` или `docs/audit/**`. Не деплоить и не пушить без явного разрешения
человека. Правки схемы/миграций — только Lead после одобрения. Автор изменения не выдаёт
себе PASS: приёмка и ревью — отдельными агентами. Роли и чартеры (12):
`docs/agents/README.md` (Lead, Product Owner, Architect, Domain Guardian, Data Integrity,
Frontend, QA Director, Security, Performance, UX/Accessibility, Release, Data Curator).

## Релиз

`npm run deploy` собирает `public/`, коммитит и делает `git subtree push --prefix public
origin gh-pages`, затем проверяет `scripts/smoke-prod.mjs` и asset-match. Чек-лист:
`docs/release/gymbook-2.1-release-checklist.md`, история — `docs/release/history.md`.
Перед деплоем: зелёные typecheck, юниты, i18n, build+check, e2e, audit:ux.
