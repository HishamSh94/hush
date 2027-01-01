import type { GameInfo } from '@hush/sdk/game';

export const behindTheDoorInfo: GameInfo = {
  id: 'behind-the-door',
  name: 'Behind the Door',
  tagline: 'Clue by clue, who or what is hiding? Guess early for more points.',
  ar: { name: 'مين ورا الباب؟', tagline: 'تلميح بعد تلميح: من أو ماذا يختبئ؟ خمّن مبكرًا لتربح أكثر.' },
  minPlayers: 1,
  maxPlayers: 10,
  reports: 'question',
  // Only in "Two teams": otherwise the view has no teams.
  teams: (view) => !!(view as { teams?: unknown } | null)?.teams,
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
        { id: 'mix', label: 'Mix', hint: 'A bit of everything', byLanguage: { ar: { label: 'منوّعات', hint: 'من كل الفئات' } } },
        { id: 'players', label: 'Who is the player?', hint: 'Football stars', byLanguage: { ar: { label: 'من هو اللاعب؟', hint: 'نجوم كرة القدم' } } },
        { id: 'singers', label: 'Who is the singer?', hint: 'Arab and world stars', byLanguage: { ar: { label: 'من هو المطرب؟', hint: 'نجوم الغناء العربي' } } },
        { id: 'movies', label: 'Movies & series', hint: 'Films, series and cartoons', byLanguage: { ar: { label: 'أفلام ومسلسلات', hint: 'عربية فقط' } } },
        { id: 'animals', label: 'Animals', byLanguage: { ar: { label: 'حيوانات' } } },
        { id: 'places', label: 'Places', hint: 'Cities, countries, landmarks', byLanguage: { ar: { label: 'أماكن', hint: 'مدن ودول ومعالم' } } },
        { id: 'food', label: 'Food & drink', byLanguage: { ar: { label: 'أكل وشرب' } } },
        { id: 'people', label: 'People from history', byLanguage: { ar: { label: 'شخصيات من التاريخ' } } },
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
        { id: 'hard', label: 'Hard', hint: '3 clues: hard, medium, easy', byLanguage: { ar: { label: 'صعب', hint: '3 تلميحات: صعب ثم متوسط ثم سهل' } } },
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
