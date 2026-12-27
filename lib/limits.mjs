// Keeps one visitor, or one bad day, from using up all the credits.
const hits = new Map();
export function allow(ip, what, max, minutes) {
  const key = `${what}:${ip}`, now = Date.now(), from = now - minutes * 60_000;
  const list = (hits.get(key) || []).filter(t => t > from);
  if (list.length >= max) return false;
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.at(-1) < now - 3_600_000) hits.delete(k);
  return true;
}
let day = '', used = 0;
export function spendCharacters(n) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = 0; }
  if (used + n > Number(process.env.DAILY_TTS_CHARS || 60_000)) return false;
  used += n; return true;
}
let running = 0; const waiting = [];
export async function inTurn(job, max = 3) {
  if (running >= max) await new Promise(r => waiting.push(r)); else running++;
  try { return await job(); } finally { const next = waiting.shift(); if (next) next(); else running--; }
}
