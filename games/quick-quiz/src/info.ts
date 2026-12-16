import type { GameInfo } from '@hush/sdk/game';

export const quickQuizInfo: GameInfo = {
  id: 'quick-quiz',
  name: 'Quick Quiz',
  tagline: 'Pick a category. Answer fast for more points.',
  ar: { name: 'سؤال سريع', tagline: 'اختر فئة، وأجب بسرعة لتربح نقاطًا أكثر.' },
  minPlayers: 1,
  maxPlayers: 10,
  options: [
    {
      id: 'language',
      label: 'Which language?',
      choices: [
        { id: 'en', label: 'English' },
        { id: 'ar', label: 'العربية', hint: 'Arabic' },
      ],
    },
    {
      id: 'category',
      label: 'Pick a category',
      labelAr: 'اختر فئة',
      choices: [
        { id: 'football', label: 'Football', byLanguage: { ar: { label: 'كرة القدم' } } },
        { id: 'general', label: 'General knowledge', byLanguage: { ar: { label: 'معلومات عامة' } } },
        {
          id: 'mix',
          label: 'Mix',
          hint: 'Football and general knowledge',
          byLanguage: { ar: { label: 'منوّعات', hint: 'كرة القدم ومعلومات عامة' } },
        },
      ],
    },
    {
      id: 'questions',
      label: 'How many questions?',
      labelAr: 'كم سؤالًا؟',
      choices: [
        { id: '10', label: '10 questions', hint: 'About 4 minutes', byLanguage: { ar: { label: '10 أسئلة', hint: 'حوالي 4 دقائق' } } },
        { id: '15', label: '15 questions', hint: 'About 6 minutes', byLanguage: { ar: { label: '15 سؤالًا', hint: 'حوالي 6 دقائق' } } },
        { id: '20', label: '20 questions', hint: 'About 8 minutes', byLanguage: { ar: { label: '20 سؤالًا', hint: 'حوالي 8 دقائق' } } },
      ],
    },
  ],
};
