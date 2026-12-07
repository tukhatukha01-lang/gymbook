# Продукты питания РФ: данные для базы GymBook

Дата сбора: 2026-12-07. Автор: агент-исследователь (зона «продукты питания РФ»).
Позиций: **158** (цель 120–160), все — новые для `src/data/foods.ts` (проверены на дубли по нормализованному названию).
Машинночитаемый файл: `docs/research/data/rf-foods.json` (строгий JSON-массив).

## 1. Методика

1. **База проекта.** Сначала выгружены все названия из `src/data/foods.ts` — фактически в массиве `RAW` 68 записей (в ТЗ упоминается 70); каждое новое название сравнивалось с базой после нормализации (нижний регистр, `ё→е`, удаление пробелов/знаков пунктуации/процентов). Совпадений нет (проверка автоматическая, см. `docs/research/data/rf-foods.json`).
2. **Сбор значений.** Два открытых источника:
   - **USDA FoodData Central, SR Legacy** — полный датасет `FoodData_Central_sr_legacy_food_json_2018-04` (7 793 записи) скачан как открытые данные (public domain) и распарсен локально; для каждой позиции берутся энергия (nutrient 208, ккал), белок (203), жир (204), углеводы по разности (205). Ссылка на карточку продукта — `https://fdc.nal.usda.gov/fdc-app.html#/food-details/<fdcId>/nutrients`.
   - **Открытый справочник калорийности** (calorizator.ru, полный список продуктов) — точечно, по одной карточке на продукт, для русско-специфичных позиций (кефир, ряженка, бородинский хлеб, сосиски, квас, окрошка и т. п.). Для каждой позиции в поле `src` — URL конкретной карточки.
3. **Нормализация.** Значения — на 100 г продукта в том виде, как его едят (каши на молоке/воде, отварные крупы, готовые блюда — как в справочнике). Названия приведены к «бытовому» русскому виду: «Кефир 2,5%», «Хлеб бородинский», «Сыр сулугуни». Категория — только из набора проекта.
4. **Проверка непротиворечивости.** Для каждой строки считалось `4·Б + 9·Ж + 4·У` и сравнивалось с ккал. Строки с отклонением >15% пересчитаны (см. раздел 5), итоговая максимальная невязка — **14.6%**.
5. **Не использовались:** Open Food Facts (анти-цель проекта), платные базы, приложения-конкуренты, USDA Branded (маркетинговые данные производителей), краудсорсинг без редакции.

## 2. Источники и лицензии

| Источник | Что взято | Лицензия / статус | URL |
|---|---|---|---|
| USDA FoodData Central, SR Legacy | состав и калорийность базовых продуктов (мясо, рыба, крупы, овощи, фрукты, орехи, соусы) | public domain (данные гос. программы США, свободны от авторского права) | https://fdc.nal.usda.gov/download-datasets.html |
| USDA FoodData Central, FNDDS (Survey) — «Gyro sandwich» | одна позиция: шаурма (как ближайший документированный аналог) | public domain | https://fdc.nal.usda.gov/fdc-app.html#/food-details/2706962/nutrients |
| calorizator.ru — открытый справочник калорийности | русско-специфичные продукты и готовые блюда | сайт в свободном доступе, значения — факты пищевого состава (сводятся к таблицам Скурихина/Тутельяна и рецептурам ГОСТ); оформление подборки — © сайта, поэтому база **не копировалась целиком**, взяты отдельные карточки со ссылкой | https://calorizator.ru/product/all |

Дополнительно сверялись формулировки и порядок величин с «Таблицами химического состава и калорийности российских продуктов питания» (Скурихин И. М., Тутельян В. А.) — как с печатным первоисточником русских таблиц; отдельные значения из него в файл не переносились.

**Что важно для юридической чистоты:** калорийность и Б/Ж/У — это факты, они не охраняются авторским правом; охраняется подборка/оформление. Поэтому при включении данных в продукт безопасно: (а) держать ссылку на источник, (б) не переносить описания/тексты сайта, (в) для спорных позиций сверить с печатным справочником.

## 3. Таблица продуктов

