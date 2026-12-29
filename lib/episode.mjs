import { CATEGORIES, ROLES, voiceFor } from './cast.mjs';
import { LANGUAGES } from './languages.mjs';
import { rupees } from './ledger.mjs';
import { createRequire } from 'node:module';
import { decide, writeJson, writeText, translate } from './sarvam.mjs';

const NAMES = createRequire(import.meta.url)('./names.json');
export const EMOTIONS = ['neutral', 'happy', 'sad', 'angry', 'fear', 'confused', 'whisper', 'shout'];
export const SOUNDS = ['none', 'laugh', 'cry', 'sigh', 'cough'];

// 1. Prism puts each payee in a category and says how sure it is.
export async function sortTransactions(transactions) {
  const names = [...new Set(transactions.filter(t => t.type === 'debit').map(t => t.description))].slice(0, 120);
  const criteria = Object.fromEntries(Object.entries(CATEGORIES).map(([id, c]) => [id, c.prism]));
  const batches = [];
  for (let i = 0; i < names.length; i += 20) batches.push(names.slice(i, i + 20));
  const answers = await Promise.all(batches.map(batch => decide(
    'Payees from an Indian bank or UPI statement:\n' + batch.map((n, i) => `${i + 1}. ${n}`).join('\n'),
    Object.fromEntries(batch.map((n, i) => [`p${i}`, { type: 'choice', instructions: `What kind of spending is a payment to "${n}"?`, criteria }])),
  )));
  const known = new Map();
  batches.forEach((batch, b) => batch.forEach((n, i) => {
    const a = answers[b]?.[`p${i}`];
    known.set(n, a && Object.hasOwn(CATEGORIES, a.choice) ? { category: a.choice, sure: a.confidence ?? a.probabilities?.[a.choice] ?? 0 } : { category: 'other', sure: 0 });
  }));
  return transactions.map(t => t.type === 'debit' ? { ...t, ...(known.get(t.description) || { category: 'other', sure: 0 }) } : t);
}

// 2. Facts are handed to the writer as named slots. It never sees a reason to type a number.
const monthName = (iso, language) => iso ? new Intl.DateTimeFormat(language === 'od-IN' ? 'or-IN' : language, { month: 'long', timeZone: 'UTC' }).format(new Date(iso)) : '';

export function factsFor(summary, verdict, language = 'en-IN') {
  const f = {};
  const add = (key, value, meaning) => { f[key] = { value: String(value), meaning }; };
  if (summary.to) add('month', monthName(summary.to, language), 'the month this statement is about');
  add('spent_total', rupees(summary.spent), 'total money spent in this statement');
  add('saved_total', rupees(summary.saved), 'total put into savings');
  for (const c of leads(summary)) {
    add(`${c.id}_total`, rupees(c.total), `spent on all ${c.label} put together`);
    if (!['people', 'bills', 'emi', 'other'].includes(c.id)) add(`${c.id}_count`, c.count, `how many payments, for all ${c.label} put together`);
    if (!['people', 'bills', 'emi', 'other'].includes(c.id)) {
      add(`${c.id}_shop`, c.top, `the shop that got the most ${c.label} money`);
      add(`${c.id}_shop_total`, rupees(c.topTotal), `paid to ${c.top} alone`);
      add(`${c.id}_shop_count`, c.topCount, `how many payments, to ${c.top} alone`);
    }
  }
  if (summary.idea) {
    add('idea_limit', rupees(summary.idea.limit), `a sensible monthly limit for ${summary.idea.label}`);
    add('idea_yearly', rupees(summary.idea.yearly), 'what keeping to that limit would save in a year');
  }
  if (verdict) {
    add('promise_limit', rupees(verdict.limit), `the monthly limit the viewer promised last time for ${verdict.label}`);
    add('promise_actual', rupees(verdict.actual), `what they really spent per month on ${verdict.label}`);
  }
  return f;
}

const leads = summary => summary.categories.filter(c => c.id !== 'saving').slice(0, 3);
export const castFor = (summary, verdict) =>
  [...new Set(['narrator', 'saving', ...leads(summary).map(c => c.id), ...(verdict ? [verdict.category] : [])])];

