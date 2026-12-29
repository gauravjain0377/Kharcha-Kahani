import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

test('every filmed line belongs to a line of its episode, and unknown ones fall back to the drawn cast', async () => {
  const dir = new URL('../public/films/', import.meta.url), list = JSON.parse(readFileSync(new URL('films.json', dir)));
  globalThis.fetch = async () => ({ ok: true, json: async () => list, blob: async () => new Blob(['x']) });
  const { name, isFilmed, film } = await import('../public/films.js');
  for (const [id, lines] of Object.entries(list)) {
    if (id.startsWith('sample')) assert.equal(lines.length, JSON.parse(readFileSync(new URL(`../demo/${id}.json`, import.meta.url))).lines.length);
    for (const n of lines) assert.ok(existsSync(new URL(`${name(id, n)}.mp4`, dir)), name(id, n));
  }
  assert.ok(isFilmed('sample-1', 0)); assert.ok(!isFilmed('sample-1', 99)); assert.ok(!isFilmed('constructor', 0));
  assert.equal(await film('someone-elses-episode', 0), null); assert.match(await film('sample-1', 0), /^blob:/);
});
