const fs = require('fs-extra');
const { STATE_FILE } = require('./config');

class StateManager {
  constructor() {
    this.state = {
      processedQueries: {},
      seenUsernames: {},
      collectedCount: 0,
      queryIndex: 0
    };
  }

  async load() {
    if (await fs.pathExists(STATE_FILE)) {
      try {
        this.state = await fs.readJson(STATE_FILE);
        console.log(`[state] Завантажено стан: queryIndex=${this.state.queryIndex}, зібрано=${this.state.collectedCount}`);
      } catch (e) {
        console.warn('[state] Не вдалося прочитати state.json, стартуємо з нуля:', e.message);
      }
    } else {
      console.log('[state] Файл стану не знайдено, стартуємо з нуля');
    }
    return this.state;
  }

  async save() {
    try {
      await fs.ensureFile(STATE_FILE);
      await fs.writeJson(STATE_FILE, this.state, { spaces: 2 });
    } catch (e) {
      console.error('[state] Помилка збереження стану:', e.message);
    }
  }

  isQueryDone(queryKey) {
    return !!this.state.processedQueries[queryKey];
  }

  markQueryDone(queryKey) {
    this.state.processedQueries[queryKey] = true;
  }

  hasSeenUsername(username) {
    return !!this.state.seenUsernames[username];
  }

  markUsernameSeen(username) {
    this.state.seenUsernames[username] = true;
  }

  incrementCollected() {
    this.state.collectedCount += 1;
  }

  get collectedCount() {
    return this.state.collectedCount;
  }

  set queryIndex(v) {
    this.state.queryIndex = v;
  }

  get queryIndex() {
    return this.state.queryIndex;
  }
}

module.exports = new StateManager();
