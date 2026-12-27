import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { amountIn, checkPromise, cleanTransactions, parseCsv, redact, rupees, summarise, toIsoDate, toPaise, withIdea } from '../lib/ledger.mjs';

const csv = n => parseCsv(readFileSync(new URL(`../samples/${n}.csv`, import.meta.url), 'utf8'));

test('amounts become whole paise', () => {
  assert.equal(toPaise('₹1,23,456.50'), 12345650);
  assert.equal(toPaise('Rs. 499'), 49900);
  assert.equal(toPaise(0.1 + 0.2), 30);
  assert.equal(toPaise(null), 0);
  assert.equal(rupees(12345650), '₹1,23,457');
});
test('Indian date styles', () => {
  for (const d of ['2026-11-05', '05/11/2026', '05-11-26', '5 Nov 2026', '05-NOV-26', 'Nov 5, 2026']) assert.equal(toIsoDate(d), '2026-11-05', d);
  assert.equal(toIsoDate('31/02/2026'), '');
  assert.equal(toIsoDate('Total'), '');
});
test('account details are removed', () => {
  const r = redact('UPI/SWIGGY/swiggy@examplebank/KKBK0001234/630114455');
  assert.equal(r, 'Swiggy');
  assert.doesNotMatch(redact('NEFT-ROHAN VERMA-9876543210-AXXX12345678'), /\d{4}|X{3}/);
});
test('the sample adds up', () => {
  const rows = csv('november');
  assert.equal(rows.length, 28);
  const raw = readFileSync(new URL('../samples/november.csv', import.meta.url), 'utf8').trim().split('\n').slice(1).reduce((s, l) => s + Number(l.split(',')[2] || 0), 0);
  assert.equal(rows.filter(r => r.type === 'debit').reduce((s, r) => s + r.paise, 0), raw * 100);
});
test('CSV with a preamble, quotes and a DR/CR column', () => {
  const rows = parseCsv('My Bank\nAccount 1234\nTxn Date,Details,Amount,Type\n01/11/2026,"SHOP, THE","1,250.00",DR\n02/11/2026,REFUND,99,CR\nTotal,,1349,\n');
  assert.deepEqual(rows.map(r => [r.type, r.paise, r.description]), [['debit', 125000, 'Shop, THE'], ['credit', 9900, 'Refund']]);
});
test('Document AI rows with nulls', () => {
  assert.deepEqual(cleanTransactions([{ date: '2026-11-02', description: 'ZOMATO', debit: 612, credit: null }, { description: 'Balance', debit: null, credit: null }]).map(r => r.paise), [61200]);
});
test('summary, idea and promise', () => {
  const rows = [
    { date: '2026-11-01', description: 'SWIGGY', paise: 600000, type: 'debit', category: 'food' },
    { date: '2026-11-30', description: 'SIP', paise: 100000, type: 'debit', category: 'saving' },
  ];
  const s = withIdea(summarise(rows));
  assert.equal(s.days, 30); assert.equal(s.spent, 600000); assert.equal(s.saved, 100000);
  assert.deepEqual([s.idea.limit, s.idea.monthly, s.idea.yearly], [420000, 180000, 2160000]);
  assert.equal(checkPromise({ category: 'food', limit: 500000 }, s).kept, false);
  assert.equal(checkPromise({ category: 'food', limit: 600000 }, s).kept, true);
  assert.equal(checkPromise({ category: 'constructor', limit: 1 }, s), null);
});
test('a long statement is averaged per month', () => {
  const s = summarise([{ date: '2026-09-01', description: 'A', paise: 300000, type: 'debit', category: 'food' }, { date: '2026-11-29', description: 'A', paise: 300000, type: 'debit', category: 'food' }]);
  assert.equal(s.days, 90); assert.equal(s.categories[0].perMonth, 200000);
});
test('spoken amounts', () => {
  const cases = { 'only ₹2,000 on food': 200000, 'सिर्फ़ 2 हज़ार': 200000, '२००० रुपये': 200000, '২০০০ টাকা': 200000, '௨௦௦௦ ரூபாய்': 200000, '1.5 lakh': 15000000, '3k max': 300000, 'I promise': 0 };
  for (const [text, want] of Object.entries(cases)) assert.equal(amountIn(text), want, text);
});
