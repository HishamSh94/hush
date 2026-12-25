import type { GameInfo } from '@hush/sdk/game';

export const jakarooInfo: GameInfo = {
  id: 'jakaroo',
  name: 'Jakaroo',
  tagline: 'The marble race with cards. 1 player plays the computer, 2 play 1 v 1, 3 or 4 play 2 v 2.',
  ar: { name: 'جاكارو', tagline: 'سباق الكرات بالأوراق. لاعب واحد ضد الكمبيوتر، اثنان واحد ضد واحد، 3 أو 4 اثنان ضد اثنين.' },
  minPlayers: 1,
  maxPlayers: 4,
  // Two against two; then the last view has the teams.
  teams: (view) => !!(view as { teams?: unknown } | null)?.teams,
  options: [
    {
      id: 'length',
      label: 'How long?',
      labelAr: 'كم مدة اللعبة؟',
      choices: [
        { id: 'normal', label: 'Normal game', hint: '4 marbles each', byLanguage: { ar: { label: 'لعبة عادية', hint: '4 كرات لكل لاعب' } } },
        { id: 'short', label: 'Short game', hint: '2 marbles each', byLanguage: { ar: { label: 'لعبة قصيرة', hint: 'كرتان لكل لاعب' } } },
      ],
    },
  ],
};
