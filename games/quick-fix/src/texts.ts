// Quick Fix: every word on the TV and the phones, in both languages.
import { texts } from '@hush/sdk/language';
import type { Fuse } from './generator.ts';
import type { AnyClue } from './hands.ts';
import type { Colour } from './lights.ts';
import { PARTY, WRONG_SECONDS, type MachineKind } from './types.ts';

const EN: Record<Fuse, string> = { star: 'star', moon: 'moon', heart: 'heart', drop: 'drop', cloud: 'cloud' };
const AR: Record<Fuse, string> = { star: 'النجمة', moon: 'القمر', heart: 'القلب', drop: 'القطرة', cloud: 'الغيمة' };
const EN_COLOUR: Record<Colour, string> = { red: 'Red', green: 'Green', yellow: 'Yellow', purple: 'Purple', white: 'White' };
const AR_COLOUR: Record<Colour, string> = { red: 'الأحمر', green: 'الأخضر', yellow: 'الأصفر', purple: 'البنفسجي', white: 'الأبيض' };
/** "is not", for a feminine or a masculine word. */
const arNot = (f: Fuse) => (f === 'moon' || f === 'heart' ? 'ليس' : 'ليست');

function clueEn(c: AnyClue): string {
  const a = `The ${EN[c.a]}`;
  switch (c.kind) {
    case 'at': return `${a} is in place ${c.place + 1}`;
    case 'notAt': return `${a} is NOT in place ${c.place + 1}`;
    case 'end': return `${a} is at one of the ends (1 or 5)`;
    case 'notEnd': return `${a} is NOT at an end (1 or 5)`;
    case 'next': return `${a} is right next to the ${EN[c.b]}`;
    case 'notNext': return `${a} is NOT next to the ${EN[c.b]}`;
    case 'oneBetween': return `There is exactly one fuse between the ${EN[c.a]} and the ${EN[c.b]}`;
    case 'means': return `${a} means the ${EN_COLOUR[c.colour].toUpperCase()} button`;
    case 'before': return `${a} comes somewhere before the ${EN[c.b]}`;
  }
}
function clueAr(c: AnyClue): string {
  const a = AR[c.a];
  switch (c.kind) {
    case 'at': return `${a} في المكان رقم ${c.place + 1}`;
    case 'notAt': return `${a} ${arNot(c.a)} في المكان رقم ${c.place + 1}`;
    case 'end': return `${a} في أحد الطرفين (1 أو 5)`;
    case 'notEnd': return `${a} ${arNot(c.a)} في الطرف (1 أو 5)`;
    case 'next': return `${a} بجانب ${AR[c.b]} مباشرة`;
    case 'notNext': return `${a} ${arNot(c.a)} بجانب ${AR[c.b]}`;
    case 'oneBetween': return `بين ${a} و${AR[c.b]} قطعة واحدة بالضبط`;
    case 'means': return `${a} تعني الزر ${AR_COLOUR[c.colour]}`.replace('القمر تعني', 'القمر يعني').replace('القلب تعني', 'القلب يعني');
    case 'before': return `${a} في مكان قبل ${AR[c.b]}`;
  }
}

