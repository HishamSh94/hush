// Quick Fix: every word on the TV and the phones, in both languages.
import { texts } from '@hush/sdk/language';
import type { Clue, Fuse } from './generator.ts';
import { WRONG_SECONDS } from './types.ts';

const EN: Record<Fuse, string> = { star: 'star', moon: 'moon', heart: 'heart', drop: 'drop', cloud: 'cloud' };
const AR: Record<Fuse, string> = { star: 'النجمة', moon: 'القمر', heart: 'القلب', drop: 'القطرة', cloud: 'الغيمة' };
/** "is not", for a feminine or a masculine word. */
const arNot = (f: Fuse) => (f === 'moon' || f === 'heart' ? 'ليس' : 'ليست');

function clueEn(c: Clue): string {
  const a = `The ${EN[c.a]}`;
  switch (c.kind) {
    case 'at': return `${a} is in place ${c.place + 1}`;
    case 'notAt': return `${a} is NOT in place ${c.place + 1}`;
    case 'end': return `${a} is at one of the ends (1 or 5)`;
    case 'notEnd': return `${a} is NOT at an end (1 or 5)`;
    case 'next': return `${a} is right next to the ${EN[c.b]}`;
    case 'notNext': return `${a} is NOT next to the ${EN[c.b]}`;
    case 'oneBetween': return `There is exactly one fuse between the ${EN[c.a]} and the ${EN[c.b]}`;
    case 'before': return `${a} comes somewhere before the ${EN[c.b]}`;
  }
}
function clueAr(c: Clue): string {
  const a = AR[c.a];
  switch (c.kind) {
    case 'at': return `${a} في المكان رقم ${c.place + 1}`;
    case 'notAt': return `${a} ${arNot(c.a)} في المكان رقم ${c.place + 1}`;
    case 'end': return `${a} في أحد الطرفين (1 أو 5)`;
    case 'notEnd': return `${a} ${arNot(c.a)} في الطرف (1 أو 5)`;
    case 'next': return `${a} بجانب ${AR[c.b]} مباشرة`;
    case 'notNext': return `${a} ${arNot(c.a)} بجانب ${AR[c.b]}`;
    case 'oneBetween': return `بين ${a} و${AR[c.b]} قطعة واحدة بالضبط`;
    case 'before': return `${a} في مكان قبل ${AR[c.b]}`;
  }
}

export const TEXT = texts(
  {
    name: 'Quick Fix',
    how: 'How to play',
    lines: [
      'The guests are at the door and the power is out! You are all one team.',
      'The TV shows the generator. Its five fuses are in the wrong places.',
      'Every phone has different clues. Read yours out loud!',
      'Every phone has different buttons too: you can only move your own fuses.',
      'When the order is right, the player with the Start button starts the generator.',
      `Wrong order? You lose ${WRONG_SECONDS} seconds.`,
      'Fix 3 generators in 6 minutes to save the party.',
    ],
    leaderStarts: 'Ready? The party leader starts the game',
    letsPlay: "Let's play",
    waitStart: 'The party leader starts when everyone is ready',
    machine: (n: number, of: number) => `Generator ${n} of ${of}`,
    talk: 'Read your clues out loud. Who has which fuse?',
    fuse: EN as Record<Fuse, string>,
    clue: clueEn,
    swapped: ' swapped the ',
    and: ' and the ',
    wrong: (s: number) => `Wrong order! −${s} seconds. `,

    fixed: 'It works!',
    nextSoon: 'The next generator is broken too…',
    timeLeft: (time: string) => `${time} left`,
    won: 'You saved the party!',
    best: (time: string) => `Your best this evening: ${time} left`,
    newBest: 'Your best this evening!',
    lost: 'The power stayed out!',
    rightOrder: 'The right order was:',
    alone: 'Not enough players left',
    // Phone
    myClues: 'Your clues: read them out loud',
    noClues: 'You have no clue this time: listen, and use your buttons',
    myFuses: 'Your fuses: choose the place',
    place: (fuse: string, n: number) => `Move the ${fuse} to place ${n}`,
    start: 'Start the generator',
    startNote: `All five in the right place? Wrong costs ${WRONG_SECONDS} seconds.`,
    noButtons: 'You have no buttons this time: help by talking',
    empty: 'Help by talking! You get clues and buttons at the next generator.',
    lookTv: 'Look at the TV',
    results: 'See the results',
  },
  {
    name: 'صلّحها بسرعة',
    how: 'طريقة اللعب',
    lines: [
      'الضيوف على الباب والكهرباء مقطوعة! كلكم فريق واحد.',
      'يعرض التلفاز المولّد، وقطعه الخمس في أماكن خاطئة.',
      'في كل هاتف أدلة مختلفة. اقرأ أدلتك بصوت عالٍ!',
      'وفي كل هاتف أزرار مختلفة أيضًا: تحرّك قطعك أنت فقط.',
      'عندما يصبح الترتيب صحيحًا، يشغّل المولّدَ من عنده زر التشغيل.',
      `الترتيب خاطئ؟ تخسرون ${WRONG_SECONDS} ثانية.`,
      'أصلحوا 3 مولّدات في 6 دقائق لتنقذوا الحفلة.',
    ],
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    letsPlay: 'هيا نلعب',
    waitStart: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    machine: (n, of) => `المولّد ${n} من ${of}`,
    talk: 'اقرؤوا أدلتكم بصوت عالٍ. من عنده أي قطعة؟',
    fuse: AR,
    clue: clueAr,
    swapped: ': تبديل ',
    and: ' و',
    wrong: (s) => `الترتيب خاطئ! −${s} ثانية. `,

    fixed: 'اشتغل!',
    nextSoon: 'المولّد التالي معطّل أيضًا…',
    timeLeft: (time) => `بقي ${time}`,
    won: 'أنقذتم الحفلة!',
    best: (time) => `أفضل نتيجة لكم الليلة: بقي ${time}`,
    newBest: 'أفضل نتيجة لكم الليلة!',
    lost: 'بقيت الكهرباء مقطوعة!',
    rightOrder: 'الترتيب الصحيح كان:',
    alone: 'لم يبقَ عدد كافٍ من اللاعبين',
    myClues: 'أدلتك: اقرأها بصوت عالٍ',
    noClues: 'لا أدلة عندك هذه المرة: استمع واستعمل أزرارك',
    myFuses: 'قطعك: اختر المكان',
    place: (fuse, n) => `انقل ${fuse} إلى المكان ${n}`,
    start: 'شغّل المولّد',
    startNote: `القطع الخمس في أماكنها الصحيحة؟ الخطأ يكلّفكم ${WRONG_SECONDS} ثانية.`,
    noButtons: 'لا أزرار عندك هذه المرة: ساعدهم بالكلام',
    empty: 'ساعدهم بالكلام! تحصل على أدلة وأزرار مع المولّد التالي.',
    lookTv: 'انظر إلى التلفاز',
    results: 'عرض النتائج',
  },
);
export type T = (typeof TEXT)['en'];
