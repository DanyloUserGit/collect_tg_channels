# Telegram Channel Collector

Збирає Telegram-канали за критеріями (мова RU/UA, підписники, активність,
відкриті коментарі, тематика) і пише в Google Sheets. Працює в Docker Compose,
резюмується після падіння/рестарту.

## Як це працює (важливо розуміти)

Telegram не надає офіційного API для "пошуку каналів за темою". Скрипт
використовує глобальний пошук Telegram (`contacts.Search`, той самий, що
в самому додатку) за списком ключових слів по темах (див. `src/config.js`,
об'єкт `TOPICS`) — на RU та UA мовах. Це реалістичний робочий підхід, але
не гарантує саме 15000 унікальних каналів з першого запуску — залежить від
того, скільки каналів Telegram видає на кожен запит. За потреби додайте більше
ключових слів у `TOPICS` — це напряму збільшить охоплення.

## Крок 1. Отримати Telegram API credentials

1. Зайдіть на https://my.telegram.org → "API development tools"
2. Створіть застосунок, отримаєте `api_id` та `api_hash`

## Крок 2. Google Sheets

1. Створіть проєкт у Google Cloud Console, увімкніть Google Sheets API
2. Створіть Service Account, згенеруйте JSON-ключ
3. Покладіть ключ у `data/google-service-account.json`
4. Створіть Google Sheets таблицю, скопіюйте `SPREADSHEET_ID` з URL
5. Наддайте доступ до таблиці (Editor) для email сервісного акаунта
   (виду `xxx@xxx.iam.gserviceaccount.com`, є всередині JSON-ключа)

## Крок 3. Локальний логін в Telegram (один раз, поза Docker)

```bash
npm install
cp .env.example .env
# заповніть TG_API_ID / TG_API_HASH у .env
npm run login
```

Скрипт попросить номер телефону і код з Telegram, після чого виведе
`TG_SESSION_STRING` — скопіюйте його в `.env`.

## Крок 4. Заповнити .env

Заповніть усі значення в `.env` (на основі `.env.example`):
`TG_API_ID`, `TG_API_HASH`, `TG_SESSION_STRING`, `SPREADSHEET_ID`,
`GOOGLE_SERVICE_ACCOUNT_KEY` (шлях всередині контейнера — за замовчуванням
`/app/data/google-service-account.json`, тому файл ключа має лежати
в локальній папці `./data/`).

## Крок 5. Запуск у Docker Compose

```bash
docker compose up --build -d
docker compose logs -f
```

## Резюмування після падіння

- Прогрес зберігається в `data/state.json` (які запити вже оброблені,
  які username вже перевірені, скільки рядків зібрано).
- При старті скрипт додатково звіряється з реальним вмістом Google Sheets
  (читає колонку username), тому навіть якщо `state.json` буде втрачено —
  дублі в таблиці не з'являться.
- `docker-compose.yml` має `restart: unless-stopped` — якщо контейнер впаде
  (виняток, втрата з'єднання і т.п.), Docker сам його перезапустить, і скрипт
  продовжить з місця зупинки.
- Щоб зупинити вручну і безпечно: `docker compose stop` (це надішле SIGTERM,
  стан буде збережено коректно).

## Обмеження Google Sheets

Ліміт Google Sheets — 10 млн комірок на файл, тобто 15 000 рядків × 7 колонок
= 105 000 комірок — вміщується без проблем.

## Структура даних (колонки в таблиці)

| Назва каналу | Username | Підписники | Тематика | Мова | Дата останнього поста | Коментарі |

## Налаштування критеріїв

Усе редагується в `.env`:
- `MIN_SUBSCRIBERS` — мінімум підписників (за ТЗ: 500)
- `MAX_POST_AGE_HOURS` — максимальний вік останнього поста в годинах (за ТЗ: 32)
- `TARGET_ROWS` — цільова кількість рядків (за ТЗ: 15000)

Список тем і ключових слів для пошуку — у `src/config.js` (`TOPICS`).
