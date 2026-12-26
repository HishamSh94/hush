import type { GameInfo } from '@hush/sdk/game';

export const floatCountInfo: GameInfo = {
  id: 'float-count',
  name: 'Float Count',
  tagline: 'Your own object floats up the TV, slowly, then faster and faster. Tap once for each one. Who counts perfectly?',
  ar: { name: 'عُدّها!', tagline: 'شيء خاص بك يطير على التلفاز، ببطء ثم أسرع فأسرع. اضغط مرة لكل واحد. من يعدّ بلا خطأ؟' },
  minPlayers: 1,
  maxPlayers: 10,
  options: [
    {
      id: 'rounds',
      label: 'How many rounds?',
      labelAr: 'كم جولة؟',
      choices: [
        { id: '1', label: '1 round', hint: 'About 1 minute', byLanguage: { ar: { label: 'جولة واحدة', hint: 'حوالي دقيقة' } } },
        { id: '3', label: '3 rounds', hint: 'A new object every round, about 4 minutes', byLanguage: { ar: { label: '3 جولات', hint: 'شيء جديد كل جولة، حوالي 4 دقائق' } } },
      ],
    },
  ],
};
