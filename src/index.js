const tg = require('./telegramClient');
const sheets = require('./googleSheets');
const state = require('./stateManager');
const { evaluateChannel } = require('./collector');
const { buildQueryQueue, TARGET_ROWS } = require('./config');

let shuttingDown = false;

async function main() {
  console.log('=== Telegram Channel Collector ===');

  await state.load();
  await sheets.init();
  await tg.init();

  const existingUsernames = await sheets.getExistingUsernames();
  for (const u of existingUsernames) state.markUsernameSeen(u);
  const actualRowCount = await sheets.getRowCount();
  if (actualRowCount > state.collectedCount) {
    state.state.collectedCount = actualRowCount;
  }
  console.log(`[init] У таблиці вже ${actualRowCount} рядків, seen usernames: ${existingUsernames.size}`);

  const queryQueue = buildQueryQueue();

  for (let i = state.queryIndex; i < queryQueue.length; i++) {
    if (shuttingDown) break;
    if (state.collectedCount >= TARGET_ROWS) {
      console.log(`[main] Досягнуто цільової кількості рядків: ${TARGET_ROWS}`);
      break;
    }

    const { topic, query } = queryQueue[i];
    const queryKey = `${topic}::${query}`;

    if (state.isQueryDone(queryKey)) {
      state.queryIndex = i + 1;
      continue;
    }

    console.log(`[main] Запит "${query}" (тема: ${topic}) [${i + 1}/${queryQueue.length}]`);

    try {
      const chats = await tg.searchChannels(query);

      for (const chat of chats) {
        if (shuttingDown) break;
        if (state.collectedCount >= TARGET_ROWS) break;
        if (state.hasSeenUsername(chat.username)) continue;

        state.markUsernameSeen(chat.username);

        try {
          const row = await evaluateChannel(chat, topic);
          if (row) {
            await sheets.appendRow(row);
            state.incrementCollected();
            console.log(`  [+] @${row.username} (${row.subscribers} підп., ${row.language}) -> всього ${state.collectedCount}`);
          }
        } catch (err) {
          console.warn(`  [!] Помилка обробки @${chat.username}: ${err.message}`);
        }
      }

      state.markQueryDone(queryKey);
      state.queryIndex = i + 1;
    } catch (err) {
      console.error(`[main] Помилка запиту "${query}": ${err.message}. Стан збережено, ця тема буде повторена пізніше.`);
    }

    await state.save();
  }

  await state.save();
  await tg.disconnect();
  console.log(`[main] Завершено. Зібрано рядків: ${state.collectedCount}`);
  process.exit(0);
}

async function gracefulShutdown(signal) {
  console.log(`[shutdown] Отримано ${signal}, зберігаємо стан...`);
  shuttingDown = true;
  await state.save();
  process.exit(0);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

process.on('uncaughtException', async (err) => {
  console.error('[fatal] uncaughtException:', err);
  await state.save();
  process.exit(1); // docker-compose restart:unless-stopped підніме контейнер знову
});

process.on('unhandledRejection', async (err) => {
  console.error('[fatal] unhandledRejection:', err);
  await state.save();
  process.exit(1);
});

main().catch(async (err) => {
  console.error('[fatal] main() failed:', err);
  await state.save();
  process.exit(1);
});
