// Calls each Sarvam product once, all at the same time, and says which ones your key can use.
import { readFile } from 'node:fs/promises';
import * as s from '../lib/sarvam.mjs';
const LINE = 'मैं वादा करती हूँ, अगले महीने खाने पर सिर्फ 2000 रुपये।';
const voice = s.speak({ text: LINE, language: 'hi-IN', speaker: 'ritu_hi_conversation' });
const jobs = {
  'Voice (text to speech)': async () => `${(await voice).length} bytes of mp3`,
  'Saaras (speech to text)': async () => s.listen(await voice.catch(() => { throw new Error('skipped, it needs the voice test to pass'); }), 'audio/mpeg', 'hi-IN'),
  'Mayura (translate)': async () => (await s.translateLines(['Swiggy ate ₹3,240 this month!', 'Who allowed this?'], 'en-IN', 'ta-IN')).join(' / '),
  'Prism (decisions)': async () => JSON.stringify(await s.decide('SWIGGY', { a: { type: 'choice', instructions: 'What kind of spending is this?', criteria: { food: 'Food delivery', travel: 'Travel' } } })),
  'Sarvam 105B (writing)': async () => JSON.stringify((await s.writeJson({ system: 'Reply in JSON.', user: 'Say namaste in Hindi.', name: 'hello', schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } } })).data),
  'Token Factory (understudy writer)': async () => JSON.stringify((await s.writeJson({ understudy: true, system: 'Reply in JSON.', user: 'Say namaste in Hindi.', name: 'hello', schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } } })).data),
  'Document AI (read a statement)': async () => {
    const id = await s.startExtract(await readFile(new URL('../samples/november.pdf', import.meta.url)), 'november.pdf', 'application/pdf');
    for (let i = 0; i < 45; i++) {
      const st = await s.extractStatus(id);
      if (/completed/.test(st)) return `${(await s.extractResult(id)).transactions?.length} transactions read (28 expected)`;
      if (/failed|rejected/.test(st)) throw new Error(st);
      await new Promise(r => setTimeout(r, 2000));
    }
    throw new Error('still working after 90 seconds');
  },
};
let bad = 0;
await Promise.all(Object.entries(jobs).map(async ([name, run]) => {
  const t = Date.now();
  try { console.log(`OK    ${name}: ${await run()}  (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  catch (e) { bad++; console.log(`FAIL  ${name}: ${e.status || ''} ${e.message}`); }
}));
process.exit(bad ? 1 : 0);
