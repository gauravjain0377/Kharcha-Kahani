import test from 'node:test';
import assert from 'node:assert/strict';
import { mouthTrack, mouthAt, lips, FPS } from '../public/lips.js';

const rate = 16000, tone = (hz, seconds, gain = .5) => Float32Array.from({ length: rate * seconds }, (_, i) => gain * Math.sin(2 * Math.PI * hz * i / rate));
const join = (...parts) => Float32Array.from(parts.flatMap(p => [...p]));

test('the mouth opens for speech and shuts in a pause', () => {
  const t = mouthTrack(join(tone(500, .5), new Float32Array(rate / 2), tone(500, .5)));
  assert.equal(t.open.length, Math.round(1.5 * FPS));
  assert.ok(mouthAt(t, .25).open > .8); assert.ok(mouthAt(t, .75).open < .05); assert.ok(mouthAt(t, 1.2).open > .8);
});
test('quiet recordings move the mouth as much as loud ones, and silence does not', () => {
  assert.ok(mouthAt(mouthTrack(tone(500, .5, .02)), .25).open > .8);
  assert.equal(Math.max(...mouthTrack(new Float32Array(rate)).open), 0);
});
test('hissing sounds keep the teeth together, and low vowels are rounder than high ones', () => {
  assert.ok(mouthAt(mouthTrack(tone(4500, .5)), .25).open < .4);
  assert.ok(mouthAt(mouthTrack(tone(400, .5)), .25).wide + .4 < mouthAt(mouthTrack(tone(1700, .5)), .25).wide);
});
test('the mouth is shut before and after the clip, and always draws a valid shape', () => {
  const t = mouthTrack(tone(500, .2));
  assert.equal(mouthAt(t, 9).open, 0); assert.equal(mouthAt(t, -1).open, 0);
  for (const e of ['shout', 'whisper', 'sad', undefined]) assert.doesNotMatch(lips({ open: 1, wide: 1 }, e), /NaN|undefined/);
});

test('photographed mouths step from shut to wide open without a gap', async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
  const { shapeFor, actor } = await import('../public/actors.js');
  assert.deepEqual(shapeFor(0, false), { from: -1, to: 0, mix: 0 });
  for (const round of [true, false]) {
    assert.equal(shapeFor(5, round).to, 4); assert.equal(shapeFor(5, round).mix, 1);
    for (let o = 0; o <= 1; o += .01) { const s = shapeFor(o, round); assert.ok(s.mix >= 0 && s.mix <= 1); }
  }
  assert.equal(await actor('constructor'), null);
});