const SYSTEM = `You are the head writer of a comic Indian family TV serial, in the gloriously over-the-top style of a saas-bahu soap: gasps, betrayals, whispered secrets, sudden revelations, long pauses. The family is really one person's monthly spending. Each character IS a spending category, but talks and feels like a person in the house.

What makes it funny is people hiding, accusing, denying and confessing. It is never a list of expenses. A flat report such as "I spent {{food_total}} this month" is a failed line. Compare this exchange, for style only. Never reuse its lines:
  narrator (whisper): The whole house is asleep. But the doorbell... is not.
  bills (angry): Who hid this under my ledger? {{food_shop}}! {{food_shop_count}} times!
  food (fear): That was not me! I only... opened the app. To look.
  saving (sad): All month I stood in this kitchen. Did anyone offer me even one rupee?
  emi (shout): Silence! When I was young, we ate at home!

Rules:
- Write the title and every line in the language and native script you are told to use. Everyday English words and brand names may stay in English, the way people really talk. Use natural spoken language, not textbook language.
- Give the episode a shape: a secret, an accusation, a denial, the big reveal with the largest embarrassing amount, a confession, then a cliffhanger. Each line must react to the one before it.
- Each line holds only the words that come out of that character's mouth, said as "I". Never describe who is speaking or how, as in "Bill Babu shouts, stamping his papers".
- Never write a number, an amount, a date or a number word such as "five thousand" yourself. When you need one, use a slot exactly as given, such as {{food_total}}. Slots with money already include the rupee sign. Use four to seven slots in the whole episode, at the moments where they hurt most.
- Only use facts from the slots. Never name a month except with {{month}}. Do not invent payments, shops or people.
- 9 to 11 lines, each one or two short sentences, 150 characters at most.
- An amount belongs only to its own category. Never let anyone use the bills amount to accuse food, and so on. When a line names a shop, use only that shop's own _shop slots with it.
- The narrator opens and closes. Every character speaks at least once. The last line dares the viewer to make a promise for next month.
- The jokes are about the money, never about the viewer's worth. Be affectionate. Nothing about caste, religion, region, body or poverty. No violence, no romance.
- Give each line the emotion its words truly show. Use at least five different emotions and "neutral" at most twice. Use a sound on two to four lines.
- Plain words only: no stage directions, brackets, tags, emoji or markdown.`;

function schemaFor(roles) {
  return {
    type: 'object', additionalProperties: false, required: ['title', 'lines'],
    properties: {
      title: { type: 'string', description: 'Episode title, up to 7 words, no numbers' },
      lines: {
        type: 'array', minItems: 9, maxItems: 12,
        items: {
          type: 'object', additionalProperties: false, required: ['role', 'text', 'emotion', 'sound'],
          properties: { role: { type: 'string', enum: roles }, text: { type: 'string' }, emotion: { type: 'string', enum: EMOTIONS }, sound: { type: 'string', enum: SOUNDS } },
        },
      },
    },
  };
}

