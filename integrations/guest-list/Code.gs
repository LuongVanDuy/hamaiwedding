/**
 * Danh sách khách mời: gõ tên vào sheet là có link thiệp riêng.
 * Gắn vào Google Trang tính: Tiện ích mở rộng > Apps Script.
 * @OnlyCurrentDoc
 */
const GUEST_TABS = ['KM nhà gái', 'KM nhà trai'];
const SETTINGS_TAB = 'Cài đặt thiệp';
const FIRST_ROW = 3;
const SPARE_ROWS = 150;
const HEADERS = ['STT', 'Nhóm khách mời', 'Danh xưng', 'Tên', 'Ghi chú', 'Link thiệp', 'Ghi thiệp', 'Đã gửi', 'SĐT', 'Địa chỉ', 'Số người đi'];
const COL = { stt: 1, group: 2, title: 3, name: 4, note: 5, link: 6, card: 7, sent: 8, phone: 9, address: 10, people: 11 };

// Tên trong ô chọn: [mã trong link, chữ ghi trên thiệp]. Mã phải khớp src/data/address.json của website.
const TITLES = {
  'Cụ': ['cu'], 'Ông': ['ong'], 'Bà': ['ba'], 'Ông bà': ['ong-ba'],
  'Bố': ['bo'], 'Mẹ': ['me'], 'Bố mẹ': ['bo-me'],
  'Bác': ['bac'], 'Hai bác': ['hai-bac'], 'Bá': ['ba-chi'], 'Chú': ['chu'], 'Cô': ['co'], 'Cô chú': ['co-chu'],
  'Thím': ['thim'], 'Chú thím': ['chu-thim'], 'Dì': ['di'], 'Dì chú': ['di-chu'], 'Cậu': ['cau'], 'Mợ': ['mo'], 'Cậu mợ': ['cau-mo'],
  'Cha': ['cha'], 'Thầy (tu sĩ)': ['thay-dong', 'Thầy'], 'Sơ': ['so'],
  'Thầy giáo': ['thay', 'Thầy'], 'Cô giáo': ['co-giao', 'Cô'], 'Thầy cô': ['thay-co'],
  'Anh': ['anh'], 'Chị': ['chi'], 'Anh chị': ['anh-chi'],
  'Bạn': ['ban'], 'Các bạn': ['cac-ban'],
  'Em': ['em'], 'Hai em': ['hai-em'], 'Các em': ['cac-em'], 'Cháu': ['chau'], 'Các cháu': ['cac-chau'],
  'Gia đình': ['gia-dinh'],
};
// Màu của từng nhóm khách; tránh vàng (thiếu danh xưng) và xanh lá (đã gửi).
const GROUP_COLOURS = ['#cfe2f3', '#f4cccc', '#d9d2e9', '#f9cb9c', '#b7e1dd', '#e6b8d0', '#d7ccc8', '#b4c7f0', '#cfd8dc', '#f7b7a3'];
const SHORT = { A: 'Anh', C: 'Chị', E: 'Em' };

/** "2. Lan Anh ( Hải Phòng)" -> tên "Lan Anh", ghi chú "Hải Phòng"; "A Nam" -> danh xưng "Anh", tên "Nam". */
function splitName(text, group) {
  const notes = [];
  let name = String(text).normalize('NFC').replace(/^\s*\d+\s*\.\s*/, '').replace(/\(([^)]*)\)?/g, (_, inside) => {
    if (inside.trim()) notes.push(inside.trim().replace(/\s+/g, ' '));
    return ' ';
  }).replace(/\s+/g, ' ').replace(/[\s.,;]+$/, '').trim();
  let title = '';
  const words = name.split(' ');
  for (let count = Math.min(2, words.length - 1); count > 0 && !title; count--) {
    const start = words.slice(0, count).join(' ');
    title = SHORT[start] || Object.keys(TITLES).find(key => key.toLowerCase() === start.toLowerCase()) || '';
    if (title) name = words.slice(count).join(' ');
  }
  if (!title && /^bạn bè/i.test(String(group).normalize('NFC').trim())) title = 'Bạn';
  return { title, name, note: notes.join(', ') };
}

