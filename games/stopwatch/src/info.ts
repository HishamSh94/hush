import type { GameInfo } from '@hush/sdk/game';

export const stopwatchInfo: GameInfo = {
  id: 'stopwatch',
  name: 'Stopwatch Challenge',
  tagline: 'Stop your secret stopwatch at the exact target time. No clock to look at!',
  minPlayers: 1,
  maxPlayers: 10,
  options: [
    {
      id: 'rounds',
      label: 'How many rounds?',
      choices: [
        { id: '5', label: '5 rounds', hint: 'About 4 minutes' },
        { id: '10', label: '10 rounds', hint: 'About 8 minutes' },
        { id: '15', label: '15 rounds', hint: 'About 12 minutes' },
      ],
    },
  ],
};
