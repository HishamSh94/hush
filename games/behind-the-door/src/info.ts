import type { GameInfo } from '@hush/sdk/game';

export const behindTheDoorInfo: GameInfo = {
  id: 'behind-the-door',
  name: 'Behind the Door',
  tagline: 'Clue by clue, who or what is hiding? Guess early for more points.',
  ar: { name: 'مين ورا الباب؟', tagline: 'تلميح بعد تلميح: من أو ماذا يختبئ؟ خمّن مبكرًا لتربح أكثر.' },
  minPlayers: 1,
  maxPlayers: 10,
  options: [
    {
      // The room's language (set by the platform, never asked).
      id: 'language',
      label: 'Which language?',
      choices: [
        { id: 'en', label: 'English' },
        { id: 'ar', label: 'العربية', hint: 'Arabic' },
      ],
    },
    {
      id: 'category',
      label: "What's behind the door?",
      labelAr: 'ماذا وراء الباب؟',
      choices: [
        { id: 'mix', label: 'Anything', hint: 'Every category', byLanguage: { ar: { label: 'أي شيء', hint: 'كل الفئات' } } },
        { id: 'animals', label: 'Animals', byLanguage: { ar: { label: 'حيوانات' } } },
        { id: 'places', label: 'Places', hint: 'Cities, countries, landmarks', byLanguage: { ar: { label: 'أماكن', hint: 'مدن ودول ومعالم' } } },
        { id: 'food', label: 'Food & drink', byLanguage: { ar: { label: 'أكل وشرب' } } },
        { id: 'people', label: 'People from history', byLanguage: { ar: { label: 'شخصيات من التاريخ' } } },
        { id: 'heritage', label: 'Gulf & Arab heritage', byLanguage: { ar: { label: 'تراث خليجي وعربي' } } },
      ],
    },
    {
      id: 'mode',
      label: 'Who plays against whom?',
      labelAr: 'من ضد من؟',
      choices: [
        { id: 'solo', label: 'Everyone for themselves', byLanguage: { ar: { label: 'كل لاعب لنفسه' } } },
        { id: 'teams', label: 'Two teams', hint: 'Share your secret clues', byLanguage: { ar: { label: 'فريقان', hint: 'تشاركوا تلميحاتكم السرية' } } },
      ],
    },
    {
      id: 'level',
      label: 'How hard?',
      labelAr: 'ما مستوى الصعوبة؟',
      choices: [
        { id: 'easy', label: 'Easy', hint: 'All 5 clues', byLanguage: { ar: { label: 'سهل', hint: 'كل التلميحات الخمسة' } } },
        { id: 'hard', label: 'Hard', hint: 'Only the 3 hardest clues', byLanguage: { ar: { label: 'صعب', hint: 'أصعب 3 تلميحات فقط' } } },
      ],
    },
    {
      id: 'rounds',
      label: 'How many doors?',
      labelAr: 'كم بابًا؟',
      choices: [
        { id: '5', label: '5 doors', hint: 'About 5 minutes', byLanguage: { ar: { label: '5 أبواب', hint: 'حوالي 5 دقائق' } } },
        { id: '10', label: '10 doors', hint: 'About 10 minutes', byLanguage: { ar: { label: '10 أبواب', hint: 'حوالي 10 دقائق' } } },
        { id: '15', label: '15 doors', hint: 'About 15 minutes', byLanguage: { ar: { label: '15 بابًا', hint: 'حوالي 15 دقيقة' } } },
      ],
    },
  ],
};