/* ——— Link gọn: /anh-tung-f4. Phải giống hệt src/lib/guest-link.ts; không đổi thứ tự trong các danh sách này. ——— */
const ORDER = ['cu', 'ong', 'ba', 'ong-ba', 'bo', 'me', 'bo-me', 'bac', 'ba-chi', 'hai-bac', 'chu', 'co', 'co-chu', 'thim', 'chu-thim', 'di', 'di-chu',
  'cau', 'mo', 'cau-mo', 'cha', 'thay-dong', 'so', 'thay', 'co-giao', 'thay-co', 'anh', 'chi', 'anh-chi', 'ban', 'cac-ban', 'em', 'hai-em', 'cac-em',
  'chau', 'cac-chau', 'gia-dinh'];
const LETTERS = ['aàáảãạăằắẳẵặâầấẩẫậ', 'eèéẻẽẹêềếểễệ', 'iìíỉĩị', 'oòóỏõọôồốổỗộơờớởỡợ', 'uùúủũụưừứửữự', 'yỳýỷỹỵ', 'dđ'];
const SIGNS = [' ', ' & ', ' + ', ' - ', ', ', '-', '.', '/'];
const CASES = [word => word.charAt(0).toUpperCase() + word.slice(1), word => word, word => word.toUpperCase()];
const rowOf_ = letter => LETTERS.find(row => row.includes(letter));
const plain_ = text => Array.from(text.toLowerCase(), letter => (rowOf_(letter) || letter)[0]).join('');

/** Trả về '' nếu tên có ký tự mà link gọn không ghi được; khi đó dùng link dài. */
function guestPath(id, called, name) {
  const clean = String(name).normalize('NFC').trim().replace(/\s+/g, ' ');
  const words = clean.split(/ [&+-] |, |[ \-./]/);
  const lowered = words.map(word => word.toLowerCase());
  const digits = [[ORDER.indexOf(id), 64]];
  for (const letter of lowered.join('')) {
    const row = rowOf_(letter);
    if (row) digits.push([row.indexOf(letter), row.length]);
  }
  words.forEach((word, i) => digits.push([CASES.findIndex(style => style(lowered[i]) === word), CASES.length]));
  let at = 0;
  words.slice(1).forEach((word, i) => {
    at += words[i].length;
    const sign = SIGNS.findIndex(text => clean.startsWith(text + word, at));
    digits.push([sign, SIGNS.length]);
    at += sign < 0 ? 0 : SIGNS[sign].length;
  });
  if (digits.some(([value]) => value < 0) || lowered.some(word => !/^[a-z0-9]+$/.test(plain_(word)))) return '';
  const code = [0];
  for (const [value, room] of digits.reverse()) {
    let carry = value;
    for (let i = 0; i < code.length || carry; i++) {
      carry += (code[i] || 0) * room;
      code[i] = carry % 36;
      carry = Math.floor(carry / 36);
    }
  }
  const words_ = plain_(called.normalize('NFC')).split(/[^a-z0-9]+/).filter(Boolean).join('-');
  return `${words_}-${code.reverse().map(digit => digit.toString(36)).join('')}`;
}

function makeLink(base, title, name) {
  const entry = TITLES[title];
  if (!name) return '';
  if (!entry) return '← Chọn danh xưng';
  const called = `${entry[1] || title} ${name}`.trim();
  const short = guestPath(entry[0], called, name);
  if (short) return `${base}/${short}`;
  return `${base}/?to=${encodeURIComponent(called).replace(/%20/g, '+')}&x=${entry[0]}`;
}