export const TEXT = texts(
  {
    name: 'Quick Fix',
    how: 'How to play',
    lines: [
      'The guests are at the door and everything is broken! You are all one team.',
      'The TV shows a broken machine. Every phone has different clues: read yours out loud!',
      'Every phone has different buttons too, so nobody can fix it alone.',
      'The generator: put the five fuses in the right order, then press Start.',
      'The party lights: the TV flashes shapes. Press the right colours in the same order.',
      `A mistake? You lose ${WRONG_SECONDS} seconds.`,
    ],
    goal: (time: string) => `Fix ${PARTY.length} machines in ${time} minutes to save the party.`,
    leaderStarts: 'Ready? The party leader starts the game',
    letsPlay: "Let's play",
    waitStart: 'The party leader starts when everyone is ready',
    machine: (n: number, of: number) => `Machine ${n} of ${of}`,
    kind: { generator: 'Generator', lights: 'Party lights' } as Record<MachineKind, string>,
    talk: 'Read your clues out loud. Who has which fuse?',
    fuse: EN as Record<Fuse, string>,
    colour: EN_COLOUR,
    talkLights: 'Which colour is each shape? Press them in this order!',
    talkNoClue: 'One shape has no clue: it is the colour nobody mentions!',
    lit: (n: number) => ` lit bulb ${n}`,
    clue: clueEn,
    swapped: ' swapped the ',
    and: ' and the ',
    wrong: (s: number) => `Wrong! −${s} seconds.`,

    fixed: 'It works!',
    nextSoon: 'The next machine is broken too…',
    timeLeft: (time: string) => `${time} left`,
    won: 'You saved the party!',
    best: (time: string) => `Your best this evening: ${time} left`,
    newBest: 'Your best this evening!',
    lost: "Time's up: the party stays dark!",
    rightOrder: 'The right order was:',
    alone: 'Not enough players left',
    // Phone
    myClues: 'Your clues: read them out loud',
    noClues: 'You have no clue this time: listen, and use your buttons',
    myFuses: 'Your fuses: choose the place',
    place: (fuse: string, n: number) => `Move the ${fuse} to place ${n}`,
    myColours: 'Your buttons',
    pressNote: (s: number) => `Press only when it is your turn in the row. Wrong costs ${s} seconds, and the row starts again.`,
    start: 'Start the generator',
    startNote: `All five in the right place? Wrong costs ${WRONG_SECONDS} seconds.`,
    noButtons: 'You have no buttons this time: help by talking',
    empty: 'Help by talking! You get clues and buttons at the next machine.',
    lookTv: 'Look at the TV',
    results: 'See the results',
  },
  {
    name: 'صلّحها بسرعة',
    how: 'طريقة اللعب',
    lines: [
      'الضيوف على الباب وكل شيء معطّل! كلكم فريق واحد.',
      'يعرض التلفاز آلة معطّلة. في كل هاتف أدلة مختلفة: اقرأ أدلتك بصوت عالٍ!',
      'وفي كل هاتف أزرار مختلفة أيضًا، فلا أحد يصلحها وحده.',
      'المولّد: رتّبوا القطع الخمس بالترتيب الصحيح، ثم اضغطوا زر التشغيل.',
      'أضواء الحفلة: يعرض التلفاز أشكالًا تضيء. اضغطوا الألوان الصحيحة بنفس الترتيب.',
      `أخطأتم؟ تخسرون ${WRONG_SECONDS} ثانية.`,
    ],
    goal: (time) => `أصلحوا ${PARTY.length} آلات خلال ${time} دقائق لتنقذوا الحفلة.`,
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    letsPlay: 'هيا نلعب',
    waitStart: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    machine: (n, of) => `الآلة ${n} من ${of}`,
    kind: { generator: 'المولّد', lights: 'أضواء الحفلة' },
    talk: 'اقرؤوا أدلتكم بصوت عالٍ. من عنده أي قطعة؟',
    fuse: AR,
    colour: AR_COLOUR,
    talkLights: 'ما لون كل شكل؟ اضغطوها بهذا الترتيب!',
    talkNoClue: 'شكل واحد بلا دليل: لونه هو اللون الذي لا يذكره أحد!',
    lit: (n) => `: أضاء المصباح ${n}`,
    clue: clueAr,
    swapped: ': تبديل ',
    and: ' و',
    wrong: (s) => `خطأ! −${s} ثانية.`,

    fixed: 'اشتغل!',
    nextSoon: 'الآلة التالية معطّلة أيضًا…',
    timeLeft: (time) => `بقي ${time}`,
    won: 'أنقذتم الحفلة!',
    best: (time) => `أفضل نتيجة لكم الليلة: بقي ${time}`,
    newBest: 'أفضل نتيجة لكم الليلة!',
    lost: 'انتهى الوقت وبقيت الحفلة مظلمة!',
    rightOrder: 'الترتيب الصحيح كان:',
    alone: 'لم يبقَ عدد كافٍ من اللاعبين',
    myClues: 'أدلتك: اقرأها بصوت عالٍ',
    noClues: 'لا أدلة عندك هذه المرة: استمع واستعمل أزرارك',
    myFuses: 'قطعك: اختر المكان',
    place: (fuse, n) => `انقل ${fuse} إلى المكان ${n}`,
    myColours: 'أزرارك',
    pressNote: (s) => `اضغط فقط عندما يأتي دور لونك. الخطأ يكلّفكم ${s} ثانية، ويبدأ الصف من جديد.`,
    start: 'شغّل المولّد',
    startNote: `القطع الخمس في أماكنها الصحيحة؟ الخطأ يكلّفكم ${WRONG_SECONDS} ثانية.`,
    noButtons: 'لا أزرار عندك هذه المرة: ساعدهم بالكلام',
    empty: 'ساعدهم بالكلام! تحصل على أدلة وأزرار مع الآلة التالية.',
    lookTv: 'انظر إلى التلفاز',
    results: 'عرض النتائج',
  },
);
export type T = (typeof TEXT)['en'];
