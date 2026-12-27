// Records the sample episodes into demo/, so the site has something to play without spending credits.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { checkPromise, parseCsv, summarise, withIdea } from '../lib/ledger.mjs';
import { dubEpisode, performance, sortTransactions, writeEpisode } from '../lib/episode.mjs';
import { audioKey, path } from '../lib/store.mjs';
import { inTurn } from '../lib/limits.mjs';
import { speak } from '../lib/sarvam.mjs';

const out = path('demo/'), expressive = process.env.TTS_EXPRESSIVE === '1', wanted = new Set();
mkdirSync(out, { recursive: true });
async function record(id, episode) {
  const lines = await Promise.all(episode.lines.map(l => inTurn(async () => {
    const p = performance(l, episode.language, expressive), clip = audioKey([p, expressive]);
    writeFileSync(`${out}${clip}.mp3`, await speak(p)); wanted.add(`${clip}.mp3`);
    return { ...l, clip };
  }, 6)));
  writeFileSync(`${out}${id}.json`, JSON.stringify({ ...episode, id, lines }, null, 1)); wanted.add(`${id}.json`);
  console.log(`${id}: ${episode.title} (${lines.length} lines, by ${episode.writer})`);
}
async function make(id, month, promise) {
  const summary = withIdea(summarise(await sortTransactions(parseCsv(readFileSync(path(`samples/${month}.csv`), 'utf8')))));
  const verdict = checkPromise(promise, summary); if (verdict?.kept) summary.idea = null;
  const episode = { ...await writeEpisode({ summary, verdict, language: 'hi-IN' }), summary, verdict };
  await Promise.all([record(id, episode), dubEpisode(episode, 'en-IN').then(d => record(`${id}-en`, d))]);
}
await Promise.all([make('sample-1', 'november'), make('sample-2', 'december', { category: 'food', limit: 7000_00 })]);
for (const f of readdirSync(out)) if (/^([0-9a-f]{32}\.mp3|sample-.*\.json)$/.test(f) && !wanted.has(f)) rmSync(out + f);