/* ——— Tự chạy khi sửa sheet ——— */
function onEdit(e) {
  const sheet = e.range.getSheet();
  if (sheet.getName() === SETTINGS_TAB) {
    if (e.range.getRow() <= 2 && e.range.getLastRow() >= 2) refreshAll_();
    return;
  }
  if (!isReady_(sheet) || e.range.getLastRow() < FIRST_ROW) return;
  if (e.range.getColumn() > COL.name || e.range.getLastColumn() < COL.group) return;
  // Nhập nhanh quá thì Google bỏ qua vài lần chạy, nên lần nào cũng rà cả tab để vá dòng bị sót.
  refreshTab_(sheet);
}

function refreshTab_(sheet) {
  const base = readBase_();
  const width = COL.link - COL.group + 1;
  const before = sheet.getRange(FIRST_ROW, COL.group, Math.max(1, sheet.getLastRow() - FIRST_ROW + 1), width).getValues();
  const after = before.map(([group, title, name, note]) => {
    // Gõ gộp "Bác Hùng (Hải Phòng)" vào ô Tên cũng được: script tự tách ra.
    if (name) {
      const parts = splitName(name, group);
      if (!title) title = parts.title;
      else if (parts.title && parts.title !== title && parts.title !== 'Bạn') parts.name = `${String(name).replace(/\(.*$/, '').trim()}`;
      name = parts.name;
      if (parts.note && !String(note).includes(parts.note)) note = [note, parts.note].filter(Boolean).join(', ');
    }
    return [group, title, name, note, makeLink(base, title, name)];
  });
  // Chỉ ghi những dòng có thay đổi, gom dòng liền nhau thành một lần ghi.
  const changed = i => i < after.length && after[i].some((value, c) => value !== before[i][c]);
  for (let i = 0; i < after.length; i++) {
    if (!changed(i)) continue;
    let end = i;
    while (changed(end + 1)) end++;
    sheet.getRange(FIRST_ROW + i, COL.group, end - i + 1, width).setValues(after.slice(i, end + 1));
    i = end;
  }
  colourGroups_(sheet, [...new Set(after.map(row => String(row[0])).filter(Boolean))]);
}

/** Nhóm nào chưa có màu thì thêm; nhóm có rồi giữ nguyên màu cũ. */
function colourGroups_(sheet, groups) {
  const rules = sheet.getConditionalFormatRules();
  const done = rules.map(rule => rule.getBooleanCondition())
    .filter(condition => condition && condition.getCriteriaType() === SpreadsheetApp.BooleanCriteria.TEXT_EQUAL_TO)
    .map(condition => String(condition.getCriteriaValues()[0]));
  const fresh = groups.filter(group => !done.includes(group));
  if (!fresh.length) return;
  const cells = sheet.getRange(FIRST_ROW, COL.group, sheet.getMaxRows() - FIRST_ROW + 1, 1);
  sheet.setConditionalFormatRules([...fresh.map((group, i) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(group)
    .setBackground(GROUP_COLOURS[(done.length + i) % GROUP_COLOURS.length]).setRanges([cells]).build()), ...rules]);
}

function refreshAll_() {
  for (const tab of GUEST_TABS) {
    const sheet = SpreadsheetApp.getActive().getSheetByName(tab);
    if (sheet && isReady_(sheet)) refreshTab_(sheet);
  }
}

const isReady_ = sheet => GUEST_TABS.includes(sheet.getName()) && sheet.getRange(2, COL.link).getValue() === HEADERS[COL.link - 1];

function readBase_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(SETTINGS_TAB);
  const typed = sheet ? String(sheet.getRange('B2').getValue()).trim() : '';
  return (typed || 'http://localhost:4321').replace(/\/+$/, '').replace(/^(?!https?:\/\/)/, 'https://');
}

/* ——— Chạy một lần: đưa hai tab cũ về cùng một mẫu ——— */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Thiệp mời')
    .addItem('Chuẩn hóa danh sách khách', 'standardise')
    .addItem('Tạo lại toàn bộ link', 'refreshAll')
    .addToUi();
  refreshAll_();
}

function refreshAll() { refreshAll_(); }