// Sarvam 105B writes a plain script, one line per row, and this reads it back.
const formatFor = roles => `Write the script as plain text, one item per row, and nothing else. The second cell of every LINE row is always one of these English codes: ${roles.join(', ')}. The first row is always the TITLE row. The layout, with "..." where your words go:
TITLE | ...
LINE | narrator | whisper | none | ...
LINE | ${roles[2]} | angry | cough | ...
LINE | ${roles[1]} | sad | sigh | ...
(and so on, 9 to 11 LINE rows)
LINE | narrator | whisper | none | ...
Emotions: ${EMOTIONS.join(', ')}. Sounds: ${SOUNDS.join(', ')}.`;
export function parseScript(text) {
  const script = { title: '', lines: [] };
  const plain = t => String(t ?? '').toLowerCase().replace(/[^\p{L}\p{M}]/gu, '');
  // Writers sometimes use a character's name where the role code belongs.
  const roleOf = t => Object.keys(ROLES).find(r => [r, ROLES[r].title, ...Object.values(NAMES).map(n => n[r])].some(x => plain(x) === plain(t)));
  for (const row of text.split('\n')) {
    const cells = row.replace(/^[\s*\-\d.]+(?=[A-Z])/, '').split('|').map(c => c.trim().replace(/^\*+|\*+$/g, ''));
    const kind = plain(cells[0]);
    if (kind === 'title' || (cells.length === 2 && !script.title && !script.lines.length)) { script.title = cells[1] || ''; continue; }
    // Find each cell by what it holds, so an extra column, or a name where LINE belongs, does no harm.
    const first = kind === 'line' ? 1 : 0, e = cells.findIndex((c, i) => i > first && EMOTIONS.includes(plain(c)));
    const s = cells.findIndex((c, i) => i > e && i > first && SOUNDS.includes(plain(c)));
    const role = cells.slice(first, e < 0 ? first + 1 : e).map(roleOf).find(Boolean);
    if (cells.length < first + 4 || (!first && e < 0)) continue;
    script.lines.push({ role: role || cells[first], emotion: plain(cells[e]), sound: plain(cells[s]) || 'none', text: cells.at(-1).replace(/^["“]|["”]$/g, '') });
  }
  return script;
}

const SLOT = /\{\{\s*(\w+)\s*\}\}/g;
const monthsIn = language => Array.from({ length: 12 }, (_, m) => monthName(`2026-${String(m + 1).padStart(2, '0')}-01`, language)).filter(n => n.length > 4);

export function problemsWith(script, facts, roles, language = 'en-IN') {
  const bad = [];
  if (!Array.isArray(script?.lines) || script.lines.length < 6 || script.lines.length > 16) return ['Write 9 to 12 lines.'];
  if (!/\p{L}[\p{L}\p{M}]/u.test(script.title || '')) bad.push('The episode needs a title.');
  if (/\p{Nd}/u.test(String(script.title))) bad.push('The title has a number in it.');
  if (script.lines.at(-1).role !== 'narrator') bad.push('The narrator must have the last line.');
  if (new Set(script.lines.map(l => l.emotion)).size < 4) bad.push('Use at least five different emotions.');
  const months = monthsIn(language).filter(m => m !== facts.month?.value);
  if (months.some(m => String(script.title).includes(m))) bad.push('The title names the wrong month.');
  return [...bad, ...lineProblems(script.lines, facts, roles, language)];
}
// What must be true of every line, in an episode or in court.
export function lineProblems(lines, facts, roles, language) {
  const bad = [], months = monthsIn(language).filter(m => m !== facts.month?.value);
  lines.forEach((l, i) => {
    const n = `Line ${i + 1}`;
    if (!roles.includes(l.role)) bad.push(`${n} uses an unknown role "${l.role}".`);
    if (!/\p{L}[\p{L}\p{M}]/u.test(l.text || '')) bad.push(`${n} is empty.`);
    if (Object.values(NAMES).some(t => t[l.role] && (l.text || '').includes(t[l.role]))) bad.push(`${n} describes its own speaker. Write only what they say.`);
    if (!EMOTIONS.includes(l.emotion) || !SOUNDS.includes(l.sound)) bad.push(`${n} needs one emotion and one sound from the lists.`);
    for (const [, key] of (l.text || '').matchAll(SLOT)) if (!facts[key]) bad.push(`${n} uses {{${key}}}, which does not exist.`);
    if (/\p{Nd}/u.test((l.text || '').replace(SLOT, ''))) bad.push(`${n} has a number typed out. Use a slot instead.`);
    if (months.some(m => (l.text || '').replace(SLOT, '').includes(m))) bad.push(`${n} names the wrong month. Use {{month}} instead.`);
    if ((l.text || '').length > 300) bad.push(`${n} is too long.`);
  });
  return bad;
}

