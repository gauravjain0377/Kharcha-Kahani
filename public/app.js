import { portrait } from './portraits.js';
import { trackOf, mouthAt, lips } from './lips.js';
import { film, isFilmed, still } from './films.js';
const $ = id => document.getElementById(id);
const money = paise => '₹' + Math.round(paise / 100).toLocaleString('en-IN');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const CREDIT = 'Every voice and face is AI-generated. The family is invented.';
let config, episode, original, pending = [];

async function api(url, options) {
  let res;
  try { res = await fetch(url, options); } catch { throw new Error('The server did not answer. Check your connection and try again.'); }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Something went wrong. Please try again.');
  return res;
}
const get = async url => (await api(url)).json();
const post = async (url, body) => (await api(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
const say = (id, text = '', bad = false) => { $(id).textContent = text; $(id).classList.toggle('bad', bad); };

/* ---------- television ---------- */
const audio = new Audio();
let line = -1, playing = false, clips = new Map(), run = 0, sound;

const clip = n => {
  if (!episode?.lines[n]) return null;
  const key = `${episode.id}/${n}`;
  if (!clips.has(key)) clips.set(key, api(`/api/voice/${key}`).then(r => r.blob()).then(b => URL.createObjectURL(b)).catch(e => { clips.delete(key); throw e; }));
  return clips.get(key);
};
// Which film plays a line. The court's two verdicts are filmed once and used in every case.
const shot = n => episode.lines[n]?.film || [episode.id, n];
const prefetch = n => { for (let i = n; i < n + 4 && episode?.lines[i]; i++) isFilmed(...shot(i)) ? film(...shot(i)) : clip(i).catch(() => {}); };

// The sting that follows every revelation: a drum hit under a tense chord.
function sting() {
  sound ??= new AudioContext(); sound.resume();
  const t = sound.currentTime, out = sound.createGain(); out.gain.value = .22; out.connect(sound.destination);
  for (const at of [0, .28, .56]) {
    const o = sound.createOscillator(), g = sound.createGain();
    o.frequency.setValueAtTime(150, t + at); o.frequency.exponentialRampToValueAtTime(42, t + at + .24);
    g.gain.setValueAtTime(1, t + at); g.gain.exponentialRampToValueAtTime(.001, t + at + .27); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + .28);
  }
  for (const f of [220, 261.6, 311.1, 440]) {
    const o = sound.createOscillator(), g = sound.createGain(); o.type = 'sawtooth'; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.13, t + .6); g.gain.exponentialRampToValueAtTime(.001, t + 1.2); o.connect(g).connect(out); o.start(t); o.stop(t + 1.25);
  }
  return 1050;
}
// Puts someone on screen as a drawn face.
let frame;
function face(role, emotion) { reel(null); $('portrait').innerHTML = portrait(role, emotion); }
// Two players take turns, so the next film is already showing its first picture when it is cut in.
const reels = [$('reelA'), $('reelB')]; let front = 0;
function reel(v) { for (const x of reels) { x.classList.toggle('on', x === v); if (x !== v) x.pause(); } $('screen').classList.toggle('filmed', !!v); }
const ready = (v, url) => new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('That film would not play.')); v.src = url; v.load(); });
// Moves the mouth with the clip that is playing. No track means the clip could not be read, so the mouth stays still.
function talk(track, emotion) {
  cancelAnimationFrame(frame); if (!track) return;
  const box = $('portrait'), shapes = [box.querySelector('#lips path'), box.querySelector('.lip')];
  $('screen').classList.add('talking');
  (function next() {
    const m = mouthAt(track, audio.currentTime);
    const d = lips(m, emotion); for (const p of shapes) p?.setAttribute('d', d);
    if (!calm.matches) box.style.setProperty('--nod', m.open.toFixed(2));
    frame = requestAnimationFrame(next);
  })();
}
function hush() { cancelAnimationFrame(frame); $('screen').classList.remove('talking'); $('portrait').style.removeProperty('--nod'); }
const goTo = el => el.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
const wait = ms => new Promise(r => setTimeout(r, ms));

