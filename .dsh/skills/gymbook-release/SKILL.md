---
name: gymbook-release
description: Use when building, verifying, or publishing the GymBook PWA to GitHub Pages — pre-deploy gates, public/ build artifact rules, gh-pages subtree push, post-deploy smoke and asset match, rollback.
whenToUse: Release, deploy, hotfix publication, or "почему live отличается от локальной сборки" in the gymbook repository.
---

# GymBook — релиз и деплой

Репозиторий: `C:\Users\tukha\OneDrive\Документы\deepseek-harness\default-workspace\gymbook`.
Чек-лист-источник: `docs/release/gymbook-2.1-release-checklist.md`; история:
`docs/release/history.md`; скрипты: `scripts/deploy-pages.ps1`, `scripts/smoke-prod.mjs`,
`scripts/check.js`.

## Жёсткие правила

- Деплой выполняет только Lead **по явному разрешению человека**. Фоновые автоматизации
  не деплоят, не пушат, не меняют схему данных.
- `public/` — собранное приложение и **коммитится** (источник gh-pages). Сначала
  `npm run build`, затем `npm run check`; не коммить `public/` из чужой/старой сборки.
- Live-сайт: https://tukhatukha01-lang.github.io/gymbook/ — публикация через
  `git subtree push --prefix public origin gh-pages` (это делает `npm run deploy`).
- Правки схемы/миграций в релизном окне запрещены без отдельного одобрения; текущая схема — v6.

## Ворота перед публикацией

```powershell
npm run typecheck
npm test
npm run audit:i18n
npm run test:coverage          # 85/75
npm run build
npm run check                  # 25 проверок
npx playwright test            # e2e
npm run audit:ux               # тапы ≥44, контраст AA, DOM
git status                     # только ожидаемые изменения
```

Дополнительно перед публикацией: в `public/sw.js` есть precache JSON-каталогов
(exercises/programs), в `public/` нет пользовательских данных и секретов, в
`docs/automation/open-issues.md` нет открытых blocker.

## Публикация

```powershell
git push origin main
npm run deploy                # build + subtree push gh-pages
node scripts/smoke-prod.mjs   # заголовок, PWA, офлайн, RU/EN, консоль без ошибок
```

После сборки Pages (~1 мин) сверь asset match: имя локального `public/assets/index-*.js`
должно совпадать с live. Открой сайт на телефоне: установка PWA и офлайн-перезагрузка.

## PWA-кэш и откат

- `vite-plugin-pwa` (generateSW), `autoUpdate`: bundle-хеши меняются при сборке, старый
  service worker обновляется сам; данные в `localStorage` не страдают.
- Если live сломан: `git revert` проблемного коммита и повторный `npm run deploy`
  (или subtree push предыдущего `public/`), затем снова `smoke-prod.mjs`.
- Зафиксируй релиз: README (дата/версия) + строка в `docs/release/history.md`
  (commit, asset hash, дата, результат smoke).

## Отчёт

Назови: коммит, хеш основного ассета, результат ворот (числа тестов/проверок), результат
smoke-prod и что осталось непроверенным (например, ручная установка PWA на телефоне).
