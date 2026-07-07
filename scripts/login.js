// Виконати ОДИН РАЗ локально (не в Docker): node scripts/login.js
// Потрібні TG_API_ID / TG_API_HASH у .env (можна прямо в корені проєкту).
require('dotenv').config();
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const input = require('input');

(async () => {
  const apiId = parseInt(process.env.TG_API_ID, 10);
  const apiHash = process.env.TG_API_HASH;

  if (!apiId || !apiHash) {
    console.error('Задайте TG_API_ID та TG_API_HASH у .env (отримати на https://my.telegram.org)');
    process.exit(1);
  }

  const client = new TelegramClient(new StringSession(''), apiId, apiHash, {
    connectionRetries: 5
  });

  await client.start({
    phoneNumber: async () => await input.text('Номер телефону (у форматі +380...): '),
    password: async () => await input.text('Пароль двофакторної автентифікації (якщо є): '),
    phoneCode: async () => await input.text('Код з Telegram: '),
    onError: (err) => console.error(err)
  });

  console.log('\nУспішний логін!\n');
  console.log('Додайте це значення у .env як TG_SESSION_STRING:\n');
  console.log(client.session.save());
  console.log('\n');

  await client.disconnect();
  process.exit(0);
})();
