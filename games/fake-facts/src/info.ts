import type { GameInfo } from '@hush/sdk/game';

export const fakeFactsInfo: GameInfo = {
  id: 'fake-facts',
  name: 'Fake Facts',
  tagline: 'Write a fake answer, fool your friends, find the real one.',
  minPlayers: 3,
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
      label: 'How many rounds?',
      choices: [
        { id: '7', label: '7 rounds', hint: 'About 10 minutes' },
        { id: '12', label: '12 rounds', hint: 'About 17 minutes' },
        { id: '20', label: '20 rounds', hint: 'About 28 minutes' },
      ],
    },
    {
      id: 'time',
      label: 'Time to write a fake answer?',
      choices: [
        { id: '15', label: '15 seconds', hint: 'Fast and chaotic' },
        { id: '30', label: '30 seconds' },
        { id: '40', label: '40 seconds', hint: 'Time to think' },
      ],
    },
    {
      id: 'double',
      label: 'Double points in the last round?',
      choices: [
        { id: 'on', label: 'Yes, double it', hint: 'Anyone can still win at the end' },
        { id: 'off', label: 'No' },
      ],
    },
  ],
};
