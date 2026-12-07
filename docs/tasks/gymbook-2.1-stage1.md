# Stage 1 (P1): домен, бэкапы, совместимость — статус

Обновлено 07.12.2026 после релиза Stage 0 (gh-pages `28df231`) и Stage 1-ядра
(gh-pages `722f79f`, коммит `b0c4147`).

| Пункт | Статус | Доказательство |
|---|---|---|
| S1-1 merge `notes/swaps` при импорте | ✅ | `data/backup.ts`; `tests/mergeStage1.test.ts` |
| S1-2 более полная версия дня при merge (объём подходов) | ✅ | `mergeLog` tie-break; тесты |
| S1-3 матрица бэкапов v1–v6 (load/import/round-trip/будущая схема) | ✅ | `tests/backupMatrix.test.ts` (12 кейсов) |
| S1-4 покрытие тестами + порог | ✅ | `test:coverage`, v8, thresholds 85/75; факт ~89.6/80.9 |
| S1-5 триаж S4/S8 (падения QA-сценариев) | ✅ | это флейки QA-скриптов, не приложения: собственные e2e стабильны 68/68 (repeat-each=2) |
| S1-6 активация CI | ⛔ заблокировано | `.github/workflows/*` требует scope `workflow` у gh-токена (`repo` недостаточно); нужен `gh auth refresh -s workflow` с интерактивным входом |
| S1-7 README/документация | ✅ | команды `test:coverage`, раздел надёжности, этот файл |

## Ворота Stage 1
typecheck ✅ · 291 юнит-тест ✅ · coverage ✅ · build+check 25/25 ✅ · audit OK ✅ · 34 e2e ✅.

## Осталось
- CI: включить после получения scope `workflow` (или через веб-интерфейс GitHub Actions —
  перенести `docs/ci.yml` в `.github/workflows/ci.yml` вручную).
- Деплой Stage 1 уже выполнен: `main b0c4147`, gh-pages `722f79f`, smoke-prod OK, asset match.
