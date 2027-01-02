// A few lines that make people want to play a game: shown when somebody taps one that needs Hush Pro (ProInfo.tsx).
// Kept here and not in each game's info.ts, so that changing a word never stops a running game after an update.
import type { RoomLanguage } from '@hush/shared';

export const GAME_TEASERS: Record<string, Record<RoomLanguage, string>> = {
  'quick-quiz': {
    en: 'The question is up, the clock is running, and everyone thinks they know it. Who is fast enough to prove it?',
    ar: 'السؤال على الشاشة، والوقت يمضي، والكل واثق أنه يعرف الجواب. من الأسرع ليثبت ذلك؟',
  },
  'tap-rush': {
    en: 'Nobody knows what the next round will ask. Your finger is ready… but is it the signal, or a trap?',
    ar: 'لا أحد يعرف ماذا تخبئ الجولة القادمة. إصبعك جاهز… لكن هل هذه هي الإشارة، أم فخ؟',
  },
  stopwatch: {
    en: 'The clock disappears and the room goes quiet. You count in your head… stop now, or wait one more moment?',
    ar: 'تختفي الساعة ويصمت الجميع. تعدّ في رأسك… هل توقفها الآن، أم تنتظر لحظة أخرى؟',
  },
  'fake-facts': {
    en: 'One answer is true. The others were made up by the people sitting next to you. Who is lying to your face?',
    ar: 'جواب واحد حقيقي، والباقي من تأليف الجالسين بجانبك. من الذي يخدعك الآن وهو يبتسم؟',
  },
  imposter: {
    en: 'Everyone knows the secret word, except one. One strange hint, one nervous smile… is it your best friend?',
    ar: 'الكل يعرف الكلمة السرية إلا واحدًا. تلميح غريب، وابتسامة متوترة… هل هو أقرب أصدقائك؟',
  },
  'behind-the-door': {
    en: 'Somebody, or something, is hiding behind the door. Every clue brings you closer. Guess now, or dare to wait?',
    ar: 'هناك من يختبئ خلف الباب، أو ربما شيء ما. كل تلميح يقرّبك أكثر. تخمّن الآن، أم تجرؤ على الانتظار؟',
  },
  'act-it-out': {
    en: 'You know the name, and you can’t make a sound. Your friends are shouting everything except the right answer!',
    ar: 'أنت تعرف الاسم، لكن ممنوع أن تُصدر أي صوت. وأصدقاؤك يصرخون بكل شيء إلا الجواب الصحيح!',
  },
  'clue-card': {
    en: 'The word is on the tip of your tongue, and it is the one word you can’t say. Will your team get it in time?',
    ar: 'الكلمة على طرف لسانك، وهي الكلمة الوحيدة الممنوعة. هل يفهمك فريقك قبل أن ينتهي الوقت؟',
  },
  'float-count': {
    en: 'Keep your eyes on your own object. It jumps, it hides, it tricks you. Are you sure how many you saw?',
    ar: 'لا ترفع عينيك عن الشيء الخاص بك. يقفز، ويختبئ، ويخدعك. هل أنت متأكد من العدد الذي رأيته؟',
  },
  'getting-warmer': {
    en: 'A secret word is hiding, and the other team is hunting it too. Cold… warm… hot! Who gets there first?',
    ar: 'كلمة سرية مختبئة، والفريق الآخر يبحث عنها أيضًا. بارد… دافئ… ساخن! من يصل أولًا؟',
  },
  'goal-rush': {
    en: 'The ball is coming fast and your goal is wide open. Block it, send it back, and watch somebody else panic!',
    ar: 'الكرة قادمة بسرعة ومرماك مفتوح. صدّها، أعِدها، وشاهد غيرك يرتبك!',
  },
  'hush-deals': {
    en: 'It starts with friendly deals. Then somebody builds a tower on the street you are about to land on…',
    ar: 'تبدأ اللعبة بصفقات ودّية. ثم يبني أحدهم برجًا في الشارع الذي ستقف عليه بعد قليل…',
  },
  jakaroo: {
    en: 'Your last marble is almost home. One card in the wrong hands can change everything. Who is holding it?',
    ar: 'كرتك الأخيرة على وشك الوصول. ورقة واحدة في اليد الخطأ قد تقلب كل شيء. من يمسكها؟',
  },
  'letter-grab': {
    en: 'One letter, one question, and everyone racing for the same answer. Blink, and somebody else grabs it!',
    ar: 'حرف واحد، وسؤال واحد، والكل يتسابق إلى الجواب نفسه. إن تأخرت لحظة خطفه غيرك!',
  },
  'line-it-up': {
    en: 'Six answers are hidden and your team can’t agree. Play it safe, or go for the hardest place of all?',
    ar: 'ستة أجوبة مخفية، وفريقك غير متفق. تختارون المكان الآمن، أم تغامرون بأصعب مكان؟',
  },
  'quick-fix': {
    en: 'The machine is broken, time is running out, and every phone knows only one piece of the answer. Start talking!',
    ar: 'الآلة معطلة، والوقت ينفد، وكل هاتف يعرف جزءًا واحدًا فقط من الحل. ابدؤوا الكلام!',
  },
};
