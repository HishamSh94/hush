import type { GameInfo } from '@hush/sdk/game';

export const floatCountInfo: GameInfo = {
  id: 'float-count',
  name: "Don't Blink",
  tagline: 'Count your own object as it jumps, hides and tries to trick you!',
  ar: { name: 'لا ترمش', tagline: 'عُدّ الشيء الخاص بك وهو يقفز ويختبئ ويحاول خداعك!' },
  minPlayers: 1,
  maxPlayers: 10,
  options: [
    {
      id: 'rounds',
      label: 'How many rounds?',
      labelAr: 'كم جولة؟',
      choices: [
        { id: '3', label: '3 rounds', hint: 'Crazier every round, about 4 minutes', byLanguage: { ar: { label: '3 جولات', hint: 'كل جولة أصعب من قبلها، حوالي 4 دقائق' } } },
        { id: '1', label: '1 round', hint: 'Straight to the tricks, about 1 minute', byLanguage: { ar: { label: 'جولة واحدة', hint: 'الخدع من البداية، حوالي دقيقة' } } },
      ],
    },
  ],
};
