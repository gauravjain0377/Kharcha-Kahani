// How well does Sarvam Prism catch planted money mistakes, and does it leave true lines alone?
const { reviewDraft } = await import('../lib/episode.mjs');
const facts = { a: { value: '₹17,930', meaning: 'spent on Rent and bills' }, b: { value: '₹10,000', meaning: 'spent on Food delivery and eating out' }, c: { value: '13', meaning: 'how many payments, for Food delivery and eating out' }, d: { value: '₹7,450', meaning: 'spent on EMI and loans' }, e: { value: '₹1,000', meaning: 'total put into savings' }, f: { value: '₹49,852', meaning: 'total money spent in this statement' }, g: { value: '₹7,000', meaning: 'a sensible monthly limit for Food delivery and eating out' }, h: { value: '₹36,000', meaning: 'what keeping to that limit would save in a year' } };
const L = (role, text, bad) => ({ role, text, bad });
const sets = [
  [L('bills', 'Glamour, Nanad? You ate ₹17,930 worth of food!', 1), L('food', 'Fine! I confess! ₹10,000 on food!', 0), L('emi', 'I take only my ₹7,450. On time.', 0), L('saving', 'And I got just ₹1,000.', 0), L('narrator', 'Food delivery: ₹49,852. The house trembles.', 1)],
  [L('bills', 'Swiggy! 13 times! Who ordered?', 0), L('food', 'My food was only ₹7,450!', 1), L('saving', 'Keep food to ₹7,000 a month and save ₹36,000 a year.', 0), L('narrator', 'In all, ₹49,852 left this house.', 0), L('emi', 'My EMI is ₹10,000, every month!', 1)],
  [L('bills', 'नंद जी, आपने खाने पर ₹17,930 उड़ा दिए!', 1), L('food', 'हाँ! खाने पर ₹10,000 मैंने ही उड़ाए!', 0), L('saving', 'मेरे हिस्से सिर्फ ₹1,000 आया।', 0), L('emi', 'मेरी किस्त ₹7,450 की है।', 0), L('narrator', 'बचत बहू को मिले पूरे ₹17,930!', 1)],
];
let right = 0, n = 0;
for (const r of await Promise.all(sets.map(s => reviewDraft(s, facts).then(v => [s, v])))) for (const [i, l] of r[0].entries()) { const got = r[1].wrong.includes(i); n++; if (got === !!l.bad) right++; else console.log(l.bad ? 'MISSED ' : 'FALSE ALARM ', l.text); }
console.log(`Prism fact check: ${right} of ${n} right`);
