// Text that players type (fake answers, names): comparing answers, and the bad-word filter.
// Works for English and Arabic.

/** Arabic-Indic and Persian digits -> 0-9. */
const DIGITS: Record<string, string> = Object.fromEntries(
  [...'٠١٢٣٤٥٦٧٨٩'].map((d, i) => [d, String(i)]).concat([...'۰۱۲۳۴۵۶۷۸۹'].map((d, i) => [d, String(i)])),
);

/** Number words -> digits, so "three", "3" and "ثلاثة" count as the same answer. */
const NUMBER_WORDS: Record<string, string> = {
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16',
  seventeen: '17', eighteen: '18', nineteen: '19', twenty: '20', thirty: '30', forty: '40', fifty: '50',
  hundred: '100', thousand: '1000', million: '1000000',
  // Arabic, after normalizing (ة -> ه, أ/إ/آ -> ا, ى -> ي)
  صفر: '0', واحد: '1', واحده: '1', اثنين: '2', اثنان: '2', تنين: '2', ثلاث: '3', ثلاثه: '3', تلات: '3', تلاته: '3',
  اربع: '4', اربعه: '4', خمس: '5', خمسه: '5', ست: '6', سته: '6', سبع: '7', سبعه: '7', ثمان: '8', ثمانيه: '8',
  ثماني: '8', تمن: '8', تمانيه: '8', تسع: '9', تسعه: '9', عشر: '10', عشره: '10', عشرين: '20', مئه: '100', ميه: '100',
  الف: '1000', مليون: '1000000',
};

/** Little words that don't change an answer: "the octopus" = "octopus". */
const FILLER = new Set(['the', 'a', 'an', 'of']);

/** Basic clean-up for comparing: lower case, no accents, no Arabic diacritics, one letter shape per Arabic letter. */
function fold(text: string): string {
  return text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[̀-ͯ]/g, '') // Latin accents
    .replace(/[ً-ٰٟـ]/g, '') // Arabic harakat, superscript alef, tatweel
    .replace(/[٠-٩۰-۹]/g, (d) => DIGITS[d]!)
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
}

/**
 * A comparison key for an answer: two answers with the same key are "the same answer".
 * Ignores case, accents, Arabic diacritics and letter variants, punctuation, spaces, "the/a",
 * a leading Arabic "ال", digits vs number words, and thousands separators.
 */
export function answerKey(text: string): string {
  const words = fold(text)
    .replace(/(\d)[,٬](?=\d{3})/g, '$1') // 1,000 -> 1000
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !FILLER.has(w))
    .map((w) => {
      const plain = w.length > 3 && w.startsWith('ال') ? w.slice(2) : w;
      return NUMBER_WORDS[plain] ?? NUMBER_WORDS[w] ?? plain;
    });
  return words.join(' ');
}

// ---------- Bad-word filter ----------
// Kept short on purpose: words that are offensive in any context. Words with innocent meanings
// ("dog", "كلب", "donkey") are allowed: they show up in real answers.

/** Offensive anywhere inside a word ("fucking", "bullshit"). Only parts no innocent word contains. */
const BAD_PARTS = [
  'fuck', 'shit', 'cunt', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'bitch', 'asshole', 'wanker',
  'motherf', 'dickhead', 'pussy', 'porn',
  'شرموط', 'منيوك', 'متناك', 'قحبه', 'كسمك', 'كسختك', 'كساختك',
];
/**
 * Offensive only as a whole word: "dick" yes, "Dickens" no; "كس" yes, "كسرة" no;
 * "خول" yes, "دخول" (entrance) no; "زبي" yes, "زبيب" (raisins) no; "نيك" yes, "ميكانيكي" no.
 */
const BAD_WORDS = new Set([
  'dick', 'cock', 'tits', 'twat', 'fag', 'fags', 'rape', 'rapist', 'nazi', 'anal', 'cum', 'jizz', 'arse',
  'bastard', 'prick',
  'كس', 'زب', 'زبي', 'زبك', 'طيز', 'طيزك', 'نيك', 'نايك', 'ينيك', 'انيك', 'منيك', 'كسك', 'عرص', 'عرصه',
  'خول', 'شاذ', 'لوطي',
]);

/** Undo common tricks: 5h1t, fuuuuck. */
function unmask(text: string): string {
  return fold(text)
    .replace(/[0@4]/g, (c) => (c === '0' ? 'o' : 'a'))
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[5$]/g, 's')
    .replace(/7/g, 't')
    .replace(/(\p{L})\1{2,}/gu, '$1'); // fuuuuck -> fuck
}

/** Words, with spelled-out letters joined back: "f u c k" -> "fuck" (but "is hit" stays two words). */
function wordsOf(text: string): string[] {
  const words: string[] = [];
  let letters = '';
  for (const w of unmask(text).split(/[^\p{L}]+/u)) {
    if (!w) continue;
    if ([...w].length === 1) {
      letters += w;
      continue;
    }
    if (letters) words.push(letters), (letters = '');
    words.push(w);
  }
  if (letters) words.push(letters);
  return words;
}

/** True if the text has a word we don't show on the TV. */
export function isOffensive(text: string): boolean {
  return wordsOf(text).some((w) => {
    // Also the word without Arabic "and/with/the" in front (والكس), and without an English plural s.
    const forms = [w, w.replace(/^(وال|بال|ال|و|ب)(?=\p{L}{2})/u, ''), w.replace(/(?<=\p{L}{3})s$/u, '')];
    return forms.some((form) => BAD_WORDS.has(form)) || BAD_PARTS.some((part) => w.includes(part));
  });
}