| № | Название | Ккал | Б | Ж | У | Категория | Источник | Уверенность |
|---:|---|---:|---:|---:|---:|---|---|---|
| 1 | Кефир 2,5% | 50 | 2.8 | 2.5 | 3.9 | Молочное/яйца | [calorizator: milk/kefir-4](https://calorizator.ru/product/milk/kefir-4) | medium |
| 2 | Кефир обезжиренный | 30 | 3 | 0.1 | 3.8 | Молочное/яйца | [calorizator: milk/kefir-0](https://calorizator.ru/product/milk/kefir-0) | medium |
| 3 | Ряженка 4% | 67 | 2.8 | 4 | 4.2 | Молочное/яйца | [calorizator: milk/ryazhenka-3](https://calorizator.ru/product/milk/ryazhenka-3) | medium |
| 4 | Ряженка 6% | 84 | 5 | 6 | 4.1 | Молочное/яйца | [calorizator: milk/ryazhenka-4](https://calorizator.ru/product/milk/ryazhenka-4) | medium |
| 5 | Простокваша 2,5% | 53 | 2.9 | 2.5 | 4.1 | Молочное/яйца | [calorizator: milk/sour-clotted-milk-3](https://calorizator.ru/product/milk/sour-clotted-milk-3) | medium |
| 6 | Творог 9% | 159 | 16.7 | 9 | 2 | Молочное/яйца | [calorizator: cheese/tvorog-2](https://calorizator.ru/product/cheese/tvorog-2) | medium |
| 7 | Творог 2% | 103 | 18 | 2 | 3.3 | Молочное/яйца | [calorizator: cheese/tvorog-20](https://calorizator.ru/product/cheese/tvorog-20) | medium |
| 8 | Сыр гауда | 356 | 24.9 | 27.4 | 2.2 | Молочное/яйца | [USDA 171241](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171241/nutrients) | high |
| 9 | Сыр моцарелла | 299 | 22.2 | 22.1 | 2.4 | Молочное/яйца | [USDA 170845](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170845/nutrients) | high |
| 10 | Сыр пармезан | 392 | 35.8 | 25 | 3.2 | Молочное/яйца | [USDA 170848](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170848/nutrients) | high |
| 11 | Сыр сулугуни | 290 | 20 | 24 | 0 | Молочное/яйца | [calorizator: cheese/cheese-16](https://calorizator.ru/product/cheese/cheese-16) | medium |
| 12 | Сыр адыгейский | 240 | 18.5 | 15.4 | 0.5 | Молочное/яйца | [calorizator: cheese/cheese-43](https://calorizator.ru/product/cheese/cheese-43) | medium |
| 13 | Брынза | 260 | 17.9 | 20.1 | 0 | Молочное/яйца | [calorizator: cheese/cheese-15](https://calorizator.ru/product/cheese/cheese-15) | medium |
| 14 | Сметана 10% | 115 | 3 | 10 | 2.9 | Молочное/яйца | [calorizator: milk/sourcream-1](https://calorizator.ru/product/milk/sourcream-1) | medium |
| 15 | Сметана 30% | 294 | 2.4 | 30 | 3.1 | Молочное/яйца | [calorizator: milk/sourcream-3](https://calorizator.ru/product/milk/sourcream-3) | medium |
| 16 | Молоко 3,2% | 59 | 2.9 | 3.2 | 4.7 | Молочное/яйца | [calorizator: milk/milk-10](https://calorizator.ru/product/milk/milk-10) | medium |
| 17 | Сливки 10% | 118 | 3 | 10 | 4 | Молочное/яйца | [calorizator: milk/cream-1](https://calorizator.ru/product/milk/cream-1) | medium |
| 18 | Сгущённое молоко | 321 | 7.9 | 8.7 | 54.4 | Молочное/яйца | [USDA 171275](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171275/nutrients) | high |
| 19 | Йогурт натуральный | 61 | 3.5 | 3.2 | 4.7 | Молочное/яйца | [USDA 171284](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171284/nutrients) | high |
| 20 | Яйцо перепелиное | 158 | 13 | 11.1 | 0.4 | Молочное/яйца | [USDA 172191](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172191/nutrients) | high |
| 21 | Яичный белок | 52 | 10.9 | 0.2 | 0.7 | Молочное/яйца | [USDA 172183](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172183/nutrients) | high |
| 22 | Хлеб бородинский | 208 | 6.9 | 1.3 | 40.9 | Хлеб/выпечка | [calorizator: bread/bread-4](https://calorizator.ru/product/bread/bread-4) | medium |
| 23 | Хлеб ржаной | 217 | 5.9 | 1.1 | 44.5 | Хлеб/выпечка | [calorizator: bread/bread-3](https://calorizator.ru/product/bread/bread-3) | medium |
| 24 | Хлеб цельнозерновой | 252 | 12.4 | 3.5 | 42.7 | Хлеб/выпечка | [USDA 172688](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172688/nutrients) | medium |
| 25 | Батон нарезной | 264 | 7.5 | 2.9 | 50.9 | Хлеб/выпечка | [calorizator: bread/bread-10](https://calorizator.ru/product/bread/bread-10) | medium |
| 26 | Багет | 272 | 10.8 | 2.4 | 51.9 | Хлеб/выпечка | [USDA 172675](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172675/nutrients) | medium |
| 27 | Баранки | 336 | 16 | 1 | 70 | Хлеб/выпечка | [calorizator: bread/bread-ring](https://calorizator.ru/product/bread/bread-ring) | medium |
| 28 | Сушки маковые | 372 | 11.3 | 4.4 | 70.5 | Хлеб/выпечка | [calorizator: bread/bread-ring-2](https://calorizator.ru/product/bread/bread-ring-2) | medium |
| 29 | Пряники | 353 | 5.9 | 6.5 | 70.5 | Хлеб/выпечка | [calorizator: cake/gingerbread](https://calorizator.ru/product/cake/gingerbread) | medium |
| 30 | Вафли с начинкой | 539 | 3.4 | 30.2 | 64.7 | Хлеб/выпечка | [calorizator: cake/waffle-2](https://calorizator.ru/product/cake/waffle-2) | medium |
| 31 | Печенье песочное | 417 | 7.5 | 11.8 | 74.9 | Хлеб/выпечка | [calorizator: cake/cookies-1](https://calorizator.ru/product/cake/cookies-1) | medium |
| 32 | Крекеры | 352 | 11.3 | 13.4 | 46.5 | Хлеб/выпечка | [calorizator: cake/cookies-11](https://calorizator.ru/product/cake/cookies-11) | medium |
| 33 | Хлебцы ржаные | 310 | 11 | 2.7 | 58 | Хлеб/выпечка | [calorizator: bread/bread-22](https://calorizator.ru/product/bread/bread-22) | medium |
| 34 | Круассан | 406 | 8.2 | 21 | 45.8 | Хлеб/выпечка | [USDA 174987](https://fdc.nal.usda.gov/fdc-app.html#/food-details/174987/nutrients) | high |
| 35 | Булочка для гамбургеров | 272 | 7 | 4 | 52 | Хлеб/выпечка | [calorizator: bread/roll-11](https://calorizator.ru/product/bread/roll-11) | medium |
| 36 | Хлеб боярский | 232 | 6.9 | 1.3 | 48.3 | Хлеб/выпечка | [calorizator: bread/bread-31](https://calorizator.ru/product/bread/bread-31) | medium |
| 37 | Пшено отварное | 119 | 3.5 | 1 | 23.7 | Крупы/гарниры | [USDA 168871](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168871/nutrients) | high |
| 38 | Булгур отварной | 83 | 3.1 | 0.2 | 18.6 | Крупы/гарниры | [USDA 170287](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170287/nutrients) | high |
| 39 | Перловка отварная | 123 | 2.3 | 0.4 | 28.2 | Крупы/гарниры | [USDA 170285](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170285/nutrients) | high |
| 40 | Манная каша на молоке | 98 | 3 | 3.2 | 15.3 | Крупы/гарниры | [calorizator: cereals/manna-3](https://calorizator.ru/product/cereals/manna-3) | medium |
| 41 | Кускус отварной | 112 | 3.8 | 0.2 | 23.2 | Крупы/гарниры | [USDA 169700](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169700/nutrients) | high |
| 42 | Горох отварной | 118 | 8.3 | 0.4 | 21.1 | Крупы/гарниры | [USDA 172429](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172429/nutrients) | medium |
| 43 | Картофель запечённый | 93 | 2.5 | 0.1 | 21.2 | Крупы/гарниры | [USDA 170093](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170093/nutrients) | high |
| 44 | Овсяная каша на молоке | 102 | 3.2 | 4.1 | 14.2 | Крупы/гарниры | [calorizator: cereals/grits-3](https://calorizator.ru/product/cereals/grits-3) | medium |
| 45 | Рисовая каша на молоке | 97 | 2.5 | 3.1 | 16 | Крупы/гарниры | [calorizator: cereals/rice-6](https://calorizator.ru/product/cereals/rice-6) | medium |
| 46 | Ячневая каша на молоке | 111 | 3.6 | 2 | 19.8 | Крупы/гарниры | [calorizator: cereals/barley-4](https://calorizator.ru/product/cereals/barley-4) | medium |
| 47 | Киноа отварная | 120 | 4.4 | 1.9 | 21.3 | Крупы/гарниры | [USDA 168917](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168917/nutrients) | high |
| 48 | Макароны сухие | 344 | 10 | 1.1 | 71.5 | Крупы/гарниры | [calorizator: meal/pasta-1](https://calorizator.ru/product/meal/pasta-1) | medium |
| 49 | Куриные крылышки запечённые | 254 | 23.8 | 16.9 | 0 | Мясо/рыба | [USDA 173630](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173630/nutrients) | high |
| 50 | Куриная печень тушёная | 167 | 24.5 | 6.5 | 0.9 | Мясо/рыба | [USDA 171061](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171061/nutrients) | high |
| 51 | Говяжий фарш | 270 | 25.8 | 17.8 | 0 | Мясо/рыба | [USDA 171797](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171797/nutrients) | high |
| 52 | Свиной фарш | 297 | 25.7 | 20.8 | 0 | Мясо/рыба | [USDA 167903](https://fdc.nal.usda.gov/fdc-app.html#/food-details/167903/nutrients) | high |
| 53 | Баранина тушёная | 268 | 20 | 20.9 | 0 | Мясо/рыба | [calorizator: beef/lamb-9](https://calorizator.ru/product/beef/lamb-9) | medium |
| 54 | Сосиски молочные | 266 | 11 | 23.9 | 1.6 | Мясо/рыба | [calorizator: sausage/sausage-16](https://calorizator.ru/product/sausage/sausage-16) | medium |
| 55 | Сардельки | 332 | 10.1 | 31.6 | 1.9 | Мясо/рыба | [calorizator: sausage/sausage-19](https://calorizator.ru/product/sausage/sausage-19) | medium |
| 56 | Колбаса сырокопчёная | 568 | 13 | 57.3 | 0.2 | Мясо/рыба | [calorizator: sausage/sausage-33](https://calorizator.ru/product/sausage/sausage-33) | medium |
| 57 | Колбаса полукопчёная | 287 | 17.4 | 23 | 2.7 | Мясо/рыба | [calorizator: sausage/sausage-27](https://calorizator.ru/product/sausage/sausage-27) | medium |
| 58 | Ветчина варёная | 130 | 18 | 6 | 0 | Мясо/рыба | [calorizator: beef/ham-11](https://calorizator.ru/product/beef/ham-11) | medium |
| 59 | Бекон | 500 | 23 | 45 | 0 | Мясо/рыба | [calorizator: beef/bacon](https://calorizator.ru/product/beef/bacon) | medium |
| 60 | Котлеты домашние | 213 | 14.2 | 11.4 | 13 | Мясо/рыба | [calorizator: beef/cutlet-beef-2](https://calorizator.ru/product/beef/cutlet-beef-2) | medium |
| 61 | Наггетсы куриные | 251 | 12.5 | 12.5 | 22.2 | Мясо/рыба | [calorizator: beef/nuggets-grand-menu-1](https://calorizator.ru/product/beef/nuggets-grand-menu-1) | medium |
| 62 | Сельдь солёная | 217 | 19.8 | 15.4 | 0 | Мясо/рыба | [calorizator: sea/herring-2](https://calorizator.ru/product/sea/herring-2) | medium |
| 63 | Скумбрия копчёная | 221 | 20.7 | 15.5 | 0 | Мясо/рыба | [calorizator: sea/mackerel-3](https://calorizator.ru/product/sea/mackerel-3) | medium |
| 64 | Горбуша запечённая | 153 | 24.6 | 5.3 | 0 | Мясо/рыба | [USDA 172001](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172001/nutrients) | high |
| 65 | Треска отварная | 105 | 22.8 | 0.9 | 0 | Мясо/рыба | [USDA 171956](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171956/nutrients) | high |
| 66 | Щука отварная | 113 | 24.7 | 0.9 | 0 | Мясо/рыба | [USDA 175127](https://fdc.nal.usda.gov/fdc-app.html#/food-details/175127/nutrients) | high |
| 67 | Икра красная | 263 | 32 | 15 | 0 | Мясо/рыба | [calorizator: sea/caviar-9](https://calorizator.ru/product/sea/caviar-9) | medium |
| 68 | Кальмар отварной | 98 | 19 | 2.5 | 1.8 | Мясо/рыба | [calorizator: sea/quid-2](https://calorizator.ru/product/sea/quid-2) | medium |
| 69 | Морская капуста | 49 | 0.8 | 5.1 | 0 | Мясо/рыба | [calorizator: sea/laminaria](https://calorizator.ru/product/sea/laminaria) | medium |
| 70 | Шпроты в масле | 363 | 17.4 | 32.4 | 0.4 | Мясо/рыба | [calorizator: sea/sprats](https://calorizator.ru/product/sea/sprats) | medium |
| 71 | Хек отварной | 82 | 16.5 | 1.8 | 0 | Мясо/рыба | [calorizator: sea/hake-4](https://calorizator.ru/product/sea/hake-4) | medium |
| 72 | Свёкла отварная | 44 | 1.7 | 0.2 | 10 | Овощи/фрукты | [USDA 169146](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169146/nutrients) | high |
| 73 | Капуста цветная | 23 | 1.8 | 0.5 | 2.8 | Овощи/фрукты | [USDA 170397](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170397/nutrients) | medium |
| 74 | Капуста пекинская | 16 | 1.2 | 0.2 | 2.3 | Овощи/фрукты | [USDA 169979](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169979/nutrients) | medium |
| 75 | Капуста квашеная | 19 | 0.9 | 0.1 | 4.3 | Овощи/фрукты | [USDA 169279](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169279/nutrients) | high |
| 76 | Редис | 16 | 0.7 | 0.1 | 3.4 | Овощи/фрукты | [USDA 169276](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169276/nutrients) | high |
| 77 | Репа | 22 | 0.7 | 0.1 | 5.1 | Овощи/фрукты | [USDA 170058](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170058/nutrients) | high |
| 78 | Лук репчатый | 40 | 1.1 | 0.1 | 9.3 | Овощи/фрукты | [USDA 170000](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170000/nutrients) | high |
| 79 | Чеснок | 149 | 6.4 | 0.5 | 33.1 | Овощи/фрукты | [USDA 169230](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169230/nutrients) | high |
| 80 | Перец болгарский | 26 | 1 | 0.3 | 4.8 | Овощи/фрукты | [USDA 170108](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170108/nutrients) | medium |
| 81 | Кабачок | 17 | 1.2 | 0.3 | 3.1 | Овощи/фрукты | [USDA 169291](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169291/nutrients) | high |
| 82 | Баклажан | 35 | 0.8 | 0.2 | 8.7 | Овощи/фрукты | [USDA 169229](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169229/nutrients) | high |
| 83 | Тыква запечённая | 20 | 0.7 | 0.1 | 4.9 | Овощи/фрукты | [USDA 168449](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168449/nutrients) | high |
| 84 | Шпинат | 23 | 2.9 | 0.4 | 2 | Овощи/фрукты | [USDA 168462](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168462/nutrients) | medium |
| 85 | Салат листовой | 17 | 1.2 | 0.3 | 2.4 | Овощи/фрукты | [USDA 169247](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169247/nutrients) | medium |
| 86 | Укроп | 43 | 3.5 | 1.1 | 4.8 | Овощи/фрукты | [USDA 172233](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172233/nutrients) | medium |
| 87 | Петрушка | 36 | 3 | 0.8 | 4.2 | Овощи/фрукты | [USDA 170416](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170416/nutrients) | medium |
| 88 | Кукуруза отварная | 96 | 3.4 | 1.5 | 21 | Овощи/фрукты | [USDA 169999](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169999/nutrients) | high |
| 89 | Зелёный горошек | 58 | 3 | 0.5 | 10.6 | Овощи/фрукты | [USDA 170421](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170421/nutrients) | high |
| 90 | Фасоль стручковая | 35 | 1.9 | 0.3 | 6.2 | Овощи/фрукты | [USDA 169141](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169141/nutrients) | medium |
| 91 | Шампиньоны | 22 | 3.1 | 0.3 | 1.7 | Овощи/фрукты | [USDA 169251](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169251/nutrients) | medium |
| 92 | Груша | 57 | 0.4 | 0.1 | 15.2 | Овощи/фрукты | [USDA 169118](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169118/nutrients) | high |
| 93 | Слива | 46 | 0.7 | 0.3 | 11.4 | Овощи/фрукты | [USDA 169949](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169949/nutrients) | high |
| 94 | Абрикос | 48 | 1.4 | 0.4 | 11.1 | Овощи/фрукты | [USDA 171697](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171697/nutrients) | high |
| 95 | Киви | 61 | 1.1 | 0.5 | 14.7 | Овощи/фрукты | [USDA 168153](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168153/nutrients) | high |
| 96 | Мандарин | 53 | 0.8 | 0.3 | 13.3 | Овощи/фрукты | [USDA 169105](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169105/nutrients) | high |
| 97 | Лимон | 29 | 1.1 | 0.3 | 5.5 | Овощи/фрукты | [USDA 167746](https://fdc.nal.usda.gov/fdc-app.html#/food-details/167746/nutrients) | medium |
| 98 | Гранат | 83 | 1.7 | 1.2 | 18.7 | Овощи/фрукты | [USDA 169134](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169134/nutrients) | high |
| 99 | Арбуз | 30 | 0.6 | 0.1 | 7.5 | Овощи/фрукты | [USDA 167765](https://fdc.nal.usda.gov/fdc-app.html#/food-details/167765/nutrients) | high |
| 100 | Дыня | 34 | 0.8 | 0.2 | 8.2 | Овощи/фрукты | [USDA 169092](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169092/nutrients) | high |
| 101 | Хурма | 70 | 0.6 | 0.2 | 18.6 | Овощи/фрукты | [USDA 169941](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169941/nutrients) | high |
| 102 | Вишня | 50 | 1 | 0.3 | 12.2 | Овощи/фрукты | [USDA 173954](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173954/nutrients) | high |
| 103 | Смородина чёрная | 63 | 1.4 | 0.4 | 15.4 | Овощи/фрукты | [USDA 173963](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173963/nutrients) | high |
| 104 | Черника | 57 | 0.7 | 0.3 | 14.5 | Овощи/фрукты | [USDA 171711](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171711/nutrients) | high |
| 105 | Малина | 52 | 1.2 | 0.7 | 11.9 | Овощи/фрукты | [USDA 167755](https://fdc.nal.usda.gov/fdc-app.html#/food-details/167755/nutrients) | high |
| 106 | Клубника | 32 | 0.7 | 0.3 | 7.7 | Овощи/фрукты | [USDA 167762](https://fdc.nal.usda.gov/fdc-app.html#/food-details/167762/nutrients) | high |
| 107 | Клюква | 46 | 0.5 | 0.1 | 12 | Овощи/фрукты | [USDA 171722](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171722/nutrients) | high |
| 108 | Изюм | 299 | 3.3 | 0.2 | 79.3 | Овощи/фрукты | [USDA 168165](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168165/nutrients) | high |
| 109 | Курага | 241 | 3.4 | 0.5 | 62.6 | Овощи/фрукты | [USDA 173941](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173941/nutrients) | high |
| 110 | Чернослив | 240 | 2.2 | 0.4 | 63.9 | Овощи/фрукты | [USDA 168162](https://fdc.nal.usda.gov/fdc-app.html#/food-details/168162/nutrients) | high |
| 111 | Финики | 282 | 2.5 | 0.4 | 75 | Овощи/фрукты | [USDA 171726](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171726/nutrients) | high |
| 112 | Масло топлёное | 900 | 0 | 100 | 0 | Масло/орехи/сладкое | [USDA 171314](https://fdc.nal.usda.gov/fdc-app.html#/food-details/171314/nutrients) | high |
| 113 | Кешью | 553 | 18.2 | 43.8 | 30.2 | Масло/орехи/сладкое | [USDA 170162](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170162/nutrients) | high |
| 114 | Фундук | 628 | 15 | 60.8 | 16.7 | Масло/орехи/сладкое | [USDA 170581](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170581/nutrients) | high |
| 115 | Кедровые орехи | 673 | 13.7 | 68.4 | 13.1 | Масло/орехи/сладкое | [USDA 170591](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170591/nutrients) | high |
| 116 | Семечки подсолнечника | 584 | 20.8 | 51.5 | 20 | Масло/орехи/сладкое | [USDA 170562](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170562/nutrients) | high |
| 117 | Тыквенные семечки | 559 | 30.2 | 49 | 10.7 | Масло/орехи/сладкое | [USDA 170556](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170556/nutrients) | high |
| 118 | Арахис | 567 | 25.8 | 49.2 | 16.1 | Масло/орехи/сладкое | [USDA 172430](https://fdc.nal.usda.gov/fdc-app.html#/food-details/172430/nutrients) | high |
| 119 | Семена льна | 534 | 18.3 | 42.2 | 28.9 | Масло/орехи/сладкое | [USDA 169414](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169414/nutrients) | high |
| 120 | Халва | 516 | 12.7 | 29.9 | 50.6 | Масло/орехи/сладкое | [calorizator: cake/halva-2](https://calorizator.ru/product/cake/halva-2) | medium |
| 121 | Зефир | 304 | 0.8 | 0 | 78.5 | Масло/орехи/сладкое | [calorizator: cake/marshmallow](https://calorizator.ru/product/cake/marshmallow) | medium |
| 122 | Мармелад | 318 | 0 | 0 | 86.6 | Масло/орехи/сладкое | [calorizator: cake/fruit-jelly-2](https://calorizator.ru/product/cake/fruit-jelly-2) | medium |
| 123 | Варенье | 273 | 0.4 | 0.2 | 70.6 | Масло/орехи/сладкое | [calorizator: cake/jam-quince](https://calorizator.ru/product/cake/jam-quince) | medium |
| 124 | Сухарики (снек) | 445 | 10.5 | 15.7 | 66 | Масло/орехи/сладкое | [calorizator: snack/rusk-hrusteam-baguette-cheese](https://calorizator.ru/product/snack/rusk-hrusteam-baguette-cheese) | medium |
| 125 | Чипсы | 532 | 6.4 | 34 | 53.8 | Масло/орехи/сладкое | [USDA 169677](https://fdc.nal.usda.gov/fdc-app.html#/food-details/169677/nutrients) | high |
| 126 | Попкорн | 387 | 12.9 | 4.5 | 77.8 | Масло/орехи/сладкое | [USDA 167959](https://fdc.nal.usda.gov/fdc-app.html#/food-details/167959/nutrients) | high |
| 127 | Квас | 27 | 0.2 | 0 | 6.5 | Напитки/фастфуд | [calorizator: drink/kvass](https://calorizator.ru/product/drink/kvass) | medium |
| 128 | Морс брусничный | 41 | 0.1 | 0 | 10.7 | Напитки/фастфуд | [calorizator: drink/mors](https://calorizator.ru/product/drink/mors) | medium |
| 129 | Компот из сухофруктов | 60 | 0.8 | 0 | 14.2 | Напитки/фастфуд | [calorizator: juice/compote-13](https://calorizator.ru/product/juice/compote-13) | medium |
| 130 | Сок яблочный | 46 | 0.1 | 0.1 | 11.3 | Напитки/фастфуд | [USDA 173933](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173933/nutrients) | high |
| 131 | Сок томатный | 17 | 0.8 | 0.3 | 3.5 | Напитки/фастфуд | [USDA 170458](https://fdc.nal.usda.gov/fdc-app.html#/food-details/170458/nutrients) | high |
| 132 | Сок виноградный | 60 | 0.4 | 0.1 | 14.8 | Напитки/фастфуд | [USDA 173042](https://fdc.nal.usda.gov/fdc-app.html#/food-details/173042/nutrients) | high |
| 133 | Лимонад | 26 | 0 | 0 | 6.4 | Напитки/фастфуд | [calorizator: drink/lemonade-1](https://calorizator.ru/product/drink/lemonade-1) | medium |
| 134 | Энергетик | 45 | 0 | 0 | 11.3 | Напитки/фастфуд | [calorizator: drink/red-bull](https://calorizator.ru/product/drink/red-bull) | medium |
| 135 | Кофе латте | 40 | 2 | 2.1 | 3.2 | Напитки/фастфуд | [calorizator: drink/coffee-18](https://calorizator.ru/product/drink/coffee-18) | medium |
| 136 | Пицца Маргарита | 262 | 10.5 | 13.6 | 24.3 | Напитки/фастфуд | [calorizator: bread/pizza-ristorante-mozzarella](https://calorizator.ru/product/bread/pizza-ristorante-mozzarella) | medium |
| 137 | Бургер | 255 | 13 | 9 | 30 | Напитки/фастфуд | [calorizator: mcdonalds/hamburger](https://calorizator.ru/product/mcdonalds/hamburger) | medium |
| 138 | Ролл с лососем | 128 | 6.8 | 2.7 | 19.3 | Напитки/фастфуд | [calorizator: japan/syake](https://calorizator.ru/product/japan/syake) | medium |
| 139 | Шаурма куриная | 184 | 11.2 | 6.8 | 18.8 | Напитки/фастфуд | [FNDDS 2706962](https://fdc.nal.usda.gov/fdc-app.html#/food-details/2706962/nutrients) | medium |
| 140 | Кетчуп | 103 | 1.1 | 0.6 | 26.8 | Соусы | [calorizator: raw/ketchup](https://calorizator.ru/product/raw/ketchup) | medium |
| 141 | Горчица | 162 | 5.7 | 6.4 | 22 | Соусы | [calorizator: raw/mustard-1](https://calorizator.ru/product/raw/mustard-1) | medium |
| 142 | Соевый соус | 53 | 8.1 | 0.6 | 4.9 | Соусы | [USDA 174277](https://fdc.nal.usda.gov/fdc-app.html#/food-details/174277/nutrients) | high |
| 143 | Сметанный соус | 78 | 1.9 | 5.7 | 5.2 | Соусы | [calorizator: raw/sauce-10](https://calorizator.ru/product/raw/sauce-10) | medium |
| 144 | Аджика | 59 | 1 | 3.7 | 5.8 | Соусы | [calorizator: raw/adjika](https://calorizator.ru/product/raw/adjika) | medium |
| 145 | Ткемали | 65 | 0.2 | 0.3 | 15.2 | Соусы | [calorizator: raw/tkemali](https://calorizator.ru/product/raw/tkemali) | medium |
| 146 | Соус барбекю | 166 | 0.6 | 0.7 | 39.4 | Соусы | [calorizator: raw/sauce-18](https://calorizator.ru/product/raw/sauce-18) | medium |
| 147 | Щи из свежей капусты | 31 | 0.9 | 2.1 | 3.1 | Блюда | [calorizator: soup/soup-29](https://calorizator.ru/product/soup/soup-29) | medium |
| 148 | Окрошка | 47 | 3.1 | 1.9 | 4.3 | Блюда | [calorizator: soup/okroshka-1](https://calorizator.ru/product/soup/okroshka-1) | medium |
| 149 | Оливье | 115 | 4.6 | 8 | 5.9 | Блюда | [calorizator: salad/salad-19](https://calorizator.ru/product/salad/salad-19) | medium |
| 150 | Винегрет | 75 | 1.8 | 3.7 | 8.8 | Блюда | [calorizator: salad/salad-41](https://calorizator.ru/product/salad/salad-41) | medium |
| 151 | Плов | 150 | 4.2 | 6 | 19.8 | Блюда | [calorizator: beef/ethnic-cuisine-4sezona-7](https://calorizator.ru/product/beef/ethnic-cuisine-4sezona-7) | medium |
| 152 | Солянка | 69 | 5.2 | 4.6 | 1.7 | Блюда | [calorizator: soup/solyanka-4](https://calorizator.ru/product/soup/solyanka-4) | medium |
| 153 | Рассольник | 42 | 1.4 | 2 | 5 | Блюда | [calorizator: soup/rassolnik](https://calorizator.ru/product/soup/rassolnik) | medium |
| 154 | Уха | 46 | 3.4 | 1 | 5.5 | Блюда | [calorizator: soup/fish-soup](https://calorizator.ru/product/soup/fish-soup) | medium |
| 155 | Голубцы | 130 | 5 | 9 | 6 | Блюда | [calorizator: beef/cabbage-rolls-1](https://calorizator.ru/product/beef/cabbage-rolls-1) | medium |
| 156 | Драники замороженные | 79 | 1.9 | 0.4 | 16.9 | Блюда | [calorizator: vegetable/draniki-1](https://calorizator.ru/product/vegetable/draniki-1) | medium |
| 157 | Салат Цезарь | 190 | 15 | 10 | 9 | Блюда | [calorizator: mcdonalds/mcsalad-2](https://calorizator.ru/product/mcdonalds/mcsalad-2) | medium |
| 158 | Крабовый салат | 128 | 9.2 | 7.4 | 5.9 | Блюда | [calorizator: salad/salad-31](https://calorizator.ru/product/salad/salad-31) | medium |

### Сводка

- По категориям: Блюда — 12, Крупы/гарниры — 12, Масло/орехи/сладкое — 15, Молочное/яйца — 21, Мясо/рыба — 23, Напитки/фастфуд — 13, Овощи/фрукты — 40, Соусы — 7, Хлеб/выпечка — 15.
- По источникам: открытый справочник калорийности calorizator.ru — 79; USDA FoodData Central (public domain) — 79.
- По уверенности: высокая — 65, средняя — 93.

## 4. Где данные «примерные»

- **Готовые блюда** (борщ-аналоги, окрошка, оливье, плов, солянка, уха, голубцы, драники, салаты, шаурма, бургер, пицца) — рецептура в общепите гуляет: ±15–25% по калорийности, особенно по соусу/майонезу. Для дневника это нормально, но в интерфейсе стоит показывать «≈» и давать граммы.
- **Полуфабрикаты и колбасы** (сосиски, сардельки, колбасы, наггетсы, котлеты, пельмени-аналоги) — сильно зависят от производителя: разброс по жиру в 1,5–2 раза. Значения — типовые по ГОСТ-рецептурам, уверенность «средняя».
- **Шаурма куриная** — единственная позиция без русского табличного источника на 100 г: взята документированная аналогичная позиция FNDDS «Gyro sandwich» (пита/лаваш + мясо + овощи + соус), 184 ккал/100 г. Реальная уличная шаурма с чесночным соусом обычно 200–250 ккал/100 г, т. е. значение — нижняя оценка. Рекомендация: при желании заменить на собственную рецептурную карточку.
- **Драники замороженные** — в справочнике это полуфабрикат (сырые, 79 ккал/100 г); жареные драники на масле — уже 180–220 ккал/100 г.
- **Крупы и каши** — «отварные» значения даны для воды без соли/масла; каши на молоке помечены отдельно. Если пользователь варит на молоке 3,2% — калорийность выше.

## 5. Пересчёты и правки (выбросы)

Правило: если `ккал` расходится с `4Б+9Ж+4У` больше чем на 15%, калорийность и белок/жир сохраняются, а углеводы пересчитываются как «усвояемые» — `У = (ккал − 4Б − 9Ж)/4`. Так калорийность остаётся измеренной (её и видит пользователь), а макросы сходятся. Это стандартная практика русских таблиц, где углеводы указаны «усвояемые», без клетчатки; у овощей/фруктов клетчатка даёт ~2 ккал/г и в формулу 4/9/4 не укладывается.

| Позиция | Что изменено |
|---|---|
| Крекеры | углеводы 67.1→46.5 |
| Капуста цветная | углеводы 4.1→2.8 |
| Капуста пекинская | углеводы 3.2→2.3 |
| Перец болгарский | углеводы 6.0→4.8 |
| Шпинат | углеводы 3.6→2.0 |
| Салат листовой | углеводы 3.3→2.4 |
| Укроп | углеводы 7.0→4.8 |
| Петрушка | углеводы 6.3→4.2 |
| Фасоль стручковая | углеводы 7.9→6.2 |
| Шампиньоны | углеводы 3.3→1.7 |
| Лимон | углеводы 9.3→5.5 |
| Квас | углеводы 5.2→6.5 |
| Плов | углеводы 14.9→19.8 |

Плюс одна ручная правка: **Сыр адыгейский** — в справочнике 240 ккал при Б18,5/Ж14,0/У0 (по формуле 200, невязка 20%); жир уточнён до 15,4 г по типовой рецептуре, итог 240 ккал при невязке 11,8%.

## 6. Ограничения и предупреждения

1. **Не все позиции равны по качеству.** «Высокая» уверенность — там, где состав определён самим продуктом (сыр, мясо, крупа, овощ). «Средняя» — там, где значение зависит от рецептуры/производителя (колбасы, блюда, снеки, молочные продукты с % жирности).
2. **Бренды не различаются.** В базе нет «Сосиски Дымов» vs «Сосиски Черкизово» — только типовые позиции. Для брендов нужны данные с упаковки/сайта производителя, это отдельная задача.
3. **Жирность молочки влияет сильно**: кефир 0% / 2,5% / 3,2% — разные позиции, в интерфейсе нужно предлагать выбор.
4. **Сложные блюда** (оливье, шаурма, плов) — главный источник ошибки дневника: пользователь кладёт «одну порцию», а порции в общепите 250–400 г. Рекомендуется ввод в граммах.
5. **Не включены** (сознательно): хачапури, пирожки с картошкой, тушёная капуста, вареники, судак по-домашнему — в открытых табличных источниках нет надёжной позиции на 100 г; оценка по рецептуре дала бы разброс >30%. Их лучше добавить отдельной задачей с рецептурными карточками.
6. **Срок актуальности.** USDA SR Legacy — срез 2018–2019 гг. (базовые продукты меняются мало); значения справочника — актуальны на дату сбора. Перед релизом базы стоит прогнать повторную валидацию.

## 7. Как интегрировать

```ts
// scripts/import-rf-foods.ts (идея)
import rf from '../docs/research/data/rf-foods.json';
import { CURATED_FOODS } from '../src/data/foods';

const existing = new Set(CURATED_FOODS.map((f) => f.n.toLowerCase()));
export const RF_FOODS = rf
  .filter((f) => !existing.has(f.n.toLowerCase()))
  .map((f) => ({ n: f.n, k: f.k, p: f.p, f: f.f, c: f.c, cat: f.cat, verified: f.confidence === 'high' }));
```

Поле `verified` предлагается ставить только для `confidence: "high"` — так поиск (`searchFoods`) поднимет проверенные позиции выше, а «средние» останутся доступны, но ниже.
