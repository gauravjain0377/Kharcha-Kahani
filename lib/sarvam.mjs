// Every call to Sarvam AI goes through this file.
const BASE = () => process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export class SarvamError extends Error {
  constructor(message, status, requestId) { super(message); this.status = status; this.requestId = requestId; }
}

export const hasKey = () => Boolean(process.env.SARVAM_API_KEY);

async function call(path, { method = 'POST', json, form, timeout = 60_000, tries = 3 } = {}) {
  if (!hasKey()) throw new SarvamError('The server has no Sarvam API key yet.', 401);
  let last;
  for (let attempt = 0; attempt < tries; attempt++) {
    if (attempt) await sleep(last?.wait ?? 800 * 2 ** attempt);
    let res;
    try {
      res = await fetch(BASE() + path, {
        method,
        headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, ...(json ? { 'content-type': 'application/json' } : {}) },
        body: json ? JSON.stringify(json) : form,
        signal: AbortSignal.timeout(timeout),
      });
    } catch (e) {
      last = Object.assign(new SarvamError(e.name === 'TimeoutError' ? 'Sarvam took too long to answer.' : 'Could not reach Sarvam.', 504), {});
      continue;
    }
    if (res.ok) return res.json();
    const body = await res.json().catch(() => ({}));
    last = new SarvamError(body.error?.message || body.message || `Sarvam returned ${res.status}`, res.status, body.error?.request_id);
    const after = Number(res.headers.get('retry-after'));
    if (after > 0) last.wait = Math.min(after * 1000, 15_000);
    if (![429, 500, 502, 503, 504].includes(res.status)) break;
  }
  throw last;
}

// Document AI: read the transactions out of a PDF or photo.
const STATEMENT_SCHEMA = {
  type: 'object',
  properties: {
    transactions: {
      type: 'array',
      description: 'Every transaction row in the bank statement, UPI history or bill, in the order printed. Leave out opening balance, closing balance and totals.',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'Transaction date, as YYYY-MM-DD' },
          description: { type: 'string', description: 'Payee, merchant or narration, exactly as printed' },
          debit: { type: 'number', description: 'Money paid out in INR. Null if this row is money received' },
          credit: { type: 'number', description: 'Money received in INR. Null if this row is money paid out' },
        },
      },
    },
  },
};

export async function startExtract(buffer, filename, type) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type }), filename);
  form.append('schema', JSON.stringify(STATEMENT_SCHEMA));
  form.append('language', 'en-IN');
  return (await call('/doc-ai/v1/job/extract', { form, timeout: 90_000 })).job_id;
}
export const extractStatus = async id => (await call(`/doc-ai/v1/job/${encodeURIComponent(id)}/status`, { method: 'GET' })).status;
export const extractResult = async id => (await call(`/doc-ai/v1/job/${encodeURIComponent(id)}/results`, { method: 'GET' })).result;

// Sarvam Prism: typed decisions with probabilities. No text is generated.
export const decide = async (state, questions) =>
  (await call('/v2/systemone', { json: { model: 'sarvam-prism', state, questions } })).answers;

// Sarvam 105B (the dialogue version, which answers in about a second) and an open-weight Token Factory model.
const WRITERS = { sarvam: 'sarvam-105b-conversations', openWeight: 'deepseekv4.1-flash-1017-interactive' };
async function chat(model, system, user, extra) {
  const out = await call('/v2/chat/completions', {
    timeout: 45_000, tries: 2,
    json: { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.9, max_tokens: 6000, ...(model === WRITERS.openWeight ? { reasoning_effort: 'low' } : {}), ...extra },
  });
  const choice = out.choices?.[0];
  if (!choice?.message?.content) throw new SarvamError(`The writer returned nothing (${choice?.finish_reason || 'no reason given'}).`, 502);
  return choice.message.content;
}
export const writeText = async ({ system, user, by = 'sarvam', ...extra }) => ({ model: WRITERS[by], text: await chat(WRITERS[by], system, user, extra) });
export async function writeJson({ system, user, name, schema, by = 'openWeight', ...extra }) {
  const text = await chat(WRITERS[by], system, user, { response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } }, ...extra });
  return { model: WRITERS[by], data: JSON.parse(text) };
}

// Mayura: puts plain English sentences into the viewer's language.
export async function translate(input, to) {
  if (to === 'en-IN') return input;
  return (await call('/translate', { json: { input, source_language_code: 'en-IN', target_language_code: to, model: 'mayura:v1', mode: 'formal' } })).translated_text;
}

// Text to speech. The model comes from the environment.
export async function speak({ text, language, speaker, pace = 1 }) {
  const out = await call('/text-to-speech', {
    timeout: 100_000, tries: 5,
    json: {
      text, language_code: language, speaker, pace,
      model: process.env.TTS_MODEL || 'bulbul:v4-flash',
      output_audio_codec: 'mp3', speech_sample_rate: 24000,
    },
  });
  if (out.warnings?.length) console.warn('voice warning', out.request_id, JSON.stringify(out.warnings));
  if (!out.audios?.[0]) throw new SarvamError('No audio came back.', 502, out.request_id);
  return Buffer.from(out.audios[0], 'base64');
}

// Saaras: speech to text. "transcribe" writes spoken numbers as digits.
export async function listen(buffer, type, language) {
  const form = new FormData();
  const clean = type.split(';')[0];
  form.append('file', new Blob([buffer], { type: clean }), 'promise.' + (clean.split('/')[1] || 'webm'));
  form.append('model', 'saaras:v4');
  form.append('mode', 'transcribe');
  form.append('language_code', language);
  return (await call('/speech-to-text', { form })).transcript || '';
}
