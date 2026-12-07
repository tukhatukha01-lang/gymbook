# GymBook 2.1 — чек-лист релиза (Stage 0)

Готов к выполнению по команде «деплой». Выполняется вручную (автоматизации деплой не делают).
Код на момент подготовки: коммит `421d8e8`, локальная сборка `public/assets/index-npUhVAQm.js`,
на live — предыдущая сборка (`index-CRjsE-ep.js`). Схема данных не менялась (v6), бэкапы совместимы.

## 1. Преддеплойные ворота (все обязательны)
- [ ] `npx tsc --noEmit` — 0 ошибок
- [ ] `npx vitest run` — 270/270
- [ ] `npm run build` — успешно; `public/sw.js` содержит exercises/programs JSON в precache
- [ ] `npm run check` — 25/25
- [ ] `node scripts/audit-ux.mjs` — OK (тапы ≥44, контраст AA)
- [ ] `npx playwright test` — 34/34
- [ ] `git status` — чисто; коммит содержит только ожидаемые изменения
- [ ] `docs/qa/review-stage0.md` — вердикт PASS; Medium N-1/N-2 закрыты
- [ ] данных пользователя нет в репозитории; секретов нет
- [ ] `docs/automation/open-issues.md` — нет незакрытых blocker

## CI (после получения scope `workflow`)
- [ ] `gh auth refresh -h github.com -s workflow`
- [ ] `powershell -File scripts/enable-ci.ps1`
- [ ] `gh run list --limit 3` — прогон зелёный (typecheck, unit+coverage, i18n, build+check, e2e)

## 2. Локальная приёмка (до публикации)
- [ ] `node scripts/serve.js` (порт 4173): новый профиль → программа → подход с дробным весом «12,5» → сохранение
- [ ] Recovery: битый `gymbook.v1` → баннер, скачивание, повторный reload — баннер на месте
- [ ] После финиша подходы не добавляются
- [ ] Офлайн: SW активирован, offline reload, каталоги упражнений/программ открываются
- [ ] EN: настройки → English, дробный ввод показывает «12.5»

## 3. Публикация (только GitHub Pages, вручную)
1. `git push origin main` (если ещё не отправлен)
2. `git subtree push --prefix public origin gh-pages`
3. Дождаться сборки Pages (~1 мин), затем:
   - [ ] `node scripts/smoke-prod.mjs` — Итог: OK
   - [ ] asset match: локальный `index-*.js` == live
   - [ ] открыть сайт на телефоне: установка PWA, офлайн-режим

## 4. Пост-деплой
- [ ] Обновить README (версия/дата релиза), коммит
- [ ] Записать релиз в `docs/release/history.md` (commit, asset hash, дата)
- [ ] При проблемах: откат через `git revert`/повторный `subtree push` предыдущего `public/`

## Ограничения
- Никаких production-изменений схемы или миграций в этом релизе.
- Деплой выполняет только Lead по явному разрешению человека; фоновые автоматизации — нет.
