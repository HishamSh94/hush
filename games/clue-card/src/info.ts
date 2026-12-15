import type { GameInfo } from '@hush/sdk/game';

export const clueCardInfo: GameInfo = {
  id: 'clue-card',
  name: 'Clue Card',
  tagline: 'Two teams. Describe the secret word on your phone, without saying it.',
  minPlayers: 4,
  maxPlayers: 10,
  options: [
    {
      id: 'language',
      label: 'Which language?',
      choices: [
        { id: 'en', label: 'English' },
        { id: 'ar', label: 'العربية', hint: 'Arabic' },
      ],
    },
    {
      id: 'rounds',
      label: 'How many times does everyone give clues?',
      choices: [
        { id: '1', label: 'Once each', hint: 'Short game' },
        { id: '2', label: 'Twice each' },
        { id: '3', label: 'Three times each', hint: 'Long game' },
      ],
    },
    {
      id: 'time',
      label: 'How long is each turn?',
      choices: [
        { id: '60', label: '60 seconds' },
        { id: '45', label: '45 seconds', hint: 'Fast and loud' },
        { id: '90', label: '90 seconds', hint: 'Relaxed' },
      ],
    },
  ],
};