function show(n, v) {
  const l = episode.lines[n]; v ? reel(v) : face(l.role, l.emotion);
  $('titlecard').hidden = true; $('lower').hidden = false;
  $('who').textContent = episode.cast[l.role].name;
  $('whoEn').textContent = l.role === 'narrator' ? 'Narrator' : config.categories[l.role];
  $('sub').textContent = l.text; $('sub').lang = episode.language;
  const en = v && english.id === episode.id ? english.lines[n]?.text : ''; $('subEn').textContent = en || ''; $('subEn').hidden = !en;
  $('lower').style.setProperty('--subs', $('subs').offsetHeight + 'px');
  $('screen').classList.remove('zoom', 'hush'); void $('screen').offsetWidth;
  $('fill').style.width = `${(n + 1) / episode.lines.length * 100}%`;
  $('bar').setAttribute('aria-valuenow', Math.round((n + 1) / episode.lines.length * 100));
}
function setPlaying(on) { playing = on; $('toggle').textContent = on ? 'Pause' : line > 0 && line < episode?.lines.length ? 'Continue' : 'Play'; if (!on) hush(); }

// Phones only let a player speak later if it was touched during a tap.
function unlock() { sound ??= new AudioContext(); sound.resume(); for (const v of [audio, ...reels]) if (!v.src) v.load(); }
async function play(from = 0) {
  const me = ++run; unlock();
  setPlaying(true); say('tvNote', 'The cast is getting ready…');
  try {
    for (let n = from; n < episode.lines.length; n++) {
      prefetch(n);
      const l = episode.lines[n], reelUrl = await film(...shot(n)); if (me !== run) return;
      if (reelUrl) {
        const v = reels[front = 1 - front]; await ready(v, reelUrl); if (me !== run) return;
        const over = new Promise((ok, no) => { v.onended = ok; v.onerror = () => no(new Error('That film would not play.')); });
        await v.play(); if (me !== run) return v.pause(); line = n; show(n, v); say('tvNote', CREDIT); await over; if (me !== run) return; continue;
      }
      const url = await clip(n), track = await trackOf(url).catch(() => null); if (me !== run) return;
      line = n; show(n); say('tvNote', CREDIT);
      if (l.emotion === 'shout' || (l.emotion === 'angry' && n)) { if (!calm.matches) $('screen').classList.add('zoom'); await wait(sting() * .72); if (me !== run) return; }
      if (l.emotion === 'whisper') $('screen').classList.add('hush');
      audio.src = url; await audio.play(); if (me !== run) return audio.pause(); talk(track, l.emotion);
      await new Promise((ok, no) => { audio.onended = ok; audio.onerror = () => no(new Error('That clip would not play.')); });
      hush(); await wait(260); if (me !== run) return;
    }
    line = -1; setPlaying(false); card('Play again'); const next = $(episode.court ? 'verdict' : 'truth'); $('verdict').hidden = !episode.court; if (!next.hidden) goTo(next);
  } catch (e) {
    if (me !== run) return; setPlaying(false);
    if (e.name === 'NotAllowedError') { card(); return say('tvNote', 'Your browser is waiting for a tap. Press play.'); }
    say('tvNote', e.message, true); if (episode.court) $('verdict').hidden = false; // the verdict never depends on the show
  }
}
function pause() { run++; audio.pause(); for (const v of reels) v.pause(); setPlaying(false); }
function card(label = 'Play episode') {
  $('titlecard').hidden = false; $('lower').hidden = true; $('sub').textContent = ''; $('subEn').hidden = true;
  $('epTitle').textContent = episode.title; $('epTitle').lang = episode.language; $('bigPlay').textContent = label;
  const at = Math.max(1, episode.lines.findIndex(l => l.emotion === 'fear')), lead = episode.lines[at]; face(lead.role, lead.emotion);
  if (isFilmed(episode.id, 0)) { const i = new Image(); i.alt = ''; i.className = 'still'; i.src = still(episode.id); $('portrait').replaceChildren(i); $('screen').classList.add('filmed'); }
  $('screen').classList.remove('zoom', 'hush'); hush();
}
// Films speak Hindi, so viewers who do not know it get the recorded English version of each line underneath.
let english = {};
function load(e, label) {
  pause(); episode = e;
  if (isFilmed(e.id, 0) && english.id !== e.id) get(`/api/episode/${e.id}-en`).then(d => { if (d.lines.length === e.lines.length) english = { id: e.id, lines: d.lines }; }).catch(() => {});
  line = -1; $('fill').style.width = 0; $('epLabel').textContent = label; card(); setPlaying(false);
  $('dub').value = e.language; $('save').href = `/api/episode/${e.id}/audio`; say('tvNote', CREDIT);
}
$('bigPlay').onclick = () => play(0);
$('toggle').onclick = () => { if (!episode) return; playing ? pause() : play(Math.max(0, line)); };
$('dub').onchange = async () => {
  if (!original) return;
  const language = $('dub').value, label = $('epLabel').textContent;
  if (language === original.language) { load(original, label); return after(original, sampleShown); }
  pause(); $('dub').disabled = true; say('tvNote', `Dubbing into ${config.languages[language].name}…`);
  try { const d = await post(`/api/episode/${original.id}/dub`, { language }); load(d, label); after(d, sampleShown); }
  catch (e) { $('dub').value = episode.language; say('tvNote', e.message, true); }
  $('dub').disabled = false;
};
$('samples').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  for (const x of $('samples').children) x.setAttribute('aria-pressed', x === b);
  try { original = await get(`/api/episode/${b.dataset.ep}`); load(original, 'Sample episode'); after(original, true); } catch (err) { say('tvNote', err.message, true); }
};