function standardise() {
  const book = SpreadsheetApp.getActive();
  // Cột sẽ đổi chỗ, nên dừng lại nếu tab khác đang tính toán dựa trên hai tab này.
  const linked = book.getSheets().filter(sheet => !GUEST_TABS.includes(sheet.getName())).flatMap(sheet => sheet.getDataRange().getFormulas()
    .flatMap((row, r) => row.map((formula, c) => GUEST_TABS.some(tab => formula.includes(tab)) ? `${sheet.getName()}!${sheet.getRange(r + 1, c + 1).getA1Notation()}` : '')).filter(Boolean));
  if (linked.length) throw new Error('Có công thức đang dùng hai tab khách: ' + linked.join(', '));
  const left = [];
  for (const tab of GUEST_TABS) {
    const sheet = book.getSheetByName(tab);
    if (sheet && !isReady_(sheet)) left.push(...rebuild_(sheet));
  }
  settings_(book, left);
  refreshAll_();
}

/** Chuyển từng dòng cũ [STT, Nhóm, Tên, Ghi thiệp, Đã gửi, SĐT, Địa chỉ, Số người đi, …] sang mẫu mới. */
function convert(rows, notes) {
  const guests = [];
  const left = [];
  let group = '';
  rows.forEach((row, i) => {
    if (String(row[1]).trim()) group = String(row[1]).replace(/\s+/g, ' ').trim();
    const extra = row.slice(8).map(value => String(value).trim()).filter(Boolean);
    const rest = [row[3], row[5], row[6], row[7]].filter(value => String(value).trim());
    if (!String(row[2]).trim()) {
      if (extra.length || rest.length || row[4] === true) left.push([i + FIRST_ROW, [...rest, ...extra].join(' | ')]);
      return;
    }
    const { title, name, note } = splitName(row[2], group);
    guests.push(['', group, title, name, [note, notes[i], ...extra].filter(Boolean).join(', '), '', row[3], row[4] === true || row[4] === 'TRUE', row[5], row[6], row[7]]);
  });
  return { guests, left };
}

