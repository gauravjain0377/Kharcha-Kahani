// All arithmetic lives here, in whole paise. No AI model ever adds anything up.
import { CATEGORIES } from './cast.mjs';

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

export function toPaise(value) {
  if (value === null || value === undefined) return 0;
  const m = String(value).replace(/[,\s₹]/g, '').replace(/^(rs\.?|inr)/i, '').match(/\d+(\.\d+)?/);
  return m ? Math.round(Number(m[0]) * 100) : 0;
}

export function toIsoDate(value) {
  const s = String(value ?? '').trim();
  let m, y, mo, d;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [, y, mo, d] = m;
  else if ((m = s.match(/^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{2,4})/))) [, d, mo, y] = m;
  else if ((m = s.match(/^(\d{1,2})[\s\-/]*([a-z]{3})[a-z]*[\s\-/,]*(\d{2,4})/i))) { d = m[1]; mo = MONTHS[m[2].toLowerCase()]; y = m[3]; }
  else if ((m = s.match(/^([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/i))) { mo = MONTHS[m[1].toLowerCase()]; d = m[2]; y = m[3]; }
  if (!y || !mo || !d) return '';
  y = Number(y) < 100 ? 2000 + Number(y) : Number(y); mo = Number(mo); d = Number(d);
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : '';
}

// Take out anything that identifies an account before the text goes any further.
export function redact(description) {
  const clean = String(description ?? '')
    .replace(/[\w.\-]+@[a-z]\w*/gi, ' ')
    .replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, ' ')
    .replace(/\b(?=\w*\d{4})\w+\b/g, ' ')
    .replace(/\d{4,}/g, ' ')
    .replace(/\b(UPI|NEFT|IMPS|RTGS|POS|ACH|NACH|ECS|P2M|P2A|DR|CR|TXN|REF|NO|PAYMENT FROM PHONE)\b/gi, ' ')
    .replace(/[/_\-|:*#]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  return clean.slice(0, 60).replace(/\b[A-Z]{4,}\b/g, w => w[0] + w.slice(1).toLowerCase()) || 'Unnamed payment';
}

export function cleanTransactions(rows) {
  const out = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    const debit = toPaise(row?.debit), credit = toPaise(row?.credit);
    if (!debit && !credit) continue;
    out.push({ date: toIsoDate(row.date), description: redact(row.description), paise: debit || credit, type: debit ? 'debit' : 'credit' });
  }
  return out.slice(0, 400);
}

function splitCsv(text) {
  const first = text.split(/\r?\n/).slice(0, 25).join('\n');
  const sep = [',', '\t', ';', '|'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === sep) { rows.at(-1).push(cell.trim()); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell.trim());
  return rows;
}

export function parseCsv(text) {
  const rows = splitCsv(text.replace(/^\uFEFF/, ''));
  const find = (row, re) => row.findIndex(c => re.test(c));
  const h = rows.findIndex(r => find(r, /date/i) >= 0 && find(r, /debit|withdraw|amount|paid|\bdr\b/i) >= 0);
  if (h < 0) return [];
  const head = rows[h];
  const col = {
    date: find(head, /date/i),
    description: find(head, /narration|description|particular|details|merchant|payee|remark|name/i),
    debit: find(head, /debit|withdraw|paid out|\bdr\b/i),
    credit: find(head, /credit|deposit|paid in|\bcr\b/i),
    amount: find(head, /amount/i),
    type: find(head, /type|dr\s*\/\s*cr/i),
  };
  return cleanTransactions(rows.slice(h + 1).filter(r => toIsoDate(r[col.date])).map(r => {
    const base = { date: r[col.date], description: r[col.description] };
    if (col.debit >= 0 && col.credit >= 0 && col.debit !== col.credit) return { ...base, debit: r[col.debit], credit: r[col.credit] };
    const amount = r[col.amount >= 0 ? col.amount : col.debit];
    const isCredit = /cr|credit|received/i.test(r[col.type] || '') || /\bcr\b/i.test(amount || '');
    return isCredit ? { ...base, credit: amount } : { ...base, debit: amount };
  }));
}

export const rupees = paise => '₹' + Math.round(paise / 100).toLocaleString('en-IN');

export function summarise(transactions) {
  const spent = transactions.filter(t => t.type === 'debit' && Object.hasOwn(CATEGORIES, t.category ?? ''));
  const dates = transactions.map(t => t.date).filter(Boolean).sort();
  const days = dates.length ? Math.round((new Date(dates.at(-1)) - new Date(dates[0])) / 864e5) + 1 : 30;
  const months = Math.max(1, days / 30);
  const byCategory = {};
  for (const t of spent) {
    const c = (byCategory[t.category] ??= { total: 0, count: 0, names: {} });
    c.total += t.paise; c.count++;
    const n = (c.names[t.description] ??= { total: 0, count: 0 });
    n.total += t.paise; n.count++;
  }
  const categories = Object.entries(byCategory).map(([id, c]) => {
    const [top, t] = Object.entries(c.names).sort((a, b) => b[1].total - a[1].total)[0];
    return { id, label: CATEGORIES[id].label, total: c.total, count: c.count, perMonth: Math.round(c.total / months), top, topTotal: t.total, topCount: t.count };
  }).sort((a, b) => b.total - a.total);
  const saved = byCategory.saving?.total || 0;
  const income = transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.paise, 0);
  const cut = categories.find(c => ['food', 'shopping', 'subs', 'travel'].includes(c.id));
  return {
    from: dates[0] || '', to: dates.at(-1) || '', days, income, saved,
    spent: categories.filter(c => c.id !== 'saving').reduce((s, c) => s + c.total, 0),
    categories,
    idea: cut ? { category: cut.id, label: cut.label, limit: Math.max(100_00, Math.round(cut.perMonth * 0.7 / 100_00) * 100_00), monthly: 0, yearly: 0 } : null,
  };
}

