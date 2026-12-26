import type { GameInfo } from '@hush/sdk/game';

export const gettingWarmerInfo: GameInfo = {
  id: 'getting-warmer',
  name: 'Getting Warmer',
  tagline: 'Two teams hunt a secret word. Every guess is hotter or colder!',
  ar: { name: 'قرّبت', tagline: 'فريقان يبحثان عن كلمة سرية. كل محاولة أبرد أو أسخن!' },
  minPlayers: 2,
  maxPlayers: 10,
  reports: 'card',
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
    {
      id: 'minutes',
      label: 'How long is a round?',
      labelAr: 'كم مدة الجولة؟',
      choices: [
        { id: '3', label: '3 minutes', byLanguage: { ar: { label: '3 دقائق' } } },
        { id: '2', label: '2 minutes', hint: 'Fast', byLanguage: { ar: { label: 'دقيقتان', hint: 'سريعة' } } },
        { id: '5', label: '5 minutes', hint: 'Relaxed', byLanguage: { ar: { label: '5 دقائق', hint: 'هادئة' } } },
      ],
    },
  ],
};
