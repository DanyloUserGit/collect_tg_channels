const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { Api } = require('telegram');
const {
  TG_API_ID, TG_API_HASH, TG_SESSION_STRING, REQUEST_DELAY_MS
} = require('./config');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

class TelegramCollectorClient {
  async init() {
    if (!TG_SESSION_STRING) {
      throw new Error(
        'TG_SESSION_STRING порожній. Спочатку виконайте локально: npm run login, ' +
        'скопіюйте отриманий рядок сесії у .env (TG_SESSION_STRING).'
      );
    }
    const session = new StringSession(TG_SESSION_STRING);
    this.client = new TelegramClient(session, TG_API_ID, TG_API_HASH, {
      connectionRetries: 10
    });
    await this.client.connect();
    console.log('[telegram] Підключено');
  }

  async _safeCall(fn, retries = 5) {
    for (let i = 0; i < retries; i++) {
      try {
        return await fn();
      } catch (e) {
        if (e.errorMessage === 'FLOOD' || /FLOOD_WAIT/.test(e.message || '')) {
          const waitSec = e.seconds || 30;
          console.warn(`[telegram] FloodWait: чекаємо ${waitSec}с`);
          await sleep((waitSec + 2) * 1000);
        } else if (i === retries - 1) {
          throw e;
        } else {
          console.warn(`[telegram] Помилка запиту (спроба ${i + 1}/${retries}): ${e.message}`);
          await sleep(3000);
        }
      }
    }
  }

  async searchChannels(query, limit = 50) {
    const result = await this._safeCall(() =>
      this.client.invoke(new Api.contacts.Search({ q: query, limit }))
    );
    await sleep(REQUEST_DELAY_MS);
    if (!result) return [];

    // Раніше сюди пропускались тільки канали з @username. Тепер лишаємо і приватні
    // (без username) канали-broadcast — для них посилання збиратиметься окремо,
    // через exportedInvite у getChannelFullInfo (якщо Telegram його віддає).
    return (result.chats || []).filter(chat =>
      chat.className === 'Channel' && chat.broadcast && !chat.megagroup
    );
  }

  async getChannelFullInfo(channel) {
    const full = await this._safeCall(() =>
      this.client.invoke(new Api.channels.GetFullChannel({ channel }))
    );
    await sleep(REQUEST_DELAY_MS);
    if (!full) return null;

    const fullChat = full.fullChat;
    return {
      subscribers: fullChat.participantsCount || 0,
      hasComments: !!fullChat.linkedChatId,
      about: fullChat.about || '',
      // Telegram віддає exportedInvite лише якщо в акаунта є доступ до інвайт-лінки
      // цього каналу (наприклад, адмінські права чи вже видана лінка). Для приватних
      // каналів, куди акаунт не доданий, це буде null — тоді рядок відсіється в collector.js.
      inviteLink: fullChat.exportedInvite ? fullChat.exportedInvite.link : null
    };
  }

  async getLastPost(channel) {
    const messages = await this._safeCall(() =>
      this.client.getMessages(channel, { limit: 1 })
    );
    await sleep(REQUEST_DELAY_MS);
    if (!messages || messages.length === 0) return null;
    const msg = messages[0];
    return {
      date: msg.date ? new Date(msg.date * 1000) : null,
      text: msg.message || ''
    };
  }

  async disconnect() {
    if (this.client) await this.client.disconnect();
  }
}

module.exports = new TelegramCollectorClient();