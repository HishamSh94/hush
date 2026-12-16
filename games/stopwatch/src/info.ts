import type { GameInfo } from '@hush/sdk/game';

export const stopwatchInfo: GameInfo = {
  id: 'stopwatch',
  name: 'Stopwatch Challenge',
  tagline: 'Stop your secret stopwatch at the exact target time. No clock to look at!',
  ar: { name: 'تحدّي الساعة', tagline: 'أوقف ساعتك السرية عند الوقت المستهدف بالضبط. بلا ساعة تنظر إليها!' },
  minPlayers: 1,
  maxPlayers: 10,
  options: [
    {
      id: 'rounds',
      label: 'How many rounds?',
      labelAr: 'كم جولة؟',
      choices: [
        { id: '5', label: '5 rounds', hint: 'About 4 minutes', byLanguage: { ar: { label: '5 جولات', hint: 'حوالي 4 دقائق' } } },
        { id: '10', label: '10 rounds', hint: 'About 8 minutes', byLanguage: { ar: { label: '10 جولات', hint: 'حوالي 8 دقائق' } } },
        { id: '15', label: '15 rounds', hint: 'About 12 minutes', byLanguage: { ar: { label: '15 جولة', hint: 'حوالي 12 دقيقة' } } },
      ],
    },
  ],
};
