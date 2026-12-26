import type { GameInfo } from '@hush/sdk/game';

export const lineItUpInfo: GameInfo = {
  id: 'line-it-up',
  name: 'Line It Up',
  tagline: 'Two teams, six hidden answers. The harder the place, the more it pays.',
  ar: { name: 'وين مكاني؟', tagline: 'فريقان وستة أجوبة مخفية. كلما صعب المكان زادت نقاطه.' },
  minPlayers: 4,
  maxPlayers: 10,
  reports: 'question',
  teams: true,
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
  ],
};
