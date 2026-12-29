# Kharcha Kahani · खर्चा कहानी

**Your bank statement, performed as a one-minute TV serial.**

Upload a statement and your spending becomes a family. Food Delivery is the sister-in-law hiding envelopes. EMI is the father-in-law who shouts. Savings is the daughter-in-law nobody notices. After the cliffhanger you promise a monthly limit out loud, and the next episode tells the whole family whether you kept it.

Until then, **Ghar Ki Adalat** (the family court) is open. Ask "₹600 की बिरयानी मँगा लूँ?" before you buy. The family argues about it on television, and the verdict is मंज़ूर or नामंज़ूर.

Made for the **Save More Money** track of the Sarvam Year-End Hackathon, December 2026.

## Why

Expense apps show charts, and charts are easy to close. A family drama about your own ₹10,000 of takeaway is harder to forget. The numbers are real, the shouting is affectionate, and every first episode ends with one practical limit to try.

## Try it in a minute

1. Press **Play episode** to watch the sample November episode, then **December** to see what happens when the promise is kept.
2. Press **Try with a made-up statement** to create a new episode, or upload your own PDF, photo or CSV.
3. Change **Language** to hear the same episode in any of 11 languages.
4. Press **Ask the family court** and tap one of the two questions, or ask your own out loud. One is approved and the other is denied.
5. Speak a promise. Bachat Bahu answers it on film in Hindi, and it is remembered on your device for your next statement.

## What each Sarvam product does

| Product | Job |
| --- | --- |
| **Document AI** | Reads every payment out of a PDF or photo |
| **Sarvam Prism** | Puts each payee in a category and says how sure it is. Then fact-checks every line of the script that has a figure, and scores drafts for fun and sense. In court it names the kind of purchase, and checks that the line with the figures agrees with the verdict |
| **Sarvam 105B** | Writes four drafts of each episode and of each court scene, straight in the chosen language |
| **Token Factory** | An open-weight model writes a rival draft, and dubs finished episodes into other languages |
| **Bulbul / Sarvam's latest TTS model** | Performs the cast, with whispers, shouts, sobs and laughs |
| **Mayura** | Puts the plain money summary into the viewer's language |
| **Saaras** | Hears the spoken promise, and what you ask the family court |

Languages: Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia and English.

## Two ways to watch

- **The sample episodes are filmed.** All 22 lines are acted on video by an invented family. The voices are Sarvam's. The pictures were made with AI video tools on Higgsfield, then the lips were matched to each voice clip and the timing of every clip was measured and corrected.
- **Your own episode is drawn.** It is written, voiced and played live, so its cast is animated in the browser. The mouths follow the sound of each clip as it plays ([public/lips.js](public/lips.js)). Dubbed episodes work the same way. So does the family court, except that its two Hindi verdicts are filmed.

## How the numbers stay right

- **No AI does arithmetic.** Totals are worked out in code, in whole paise ([lib/ledger.mjs](lib/ledger.mjs)).
- **Writers cannot type a number.** They place named slots such as `{{food_total}}`, and code fills them in. A draft with a typed digit is thrown away.
- **Prism checks the meaning.** It rejects a line that blames food for the rent money. In our small test with planted mistakes it judged 14 of 15 lines correctly (`npm run factcheck`).
- **Dubbing is checked too.** If a figure or the ₹ sign changes in translation, that line is refused.
- **The verdict is a sum, not an opinion.** A purchase is approved only if it fits in what is left of your promise this month. No model is asked. A purchase the promise does not cover is approved and leaves the limit alone.

It is still a comedy. Prism can miss a mistake, so the real figures are always shown under the television.

## Privacy

UPI IDs, account numbers and other long numbers are removed before categorising, and private people's names are never given to the script writers. The uploaded file goes to Sarvam Document AI to be read. This server does not save it. It does keep the finished script, spending totals and audio so the episode can be replayed. Promises, and what you tell the court you bought or skipped, stay in your browser. The server keeps the finished court scene so it can be played.

## Run it

You need [Node.js](https://nodejs.org) 22.9 or newer and a [Sarvam API key](https://indus.sarvam.ai/key-management). There is nothing to install.

```bash
cp .env.example .env     # then paste your key after SARVAM_API_KEY=
npm start                # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests. No key or credits needed |
| `npm run check` | Calls each Sarvam product once and reports what your key can use |
| `npm run factcheck` | Measures how well Prism spots planted mistakes |
| `npm run samples` | Records the sample episodes again |

To put it online, use any host that runs Node. [render.yaml](render.yaml) has the settings for Render. Set `TRUST_PROXY=1` behind a proxy. `DAILY_TTS_CHARS` caps how much speech visitors can create in a day.

## Limits

- Statements up to 20 pages and 400 payments. A clear PDF or the bank's CSV works better than a photo.
- The family court knows only what you tell it. It does not see your bank account.
- Only the two Hindi sample episodes are filmed, with English subtitles. Changing their language switches to the drawn cast.
- The statement in `samples/` is fictional. The two sample scripts were written by the app and chosen by hand.
- Visitors to one server share a daily voice limit. The sample episodes always play.
- Every voice, face and film is AI-generated, and nobody in them is a real person. This is not financial advice.
