const { francAll } = require('franc-min');

const UA_CHARS = /[іїєґІЇЄҐ]/g;
const RU_CHARS = /[ыъэЫЪЭ]/g;

function detectLanguage(text) {
  if (!text || text.trim().length < 5) return 'UNKNOWN';

  const uaMatches = (text.match(UA_CHARS) || []).length;
  const ruMatches = (text.match(RU_CHARS) || []).length;

  let base = 'UNKNOWN';
  try {
    const guesses = francAll(text, { minLength: 5 });
    const top = guesses[0] ? guesses[0][0] : 'und';
    if (top === 'ukr') base = 'UA';
    else if (top === 'rus') base = 'RU';
  } catch (e) { }

  if (uaMatches > 0 && ruMatches > 0) return 'MIX';
  if (uaMatches > 0 && base !== 'RU') return 'UA';
  if (ruMatches > 0 && base !== 'UA') return 'RU';
  if (base === 'UA' || base === 'RU') return base;

  return 'UNKNOWN';
}

module.exports = { detectLanguage };
