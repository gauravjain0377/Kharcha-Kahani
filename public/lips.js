// Lip-sync worked out in the browser from the sound itself, so it fits any voice in any language.
export const FPS = 60;
const RATE = 16000, LEAD = .045; // Mouths move slightly before the sound.

// samples -> how open the mouth is and how wide it is stretched, 60 times a second, each from 0 to 1.
export function mouthTrack(samples, rate = RATE) {
  const step = rate / FPS, half = Math.round(rate * .014), n = Math.max(1, Math.ceil(samples.length / step));
  const loud = new Float32Array(n), cross = new Float32Array(n), open = new Float32Array(n), wide = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const mid = Math.round(i * step), a = Math.max(1, mid - half), b = Math.min(samples.length, mid + half);
    let sum = 0, flips = 0;
    for (let k = a; k < b; k++) { sum += samples[k] ** 2; if (samples[k] >= 0 !== samples[k - 1] >= 0) flips++; }
    if (b > a) { loud[i] = Math.sqrt(sum / (b - a)); cross[i] = flips / (b - a) * rate / 2; } // roughly the main frequency in Hz
  }
  const peak = [...loud].sort((x, y) => x - y)[Math.floor(n * .95)] || 0;
  if (peak < 1e-4) return { open, wide };
  let o = 0, w = .5;
  for (let i = 0; i < n; i++) {
    const level = Math.min(1, loud[i] / peak), hiss = cross[i] > 2600; // s, sh and f are loud with the teeth nearly shut
    const goal = level < .09 ? 0 : level ** .75 * (hiss ? .25 : 1);
    o += (goal - o) * (goal > o ? .62 : .42);
    if (goal) w += (Math.min(1, Math.max(0, (cross[i] - 350) / 1400)) - w) * .35; // low vowels like o are round, high ones like ee are wide
    open[i] = o; wide[i] = w;
  }
  return { open, wide };
}

export async function trackOf(url) {
  const bytes = await (await fetch(url)).arrayBuffer();
  return mouthTrack((await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes)).getChannelData(0));
}
export function mouthAt(track, seconds) {
  const i = Math.round((seconds + LEAD) * FPS);
  return i >= 0 && i < track.open.length ? { open: track.open[i], wide: track.wide[i] } : { open: 0, wide: .5 };
}

// The drawn mouth: lips, with teeth and tongue behind them.
const CORNER = { happy: -5, sad: 5, angry: 3, fear: 2 }, SIZE = { shout: 1.4, angry: 1.15, whisper: .6, sad: .85 };
export function lips({ open, wide }, emotion) {
  const h = 1.5 + 21 * open * (SIZE[emotion] || 1), w = 11 + 9 * wide + 4 * open, y = 155 + (CORNER[emotion] || 0);
  const f = v => v.toFixed(1);
  return `M${f(100 - w)} ${f(y)}Q100 ${f(155 - h * .55)} ${f(100 + w)} ${f(y)}Q100 ${f(155 + h * 1.55)} ${f(100 - w)} ${f(y)}z`;
}
