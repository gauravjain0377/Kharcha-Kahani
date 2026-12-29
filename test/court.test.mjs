import test from 'node:test';
import assert from 'node:assert/strict';
import { FIXED, courtCast, courtFacts, courtProblems, readScene } from '../lib/court.mjs';
import { LANGUAGES } from '../lib/languages.mjs';
import { amountIn, hideAmount, judge } from '../lib/ledger.mjs';

const promise = { category: 'food', limit: 7000_00 };
const food = (rupees, used = 0) => judge({ price: rupees * 100, category: 'food' }, promise, used * 100);

test('only the sums decide', () => {
  assert.deepEqual([food(600).allowed, food(600).after], [true, 6400_00]);
  assert.equal(food(7000).allowed, true, 'the last rupee may be spent');
  assert.deepEqual([food(600, 6500).allowed, food(600, 6500).left, food(600, 6500).over], [false, 500_00, 100_00]);
  assert.deepEqual([food(600, 9000).allowed, food(600, 9000).left], [false, 0], 'what is left never goes below zero');
});
test('a purchase the promise does not cover is allowed, and leaves the limit alone', () => {
  const c = judge({ price: 20000_00, category: 'travel' }, promise, 0);
  assert.deepEqual([c.covered, c.allowed, c.after, c.over], [false, true, 7000_00, 0]);
  assert.deepEqual(Object.keys(courtFacts(c)), ['price'], 'the writer is given no limit to talk about');
});
test('the amount in a question becomes a slot, and no other number is left', () => {
  assert.equal(hideAmount('₹600 की बिरयानी मँगा लूँ?', '{{price}}'), '{{price}} की बिरयानी मँगा लूँ?');
  assert.equal(hideAmount('2 हज़ार के जूते ले लूँ?', '{{price}}'), '{{price}} के जूते ले लूँ?');
  assert.equal(hideAmount('3 pizza for ₹1,200?', '{{price}}'), 'pizza for {{price}} ?');
  assert.equal(hideAmount('पिज़्ज़ा मँगा लूँ?', '{{price}}'), 'पिज़्ज़ा मँगा लूँ?');
});
test('English amounts are understood when they come back as words', () => {
  for (const [said, rupees] of [['a pizza for one thousand two hundred rupees', 1200], ['six hundred', 600], ['two thousand five hundred and fifty', 2550], ['One pizza for ₹450', 450], ['1.5 lakh', 150000], ['2 thousand', 2000], ['twenty-five thousand', 25000], ['one pizza please', 0]]) assert.equal(amountIn(said), rupees * 100, said);
  assert.equal(hideAmount('Can I buy one pizza for six hundred rupees?', '{{price}}'), 'Can I buy one pizza for {{price}} rupees?');
});
const roles = courtCast('food'), facts = courtFacts(food(600));
const scene = 'सेल सास | happy | none | बिरयानी मँगा दो!\nईएमआई ससुर | emi | shout | none | बिल्कुल नहीं!\nLINE | food | sad | sigh | बस एक प्लेट!\nबचत | neutral | none | अभी {{left}} बचे हैं।';
test('a scene is read back however the speakers were written', () => {
  const read = readScene(scene, roles);
  assert.deepEqual(read.lines.map(l => l.role).slice(1), ['emi', 'food', 'saving']);
  assert.deepEqual(courtProblems(readScene(scene.replace('सेल सास', 'खाना'), roles), facts, roles, 'hi-IN'), []);
});
test('an empty scene, a typed number, or a missing figure is refused', () => {
  const of = text => courtProblems(readScene(text, roles), facts, roles, 'hi-IN');
  const good = scene.replace('सेल सास', 'खाना');
  assert.ok(of(good.replace(/[^|\n]*$/gm, ' ...')).length >= 4);
  assert.equal(of(good.replace('{{left}}', '₹7,000')).length, 2);
  assert.equal(of(good.split('\n').slice(0, 2).join('\n')).length, 1);
});
test('the fixed lines exist in every language, without figures', () => {
  for (const lines of Object.values(FIXED)) { assert.deepEqual(Object.keys(lines).sort(), Object.keys(LANGUAGES).sort()); for (const l of Object.values(lines)) assert.doesNotMatch(l, /\p{Nd}|₹/u); }
  for (const l of Object.values(FIXED.inside)) assert.equal(l.match(/\{\{(left|price)\}\}/g).length, 2);
});
test('EMI never has to argue with himself', () => assert.deepEqual(courtCast('emi'), ['shopping', 'emi', 'saving']));
