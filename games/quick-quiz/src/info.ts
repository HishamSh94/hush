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
        { id: 'football', label: 'Football' },
        { id: 'general', label: 'General knowledge' },
        { id: 'mix', label: 'Mix', hint: 'Football and general knowledge' },
      ],
    },
  ],
};
