const { google } = require('googleapis');
const { GOOGLE_SERVICE_ACCOUNT_KEY, SPREADSHEET_ID, SHEET_NAME } = require('./config');

// Google Sheets API вимагає одинарні лапки навколо назви листа,
// якщо вона містить пробіли або спецсимволи (напр. "TG Channels").
function quoteSheetName(name) {
  return `'${name.replace(/'/g, "''")}'`;
}
const QUOTED_SHEET = quoteSheetName(SHEET_NAME);

const HEADERS = [
  'Назва каналу',
  'Username (посилання)',
  'Кількість підписників',
  'Тематика',
  'Мова (RU/UA/MIX)',
  'Дата та час останнього поста',
  'Наявність коментарів'
];

class SheetsClient {
  async init() {
    const auth = new google.auth.GoogleAuth({
      keyFile: GOOGLE_SERVICE_ACCOUNT_KEY,
      scopes: ['https://www.googleapis.com/auth/spreadsheets']
    });
    this.sheets = google.sheets({ version: 'v4', auth });
    await this._ensureHeader();
  }

  async _ensureHeader() {
    const res = await this.sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${QUOTED_SHEET}!A1:G1`
    });
    if (!res.data.values || res.data.values.length === 0) {
      await this.sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range: `${QUOTED_SHEET}!A1:G1`,
        valueInputOption: 'RAW',
        requestBody: { values: [HEADERS] }
      });
    }
  }

  // Читає всі вже записані username (колонка B), щоб при рестарті
  // не дублювати канали, навіть якщо state.json був втрачений.
  async getExistingUsernames() {
    const res = await this.sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${QUOTED_SHEET}!B2:B`
    });
    const rows = res.data.values || [];
    return new Set(rows.map(r => (r[0] || '').replace('@', '').trim()).filter(Boolean));
  }

  async getRowCount() {
    const res = await this.sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${QUOTED_SHEET}!B2:B`
    });
    return (res.data.values || []).length;
  }

  async appendRow(channelData) {
    const row = [
      channelData.title,
      `@${channelData.username}`,
      channelData.subscribers,
      channelData.topic,
      channelData.language,
      channelData.lastPostDate,
      channelData.hasComments ? 'так' : 'ні'
    ];
    await this.sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `${QUOTED_SHEET}!A:G`,
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [row] }
    });
  }
}

module.exports = new SheetsClient();
