# GymBook 1.2 — готово к деплою

**Живой сайт:** https://tukhatukha01-lang.github.io/gymbook/
**Репозиторий:** https://github.com/tukhatukha01-lang/gymbook

Офлайн-дневник тренировок и питания: один HTML-файл с приложением, PWA-манифест,
service worker и локальные шрифты. Никакого бэкенда и сборки — только статика.

## Что внутри

```
gymbook/
├─ public/                  # всё, что отдаётся браузеру (корень сайта)
│  ├─ index.html            # само приложение (HTML + CSS + JS)
│  ├─ manifest.webmanifest  # PWA-манифест
│  ├─ sw.js                 # service worker: офлайн + обновления
│  ├─ offline.html          # заглушка, если сети нет и кэш пуст
│  ├─ 404.html              # редирект на главную
│  ├─ icons/                # иконки 192/512/maskable
│  └─ fonts/                # Manrope 500–800 (woff2, локально)
├─ deploy/default.conf.template  # конфиг nginx (порт, кэш, CSP)
├─ Dockerfile               # образ nginx для Railway/любого Docker-хостинга
├─ railway.toml             # healthcheck и рестарт-политика Railway
├─ scripts/serve.js         # локальный сервер без зависимостей
├─ scripts/check.js         # статическая проверка сборки
├─ scripts/make-zip.ps1     # сборка zip для ручной установки
├─ index.html               # Vite-точка входа нового приложения (Sprint 1)
├─ vite.config.mts          # конфиг Vite + Preact
├─ src/                     # исходники нового приложения (TypeScript + Preact)
│  ├─ main.tsx              #   точка монтирования
│  ├─ types.ts              #   типы доменной модели
│  ├─ domain/               #   чистая доменная логика (прогрессия, калории, дневник, …)
│  ├─ data/                 #   слой данных (localStorage, демо-данные)
│  ├─ ui/                   #   компоненты и экраны (дизайн-система)
│  └─ styles/               #   токены и стили
├─ tests/                   # юнит-тесты Vitest
├─ tsconfig.json            # строгий TypeScript (noEmit)
├─ vitest.config.mts        # конфиг тестов
└─ docs/ci.yml              # готовый CI-конвейер (активируется вручную, см. ниже)
```

## Локальный запуск

```powershell
cd C:\Users\tukha\gymbook
npm install           # один раз: dev-зависимости (TypeScript, Vite, Vitest, Preact)
npm start             # текущий сайт (public/):  http://localhost:4173
npm run dev           # новое приложение (Vite HMR): http://localhost:5173
npm run build         # сборка нового приложения в dist/
npm run preview       # предпросмотр собранного dist/
npm run check         # 50+ проверок статики
npm test              # юнит-тесты доменной логики
npm run typecheck     # проверка типов TypeScript
npm run zip           # dist/gymbook-1.2.0.zip
```

Текущий сайт по-прежнему раздаётся из `public/` без сборки. Новое приложение
(Sprint 1) живёт в `src/` и собирается Vite в `dist/`, но пока не публикуется —
оно заменит `public/`, когда дойдёт до паритета функций.

## Разработка (Sprint 0–1)

Перестройка в сторону GymBook 2.0 (см. ТЗ) идёт слоями, текущий сайт работает как раньше.

**Sprint 0 — фундамент.** Доменная логика вынесена в чистые TypeScript-модули `src/domain/`:

- `progression.ts` — прогрессия нагрузки (авто/по весу, разгрузка, тоннаж);
- `calories.ts` — Mifflin-St Jeor и Katch-McArdle, TDEE, макросы, темп (кг/нед → ккал);
- `backup.ts` — структурная валидация файла резервной копии;
- `diary.ts`, `stats.ts`, `dates.ts` — дневник питания, объёмы/серии, даты.

