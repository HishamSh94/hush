import type { GameInfo } from '@hush/sdk/game';

export const goalRushInfo: GameInfo = {
  id: 'goal-rush',
  name: 'Goal Rush',
  tagline: 'Guard your goal, score on the others! Your phone is the game pad.',
  ar: { name: 'جوول رش', tagline: 'احمِ مرماك وسجّل على الآخرين! هاتفك هو يد التحكم.' },
  minPlayers: 1,
  maxPlayers: 4,
  options: [
    {
      id: 'lives',
      // Two against two is a race to 5 goals: no lives.
      maxPlayers: 2,
      label: 'How many lives?',
      labelAr: 'كم روحًا لكل لاعب؟',
      choices: [
        { id: '5', label: '5 lives', hint: 'About 3 minutes', byLanguage: { ar: { label: '5 أرواح', hint: 'حوالي 3 دقائق' } } },
        { id: '3', label: '3 lives', hint: 'A quick game, about 2 minutes', byLanguage: { ar: { label: '3 أرواح', hint: 'لعبة سريعة، حوالي دقيقتين' } } },
        { id: '7', label: '7 lives', hint: 'A long match, about 5 minutes', byLanguage: { ar: { label: '7 أرواح', hint: 'مباراة طويلة، حوالي 5 دقائق' } } },
      ],
    },
  ],
};
