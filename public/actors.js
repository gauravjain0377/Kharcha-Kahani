// The photographic cast. Each actor is one picture, eight mouth shapes and a blink, so any line can be spoken live.
const faces = await fetch('faces/faces.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
const loaded = new Map();
const picture = name => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `faces/${name}.webp`; });

// Mouth shapes from shut to wide open, as [how open, cell in the sheet]. Cell -1 is the picture itself.
const WIDE = [[0, -1], [.16, 0], [.34, 1], [.55, 2], [.78, 3], [1, 4]], ROUND = [[0, -1], [.18, 5], [.45, 6], [.75, 7], [1, 4]];
const FORCE = { shout: 1, angry: .88, fear: .8, happy: .75, whisper: .42, sad: .6 };

export function shapeFor(open, round) {
  const steps = round ? ROUND : WIDE, o = Math.min(1, Math.max(0, open)), i = Math.max(1, steps.findIndex(s => s[0] >= o));
  return { from: steps[i - 1][1], to: steps[i][1], mix: (o - steps[i - 1][0]) / (steps[i][0] - steps[i - 1][0]) };
}
// Pictures load once. An actor who cannot be loaded gives null, and the drawn face is used instead.
export function actor(role) {
  if (!Object.hasOwn(faces, role)) return Promise.resolve(null);
  if (!loaded.has(role)) loaded.set(role, Promise.all([picture(role), picture(role + '-mouth'), picture(role + '-blink')]).then(([base, mouths, lids]) => ({ role, base, mouths, lids, ...faces[role] })).catch(() => { loaded.delete(role); return null; }));
  return loaded.get(role);
}
export function stage(canvas, who, emotion) {
  canvas.width = who.base.naturalWidth; canvas.height = who.base.naturalHeight;
  const pen = canvas.getContext('2d'), [mx, my, mw, mh] = who.mouth, [bx, by] = who.blink;
  let round = false, nextBlink = performance.now() + 900 + Math.random() * 1500;
  const cell = (n, alpha) => { if (n < 0) return; pen.globalAlpha = alpha; pen.drawImage(who.mouths, n % 4 * mw, Math.floor(n / 4) * mh, mw, mh, mx, my, mw, mh); };
  return function draw({ open, wide } = { open: 0, wide: .5 }) {
    const now = performance.now(), o = open * (FORCE[emotion] ?? .7);
    if (o < .4) round = wide < (round ? .42 : .3); // Lips change family only while nearly shut, so the mouth never jumps.
    const s = shapeFor(o, round);
    pen.globalAlpha = 1; pen.drawImage(who.base, 0, 0); cell(s.from, 1); if (s.mix > .02) cell(s.to, s.mix);
    const t = now - nextBlink;
    if (t > 0) { pen.globalAlpha = Math.min(1, Math.sin(Math.min(1, t / 170) * Math.PI) * 1.5); pen.drawImage(who.lids, bx, by); if (t > 170) nextBlink = now + 2200 + Math.random() * 2600; }
    pen.globalAlpha = 1;
  };
}
