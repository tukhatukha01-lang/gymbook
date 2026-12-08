---
name: gymbook-agents
description: Use when splitting GymBook work across subagents — ready-made role charters (Domain Guardian, Frontend, QA, Performance, Security, UX, Release, Data Curator), file-ownership rules, and delegation prompts that match the repository's docs/agents/README.md.
whenToUse: Planning parallel work, delegating a review/audit, or when a task is large enough for 2+ subagents in the gymbook repository.
---

# GymBook — параллельные агенты

Репозиторий: `C:\Users\tukha\OneDrive\Документы\deepseek-harness\default-workspace\gymbook`.
Канон ролей — `docs/agents/README.md`; реестр проблем — `docs/automation/open-issues.md`.
Субагенты одноразовые; чартер = короткий промпт при создании.

## Правила

1. Lead фиксирует список файлов **до** старта; один писатель на файл.
2. Ревью/аудит — read-only: не менять `src/**`, тесты, git; отчёты в `docs/qa/**` или
   `docs/audit/**`.
3. Никто не деплоит и не пушит без явного разрешения человека; схему/миграции меняет только
   Lead после одобрения.
4. Параллельно — только роли с непересекающимися файлами.
5. В отчёте: что запускал, результат, какие файлы трогал, что осталось.

## Шаблон вызова

```text
Роль: <название>. Прочитай docs/agents/README.md, AGENTS.md и <артефакты>.
Задача: <конкретно>. Файлы: <список>. Ограничения: <read-only / только эти файлы>.
Проверка: <команды>. Отчёт: <путь или формат>.
```

## Чартеры

- **Domain Guardian (read-only).** Ревью `domain/**`, `data/**`: обратная совместимость,
  отсутствие DOM/localStorage/i18n в домене, границы чисел, краевые тесты, регрессии
  статистики. Отчёт — список находок с файлом:строкой и severity.
- **Frontend Engineer.** Preact-экраны/компоненты, a11y, i18n, стили. Не менять домен без
  Domain Guardian. Все строки через `t()`; тапы ≥44; контраст AA; сборка + `check`.
- **QA Engineer (read-only).** Сценарии, e2e, аудит данных/i18n; артефакты `docs/qa/**`;
  вход — `docs/qa/bug-report.md`; `src/**` не менять.
- **Performance Engineer (read-only).** Бюджеты: JS gzip <150 КБ, старт <1,5 с, вкладка
  <150 мс, DOM каталога <3500, localStorage <1 МБ/год; `scripts/audit-ux.mjs` + Playwright.
- **Security Reviewer.** CSP/заголовки, XSS, импорт файлов, сеть, утечки, зависимости;
  отчёт `docs/automation/security-report.md`.
- **UX Reviewer.** Сценарий новичка, когнитивная нагрузка, тексты, a11y; опора на
  `docs/research/ux-patterns.md`; предлагает правки, не ломая домен.
- **Release Engineer.** Чек-лист `docs/release/gymbook-2.1-release-checklist.md`, сборка,
  smoke-prod, asset match, запись в историю; деплой — только по команде Lead/человека.
- **Data Curator.** Каталоги продуктов/программ/рационов: источники, лицензии, дубли, КБЖУ;
  `docs/research/*.md`, `src/data/*.json`, проверка `docs/qa/audit-data.mjs`.

## Когда параллелить

Да — независимые аудиты (domain + security + UX), обновление данных и UI в разных файлах,
подготовка тестов и реализации разными авторами. Нет — правка одного экрана, миграция схемы,
релиз: это последовательная работа Lead.