/* ---------- your statement ---------- */
const vow = { get: (key = 'promise') => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, set: (v, key = 'promise') => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } } };
function showVow() {
  const v = vow.get(); $('vowNote').hidden = !v;
  if (v) $('vowNote').textContent = `You promised to keep ${config.categories[v.category]} under ${money(v.limit)} a month. Your next statement will tell.`;
}
async function read(file) {
  $('review').hidden = true; say('upStatus', 'Opening your statement…');
  try {
    let out = await (await api('/api/read', { method: 'POST', headers: { 'content-type': file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'text/csv'), 'x-filename': encodeURIComponent(file.name) }, body: file })).json();
    for (let i = 0; out.job && i < 90; i++) { say('upStatus', `Reading every payment. This takes about half a minute. (${i * 2}s)`); await wait(2000); const next = await get(`/api/read/${out.job}`); if (next.transactions) out = next; }
    if (!out.transactions) throw new Error('This is taking too long. Try fewer pages, or the CSV from your bank.');
    say('upStatus', 'Working out who is who…');
    pending = (await post('/api/sort', { transactions: out.transactions })).transactions;
    say('upStatus', `${out.transactions.length} payments found.${out.partial ? ' Some pages could not be read, so check nothing is missing.' : ''}`); review();
  } catch (e) { say('upStatus', e.message, true); }
  $('file').value = '';
}
function review() {
  const groups = new Map();
  for (const t of pending) if (t.type === 'debit') { const g = groups.get(t.description) || { n: 0, sum: 0, category: t.category, sure: t.sure }; g.n++; g.sum += t.paise; groups.set(t.description, g); }
  $('rows').replaceChildren(...[...groups].sort((a, b) => (a[1].sure >= .6) - (b[1].sure >= .6) || b[1].sum - a[1].sum).map(([name, g]) => {
    const tr = document.createElement('tr'), unsure = g.sure < .6; tr.classList.toggle('unsure', unsure);
    const td = (text, c) => { const d = document.createElement('td'); d.textContent = text; if (c) d.className = c; tr.append(d); return d; };
    const first = td(name); if (unsure) { const s = document.createElement('small'); s.textContent = 'Not sure about this one'; first.append(s); }
    td(g.n, 'num'); td(money(g.sum), 'num');
    const sel = document.createElement('select'); sel.setAttribute('aria-label', `Part for ${name}`);
    for (const [id, label] of Object.entries(config.categories)) sel.add(new Option(label, id, false, id === g.category));
    sel.onchange = () => { for (const t of pending) if (t.description === name && t.type === 'debit') t.category = sel.value; };
    td('').append(sel); return tr;
  }));
  $('review').hidden = false; $('rvH').focus();
}
$('file').onchange = () => $('file').files[0] && read($('file').files[0]);
$('trySample').onclick = async () => { try { read(new File([await (await api('/samples/november.csv')).blob()], 'november.csv', { type: 'text/csv' })); } catch (e) { say('upStatus', e.message, true); } };
$('make').onclick = async () => {
  $('make').disabled = true; const started = Date.now();
  const steps = ['Five drafts of your episode are being written…', 'Checking every line against your statement…', 'Picking the most dramatic draft…'];
  const tick = setInterval(() => say('mkStatus', steps[Math.min(2, Math.floor((Date.now() - started) / 4000))]), 500);
  try {
    const last = Math.max(...pending.map(t => Date.parse(t.date) || 0)), v = vow.get();
    // A promise only counts for a statement that ends after the one it was made on.
    const promise = v && (!v.after || last > Date.parse(v.after)) ? v : null;
    original = await post('/api/episode', { transactions: pending, language: $('lang').value, promise });
    for (const x of $('samples').children) x.setAttribute('aria-pressed', false);
    load(original, 'Your episode'); prefetch(0); after(original, false); clearInterval(tick); say('mkStatus');
    goTo($('screen')); $('bigPlay').focus({ preventScroll: true });
  } catch (e) { clearInterval(tick); say('mkStatus', e.message, true); }
  $('make').disabled = false;
};

