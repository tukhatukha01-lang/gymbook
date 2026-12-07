# Stage 3 (P3): i18n, документация, автоматизация — статус

| Пункт | Статус | Доказательство |
|---|---|---|
| P3-1 мёртвые i18n-ключи | ✅ | удалены 14; `scripts/i18n-audit.mjs` (410/410 используются), `npm run audit:i18n` |
| P3-2 архитектура + ADR | ✅ | `docs/architecture.md`, `docs/adr/0001-local-first-offline.md` |
| P3-3 чартеры ролей | ✅ | `docs/agents/README.md` (8 ролей + правила) |
| P3-4 Weekly Change Review | ✅ | расписание `schedule-a491f432…`, пт 10:00 Europe/Moscow |
| P3-5 остатки minor QA | ✅ | B-11 (`role=status`), B-12 (локальная дата снимка, `isoDayKey`), B-15 (`SheetHandle`) |
| P3-6 бюджеты старта/DOM | ✅ | `audit-ux.mjs`: DOM < 3500, DCL < 1500 мс (предупреждение) |
| P3-7 CI | ⛔ ждёт scope `workflow` | `scripts/enable-ci.ps1` — запустить после `gh auth refresh -h github.com -s workflow` |

## Гейты (факт)
typecheck ✅ · **296** юнит-тестов ✅ · coverage 89.73/81.1 ✅ · build+check 25/25 ✅ · audit OK ✅ ·
**36** e2e ✅.

## CI
После получения scope достаточно:
```powershell
gh auth refresh -h github.com -s workflow
powershell -File scripts/enable-ci.ps1
```
Скрипт скопирует `docs/ci.yml` в `.github/workflows/ci.yml`, закоммитит и запушит; прогон —
`gh run list --limit 3`.
