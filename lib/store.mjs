import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url);
export const path = p => decodeURIComponent(new URL(p, ROOT).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const DATA = process.env.DATA_DIR || path('data');
const DEMO = path('demo');
for (const d of ['episodes', 'audio']) mkdirSync(join(DATA, d), { recursive: true });

const ok = id => /^[a-z0-9-]{3,40}$/.test(id);
export const newId = () => randomBytes(9).toString('hex');

async function firstOf(...files) { for (const f of files) { try { return await readFile(f); } catch {} } return null; }
async function save(file, data) { const tmp = `${file}.${randomBytes(4).toString('hex')}`; await writeFile(tmp, data); await rename(tmp, file); }

export async function getEpisode(id) {
  if (!ok(id)) return null;
  const raw = await firstOf(join(DATA, 'episodes', id + '.json'), join(DEMO, id + '.json'));
  return raw && JSON.parse(raw);
}
export async function putEpisode(episode) { await save(join(DATA, 'episodes', episode.id + '.json'), JSON.stringify(episode)); return episode; }

export const audioKey = parts => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
export const getAudio = key => firstOf(join(DATA, 'audio', key + '.mp3'), join(DEMO, key + '.mp3'));
export const putAudio = (key, buf) => save(join(DATA, 'audio', key + '.mp3'), buf);