/* ---------- after the show ---------- */
let sampleShown = true;
function after(e, sample) {
  const s = e.summary; sampleShown = sample; const most = Math.max(...s.categories.map(c => c.total));
  $('trLead').textContent = e.verdict
    ? `The promise was ${money(e.verdict.limit)} a month on ${e.verdict.label}. The real figure was ${money(e.verdict.actual)}. ${e.verdict.kept ? `Promise kept, with ${money(e.verdict.gap)} to spare.` : `That is ${money(e.verdict.gap)} over.`}`
    : `${money(s.spent)} spent and ${money(s.saved)} saved over ${s.days} days${sample ? ', in a made-up statement' : ''}.`;
  $('bars').replaceChildren(...s.categories.map(c => {
    const li = document.createElement('li'); if (c.id === 'saving') li.className = 'saving';
    li.innerHTML = '<span></span><span class="t"><i></i></span><b></b>';
    li.children[0].textContent = c.label; li.querySelector('i').style.width = `${c.total / most * 100}%`; li.children[2].textContent = money(c.total); return li;
  }));
  $('idea').hidden = !s.idea;
  if (s.idea) $('idea').textContent = `Keep ${s.idea.label} to ${money(s.idea.limit)} a month and you save ${money(s.idea.yearly)} in a year.`;
  $('plain').hidden = !e.plain?.length; $('plain').textContent = (e.plain || []).join(' '); $('plain').lang = e.language;
  $('prCat').replaceChildren(...s.categories.filter(c => c.id !== 'saving').map(c => new Option(c.label, c.id)));
  $('confirm').hidden = true; say('prStatus'); $('truth').hidden = $('promise').hidden = false; showLeft();
}
// Bachat Bahu answers a saved promise on film. The written confirmation is there either way.
async function reply() {
  const url = await film('reply', 0); if (!url) return;
  pause(); $('reply').hidden = false; $('replyFilm').src = url; $('replyFilm').play().catch(() => {});
  goTo($('reply'));
}
async function heard(work) {
  say('prStatus', 'Listening back…');
  try {
    const out = await (await work()).json(); $('confirm').hidden = false;
    if ([...$('prCat').options].some(o => o.value === out.category)) $('prCat').value = out.category;
    $('prLimit').value = out.limit ? Math.round(out.limit / 100) : '';
    say('prStatus', `“${out.heard}” ${out.limit ? 'Is this right?' : 'We did not catch an amount. Please add it.'}`); (out.limit ? $('confirm').querySelector('button') : $('prLimit')).focus();
  } catch (e) { say('prStatus', e.message, true); }
}
const promiseUrl = () => `/api/promise?language=${episode.language}&options=${[...$('prCat').options].map(o => o.value).join(',')}`;
let recorder;
// One button starts and stops a recording, then hands over what was said.
const listenOn = (button, status, done) => { const idle = $(button).textContent; $(button).onclick = async () => {
  if (recorder?.state === 'recording') { unlock(); return recorder.stop(); }
  pause();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), parts = [];
    recorder = new MediaRecorder(stream); recorder.ondataavailable = e => parts.push(e.data);
    const limit = setTimeout(() => recorder.state === 'recording' && recorder.stop(), 20000);
    recorder.onstop = () => {
      clearTimeout(limit); stream.getTracks().forEach(t => t.stop()); $(button).textContent = idle; $(button).classList.remove('on');
      const blob = new Blob(parts, { type: recorder.mimeType });
      done({ method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob });
    };
    recorder.start(); $(button).textContent = 'Stop'; $(button).classList.add('on'); say(status, 'Go on, we are listening…');
  } catch { say(status, 'The microphone is blocked. Allow it in your browser, or type it.', true); }
}; };
const typed = body => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
listenOn('mic', 'prStatus', said => heard(() => api(promiseUrl(), said)));
$('typed').onsubmit = e => { e.preventDefault(); const text = $('typedText').value.trim(); if (text) heard(() => api(promiseUrl(), typed({ text }))); };
$('confirm').onsubmit = e => {
  e.preventDefault(); const v = { category: $('prCat').value, limit: Math.round(Number($('prLimit').value) * 100), after: sampleShown ? '' : original.summary.to };
  const kept = vow.set(v); $('confirm').hidden = true; if (kept) vow.set([], 'bought'); showVow(); showLeft();
  if (kept && episode.language === 'hi-IN') reply();
  say('prStatus', kept ? `Promise saved on this device: ${config.categories[v.category]} under ${money(v.limit)} a month. Come back with your next statement.` : 'Your browser would not save the promise. Private windows often block this.', !kept);
};