const clean = text => text.replace(/<[^>]*>|\[[^\]]*\]|[*_`#]/g, '').replace(/₹\s*₹/g, '₹').replace(/\s+/g, ' ').trim();
// The rupee sign is enough: drop a "rupees" written after it, or the voice says it twice.
const RUPEES = new RegExp(`(₹[\\d,]+)\\s*(?:${[...new Set([...Object.values(LANGUAGES).map(l => l.rupees), 'रुपए', 'रुपया', 'Rupees'])].join('|')})(?!\\p{L})`, 'gu');
export const fill = (text, facts) => clean(text.replace(SLOT, (_, k) => facts[k].value)).replace(RUPEES, '$1');

// Prism reads a finished draft beside the ledger: is any line wrong about the money, and is it any fun?
const WRONG = 0.6;
export async function reviewDraft(lines, facts) {
  const ledger = Object.values(facts).map(f => `- ${f.meaning}: ${f.value}`).join('\n');
  const withMoney = lines.map((l, i) => ({ ...l, i })).filter(l => /\p{Nd}/u.test(l.text));
  const questions = Object.fromEntries(withMoney.map(l => [`l${l.i}`, {
    type: 'noul',
    instructions: `Line ${l.i + 1} is a joke in a comedy, but its figures must be right. Does line ${l.i + 1} give a figure to the wrong kind of spending?`,
    criteria: { true: 'A figure in the line is blamed on, or described as, something other than what the ledger says it is for, or a figure for a whole category is given to one shop', false: 'Every figure in the line matches what the ledger says it is for, or the line does not say what it is for' },
  }]));
  questions.fun = { type: 'score', instructions: 'How entertaining is this as a comic family drama?', criteria: ['A dull list of expenses', 'A few reactions but mostly flat', 'Lively, with conflict and jokes', 'Hilarious, with a secret, a denial and a reveal'] };
  questions.sense = { type: 'score', instructions: 'Does the story make sense, with each line answering the one before it?', criteria: ['Confusing, lines do not connect', 'Some lines come out of nowhere', 'Clear, with one odd line', 'Every line follows naturally'] };
  const answers = await decide(`LEDGER (true)\n${ledger}\n\nSCRIPT\n${lines.map((l, i) => `${i + 1}. ${ROLES[l.role].title}: ${l.text}`).join('\n')}`, questions);
  return { wrong: withMoney.filter(l => (answers[`l${l.i}`]?.noul ?? 0) > WRONG).map(l => l.i), fun: (answers.fun?.score ?? 0) + (answers.sense?.score ?? 0) };
}

// Five drafts are written at once: four by Sarvam 105B, one by an open-weight model on Token Factory.
// Code checks the slots, Prism checks the facts, and the most entertaining draft that passes is used.
const SERIAL = {
  system: SYSTEM, format: formatFor, read: parseScript, check: problemsWith, drafts: 4, grace: 6000,
  openWeight: (user, roles) => writeJson({ system: SYSTEM, user, name: 'episode', schema: schemaFor(roles) }),
};
export async function writersRoom({ brief, facts, roles, language, show = SERIAL }) {
  const notes = [];
  const draft = async (user, by) => {
    const out = by === 'sarvam'
      ? await writeText({ system: `${show.system}\n\n${show.format(roles)}`, user, by }).then(r => ({ model: r.model, data: show.read(r.text) }))
      : await show.openWeight(user, roles);
    const found = show.check(out.data, facts, roles, language);
    if (!found.length) {
      const lines = out.data.lines.map(l => ({ role: l.role, text: fill(l.text, facts) }));
      const review = await reviewDraft(lines, facts);
      if (!review.wrong.length) return { draft: out, fun: review.fun };
      found.push(...review.wrong.map(i => `Line ${i + 1} gave an amount to the wrong kind of spending: "${out.data.lines[i].text}"`));
    }
    notes.push(...found);
    throw Object.assign(new Error(`${out.model}: ${found.join(' ')}`), { rejected: true });
  };
  let why;
  for (const round of [0, 1]) {
    const user = round && notes.length ? `${brief}\n\nEarlier drafts had these problems. Avoid them:\n- ${[...new Set(notes)].slice(0, 8).join('\n- ')}` : brief;
    const running = [...Array.from({ length: show.drafts }, () => draft(user, 'sarvam')), ...(show.openWeight ? [draft(user, 'openWeight')] : [])];
    // Once one draft passes, the others get a few more seconds to beat it.
    const all = Promise.allSettled(running);
    await Promise.race([all, Promise.any(running).then(() => new Promise(r => setTimeout(r, show.grace)), () => {})]);
    const pending = Symbol();
    const now = await Promise.all(running.map(p => Promise.race([p.catch(e => e), new Promise(r => setTimeout(r, 0, pending))])));
    const passed = now.filter(d => d?.draft).sort((a, b) => b.fun - a.fun);
    console.log(`drafts passed: ${passed.length} of ${running.length}. ${passed.map(d => `${d.draft.model} ${d.fun.toFixed(2)}`).join(', ')}`);
    for (const d of now) if (d instanceof Error) console.log('  turned down:', d.message.slice(0, 260));
    if (passed.length) return passed[0];
    why = now.filter(d => d instanceof Error);
    const fatal = why.find(e => [401, 402, 403].includes(e.status));
    if (fatal) throw fatal;
    console.warn('no draft passed:', why.map(e => e.message).join(' | ').slice(0, 600));
  }
  throw Object.assign(new Error('The writers could not finish this scene. Please try again.'), { status: 502, problems: notes.slice(-8) });
}

export async function writeEpisode({ summary, verdict, language }) {
  const facts = factsFor(summary, verdict, language);
  const roles = castFor(summary, verdict);
  const lang = LANGUAGES[language];
  const star = summary.idea?.category && roles.includes(summary.idea.category) ? summary.idea.category : leads(summary)[0].id;
  const brief = [
    `Language: ${lang.name} (${lang.native}).`,
    'Characters:\n' + roles.map(r => `- ${r}: ${NAMES[language][r]}, who is ${ROLES[r].who}`).join('\n'),
    'Slots you may use:\n' + Object.entries(facts).map(([k, f]) => `- {{${k}}} = ${f.value} (${f.meaning})`).join('\n'),
    verdict
      ? `This is a sequel. Last time the viewer promised a limit for ${verdict.label}. They ${verdict.kept ? 'KEPT the promise: the family celebrates, and Savings finally gets her moment' : 'BROKE the promise: the secret comes out in front of the whole family, with sympathy at the end'}. Build the plot around that, using {{promise_limit}} and {{promise_actual}}.`
      : `This is the first episode. Build the plot around the family discovering what ${ROLES[star].title} has been hiding.`,
    summary.idea ? 'Near the end, a character should offer the practical idea: keep to {{idea_limit}} a month and save {{idea_yearly}} in a year.' : '',
  ].filter(Boolean).join('\n\n');

  const good = await writersRoom({ brief, facts, roles, language });
  const out = good.draft;
  const names = Object.fromEntries(roles.map(r => [r, NAMES[language][r]]));
  return {
    language, title: fill(out.data.title, facts), names, writer: out.model,
    lines: out.data.lines.map(l => ({ role: l.role, text: fill(l.text, facts), emotion: l.emotion, sound: l.sound })),
  };
}

// 3. Dub a finished episode. A line whose figures changed on the way is refused.
export const sameFigures = (a, b) => {
  const of = t => [...(t.replace(/(\d),(?=\d)/g, '$1').match(/\d+/g) || [])].sort().join(' ') + '|' + (t.match(/₹/g) || []).length;
  return of(a) === of(b) && !/[$€£]/.test(b);
};
const DUB = `You write the dubbed script of a comic Indian family TV serial. Rewrite each numbered row in the target language as natural spoken melodrama: what this character would really shout, sob or whisper. Funny, short, same meaning.
Rules: native script of the target language. Copy every figure and rupee sign exactly, such as ₹10,000 or 13, in ordinary digits. Add no new figures. Write character names exactly as they appear in the list of names. Titles are short, in normal capitals. Plain words only: no tags, brackets or notes. "बही" is a household account book. Return every row number once.`;

export async function dubEpisode(episode, language) {
  const roles = Object.keys(episode.names), from = LANGUAGES[episode.language], to = LANGUAGES[language];
  const rows = [['TITLE', episode.title], ...episode.lines.map(l => [`${ROLES[l.role].title}, ${l.emotion}`, l.text])];
  const done = [];
  for (let attempt = 0; attempt < 3 && rows.some((_, i) => !done[i]); attempt++) {
    const missing = rows.map((r, i) => [i, ...r]).filter(([i]) => !done[i]);
    try {
      const { data } = await writeJson({
        system: DUB, name: 'dub', temperature: 0.7,
        user: `From ${from.name} to ${to.name} (${to.native}).\nNames: ${roles.map(r => NAMES[language][r]).join(', ')}.\n\n` + missing.map(([i, kind, text]) => `${i + 1}. [${kind}] ${text}`).join('\n'),
        schema: { type: 'object', additionalProperties: false, required: ['rows'], properties: { rows: { type: 'array', minItems: missing.length, maxItems: missing.length, items: { type: 'object', additionalProperties: false, required: ['n', 'text'], properties: { n: { type: 'integer' }, text: { type: 'string' } } } } } },
      });
      for (const r of data.rows || []) {
        const text = clean(String(r.text)), original = rows[r.n - 1]?.[1];
        if (original && text && text.length < 400 && sameFigures(original, text)) done[r.n - 1] = text;
      }
    } catch (e) { if (attempt === 2 || [401, 402, 403].includes(e.status)) throw e; }
  }
  if (rows.some((_, i) => !done[i])) throw Object.assign(new Error('The dubbing kept changing an amount, so it was stopped. Please try again.'), { status: 502, problems: rows.filter((_, i) => !done[i]).map(r => r[1]) });
  return {
    ...episode, language, title: done[0],
    names: Object.fromEntries(roles.map(r => [r, NAMES[language][r]])),
    lines: episode.lines.map((l, i) => ({ ...l, text: done[i + 1] })),
  };
}

// The plain facts under the television, in the viewer's language. Falls back to English.
export async function plainFacts({ summary, verdict }, language) {
  const english = [
    verdict ? `You promised to spend at most ${rupees(verdict.limit)} a month on ${verdict.label.toLowerCase()}. You spent ${rupees(verdict.actual)}. ${verdict.kept ? 'You kept your promise!' : 'You went over.'}`
      : `You spent ${rupees(summary.spent)} and saved ${rupees(summary.saved)}.`,
    summary.idea ? `Spend at most ${rupees(summary.idea.limit)} a month on ${summary.idea.label.toLowerCase()} and you will save ${rupees(summary.idea.yearly)} in a year.` : '',
  ].filter(Boolean);
  if (language === 'en-IN') return [];
  return Promise.all(english.map(async t => { const out = await translate(t, language).catch(() => ''); return out && sameFigures(t, out) ? out : t; }));
}

// 4. What the voice model is asked to perform.
export function performance(line, language, expressive) {
  const spoken = line.text.replace(/₹\s*([\d,]+)/g, (_, n) => `${n.replace(/,/g, '')} ${LANGUAGES[language].rupees}`);
  const tag = expressive && line.emotion !== 'neutral' ? `<${line.emotion}>` : '';
  const sound = expressive && line.sound !== 'none' ? `[${line.sound.toUpperCase()}] ` : '';
  return { text: (tag + sound + spoken).slice(0, 500), speaker: voiceFor(line.role, language), language };
}

// 5. Work out what was promised, from speech.
export async function readPromise(heard, options) {
  const { about } = await decide(heard, {
    about: { type: 'choice', instructions: 'The speaker is promising to limit their spending. Which kind of spending?', criteria: Object.fromEntries(options.map(id => [id, CATEGORIES[id].prism])) },
  });
  return { category: options.includes(about?.choice) ? about.choice : options[0], sure: about?.confidence ?? about?.probabilities?.[about?.choice] ?? 0 };
}
