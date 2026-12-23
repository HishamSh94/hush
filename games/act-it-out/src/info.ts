import type { GameInfo } from '@hush/sdk/game';

export const actItOutInfo: GameInfo = {
  id: 'act-it-out',
  name: 'Act It Out',
  tagline: 'Act a movie, a series or a song without a sound. Can they guess it?',
  ar: { name: 'مثّلها', tagline: 'مثّل فيلمًا أو مسلسلًا أو أغنية دون أي صوت. هل سيعرفونها؟' },
  minPlayers: 3,
  maxPlayers: 10,
  // Not when everyone guesses: then the view has no teams.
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
      id: 'mode',
      label: 'Who guesses?',
      labelAr: 'من يخمّن؟',
      choices: [
        { id: 'teams', label: 'Two teams', hint: '4 players or more', byLanguage: { ar: { label: 'فريقان', hint: '4 لاعبين أو أكثر' } } },
        { id: 'all', label: 'Everyone guesses', hint: 'The fastest guesser scores', byLanguage: { ar: { label: 'الكل يخمّن', hint: 'الأسرع يربح النقاط' } } },
      ],
    },
    {
      id: 'rounds',
      label: 'How many times does everyone act?',
      labelAr: 'كم مرة يمثّل كل لاعب؟',
      choices: [
        { id: '1', label: 'Once each', hint: 'Short game', byLanguage: { ar: { label: 'مرة واحدة', hint: 'لعبة قصيرة' } } },
        { id: '2', label: 'Twice each', byLanguage: { ar: { label: 'مرتين' } } },
        { id: '3', label: 'Three times each', hint: 'Long game', byLanguage: { ar: { label: 'ثلاث مرات', hint: 'لعبة طويلة' } } },
      ],
    },
    {
      id: 'time',
      label: 'How long is each turn?',
      labelAr: 'كم مدة كل دور؟',
      choices: [
        { id: '90', label: '90 seconds', byLanguage: { ar: { label: '90 ثانية' } } },
        { id: '60', label: '60 seconds', hint: 'Fast', byLanguage: { ar: { label: '60 ثانية', hint: 'سريع' } } },
        { id: '120', label: '2 minutes', hint: 'Relaxed', byLanguage: { ar: { label: 'دقيقتان', hint: 'على مهل' } } },
      ],
    },
    {
      id: 'twist',
      label: 'Silly rules?',
      labelAr: 'قواعد مضحكة؟',
      choices: [
        { id: 'off', label: 'No, just act', byLanguage: { ar: { label: 'لا، تمثيل عادي' } } },
        { id: 'on', label: 'Yes!', hint: 'Slow motion, like a robot…', byLanguage: { ar: { label: 'نعم!', hint: 'بالحركة البطيئة، مثل الروبوت…' } } },
      ],
    },
  ],
};
