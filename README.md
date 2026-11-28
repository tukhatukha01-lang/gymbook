# GymBook 2.0 — офлайн-дневник тренировок и питания

**Живой сайт:** https://tukhatukha01-lang.github.io/gymbook/
**Репозиторий:** https://github.com/tukhatukha01-lang/gymbook

GymBook — PWA-дневник тренировок и питания: готовые программы с научным обоснованием,
прогрессия нагрузки, калькулятор калорий и макросов, дневник еды. Работает полностью
офлайн, без бэкенда и аккаунтов — данные хранятся в `localStorage` браузера.

Стек: **Vite + TypeScript + Preact**, дизайн-система в стиле apple.com, PWA через
`vite-plugin-pwa` (service worker, офлайн-кэш, установка на главный экран).

## Что внутри

```
gymbook/
├─ index.html               # Vite-точка входа
├─ vite.config.mts          # Vite + Preact + vite-plugin-pwa (сборка в public/)
├─ app-public/              # статические PWA-ассеты (копируются в сборку)
│  ├─ icons/                #   иконки 192/512/maskable
│  ├─ robots.txt, 404.html
│  └─ _headers, .nojekyll
├─ public/                  # собранное приложение (корень GitHub Pages, генерируется npm run build)
├─ src/
│  ├─ main.tsx              #   точка монтирования
│  ├─ types.ts              #   типы доменной модели
│  ├─ domain/               #   чистая логика: progression, calories, diary, plates,
│  │                        #   foodText, programs, stats, dates, workout, backup
│  ├─ data/                 #   данные и мутации: db, foods, programs, demo, mutations, workout
│  ├─ ui/                   #   компоненты и экраны (App, Home, Workout, Programs, Nutrition, Progress)
│  └─ styles/               #   tokens.css + app.css
├─ tests/                   # 84 юнит-теста Vitest
├─ scripts/                 # serve.js, check.js, make-zip.ps1, deploy-pages.ps1, fetch-exercises.mjs
├─ tsconfig.json, vitest.config.mts
└─ docs/ci.yml              # готовый CI-конвейер (активируется вручную)
```

## Локальный запуск

```powershell
cd C:\Users\tukha\gymbook
npm install           # один раз
npm run dev           # Vite HMR: http://localhost:5173
npm run build         # сборка в public/
npm run preview       # предпросмотр сборки
npm start             # собранный сайт: http://localhost:4173
npm test              # юнит-тесты
npm run typecheck     # проверка типов
npm run check         # проверка собранного приложения (25 проверок)
```

## Что умеет 2.0

- **Тренировка**: выбор дня, упражнения с подсказкой прогрессии (авто/по весу/разгрузка),
  таймер отдыха, разминочные подходы и калькулятор блинов по нажатию на упражнение.
- **Питание**: норма по темпу (кг/нед) с ограничителями, пресеты макросов, база 60+ продуктов,
  дневник с поиском и добавлением по граммовке, быстрый ввод текстом («2 яйца и тост»).
- **Программы**: анкета с рекомендацией, каталог из 13 готовых программ, конструктор своей.
- **Прогресс**: график объёма по неделям, личные рекорды с оценкой 1ПМ, календарь, история.
- **Дизайн-система**: токены светлой/тёмной темы, стеклянная нижняя панель, кольца КБЖУ,
  bottom sheet, iOS-списки, `prefers-reduced-motion`, deep links `/#work` и др.

## Внешняя база упражнений (обогащение данных)

В приложении есть каталог **876 упражнений** из открытого датасета
[`yuhonas/free-exercise-db`](https://github.com/yuhonas/free-exercise-db) (Public Domain).
Открывается: **Программы → «База упражнений»**. У каждого упражнения — оборудование, уровень,
основные и вспомогательные мышцы (по-русски), техника и картинка. Названия и инструкции —
на английском (это внешний каталог), русские подписи у мышц/оборудования/уровня.

Данные лежат в `src/data/exercises.json` и при сборке превращаются в контент-хэшированный
ассет `assets/exercises-<hash>.json` (грузится по требованию, кэшируется service worker'ом,
в JS-бандл не попадает — при изменении данных меняется имя файла, поэтому кэш не залипает). Обновить каталог:

```powershell
npm run enrich:exercises   # скачивает датасет и пересобирает app-public/exercises.json
```

Скрипт `scripts/fetch-exercises.mjs` идемпотентен: тот же источник → тот же результат.
Это «ручной импорт» из ТЗ (режим без Agent-Reach): публичный датасет читается напрямую с GitHub,
поэтому не нужны ни установка скраперов, ни доступ к логинам браузера.

### База продуктов (Open Food Facts)

**Питание → «База продуктов»** — каталог из ~1280 продуктов из Open Food Facts (публичный API
без ключа): базовые категории + выборка российских продуктов (`countries_tags_en=russia`, ~450
названий на кириллице). Поиск по названию, бренду и штрихкоду; в карточке — КБЖУ на 100 г, фото
и добавление в дневник с выбором приёма пищи и граммовки. Сборка:

```powershell
npm run enrich:products   # тянет несколько категорий OFF → src/data/products.json
```

Скрипт валидирует макросы (калории ≈ 4Б+9Ж+4У, допуск) и кэширует ответы OFF; API жёстко
лимитирует, поэтому запросы идут с паузами и повторами. Каталог собирается в контент-хэшированный
ассет `assets/products-<hash>.json` и грузится по требованию.

### Библиотека программ (liftosaur)

**Программы → «Внешние программы»** — 17 известных программ (Starting Strength, GZCLP, Reddit PPL,
PHUL, PHAT, nSuns, Madcow, Texas Method, 5/3/1 BBB и др.) из открытого проекта
[liftosaur](https://github.com/astashov/liftosaur) (MIT). Reddit r/Fitness закрыт антиботом (403),
а liftosaur содержит те же программы. Упражнения переведены на русский, веса пересчитаны lb→кг;
кнопка «Скопировать в мои» переносит программу в личные.

```powershell
npm run enrich:programs   # парсит DSL liftosaur → src/data/programs-external.json
```

Сборка аналогично отдаётся контент-хэшированным ассетом `assets/programs-external-<hash>.json`.

## Данные и приватность

Всё хранится в `localStorage` браузера (`gymbook.v1`), на сервер ничего не уходит.
Сервер отдаёт только статические файлы. Резервная копия — JSON-файл из настроек.

## Деплой

Опубликовано на GitHub Pages из ветки `gh-pages`:
**https://tukhatukha01-lang.github.io/gymbook/**

```powershell
npm run deploy        # build → public/ → ветка gh-pages
```

- [DEPLOY.md](DEPLOY.md) — GitHub Pages, Railway, Docker, Netlify, Cloudflare Pages, VPS.

## CI

Готовый конвейер лежит в `docs/ci.yml` (`check` + `typecheck` + `test`). Чтобы включить,
перенесите в `.github/workflows/ci.yml` и запушьте — для этого токену нужен scope
`workflow` (`gh auth refresh -h github.com -s workflow`).

## Версия

`2.0.0`. При изменении исходников пересобирайте `npm run build`; версия в `package.json`.