/* ---------- the family court ---------- */
const thisMonth = () => new Date().toLocaleDateString('en-CA').slice(0, 7);
const bought = () => (vow.get('bought') || []).filter(b => b.month === thisMonth());
// The promise being guarded. Before there is one, the court borrows the limit from the episode, so it can be tried straight away.
function guarding() {
  const v = vow.get(), s = original?.summary, idea = v ? null : original?.verdict || s?.idea; if (!v && !idea) return null;
  const { category, limit } = v || idea, mine = bought().filter(b => b.category === category), sum = kind => mine.filter(b => b.kind === kind).reduce((t, b) => t + b.paise, 0);
  return { category, limit, used: sum('bought'), skipped: sum('skipped'), borrowed: !v };
}
function showLeft() {
  const g = guarding(); $('court').hidden = !g; if (!g) return;
  const left = Math.max(0, g.limit - g.used), about = config.categories[g.category];
  $('coLeft').textContent = `${money(left)} of ${money(g.limit)} left this month`; $('coBar').style.width = `${left / g.limit * 100}%`; $('coBar').closest('.left').classList.toggle('low', left < g.limit * .25);
  $('coNote').textContent = `${about}. ${g.borrowed ? 'You have made no promise yet, so the family is using the limit from this episode.' : 'From your promise, on this device only.'}${g.skipped ? ` The family has talked you out of ${money(g.skipped)}.` : ''}`;
}
let last;
async function ask(said, text) {
  const g = guarding(); if (!g) return;
  pause(); unlock(); $('verdict').hidden = $('coFix').hidden = true; for (const b of $('court').querySelectorAll('button')) b.disabled = true; say('coStatus', 'The family is gathering in the drawing room…');
  try {
    const c = await (await api(`/api/court?${new URLSearchParams({ language: $('dub').value, category: g.category, limit: g.limit, used: g.used })}`, said)).json();
    last = { heard: c.heard || text, price: c.court?.price || 0, category: c.court?.category || c.category };
    if (!c.court) { fix(); say('coStatus', `“${c.heard}” How much does it cost?`); }
    else {
      const j = c.court; $('coStamp').textContent = `${j.allowed ? 'मंज़ूर · Approved' : 'नामंज़ूर · Denied'}`; $('coStamp').classList.toggle('no', !j.allowed);
      $('coWhy').textContent = !j.covered ? `Your promise is about ${config.categories[j.about]}. This is ${config.categories[j.category]}, so it does not touch it.`
        : j.allowed ? `${money(j.price)} fits in the ${money(j.left)} you have left. ${money(j.after)} would remain.` : `${money(j.price)} is ${money(j.over)} more than the ${money(j.left)} you have left.`;
      $('coBuy').hidden = $('coSkip').hidden = !j.covered; $('coBuy').textContent = j.allowed ? 'I bought it' : 'I bought it anyway';
      say('coStatus', `“${c.heard}”`); load(c, 'Family court'); goTo($('screen')); play(0);
    }
  } catch (e) { say('coStatus', e.message, true); }
  for (const b of $('court').querySelectorAll('button')) b.disabled = false;
}
function fix() { $('coFix').hidden = false; $('coPrice').value = last.price ? Math.round(last.price / 100) : ''; $('coCat').value = last.category; $('coPrice').focus(); }
function settle(kind) {
  const done = { month: thisMonth(), category: last.category, paise: last.price, kind }, kept = vow.set([...bought(), done], 'bought'); $('coBuy').hidden = $('coSkip').hidden = true; showLeft();
  say('coStatus', !kept ? 'Your browser would not save this. Private windows often block it.' : kind === 'bought' ? `${money(last.price)} taken off what is left.` : `${money(last.price)} not spent. Savings is smiling.`, !kept);
}
listenOn('coMic', 'coStatus', said => ask(said));
$('coTyped').onsubmit = e => { e.preventDefault(); const text = $('coText').value.trim(); if (text) ask(typed({ text }), text); };
$('coTries').onclick = e => { const b = e.target.closest('button'); if (b) { $('coText').value = b.textContent; ask(typed({ text: b.textContent }), b.textContent); } };
$('coFix').onsubmit = e => { e.preventDefault(); ask(typed({ text: last.heard, price: Math.round(Number($('coPrice').value) * 100), category: $('coCat').value }), last.heard); };
$('coWrong').onclick = fix; $('coBuy').onclick = () => settle('bought'); $('coSkip').onclick = () => settle('skipped');
$('coBack').onclick = () => { load(original, sampleShown ? 'Sample episode' : 'Your episode'); goTo($('screen')); };

/* ---------- start ---------- */
try {
  config = await get('/api/config');
  for (const [id, l] of Object.entries(config.languages)) for (const s of ['lang', 'dub']) $(s).add(new Option(id === 'en-IN' ? 'English' : `${l.native} (${l.name})`, id));
  for (const [id, label] of Object.entries(config.categories)) if (id !== 'saving') $('coCat').add(new Option(label, id));
  showVow();
  if (config.samples.length) { original = await get('/api/episode/sample-1'); load(original, 'Sample episode'); after(original, true); $('samples').hidden = config.samples.length < 2; }
  else { $('epLabel').textContent = 'Kharcha Kahani'; $('epTitle').textContent = 'Your episode goes here'; $('bigPlay').hidden = true; face('food', 'fear'); }
  if (!config.live) say('coStatus', 'The family court is closed right now. The sample episodes still play.', true);
  if (!config.live) say('upStatus', 'New episodes are off right now. The sample episodes still play.', true);
} catch (e) { $('epTitle').textContent = 'No signal'; say('tvNote', e.message, true); }