function rebuild_(sheet) {
  const last = sheet.getLastRow();
  const width = Math.max(8, sheet.getLastColumn());
  const source = sheet.getRange(FIRST_ROW, 1, last - FIRST_ROW + 1, width);
  const { guests, left } = convert(source.getValues(), sheet.getRange(FIRST_ROW, 3, last - FIRST_ROW + 1, 1).getNotes().map(row => row[0]));
  const cardRule = sheet.getRange(FIRST_ROW, 4).getDataValidation();
  const title = sheet.getRange('A1').getValue();
  const columns = HEADERS.length;

  if (sheet.getFilter()) sheet.getFilter().remove();
  const all = sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns());
  all.breakApart();
  all.clear();
  all.clearDataValidations();
  all.clearNote();
  sheet.clearConditionalFormatRules();
  if (sheet.getMaxColumns() < columns) sheet.insertColumnsAfter(sheet.getMaxColumns(), columns - sheet.getMaxColumns());
  const total = guests.length + SPARE_ROWS;
  if (sheet.getMaxRows() < total + FIRST_ROW - 1) sheet.insertRowsAfter(sheet.getMaxRows(), total + FIRST_ROW - 1 - sheet.getMaxRows());
  if (sheet.getMaxRows() > total + FIRST_ROW - 1) sheet.deleteRows(total + FIRST_ROW, sheet.getMaxRows() - total - FIRST_ROW + 1);
  sheet.showRows(1, sheet.getMaxRows());

  const body = sheet.getRange(FIRST_ROW, 1, total, columns);
  sheet.getRange(1, 1, 1, columns).merge().setValue(title).setBackground('#355a6a').setFontColor('#ffffff').setFontSize(15).setFontWeight('bold');
  sheet.getRange(2, 1, 1, columns).setValues([HEADERS]).setBackground('#dfe8ea').setFontColor('#233f52').setFontWeight('bold').setWrap(true);
  sheet.getRange(1, 1, 2, columns).setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.getRange(FIRST_ROW, COL.phone, total, 1).setNumberFormat('@');
  if (guests.length) sheet.getRange(FIRST_ROW, 1, guests.length, columns).setValues(guests);
  sheet.getRange(FIRST_ROW, COL.stt, total, 1).setFormula(`=IF($D${FIRST_ROW}="","",COUNTA($D$${FIRST_ROW}:$D${FIRST_ROW}))`);

  body.setFontFamily('Arial').setFontSize(11).setVerticalAlignment('middle').setFontColor('#22343c');
  sheet.getRange(1, 1, 2, columns).setFontFamily('Arial');
  sheet.getRange(1, 1, total + 2, columns).setBorder(true, true, true, true, true, true, '#c9d3d5', SpreadsheetApp.BorderStyle.SOLID);
  for (const column of [COL.stt, COL.title, COL.card, COL.sent, COL.phone, COL.people]) sheet.getRange(FIRST_ROW, column, total, 1).setHorizontalAlignment('center');
  sheet.getRange(FIRST_ROW, COL.link, total, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP).setFontColor('#2b6cb0').setFontSize(10);

  const choose = (values, strict) => SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(!strict).build();
  const groups = [...new Set(guests.map(row => row[COL.group - 1]).filter(Boolean))];
  if (groups.length) sheet.getRange(FIRST_ROW, COL.group, total, 1).setDataValidation(choose(groups, false));
  sheet.getRange(FIRST_ROW, COL.title, total, 1).setDataValidation(choose(Object.keys(TITLES), true));
  if (cardRule) sheet.getRange(FIRST_ROW, COL.card, total, 1).setDataValidation(cardRule);
  sheet.getRange(FIRST_ROW, COL.sent, total, 1).insertCheckboxes();

  // Dòng có tên mà chưa có danh xưng thì tô vàng, đã gửi thì tô xanh lá.
  const rule = formula => SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(formula);
  sheet.setConditionalFormatRules([
    rule('=AND($D3<>"",$C3="")').setBackground('#fdeebf').setRanges([sheet.getRange(FIRST_ROW, COL.title, total, COL.link - COL.title + 1)]).build(),
    rule('=$H3=TRUE').setBackground('#e6f2e6').setRanges([body]).build(),
  ]);
  [50, 175, 105, 185, 190, 300, 95, 75, 120, 210, 95].forEach((size, i) => sheet.setColumnWidth(i + 1, size));
  sheet.setRowHeight(1, 38);
  sheet.setRowHeight(2, 34);
  sheet.setFrozenRows(2);
  sheet.getRange(2, 1, total + 1, columns).createFilter();
  return left.map(([row, text]) => [sheet.getName(), row, text]);
}

function settings_(book, left) {
  let sheet = book.getSheetByName(SETTINGS_TAB);
  if (sheet) return;
  sheet = book.insertSheet(SETTINGS_TAB, book.getNumSheets());
  sheet.getRange('A1:B4').setValues([
    ['Cài đặt thiệp mời', ''],
    ['Địa chỉ website', 'http://localhost:4321'],
    ['Cách dùng', 'Đổi ô B2 sang tên miền thật, mọi link ở hai tab khách sẽ tự đổi theo.'],
    ['Lưu ý', 'Khi ô B2 còn là localhost, link chỉ mở được trên máy đang chạy website, chưa gửi cho khách được.'],
  ]);
  if (left.length) {
    sheet.getRange(6, 1, 1, 3).setValues([['Ô lẻ ở dòng không có tên (chưa chuyển sang)', 'Dòng cũ', 'Nội dung']]).setFontWeight('bold');
    sheet.getRange(7, 1, left.length, 3).setValues(left);
  }
  sheet.getRange('A1:C40').setFontFamily('Arial').setFontSize(11).setVerticalAlignment('middle').setWrap(true);
  sheet.getRange('A1').setFontSize(15).setFontWeight('bold');
  sheet.getRange('A2:A4').setFontWeight('bold');
  sheet.getRange('B2').setBackground('#fdeebf');
  sheet.setColumnWidth(1, 240).setColumnWidth(2, 420).setColumnWidth(3, 260);
}
