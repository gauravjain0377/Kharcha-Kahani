import test from 'node:test';
import assert from 'node:assert/strict';
import { castFor, factsFor, performance, problemsWith, sameFigures } from '../lib/episode.mjs';
import { LANGUAGES } from '../lib/languages.mjs';
import { CATEGORIES, ROLES, voiceFor } from '../lib/cast.mjs';

const summary = { spent: 1000000, saved: 100000, idea: null, categories: [{ id: 'food', label: 'Food', total: 1000000, count: 14, top: 'SWIGGY', topTotal: 600000, topCount: 8 }, { id: 'people', label: 'Friends', total: 1, count: 1, top: 'ROHAN VERMA', topTotal: 1, topCount: 1 }] };
const facts = factsFor(summary, null), roles = castFor(summary, null);
const script = text => ({ title: 'Raaz', lines: [...Array.from({ length: 9 }, () => ({ role: 'food', text })), { role: 'narrator', text: 'Next month?' }] });

test('the writer never gets a private person\'s name', () => assert.doesNotMatch(JSON.stringify(facts), /ROHAN/));
test('a typed number is refused, a slot is fine', () => {
  assert.deepEqual(problemsWith(script('I spent {{food_total}}!'), facts, roles), []);
  assert.equal(problemsWith(script('I spent ₹5000!'), facts, roles).length, 9);
  assert.equal(problemsWith(script('मैंने ५००० उड़ाए'), facts, roles).length, 9);
  assert.equal(problemsWith(script('{{made_up}}'), facts, roles).length, 9);
});
test('tags are only sent to a model that performs them', () => {
  const line = { role: 'food', text: 'It was ₹3,240!', emotion: 'whisper', sound: 'sigh' };
  assert.equal(performance(line, 'en-IN', true).text, '<whisper>[SIGH] It was 3240 rupees!');
  assert.equal(performance(line, 'en-IN', false).text, 'It was 3240 rupees!');
});
test('every role has a voice in every language', () => {
  for (const c of Object.keys(CATEGORIES)) assert.ok(ROLES[c], c);
  for (const l of Object.keys(LANGUAGES)) for (const r of Object.keys(ROLES)) assert.match(voiceFor(r, l), /^[a-z]+_[a-z]+_[a-z_]+$/);
});
test('an invented month and a missing narrator are refused', () => {
  assert.equal(problemsWith(script('It happened in August!'), facts, roles).length, 9);
  assert.equal(problemsWith({ ...script('{{food_total}}'), lines: script('Hai!').lines.slice(0, 9) }, facts, roles).length, 1);
});
test('a dub may not touch the figures or the currency', () => {
  assert.ok(sameFigures('₹10,000, 13 बार', '13 times, ₹10,000'));
  for (const wrong of ['$10,000, 13 times', '₹1,000, 13 times', '10,000, 13 times', '₹10,000, many times']) assert.equal(sameFigures('₹10,000, 13 बार', wrong), false, wrong);
});
