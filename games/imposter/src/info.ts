import type { GameInfo } from '@hush/sdk/game';

export const imposterInfo: GameInfo = {
  id: 'imposter',
  name: 'Who is the Imposter?',
  tagline: 'Everyone has the same secret word, except one. Give hints, then find the Imposter!',
  ar: { name: 'برا السالفة', tagline: 'الكل عنده نفس الكلمة السرية إلا واحد. لمّحوا، ثم اكتشفوا الدخيل!' },
  minPlayers: 4,
  maxPlayers: 10,
  reports: 'card',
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
      id: 'imposter',
      label: 'What does the Imposter get?',
      labelAr: 'ماذا يرى الدخيل؟',
      choices: [
        {
          id: 'none',
          label: 'No word',
          hint: 'The Imposter knows, and must bluff',
          byLanguage: { ar: { label: 'لا شيء', hint: 'الدخيل يعرف أنه الدخيل، وعليه أن يخدع الجميع' } },
        },
        {
          id: 'close',
          label: 'A similar word',
          hint: "The Imposter doesn't even know",
          byLanguage: { ar: { label: 'كلمة قريبة', hint: 'الدخيل نفسه لا يعرف أنه الدخيل' } },
        },
      ],
    },
    {
      id: 'rounds',
      label: 'How many rounds?',
      labelAr: 'كم جولة؟',
      choices: [
        { id: '3', label: '3 rounds', hint: 'About 8 minutes', byLanguage: { ar: { label: '3 جولات', hint: 'حوالي 8 دقائق' } } },
        { id: '5', label: '5 rounds', hint: 'About 13 minutes', byLanguage: { ar: { label: '5 جولات', hint: 'حوالي 13 دقيقة' } } },
        { id: '1', label: '1 round', hint: 'A quick try', byLanguage: { ar: { label: 'جولة واحدة', hint: 'تجربة سريعة' } } },
      ],
    },
  ],
};
