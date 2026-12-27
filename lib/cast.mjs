// Who plays what. Each spending category is a member of the family.
export const CATEGORIES = {
  food:      { label: 'Food delivery and eating out', prism: 'Restaurants, cafes, food delivery apps such as Swiggy or Zomato, snacks, tea and coffee' },
  shopping:  { label: 'Shopping', prism: 'Clothes, electronics, online stores such as Amazon, Flipkart, Myntra or Meesho, gifts and beauty' },
  emi:       { label: 'EMI and loans', prism: 'Loan instalments, EMI, credit card bill payments, interest or late fees' },
  subs:      { label: 'Subscriptions', prism: 'Streaming, music, apps, games or gym memberships that renew, such as Netflix, Spotify or YouTube' },
  travel:    { label: 'Travel and fuel', prism: 'Cabs, autos, petrol, metro, trains, flights, hotels and tolls' },
  groceries: { label: 'Groceries', prism: 'Kirana shops, supermarkets, vegetables, milk and quick grocery apps such as Blinkit, Zepto or BigBasket' },
  bills:     { label: 'Rent and bills', prism: 'House rent, electricity, water, gas, phone recharge, broadband, insurance and taxes' },
  people:    { label: 'Friends and family', prism: 'Money sent to a private person by name, not to a business' },
  saving:    { label: 'Savings and investments', prism: 'Mutual funds, SIP, fixed or recurring deposits, PPF, NPS, stocks or gold' },
  other:     { label: 'Everything else', prism: 'Cash withdrawal, health, medicine, education, donations, or anything that fits no other option' },
};

export const ROLES = {
  narrator: { title: 'Sutradhar', who: 'the narrator, grave and suspicious, treats every payment like a murder', hi: 'mukul_hi_suspense', en: 'rustom_en_suspense' },
  saving:   { title: 'Bachat Bahu', who: 'Savings, the good daughter-in-law nobody notices (woman)', hi: 'ritu_hi_conversation', en: 'aparna_en_companion' },
  food:     { title: 'Chatori Nanad', who: 'Food Delivery, the glamorous sister-in-law who is always hungry (woman)', hi: 'shalini_hi_social', en: 'simran_en_ads' },
  shopping: { title: 'Sale Saas', who: 'Shopping, the mother-in-law who cannot resist a sale (woman)', hi: 'sanchita_hi_ads_formal', en: 'neha_en_customer' },
  emi:      { title: 'EMI Sasur', who: 'EMI, the strict father-in-law who arrives on the same date every month (man)', hi: 'girish_hi_devotional', en: 'girish_en_documentary' },
  subs:     { title: 'OTT Devar', who: 'Subscriptions, the lazy younger brother-in-law on the sofa (man)', hi: 'rehan_hi_social', en: 'ojas_en_social' },
  travel:   { title: 'Petrol Mama', who: 'Travel, the uncle who is always leaving (man)', hi: 'mohit_hi_conversational', en: 'deven_en_conversation' },
  groceries:{ title: 'Ration Dadi', who: 'Groceries, the sharp grandmother who knows every price (woman)', hi: 'suman_hi_companion', en: 'payal_en_edtech' },
  bills:    { title: 'Bill Babu', who: 'Rent and Bills, the clerk with a stamp for everything (man)', hi: 'ashok_hi_news', en: 'dev_en_conversational' },
  people:   { title: 'Udhaar Dost', who: 'Money lent to friends, the charming friend who will return it tomorrow (man)', hi: 'chirag_hi_social', en: 'varun_en_ads' },
  other:    { title: 'Phutkar Chacha', who: 'Miscellaneous, the vague uncle nobody can explain (man)', hi: 'ashok_hi_character', en: 'nachiket_en_ads' },
};

// Native narrators where the catalogue has one. Everyone else keeps their voice in every language.
const NARRATORS = {
  'bn-IN': 'bimal_bn_suspense', 'ta-IN': 'aravind_ta_suspense', 'te-IN': 'tarun_te_narration',
  'mr-IN': 'mukul_mr_stories', 'kn-IN': 'suchitra_kn_narration', 'pa-IN': 'harpreet_pa_narration',
};
export const voiceFor = (role, language) =>
  (role === 'narrator' && NARRATORS[language]) || ROLES[role][language === 'en-IN' ? 'en' : 'hi'];
