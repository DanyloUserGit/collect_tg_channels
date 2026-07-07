const tg = require('./telegramClient');
const { detectLanguage } = require('./languageDetect');
const { MIN_SUBSCRIBERS, MAX_POST_AGE_HOURS, ALLOWED_LANGUAGES } = require('./config');

async function evaluateChannel(chat, topic) {
  const username = chat.username;

  const fullInfo = await tg.getChannelFullInfo(chat);
  if (!fullInfo) return null;

  if (fullInfo.subscribers < MIN_SUBSCRIBERS) return null;
  if (!fullInfo.hasComments) return null;

  const lastPost = await tg.getLastPost(chat);
  if (!lastPost || !lastPost.date) return null;

  const ageHours = (Date.now() - lastPost.date.getTime()) / (1000 * 60 * 60);
  if (ageHours > MAX_POST_AGE_HOURS) return null;

  const combinedText = `${fullInfo.about} ${lastPost.text}`;

  // Тримаємо тільки укр- або рос-мовні канали (регіон більше не фільтруємо)
  const language = detectLanguage(combinedText);
  if (!ALLOWED_LANGUAGES.includes(language)) return null;


  // Публічні канали мають @username -> звичайне посилання.
  // Приватні/закриті канали позначені лише інвайт-лінком (t.me/+... або t.me/joinchat/...)
  const link = username
    ? `https://t.me/${username}`
    : await getInviteLink(chat, fullInfo);

  if (!link) return null; // немає жодного способу перейти в канал — сенсу зберігати рядок нема

  return {
    title: chat.title,
    username: username || null,
    link,
    isPrivate: !username,
    subscribers: fullInfo.subscribers,
    topic,
    language,
    lastPostDate: lastPost.date.toISOString(),
    hasComments: true
  };
}

// Дістає інвайт-лінк для каналів без публічного @username.
// Джерело — fullChat.exportedInvite, який telegramClient.js кладе в fullInfo.inviteLink.
// Telegram віддає його не завжди (тільки якщо в акаунта є до нього доступ),
// тож для частини приватних каналів лінки просто не буде — це очікувано.
async function getInviteLink(chat, fullInfo) {
  return (fullInfo && fullInfo.inviteLink) || null;
}

module.exports = { evaluateChannel };