// "What if": spend up to the suggested limit instead of the current pace.
export function withIdea(summary) {
  const c = summary.idea && summary.categories.find(x => x.id === summary.idea.category);
  if (!c || c.perMonth <= summary.idea.limit) return { ...summary, idea: null };
  const monthly = c.perMonth - summary.idea.limit;
  return { ...summary, idea: { ...summary.idea, monthly, yearly: monthly * 12 } };
}

export function checkPromise(promise, summary) {
  if (!promise || !Object.hasOwn(CATEGORIES, promise.category) || !(promise.limit > 0)) return null;
  const actual = summary.categories.find(c => c.id === promise.category)?.perMonth || 0;
  return { category: promise.category, label: CATEGORIES[promise.category].label, limit: promise.limit, actual, kept: actual <= promise.limit, gap: Math.abs(actual - promise.limit) };
}

// Ghar Ki Adalat: may this be bought? Only the sums decide. A purchase the promise does not cover is always allowed.
export function judge({ price, category }, promise, used = 0) {
  const covered = category === promise.category, left = Math.max(0, promise.limit - used);
  return { price, category, covered, about: promise.category, limit: promise.limit, left, allowed: !covered || price <= left, after: covered ? Math.max(0, left - price) : left, over: covered ? Math.max(0, price - left) : 0 };
}

// Pull an amount out of what someone said: "₹2,000", "2 हज़ार", "1.5 lakh", "২০০০".
const UNITS = [
  [/^(k\b|hazaa?r|hajaa?r|thousand|हज़ार|हजार|হাজার|ஆயிர|వేల|వెయ్|હજાર|ಸಾವಿರ|ആയിര|ਹਜ਼ਾਰ|ਹਜ਼ਾਰ|ହଜାର)/iu, 1000],
  [/^(sau\b|hundred|सौ|शे|শ|நூறு|వంద|સો|ನೂರು|നൂറ|ਸੌ|ଶହ)/iu, 100],
  [/^(lakh|lac|लाख|লাখ|லட்ச|లక్ష|લાખ|ಲಕ್ಷ|ലക്ഷ|ਲੱਖ|ଲକ୍ଷ)/iu, 100000],
];
// Indian digit blocks sit 0x80 apart, starting with Devanagari zero at U+0966.
const plainDigits = text => wordsToDigits(String(text)).replace(/[०-൯]/gu, d => /\p{Nd}/u.test(d) ? String((d.codePointAt(0) - 0x966) % 0x80) : d);
// English speech comes back as words: "one thousand two hundred" becomes 1200. Lone small words, as in "one pizza", stay words.
const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const WORDS = [...SMALL, ...TENS, 'hundred', 'thousand', 'lakh'].join('|');
const wordsToDigits = text => text.replace(new RegExp(`(?<!\\d[\\s-]*)\\b(?:${WORDS})(?:[\\s-]+(?:and\\s+)?(?:${WORDS}))*\\b`, 'gi'), said => {
  let total = 0, part = 0;
  for (const w of said.toLowerCase().split(/[\s-]+/)) {
    if (SMALL.includes(w)) part += SMALL.indexOf(w); else if (TENS.includes(w)) part += (TENS.indexOf(w) + 2) * 10;
    else if (w === 'hundred') part = (part || 1) * 100; else if (w !== 'and') { total += (part || 1) * (w === 'lakh' ? 100000 : 1000); part = 0; }
  }
  return total + part < 20 ? said : String(total + part);
});
function amounts(plain) {
  return [...plain.matchAll(/₹?\s*(\d[\d,]*(?:\.\d+)?)\s*/g)].map(m => {
    const end = m.index + m[0].length, rest = plain.slice(end), unit = UNITS.find(([re]) => re.test(rest));
    return { start: m.index, end: end + (unit ? rest.match(/^[\p{L}\p{M}]+/u)[0].length : 0), paise: Math.round(Number(m[1].replace(/,/g, '')) * (unit?.[1] || 1) * 100) };
  });
}
export const amountIn = text => Math.max(0, ...amounts(plainDigits(text)).map(a => a.paise).filter(p => p >= 10_00));
// The same words with the amount swapped for a name, and any other number left out.
export function hideAmount(text, name) {
  let plain = plainDigits(text);
  const all = amounts(plain), main = all.find(a => a.paise === amountIn(plain));
  for (const a of all.reverse()) plain = `${plain.slice(0, a.start)} ${a === main ? name : ''} ${plain.slice(a.end)}`;
  return plain.replace(/\s+/g, ' ').trim();
}
