---
name: gymbook-dev
description: Use when changing code in the GymBook PWA (Vite + TypeScript + Preact, offline-first localStorage diary) — architecture and layer rules, edit workflow, i18n/data-safety constraints, and the verification ladder that CI enforces.
whenToUse: Any feature, bugfix, refactor, test, or code review inside C:\Users\tukha\OneDrive\Документы\deepseek-harness\default-workspace\gymbook.
---

# GymBook — разработка

Репозиторий: `C:\Users\tukha\OneDrive\Документы\deepseek-harness\default-workspace\gymbook`
(открывай его как рабочую папку сессии). Перед работой прочитай `AGENTS.md` в корне репозитория,
`docs/architecture.md` и `docs/automation/open-issues.md`.

## Как работать

1. **Осмотрись, не угадывай.** `git status`, `git log --oneline -5`, затем точечно читай файлы.
   Приложение зрелое: 298 юнит-тестов, 45 e2e, CI — не переписывай работающее.
2. **Зафиксируй файлы.** Один писатель на файл; при параллельных агентах список файлов
   распределяет Lead. Правки схемы/миграций (`types.ts`, `domain/migrations.ts`) — только Lead
   после одобрения человеком.
3. **Соблюдай слои:** `ui → data → domain → types`. Домен — чистые функции, без DOM,
   `localStorage`, `t()`. Строки UI — только через `t(key, vars)`; RU/EN-паритет обязателен,
   неиспользуемый ключ = ошибка `npm run audit:i18n`.
4. **Данные важнее фич.** `localStorage['gymbook.v1']`, `schemaVersion = 6`; миграции только
   вперёд; битая/будущая база уходит в recovery, а не затирается; перед replace/reset/restore —
   принудительный авто-снимок; границы weight ≤1000, reps ≤999, sets ≤20, grams ≤5000
   проверяются и в UI, и в валидаторе импорта.
5. **UI-правила:** тапы ≥44 px, контраст WCAG AA, `prefers-reduced-motion`, focus-trap и
   `inert` в bottom sheet, возврат фокуса; завершённую тренировку менять нельзя; DOM каталога
   программ ≤3500 узлов. Десятичный ввод — `src/ui/decimal.ts` + `DecimalInput.tsx`
   (черновик строки, commit по blur/Enter; принимает «12,5» и «12.5»). Не добавляй зависимости
   без причины: офлайн, CSP и размер бандла (JS gzip <150 КБ).

## Рецепты

- **Новая чистая логика** → `src/domain/<area>.ts` + тест в `tests/<area>.test.ts`;
  UI получает результат, ничего не вычисляет сам.
- **Новая мутация данных** → `src/data/mutations.ts` (или рядом), затем сохранение через
  `saveDB`; при риске потери данных — `pushSnapshot(..., force)`.
- **Новый экран/лист** → `src/ui/screens` или `src/ui/components`; строки в
  `src/i18n/frag-screens-*.ts` + `frag-components.ts`; стили — токены `src/styles/tokens.css`,
  не хардкодь цвета.
- **PWA/офлайн** → `vite.config.mts` (vite-plugin-pwa, precache JSON-каталогов, autoUpdate);
  статика в `app-public/`; после изменения — `npm run build && npm run check`.

## Проверка (тот же порядок, что в CI)

```powershell
npm run typecheck
npx vitest run tests/<file>   # затем весь npm test
npm run audit:i18n            # если менялись строки
npm run build; npm run check  # если менялись UI/сборка/PWA
npx playwright test <spec>    # если менялся поток; npm run test:e2e — полный
npm run audit:ux              # тапы/контраст/DOM
```

Порог покрытия 85 % statements / 75 % branches. Готово только когда: типы чисто, релевантные
тесты зелёные, сборка проходит `check`, и нет правок вне заявленных файлов (`git diff --stat`).
Деплой, push и правки схемы — только с явного разрешения человека.

## Отчёт

В конце: что изменено (файлы), какие команды запускал и с каким результатом, что осталось
непроверенным. Артефакты аудита — в `docs/qa/**` или `docs/audit/**`, не в `src/**`.