**Sprint 1 — каркас и дизайн-система.** Новое приложение на Vite + TypeScript + Preact
(`index.html` → `src/main.tsx`), дизайн в стиле apple.com: токены светлой/тёмной темы,
стеклянная нижняя панель, карточки 20 px, hero-число, кольца КБЖУ, сегментированный
переключатель, iOS-списки, `prefers-reduced-motion`. Готовы 5 экранов (остальные — с
пустыми состояниями), переключение темы и демо-данные для предпросмотра.

Готовый CI-конвейер лежит в `docs/ci.yml`: он запускает `npm run check`, `npm run typecheck`
и `npm test`. Чтобы включить его, перенесите файл в `.github/workflows/ci.yml` и запушьте —
для этого токену нужен scope `workflow` (`gh auth refresh -h github.com -s workflow`).
Сам конвейер уже проверен локально теми же командами.

## Что нового в 1.2

- **Таймер отдыха стал надёжным**: хранит время окончания, поэтому продолжает идти после
  перезагрузки и возврата из фона; при возврате сам проверяет, не закончился ли отдых.
- **Защита данных**: приложение помнит дату последней резервной копии и напоминает о ней
  на главной, если копии нет 30+ дней. Экспорт отмечается автоматически.
- **История тренировок с деталями**: нажми на строку — увидишь упражнения, вес, повторы и подходы.
- **Личные рекорды**: в карточке упражнения показывается лучший результат и последняя тренировка.
- **Главная**: кнопка сама меняется на «Продолжить тренировку» или «Тренировка завершена».
- **Удаление истории** теперь просит подтверждение — меньше случайных потерь.

## Что улучшено в 1.1

- **Полный офлайн**: шрифты Manrope лежат в `public/fonts`, приложение не ходит в Google Fonts.
- **PWA**: корректные `start_url`/`scope`, maskable-иконка, ярлыки «Тренировка», «Питание», «Прогресс».
- **Service worker**: версионированный кэш, network-first для страниц, stale-while-revalidate для файлов,
  удаление старых кэшей, fallback на кэш при 4xx/5xx (не только при обрыве сети).
- **Обновления без сюрпризов**: баннер «Доступна новая версия» → кнопка «Обновить».
- **Установка из приложения**: кнопка «📲 Установить приложение» в настройках (Chrome/Edge/Android).
- **Deep links**: `/#work`, `/#food`, `/#stat` открывают нужный раздел (работает в ярлыках PWA).
- **Данные**: `navigator.storage.persist()` — браузер реже удаляет хранилище; напоминание о бэкапе в настройках.
- **Безопасность**: CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`, COOP; `server_tokens off`.
- **Кэширование**: `index.html`, `sw.js`, `manifest.webmanifest` — без кэша, иконки и шрифты — надолго.
- **Доступность**: Lighthouse 100/100/100 (accessibility, best practices, SEO), контраст текста исправлен.
- **Устойчивость**: SPA-fallback, `/healthz` для healthcheck, аккуратные 404 и offline-страницы.

## Данные и приватность

Всё хранится в `localStorage` браузера (`gymbook.v1`), на сервер ничего не уходит.
Сервер отдаёт только статические файлы и не видит тренировки. Резервная копия — JSON-файл
из настроек; её можно импортировать обратно.

## Деплой

Опубликовано на GitHub Pages из ветки `gh-pages`:
**https://tukhatukha01-lang.github.io/gymbook/**

```powershell
npm run deploy        # public/ → ветка gh-pages
```

- [DEPLOY.md](DEPLOY.md) — GitHub Pages, Railway, Docker, Netlify, Cloudflare Pages, VPS.
- Railway: `railway up -y` в этой папке (подробности в DEPLOY.md).

Обновление сайта: `git push` для исходников и `npm run deploy` для статики.
Не забывайте поднимать `VERSION` в `public/sw.js` — иначе у пользователей останется старый кэш.

## Версия

`1.2.0`. При изменении `public/sw.js` или списка файлов поднимайте `VERSION` в `sw.js`
и `version` в `package.json` — `npm run check` следит за совпадением.
