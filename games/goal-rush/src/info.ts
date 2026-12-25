import type { GameInfo } from '@hush/sdk/game';

export const goalRushInfo: GameInfo = {
  id: 'goal-rush',
  name: 'Goal Rush',
  tagline: 'Guard your goal, score on the others! Your phone is the game pad.',
  ar: { name: 'جوول رش', tagline: 'احمِ مرماك وسجّل على الآخرين! هاتفك هو يد التحكم.' },
  minPlayers: 1,
  maxPlayers: 4,
  // Two against two; then the last view has the teams.
  teams: (view) => !!(view as { teams?: unknown } | null)?.teams,
  options: [
    {
      id: 'mode',
      minPlayers: 3,
      label: 'Who plays against whom?',
      labelAr: 'من ضد من؟',
      choices: [
        { id: 'teams', label: 'Two teams', hint: 'First team to 5 goals', byLanguage: { ar: { label: 'فريقان', hint: 'أول فريق يسجّل 5 أهداف' } } },
        { id: 'solo', label: 'Everyone for themselves', hint: 'First player to 5 goals', byLanguage: { ar: { label: 'كل لاعب لنفسه', hint: 'أول لاعب يسجّل 5 أهداف' } } },
      ],
    },
    {
      id: 'lives',
      // With more players it is a race to 5 goals: no lives.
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
