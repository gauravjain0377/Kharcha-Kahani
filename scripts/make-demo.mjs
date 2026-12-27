// Records the sample episodes into demo/, so the site has something to play without spending credits.
// The scripts in samples/scripts were written by the app itself from the two sample statements, then chosen by hand.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dubEpisode, performance } from '../lib/episode.mjs';
import { audioKey, getAudio, path, putAudio } from '../lib/store.mjs';
import { inTurn } from '../lib/limits.mjs';
import { speak } from '../lib/sarvam.mjs';

const out = path('demo/'), expressive = process.env.TTS_EXPRESSIVE === '1', wanted = new Set();
mkdirSync(out, { recursive: true });
async function record(id, episode) {
  const lines = await Promise.all(episode.lines.map(l => inTurn(async () => {
    const p = performance(l, episode.language, expressive), clip = audioKey([p, expressive]);
    let sound = await getAudio(clip); // Already recorded? Do not pay for it twice.
    if (!sound) await putAudio(clip, sound = await speak(p));
    writeFileSync(`${out}${clip}.mp3`, sound); wanted.add(`${clip}.mp3`);
    return { ...l, clip };
  })));
  writeFileSync(`${out}${id}.json`, JSON.stringify({ ...episode, id, lines }, null, 1)); wanted.add(`${id}.json`);
  console.log(`${id}: ${episode.title} (${lines.length} lines, by ${episode.writer})`);
}
await Promise.all(['sample-1', 'sample-2'].map(async id => {
  const episode = JSON.parse(readFileSync(path(`samples/scripts/${id}.json`), 'utf8'));
  await Promise.all([record(id, episode), dubEpisode(episode, 'en-IN').then(d => record(`${id}-en`, { ...d, plain: [] }))]);
}));
for (const f of readdirSync(out)) if (/^([0-9a-f]{32}\.mp3|sample-.*\.json)$/.test(f) && !wanted.has(f)) rmSync(out + f);
