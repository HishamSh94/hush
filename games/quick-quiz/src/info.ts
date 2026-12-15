import type { GameInfo } from '@hush/sdk/game';

export const quickQuizInfo: GameInfo = {
  id: 'quick-quiz',
  name: 'Quick Quiz',
  tagline: 'Pick a language and a category. Answer fast for more points.',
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
      choices: [
        { id: '10', label: '10 questions', hint: 'About 4 minutes' },
        { id: '15', label: '15 questions', hint: 'About 6 minutes' },
        { id: '20', label: '20 questions', hint: 'About 8 minutes' },
      ],
    },
  ],
};
