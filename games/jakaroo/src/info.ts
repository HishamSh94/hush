import type { GameInfo } from '@hush/sdk/game';

export const jakarooInfo: GameInfo = {
  id: 'jakaroo',
  name: 'Jakaroo',
  tagline: 'The marble race with cards. 1 player plays the computer, 2 play 1 v 1, 3 or 4 play 2 v 2.',
  minPlayers: 1,
  maxPlayers: 4,
  options: [
    {
      id: 'length',
      label: 'How long?',
      choices: [
        { id: 'normal', label: 'Normal game', hint: '4 marbles each' },
        { id: 'short', label: 'Short game', hint: '2 marbles each' },
      ],
    },
  ],
};
