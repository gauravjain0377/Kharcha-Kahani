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
const prefetch = n => { for (let i = n; i < n + 4 && episode?.lines[i]; i++) isFilmed(episode.id, i) ? film(episode.id, i) : clip(i).catch(() => {}); };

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
const wait = ms => new Promise(r => setTimeout(r, ms));

function show(n, v) {
  const l = episode.lines[n]; v ? reel(v) : face(l.role, l.emotion);
  $('titlecard').hidden = true; $('lower').hidden = false;
  $('who').textContent = episode.cast[l.role].name;
  $('whoEn').textContent = l.role === 'narrator' ? 'Narrator' : config.categories[l.role];
  $('sub').textContent = l.text; $('sub').lang = episode.language;
  $('screen').classList.remove('zoom', 'hush'); void $('screen').offsetWidth;
  $('fill').style.width = `${(n + 1) / episode.lines.length * 100}%`;
  $('bar').setAttribute('aria-valuenow', Math.round((n + 1) / episode.lines.length * 100));
}
function setPlaying(on) { playing = on; $('toggle').textContent = on ? 'Pause' : line > 0 && line < episode?.lines.length ? 'Continue' : 'Play'; if (!on) hush(); }

async function play(from = 0) {
  const me = ++run; sound ??= new AudioContext(); sound.resume();
  for (const v of reels) if (!v.src) v.load(); // phones only let a player speak later if it was touched by this tap
  setPlaying(true); say('tvNote', 'The cast is getting ready…');
  try {
    for (let n = from; n < episode.lines.length; n++) {
      prefetch(n);
      const l = episode.lines[n], reelUrl = await film(episode.id, n); if (me !== run) return;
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
    line = -1; setPlaying(false); card('Play again'); $('truth').hidden || $('truth').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
  } catch (e) { if (me === run) { setPlaying(false); say('tvNote', e.message, true); } }
}
function pause() { run++; audio.pause(); for (const v of reels) v.pause(); setPlaying(false); }
function card(label = 'Play episode') {
  $('titlecard').hidden = false; $('lower').hidden = true; $('sub').textContent = '';
  $('epTitle').textContent = episode.title; $('epTitle').lang = episode.language; $('bigPlay').textContent = label;
  const at = Math.max(1, episode.lines.findIndex(l => l.emotion === 'fear')), lead = episode.lines[at]; face(lead.role, lead.emotion);
  if (isFilmed(episode.id, 0)) { const i = new Image(); i.alt = ''; i.className = 'still'; i.src = still(episode.id); $('portrait').replaceChildren(i); $('screen').classList.add('filmed'); }
  $('screen').classList.remove('zoom', 'hush'); hush();
}
function load(e, label) {
  pause(); episode = e; line = -1; $('fill').style.width = 0; $('epLabel').textContent = label; card(); setPlaying(false);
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
const vow = { get: () => { try { return JSON.parse(localStorage.getItem('promise')); } catch { return null; } }, set: v => { try { localStorage.setItem('promise', JSON.stringify(v)); return true; } catch { return false; } } };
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
    $('screen').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' }); $('bigPlay').focus({ preventScroll: true });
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
  $('confirm').hidden = true; say('prStatus'); $('truth').hidden = $('promise').hidden = false;
}
// Bachat Bahu answers a saved promise on film. The written confirmation is there either way.
async function reply() {
  const url = await film('reply', 0); if (!url) return;
  pause(); $('reply').hidden = false; $('replyFilm').src = url; $('replyFilm').play().catch(() => {});
  $('reply').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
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
$('mic').onclick = async () => {
  if (recorder?.state === 'recording') return recorder.stop();
  pause();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), parts = [];
    recorder = new MediaRecorder(stream); recorder.ondataavailable = e => parts.push(e.data);
    const limit = setTimeout(() => recorder.state === 'recording' && recorder.stop(), 20000);
    recorder.onstop = () => {
      clearTimeout(limit); stream.getTracks().forEach(t => t.stop()); $('mic').textContent = 'Speak your promise'; $('mic').classList.remove('on');
      const blob = new Blob(parts, { type: recorder.mimeType });
      heard(() => api(promiseUrl(), { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob }));
    };
    recorder.start(); $('mic').textContent = 'Stop and listen back'; $('mic').classList.add('on'); say('prStatus', 'Go on, we are listening…');
  } catch { say('prStatus', 'The microphone is blocked. Allow it in your browser, or type your promise.', true); }
};
$('typed').onsubmit = e => { e.preventDefault(); const text = $('typedText').value.trim(); if (text) heard(() => api(promiseUrl(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })); };
$('confirm').onsubmit = e => {
  e.preventDefault(); const v = { category: $('prCat').value, limit: Math.round(Number($('prLimit').value) * 100), after: sampleShown ? '' : original.summary.to };
  const kept = vow.set(v); $('confirm').hidden = true; showVow();
  if (kept && episode.language === 'hi-IN') reply();
  say('prStatus', kept ? `Promise saved on this device: ${config.categories[v.category]} under ${money(v.limit)} a month. Come back with your next statement.` : 'Your browser would not save the promise. Private windows often block this.', !kept);
};

/* ---------- start ---------- */
try {
  config = await get('/api/config');
  for (const [id, l] of Object.entries(config.languages)) for (const s of ['lang', 'dub']) $(s).add(new Option(id === 'en-IN' ? 'English' : `${l.native} (${l.name})`, id));
  showVow();
  if (config.samples.length) { original = await get('/api/episode/sample-1'); load(original, 'Sample episode'); after(original, true); $('samples').hidden = config.samples.length < 2; }
  else { $('epLabel').textContent = 'Kharcha Kahani'; $('epTitle').textContent = 'Your episode goes here'; $('bigPlay').hidden = true; face('food', 'fear'); }
  if (!config.live) say('upStatus', 'New episodes are off right now. The sample episodes still play.', true);
} catch (e) { $('epTitle').textContent = 'No signal'; say('tvNote', e.message, true); }
