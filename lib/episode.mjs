import { CATEGORIES, ROLES, voiceFor } from './cast.mjs';
import { LANGUAGES } from './languages.mjs';
import { rupees } from './ledger.mjs';
import { decide, writeJson, translate } from './sarvam.mjs';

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
    known.set(n, a && a.choice in CATEGORIES ? { category: a.choice, sure: a.confidence ?? a.probabilities?.[a.choice] ?? 0 } : { category: 'other', sure: 0 });
  }));
  return transactions.map(t => t.type === 'debit' ? { ...t, ...(known.get(t.description) || { category: 'other', sure: 0 }) } : t);
}

// 2. Facts are handed to the writer as named slots. It never sees a reason to type a number.
export function factsFor(summary, verdict) {
  const f = {};
  const add = (key, value, meaning) => { f[key] = { value: String(value), meaning }; };
  add('spent_total', rupees(summary.spent), 'total money spent in this statement');
  add('saved_total', rupees(summary.saved), 'total put into savings');
  for (const c of leads(summary)) {
    add(`${c.id}_total`, rupees(c.total), `spent on ${c.label}`);
    add(`${c.id}_count`, c.count, `number of payments for ${c.label}`);
    if (c.id !== 'people') add(`${c.id}_name`, c.top, `where most of the ${c.label} money went`);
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

const SYSTEM = `You write one-minute episodes of a comic Indian family TV serial, in the over-the-top style of a saas-bahu soap: gasps, betrayals, whispered secrets, sudden revelations. The family is really someone's monthly spending. Each character IS a spending category and speaks as a person.

Rules:
- Write every line, the title and the names in the language and native script you are told to use. Common English words and brand names may stay in English, the way people really talk.
- The jokes are about the money, never about the viewer's worth. Be affectionate. No insults about caste, religion, region, body, gender or poverty. No violence, no romance.
- Never write a number, an amount or a number word such as "five thousand" yourself. When you need one, use a slot exactly as given, such as {{food_total}}. Slots already include the rupee sign, so do not add "rupees" after them.
- Only use facts from the slots. Do not invent payments, dates, shops or people.
- 9 to 12 lines. Each line is one or two short spoken sentences, 160 characters at most. Someone must react to the line before.
- The narrator opens and closes. Every character speaks at least once. The last line is a cliffhanger that dares the viewer to make a promise about next month.
- Give each line one emotion that its words truly show, and vary them. Use a sound on three or four lines at most.
- Plain words only: no stage directions, brackets, tags, emoji or markdown.`;

function schemaFor(roles) {
  return {
    type: 'object', additionalProperties: false, required: ['title', 'names', 'lines'],
    properties: {
      title: { type: 'string', description: 'Episode title, up to 7 words, no numbers' },
      names: {
        type: 'array', description: 'Each character\'s name in the script of the episode language',
        items: { type: 'object', additionalProperties: false, required: ['role', 'name'], properties: { role: { type: 'string', enum: roles }, name: { type: 'string' } } },
      },
      lines: {
        type: 'array',
        items: {
          type: 'object', additionalProperties: false, required: ['role', 'text', 'emotion', 'sound'],
          properties: { role: { type: 'string', enum: roles }, text: { type: 'string' }, emotion: { type: 'string', enum: EMOTIONS }, sound: { type: 'string', enum: SOUNDS } },
        },
      },
    },
  };
}

const SLOT = /\{\{\s*(\w+)\s*\}\}/g;
export function problemsWith(script, facts, roles) {
  const bad = [];
  if (!Array.isArray(script?.lines) || script.lines.length < 6 || script.lines.length > 16) return ['Write 9 to 12 lines.'];
  if (/\p{Nd}/u.test(String(script.title))) bad.push('The title has a number in it.');
  script.lines.forEach((l, i) => {
    const n = `Line ${i + 1}`;
    if (!roles.includes(l.role)) bad.push(`${n} uses an unknown role "${l.role}".`);
    if (!l.text?.trim()) bad.push(`${n} is empty.`);
    for (const [, key] of (l.text || '').matchAll(SLOT)) if (!facts[key]) bad.push(`${n} uses {{${key}}}, which does not exist.`);
    if (/\p{Nd}/u.test((l.text || '').replace(SLOT, ''))) bad.push(`${n} has a number typed out. Use a slot instead.`);
    if ((l.text || '').length > 300) bad.push(`${n} is too long.`);
  });
  return bad;
}

const fill = (text, facts) => text.replace(SLOT, (_, k) => facts[k].value).replace(/<[^>]*>|\[[^\]]*\]|[*_`#]/g, '').replace(/₹\s*₹/g, '₹').replace(/\s+/g, ' ').trim();

export async function writeEpisode({ summary, verdict, language }) {
  const facts = factsFor(summary, verdict);
  const roles = castFor(summary, verdict);
  const lang = LANGUAGES[language];
  const brief = [
    `Language: ${lang.name} (${lang.native}).`,
    'Characters:\n' + roles.map(r => `- ${r}: ${ROLES[r].title}, ${ROLES[r].who}`).join('\n'),
    'Slots you may use:\n' + Object.entries(facts).map(([k, f]) => `- {{${k}}} = ${f.value} (${f.meaning})`).join('\n'),
    verdict
      ? `This is a sequel. Last time the viewer promised a limit for ${verdict.label}. They ${verdict.kept ? 'KEPT the promise: the family celebrates, and Savings finally gets her moment' : 'BROKE the promise: the secret comes out in front of the whole family, with sympathy at the end'}. Build the plot around that, using {{promise_limit}} and {{promise_actual}}.`
      : 'This is the first episode. Build the plot around the biggest spending being discovered by the family.',
    summary.idea ? 'Near the end, a character should offer the practical idea: keep to {{idea_limit}} a month and save {{idea_yearly}} in a year.' : '',
  ].filter(Boolean).join('\n\n');

  let user = brief, problems = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    let out;
    try { out = await writeJson({ system: SYSTEM, user, name: 'episode', schema: schemaFor(roles), understudy: attempt === 2 }); }
    catch (e) { if (attempt === 2 || [401, 402, 403].includes(e.status)) throw e; problems = [e.message]; continue; }
    problems = problemsWith(out.data, facts, roles);
    if (!problems.length) {
      const names = Object.fromEntries(roles.map(r => [r, ROLES[r].title]));
      for (const n of out.data.names || []) if (names[n.role] && n.name?.trim()) names[n.role] = n.name.replace(/[<>[\]*_{}]/g, '').trim().slice(0, 40);
      return {
        language, title: fill(out.data.title, facts), names, writer: out.model,
        lines: out.data.lines.map(l => ({ role: l.role, text: fill(l.text, facts), emotion: EMOTIONS.includes(l.emotion) ? l.emotion : 'neutral', sound: SOUNDS.includes(l.sound) ? l.sound : 'none' })),
      };
    }
    user = `${brief}\n\nYour last draft had these problems. Write it again without them:\n- ${problems.slice(0, 8).join('\n- ')}`;
  }
  throw Object.assign(new Error('The writers could not finish this episode. Please try again.'), { status: 502, problems });
}

// 3. Translate a finished episode. A line is refused if any figure goes missing on the way.
const figures = t => (t.replace(/(\d),(?=\d)/g, '$1').match(/\d+/g) || []).sort().join(' ');
export async function dubEpisode(episode, language) {
  const from = episode.language;
  const one = async text => {
    let out = await translate(text, from, language);
    if (figures(out) !== figures(text)) out = await translate(text, from, language);
    if (figures(out) !== figures(text)) throw Object.assign(new Error('The translation changed an amount, so it was thrown away. Please try again.'), { status: 502 });
    return out.trim();
  };
  const roles = Object.keys(episode.names);
  const all = [episode.title, ...roles.map(r => episode.names[r]), ...episode.lines.map(l => l.text)];
  const done = []; let next = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { while (next < all.length) { const i = next++; done[i] = await one(all[i]); } }));
  return {
    ...episode, language, title: done[0],
    names: Object.fromEntries(roles.map((r, i) => [r, done[i + 1]])),
    lines: episode.lines.map((l, i) => ({ ...l, text: done[i + 1 + roles.length] })),
  };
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
