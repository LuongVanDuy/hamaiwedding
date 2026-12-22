// Short personal links: /anh-tung-f4 opens the invitation for "Anh Tùng".
// The readable part has no accents; the code at the end holds the title, accents, capitals and signs between words,
// so the page can spell the name exactly without looking anything up.
// integrations/guest-list/Code.gs makes the same links: change both together, and never reorder a list, or sent links break.
import { fullName, titles } from './address';

const ORDER = ['cu', 'ong', 'ba', 'ong-ba', 'bo', 'me', 'bo-me', 'bac', 'ba-chi', 'hai-bac', 'chu', 'co', 'co-chu', 'thim', 'chu-thim', 'di', 'di-chu',
  'cau', 'mo', 'cau-mo', 'cha', 'thay-dong', 'so', 'thay', 'co-giao', 'thay-co', 'anh', 'chi', 'anh-chi', 'ban', 'cac-ban', 'em', 'hai-em', 'cac-em',
  'chau', 'cac-chau', 'gia-dinh'];
const TITLE_ROOM = 64;
const LETTERS = ['aàáảãạăằắẳẵặâầấẩẫậ', 'eèéẻẽẹêềếểễệ', 'iìíỉĩị', 'oòóỏõọôồốổỗộơờớởỡợ', 'uùúủũụưừứửữự', 'yỳýỷỹỵ', 'dđ'];
const SIGNS = [' ', ' & ', ' + ', ' - ', ', ', '-', '.', '/'];
const CASES = [(word: string) => word.charAt(0).toUpperCase() + word.slice(1), (word: string) => word, (word: string) => word.toUpperCase()];

const rowOf = (letter: string) => LETTERS.find(row => row.includes(letter));
const plain = (text: string) => Array.from(text.toLowerCase(), letter => rowOf(letter)?.[0] ?? letter).join('');
const dashed = (text: string) => plain(text).split(/[^a-z0-9]+/).filter(Boolean).join('-');

/** The last part of the address, or '' when the name holds something these links cannot spell. */
export function guestPath(title: string, name: string, family = false): string {
  const clean = name.normalize('NFC').trim().replace(/\s+/g, ' ');
  const words = clean ? clean.split(/ [&+-] |, |[ \-./]/) : [];
  const lowered = words.map(word => word.toLowerCase());
  const digits: [number, number][] = [[ORDER.indexOf(title), TITLE_ROOM]];
  for (const letter of lowered.join('')) {
    const row = rowOf(letter);
    if (row) digits.push([row.indexOf(letter), row.length]);
  }
  words.forEach((word, i) => digits.push([CASES.findIndex(style => style(lowered[i]) === word), CASES.length]));
  let at = 0;
  words.slice(1).forEach((word, i) => {
    at += words[i].length;
    const sign = SIGNS.findIndex(text => clean.startsWith(text + word, at));
    digits.push([sign, SIGNS.length]);
    at += SIGNS[sign]?.length ?? 0;
  });
  if (digits.some(([value]) => value < 0) || lowered.some(word => !/^[a-z0-9]+$/.test(plain(word)))) return '';

  const code = [0];
  for (const [value, room] of digits.reverse()) {
    let carry = value;
    for (let i = 0; i < code.length || carry; i++) {
      carry += (code[i] ?? 0) * room;
      code[i] = carry % 36;
      carry = Math.floor(carry / 36);
    }
  }
  return `${dashed(fullName(title, clean, family))}-${code.reverse().map(digit => digit.toString(36)).join('')}`;
}

export function readGuestPath(path: string): { title: string; name: string; family: boolean } | null {
  const match = /^\/?([a-z0-9]+(?:-[a-z0-9]+)*)-([a-z0-9]+)\/?$/.exec(path.toLowerCase());
  if (!match) return null;
  const code = Array.from(match[2], digit => parseInt(digit, 36));
  const take = (room: number) => code.reduce((rest, digit, i) => {
    const value = rest * 36 + digit;
    code[i] = Math.floor(value / room);
    return value % room;
  }, 0);

  const id = ORDER[take(TITLE_ROOM)];
  const title = titles.find(item => item.id === id);
  if (!title) return null;
  const family = title.id !== 'gia-dinh' && `${match[1]}-`.startsWith(`gia-dinh-${dashed(title.title)}-`);
  const start = dashed(fullName(title.id, '', family));
  if (!`${match[1]}-`.startsWith(`${start}-`)) return null;
  const words = match[1].slice(start.length + 1).split('-').filter(Boolean)
    .map(word => Array.from(word, letter => { const row = rowOf(letter); return row ? row[take(row.length)] : letter; }).join(''))
    .map(word => CASES[take(CASES.length)](word));
  const name = words.reduce((text, word) => text + SIGNS[take(SIGNS.length)] + word, words.shift() ?? '');
  // Anything left over means the link was cut or mistyped: better no name than a wrong one.
  return code.some(Boolean) ? null : { title: title.id, name, family };
}
