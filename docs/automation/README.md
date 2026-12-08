# Автоматизация разработки GymBook

Фоновые проверки в DeepSeek Harness. Каждый запуск — отдельная сессия, которая читает
историю прошлых запусков и пишет структурированный отчёт. Автоматизации **не меняют
исходники**, не коммитят, не пушат и не деплоят.

## Статус: расписания не созданы

На 08.12.2026 в профиле `desktop` **нет ни одной созданной задачи** (`schedule_list`
возвращает пустой список). Ниже — готовые спецификации: создаются только по явному
запросу владельца, по одной или все сразу.

Ранее в этом файле стояло «расписание уже работает» с ID задачи — это было неверно:
документ описывал план, а не установленное состояние.

## Готовые задачи

| # | Задача | RRULE (Europe/Moscow) | Что проверяет | Отчёт |
|---|---|---|---|---|
| 1 | Daily Quality Check | `DTSTART;TZID=Europe/Moscow:20261209T090000` + `FREQ=DAILY` | typecheck, unit, build+check, i18n, короткий e2e | `docs/automation/daily-quality/YYYY-MM-DD.md` |
| 2 | Weekly Performance Audit | `FREQ=WEEKLY;BYDAY=MO`, 10:00 | размер JS/CSS, DCL, DOM-бюджеты, `localStorage` | `docs/automation/weekly-performance/` |
| 3 | Weekly Security Review | `FREQ=WEEKLY;BYDAY=WE`, 10:00 | CSP, импорт JSON, зависимости, внешние запросы, SW | `docs/automation/weekly-security/` |
| 4 | Monthly Backup Compatibility | `FREQ=MONTHLY;BYMONTHDAY=1`, 10:00 | round-trip бэкапов v1..v6, merge/replace, восстановление | `docs/automation/monthly-backup/` |
| 5 | Weekly Change Review | `FREQ=WEEKLY;BYDAY=FR`, 10:00 | `git log/diff` с прошлого запуска, регрессии, быстрые гейты | `docs/automation/change-review.md` |
| 6 | Release Quality Gate | `FREQ=DAILY;COUNT=1` + пауза, запуск вручную | полный чек-лист релиза на конкретном SHA | `docs/automation/release-gate/` |

Отправка — в **отдельную** сессию (`new_once`), а не в текущий диалог: так отчёты не
засоряют рабочую переписку. Предупреждения о критическом — в `open-issues.md`, а не
push-уведомлением.

## Формат отчёта (обязателен)

```md
# <Задача> — YYYY-MM-DD
## Сводка
- статус: OK | WARN | CRITICAL
- commit: <SHA>
- проверено: ...
- найдено: blocker N / major N / minor N
## Критические проблемы
| ID | Severity | Область | Проблема | Как воспроизвести | Файл |
## Новые задачи
| ID | ... | (только те, которых нет в open-issues.md)
## Что зелёное
## История и тренды
- сравнение с прошлым запуском, что стало хуже/лучше
```

## Общие правила

- **Не менять исходники**: `src/**` только читать. Писать можно только в
  `docs/automation/**` и `docs/qa/**`.
- **Фиксировать commit SHA** в каждом отчёте; без SHA отчёт считается недействительным.
- **Никаких git push/deploy** и коммитов.
- **Не отправлять пользовательские данные наружу**: никаких сетевых вызовов с содержимым
  `localStorage`/логов.
- **Не дублировать открытые задачи**: сверять `docs/automation/open-issues.md`; известная
  проблема — обновить статус/повторяемость, а не заводить новую строку.
- **История**: перед запуском прочитать `latest.md` и последний отчёт этой задачи.
- **Blocker** = потеря данных, неверные КБЖУ/вес, невозможность записать тренировку, утечка.

## Открытые задачи

`docs/automation/open-issues.md` — единый реестр, ID вида `DATA-7`. Закрывает человек;
Release Gate может помечать `fixed_pending_verify`.
