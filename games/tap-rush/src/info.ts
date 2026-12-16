import type { GameInfo } from '@hush/sdk/game';

export const tapRushInfo: GameInfo = {
  id: 'tap-rush',
  name: 'Tap Rush',
  tagline: 'A surprise reflex challenge every round. Watch the TV, tap fast, avoid the traps!',
  minPlayers: 1,
  maxPlayers: 10,
  options: [
    {
      id: 'rounds',
      label: 'How many rounds?',
      choices: [
        { id: '5', label: '5 rounds', hint: 'Every challenge once, about 3 minutes' },
        { id: '10', label: '10 rounds', hint: 'About 6 minutes' },
        { id: '15', label: '15 rounds', hint: 'About 9 minutes' },
      ],
    },
  ],
};
