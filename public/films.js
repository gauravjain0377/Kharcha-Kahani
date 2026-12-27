// Filmed lines. The sample episodes are acted on video, one short film per line, with the Sarvam voice inside it.
// films.json lists them as { episode id: [line numbers] }. Anything not listed is played by the drawn cast.
const list = await fetch('films/films.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
const loaded = new Map();

export const name = (id, n) => `${id}-${String(n).padStart(2, '0')}`;
export const isFilmed = (id, n) => Object.hasOwn(list, id) && list[id].includes(n);
export const still = id => `films/${id}.webp`; // the picture behind the title
// Gives a ready-to-play address, or null when the line has no film or it cannot be loaded.
export function film(id, n) {
  if (!isFilmed(id, n)) return Promise.resolve(null);
  const key = name(id, n);
  if (!loaded.has(key)) loaded.set(key, fetch(`films/${key}.mp4`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => URL.createObjectURL(b)).catch(() => { loaded.delete(key); return null; }));
  return loaded.get(key);
}
