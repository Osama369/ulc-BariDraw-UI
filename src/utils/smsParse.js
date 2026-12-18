// Parses a pasted SMS into entries { no, f, s }.
//
// Two formats are accepted:
//
// 1. "First by Second" lines (one group per line):
//      48, 98, 2000 by 8000
//      484, 485, 489, 980,985,986, 250 by 500
//    Every number on the line gets First = 2000 and Second = 8000.
//
// 2. The older dot format, one amount for the whole SMS:
//      12.34.56 f100 s50
//
// Returns { entries } or { error } with a message saying which line is wrong.

export const SMS_FORMAT_ERROR = 'Format is not correct';

const AMOUNT = String.raw`\d+(?:\.\d+)?`;
const BY_LINE = new RegExp(String.raw`^(.*?)[,\s]*(${AMOUNT})\s*by\s*(${AMOUNT})\s*$`, 'i');
const NUMBER = /^\d{1,4}$/;

const parseByFormat = (text) => {
  const entries = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const where = `line ${i + 1}: "${line}"`;

    const match = line.match(BY_LINE);
    if (!match) return { error: `${SMS_FORMAT_ERROR} (${where}). Write it like: 48, 98, 2000 by 8000` };

    const numbers = match[1].split(',').map((n) => n.trim());
    if (!match[1].trim() || numbers.some((n) => !n)) {
      return { error: `${SMS_FORMAT_ERROR} (${where}). Put the numbers before the amount, separated by commas.` };
    }
    const bad = numbers.find((n) => !NUMBER.test(n));
    if (bad !== undefined) {
      return { error: `${SMS_FORMAT_ERROR} (${where}). "${bad}" is not a number of 1 to 4 digits.` };
    }

    const f = Number(match[2]);
    const s = Number(match[3]);
    numbers.forEach((no) => entries.push({ no, f, s }));
  }
  if (!entries.length) return { error: `${SMS_FORMAT_ERROR}. No numbers found.` };
  return { entries };
};

const parseDotFormat = (text) => {
  const fMatch = text.match(/f(\d+)/i);
  const sMatch = text.match(/s(\d+)/i);
  const f = fMatch ? parseInt(fMatch[1], 10) : 0;
  const s = sMatch ? parseInt(sMatch[1], 10) : 0;
  const numbersPart = text.replace(/f\d+/i, '').replace(/s\d+/i, '');
  const entries = numbersPart.split('.').filter(Boolean).map((no) => ({ no, f, s }));
  return { entries };
};

export const parseSmsText = (sms) => {
  const text = String(sms || '');
  if (!text.trim()) return { entries: [] };
  // A comma or the word "by" means the new line format.
  if (/,|\bby\b/i.test(text)) return parseByFormat(text);
  return parseDotFormat(text);
};
