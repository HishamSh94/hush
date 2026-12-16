import type { GameInfo } from '@hush/sdk/game';

export const tapRushInfo: GameInfo = {
  id: 'tap-rush',
  name: 'Tap Rush',
  tagline: 'A surprise reflex challenge every round. Watch the TV, tap fast, avoid the traps!',
  ar: { name: 'اضغط بسرعة', tagline: 'تحدٍّ مفاجئ لسرعة ردّ الفعل في كل جولة. انظر إلى التلفاز، اضغط بسرعة، وتجنّب الفخاخ!' },
  minPlayers: 1,
  maxPlayers: 10,
  options: [
    {
      id: 'rounds',
      label: 'How many rounds?',
      labelAr: 'كم جولة؟',
      choices: [
        { id: '5', label: '5 rounds', hint: 'Every challenge once, about 3 minutes', byLanguage: { ar: { label: '5 جولات', hint: 'كل تحدٍّ مرة واحدة، حوالي 3 دقائق' } } },
        { id: '10', label: '10 rounds', hint: 'About 6 minutes', byLanguage: { ar: { label: '10 جولات', hint: 'حوالي 6 دقائق' } } },
        { id: '15', label: '15 rounds', hint: 'About 9 minutes', byLanguage: { ar: { label: '15 جولة', hint: 'حوالي 9 دقائق' } } },
      ],
    },
  ],
};
