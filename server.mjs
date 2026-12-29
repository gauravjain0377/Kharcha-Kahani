import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { CATEGORIES, ROLES } from './lib/cast.mjs';
import { LANGUAGES } from './lib/languages.mjs';
import * as sarvam from './lib/sarvam.mjs';
import { amountIn, checkPromise, cleanTransactions, parseCsv, summarise, withIdea } from './lib/ledger.mjs';
import { holdCourt, whatFor } from './lib/court.mjs';
import { dubEpisode, performance, plainFacts, readPromise, sortTransactions, writeEpisode } from './lib/episode.mjs';
import { audioKey, getAudio, getEpisode, newId, path, putAudio, putEpisode } from './lib/store.mjs';
import { allow, inTurn, spendCharacters } from './lib/limits.mjs';

const PUBLIC = path('public'), SAMPLES = path('samples');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.csv': 'text/csv; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.json': 'application/json', '.pdf': 'application/pdf' };
const FILES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
const expressive = () => process.env.TTS_EXPRESSIVE === '1';

const fail = (status, message) => Object.assign(new Error(message), { status, friendly: true });
const send = (res, status, body, headers = {}) => {
  const raw = Buffer.isBuffer(body);
  res.writeHead(status, { 'content-type': raw ? 'application/octet-stream' : 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(raw ? body : JSON.stringify(body));
};
async function bodyOf(req, max) {
  const parts = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > max) throw fail(413, 'That file is too big.'); parts.push(c); }
  return Buffer.concat(parts);
}
const jsonOf = async (req, max = 400_000) => { try { return JSON.parse(await bodyOf(req, max)); } catch (e) { throw e.friendly ? e : fail(400, 'That request could not be read.'); } };
const ipOf = req => (process.env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;
const guard = (req, what, max, minutes = 60) => { if (!allow(ipOf(req), what, max, minutes)) throw fail(429, 'You have done that a lot this hour. Please come back a little later.'); };
const languageOf = l => { if (!Object.hasOwn(LANGUAGES, l)) throw fail(400, 'Pick one of the listed languages.'); return l; };

const jobs = new Map(); // Document AI jobs this server started
const making = new Map(); // voice clips being made right now

// Trust nothing the browser sends back: rebuild each row.
function rowsFrom(input) {
  const rows = (Array.isArray(input) ? input : []).slice(0, 400).map(t => ({
    date: /^\d{4}-\d\d-\d\d$/.test(t?.date) ? t.date : '',
    description: String(t?.description ?? '').replace(/[{}<>[\]]/g, '').slice(0, 60) || 'Unnamed payment',
    paise: Math.round(Number(t?.paise)), type: t?.type === 'credit' ? 'credit' : 'debit',
    ...(Object.hasOwn(CATEGORIES, t?.category) ? { category: t.category } : {}),
  })).filter(t => t.paise > 0 && t.paise < 1e12);
  if (!rows.some(t => t.type === 'debit')) throw fail(400, 'There is no spending in that list.');
  return rows;
}

async function clip(episode, n) {
  const line = episode.lines[n];
  if (!line) throw fail(404, 'No such line.');
  const p = performance(line, episode.language, expressive());
  const key = audioKey([p, expressive()]);
  // Sample episodes carry their own recorded clips.
  const ready = await getAudio(line.clip || key) || await getAudio(key);
  if (ready) return ready;
  if (!making.has(key)) making.set(key, inTurn(async () => {
    if (!spendCharacters(p.text.length)) throw fail(429, 'The voices have reached today\'s limit. The sample episode still plays.');
    const buf = await sarvam.speak(p);
    await putAudio(key, buf);
    return buf;
  }).finally(() => making.delete(key)));
  return making.get(key);
}

// What a visitor said out loud, or typed.
async function heardFrom(req, url) {
  const type = String(req.headers['content-type'] || '');
  const body = type.startsWith('audio/') ? { text: await sarvam.listen(await bodyOf(req, 4_000_000), type, languageOf(url.searchParams.get('language'))) } : await jsonOf(req, 4000);
  const heard = String(body?.text || '').trim().slice(0, 400);
  if (!heard) throw fail(422, 'Nothing was heard. Try again a little closer to the mic, or type it.');
  return { ...body, heard };
}

const view = e => ({ ...e, cast: Object.fromEntries(Object.keys(e.names).map(r => [r, { name: e.names[r], title: ROLES[r].title }])) });

const routes = [
  ['GET', /^\/api\/config$/, async () => ({ languages: LANGUAGES, categories: Object.fromEntries(Object.entries(CATEGORIES).map(([k, c]) => [k, c.label])), live: sarvam.hasKey(), samples: (await Promise.all(['sample-1', 'sample-2'].map(async id => (await getEpisode(id)) && id))).filter(Boolean) })],

  ['POST', /^\/api\/read$/, async req => {
    guard(req, 'read', 20);
    const type = String(req.headers['content-type'] || '').split(';')[0];
    const name = decodeURIComponent(String(req.headers['x-filename'] || 'statement')).slice(-80);
    const buf = await bodyOf(req, 12_000_000);
    if (/csv|text\/plain|excel/.test(type) || /\.(csv|txt|tsv)$/i.test(name)) {
      const transactions = parseCsv(buf.toString('utf8'));
      if (!transactions.length) throw fail(422, 'No transactions found in that CSV. It needs a header row with a date and an amount or debit column.');
      return { transactions };
    }
    if (!FILES[type]) throw fail(415, 'Use a PDF, a JPG or PNG photo, or a CSV file.');
    const job = await sarvam.startExtract(buf, `statement.${FILES[type]}`, type);
    jobs.set(job, Date.now());
    for (const [k, t] of jobs) if (Date.now() - t > 3_600_000) jobs.delete(k);
    return { job };
  }],
  ['GET', /^\/api\/read\/([\w-]+)$/, async (req, [id]) => {
    if (!jobs.has(id)) throw fail(404, 'That statement is no longer here. Please upload it again.');
    const status = await sarvam.extractStatus(id);
    if (['failed', 'rejected'].includes(status)) throw fail(422, 'That file could not be read. Try a sharper photo, or the CSV from your bank.');
    if (!['completed', 'partially_completed'].includes(status)) return { status };
    const transactions = cleanTransactions((await sarvam.extractResult(id))?.transactions);
    if (!transactions.length) throw fail(422, 'No transactions found on that page. Try a sharper photo, or the CSV from your bank.');
    return { transactions, partial: status === 'partially_completed' };
  }],
  ['POST', /^\/api\/sort$/, async req => { guard(req, 'sort', 30); return { transactions: await sortTransactions(rowsFrom((await jsonOf(req)).transactions)) }; }],

  ['POST', /^\/api\/episode$/, async req => {
    guard(req, 'episode', 12);
    const body = await jsonOf(req);
    const language = languageOf(body.language);
    const summary = withIdea(summarise(rowsFrom(body.transactions)));
    if (!summary.categories.some(c => c.id !== 'saving')) throw fail(400, 'There is no spending to dramatise in that list.');
    const promise = body.promise && { category: String(body.promise.category), limit: Math.round(Number(body.promise.limit)) };
    const verdict = checkPromise(promise, summary);
    if (verdict?.kept && summary.idea?.category === verdict.category) summary.idea = null; // They already did it.
    const [written, plain] = await Promise.all([writeEpisode({ summary, verdict, language }), plainFacts({ summary, verdict }, language)]);
    return view(await putEpisode({ id: newId(), ...written, summary, verdict, plain }));
  }],
  ['GET', /^\/api\/episode\/([\w-]+)$/, async (req, [id]) => { const e = await getEpisode(id); if (!e) throw fail(404, 'That episode is no longer on the server.'); return view(e); }],
  ['POST', /^\/api\/episode\/([\w-]+)\/dub$/, async (req, [id]) => {
    const e = await getEpisode(id); if (!e) throw fail(404, 'That episode is no longer on the server.');
    const language = languageOf((await jsonOf(req)).language);
    const dubId = `${id.slice(0, 18)}-${language.slice(0, 2)}`;
    const done = await getEpisode(dubId);
    if (done) return view(done);
    guard(req, 'dub', 20);
    const [dubbed, plain] = await Promise.all([dubEpisode(e, language), plainFacts(e, language)]);
    dubbed.lines = dubbed.lines.map(({ clip: _, ...l }) => l);
    return view(await putEpisode({ ...dubbed, plain, id: dubId }));
  }],
  ['GET', /^\/api\/voice\/([\w-]+)\/(\d+)$/, async (req, [id, n]) => {
    guard(req, 'voice', 400);
    const e = await getEpisode(id); if (!e) throw fail(404, 'That episode is no longer on the server.');
    return { audio: await clip(e, Number(n)) };
  }],
  ['GET', /^\/api\/episode\/([\w-]+)\/audio$/, async (req, [id]) => {
    guard(req, 'download', 20);
    const e = await getEpisode(id); if (!e) throw fail(404, 'That episode is no longer on the server.');
    return { audio: Buffer.concat(await Promise.all(e.lines.map((_, i) => clip(e, i)))), download: 'kharcha-kahani.mp3' };
  }],

  ['POST', /^\/api\/promise$/, async (req, _, url) => {
    guard(req, 'promise', 40);
    const options = (url.searchParams.get('options') || '').split(',').filter(c => Object.hasOwn(CATEGORIES, c) && c !== 'saving');
    if (!options.length) options.push('food', 'shopping', 'subs', 'travel');
    const { heard } = await heardFrom(req, url);
    return { heard, limit: amountIn(heard), ...(options.length === 1 ? { category: options[0], sure: 1 } : await readPromise(heard, options)) };
  }],

  // Ghar Ki Adalat. The promise and what has been spent from it live in the visitor's browser and come with the question.
  ['POST', /^\/api\/court$/, async (req, _, url) => {
    guard(req, 'court', 40);
    const q = url.searchParams, language = languageOf(q.get('language'));
    const promise = { category: q.get('category'), limit: Math.round(Number(q.get('limit'))) }, used = Math.max(0, Math.round(Number(q.get('used')) || 0));
    if (!Object.hasOwn(CATEGORIES, promise.category) || !(promise.limit > 0 && promise.limit < 1e12)) throw fail(400, 'Make a promise first, so the family knows your limit.');
    const { heard, price: typed, category: picked } = await heardFrom(req, url);
    const price = Number(typed) > 0 && Number(typed) < 1e12 ? Math.round(Number(typed)) : amountIn(heard);
    const category = Object.hasOwn(CATEGORIES, picked) && picked !== 'saving' ? picked : await whatFor(heard);
    if (!price) return { heard, category, price: 0 };
    const scene = await holdCourt({ heard, price, category, promise, used, language });
    return { ...view(await putEpisode({ id: newId(), ...scene })), heard };
  }],
];

async function file(res, base, name, head) {
  const full = normalize(join(base, name));
  if (!full.startsWith(normalize(base) + sep) && full !== normalize(base)) throw fail(404, 'Not found.');
  let data; try { data = await readFile(full); } catch { throw fail(404, 'Not found.'); }
  res.writeHead(200, { 'content-type': TYPES[extname(full)] || 'application/octet-stream', 'cache-control': /^\.(mp4|webp)$/.test(extname(full)) ? 'public, max-age=86400' : 'no-cache' });
  res.end(head ? undefined : data);
}

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'no-referrer');
  res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; media-src 'self' blob:; img-src 'self' data: blob:; connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'");
  try {
    for (const [method, re, run] of routes) {
      const m = req.method === method && url.pathname.match(re);
      if (!m) continue;
      const out = await run(req, m.slice(1), url);
      if (out.audio) return send(res, 200, out.audio, { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=86400', ...(out.download ? { 'content-disposition': `attachment; filename="${out.download}"` } : {}) });
      return send(res, 200, out);
    }
    if (!['GET', 'HEAD'].includes(req.method)) throw fail(404, 'Not found.');
    const p = decodeURIComponent(url.pathname);
    if (p.startsWith('/samples/')) return await file(res, SAMPLES, p.slice(9), req.method === 'HEAD');
    return await file(res, PUBLIC, p === '/' ? 'index.html' : p.slice(1), req.method === 'HEAD');
  } catch (e) {
    const status = e.friendly ? e.status : ({ 401: 503, 402: 503, 403: 503, 422: 502 }[e.status] || (e.status >= 400 ? 502 : 500));
    const message = e.friendly || e.problems ? e.message
      : [401, 403].includes(e.status) ? 'The server\'s Sarvam key is missing or was refused.'
      : e.status === 402 ? 'The Sarvam credits have run out. The sample episode still plays.'
      : 'Sarvam did not answer properly. Please try again.';
    if (!e.friendly) console.error(req.method, url.pathname, e.status || '', e.message, e.requestId || '', e.problems || '');
    if (!res.headersSent) send(res, status, { error: message }); else res.end();
  }
});

if (process.argv[1] && path('server.mjs').toLowerCase() === process.argv[1].replace(/\\/g, '/').toLowerCase()) {
  const port = Number(process.env.PORT || 3000);
  server.listen(port, () => console.log(`Kharcha Kahani is on http://localhost:${port}${sarvam.hasKey() ? '' : '  (no SARVAM_API_KEY yet: only the sample episodes will play)'}`));
}
