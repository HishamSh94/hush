import type { GameInfo } from '@hush/sdk/game';

export const clueCardInfo: GameInfo = {
  id: 'clue-card',
  name: 'Clue Card',
  tagline: 'Two teams. Describe the secret word on your phone, without saying it.',
  ar: { name: 'كلمة السر', tagline: 'فريقان. صِف الكلمة السرية الظاهرة على هاتفك، دون أن تقولها.' },
  minPlayers: 4,
  maxPlayers: 10,
  reports: 'card',
  teams: true,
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
      labelAr: 'كم مرة يلمّح كل لاعب؟',
      choices: [
        { id: '1', label: 'Once each', hint: 'Short game', byLanguage: { ar: { label: 'مرة واحدة', hint: 'لعبة قصيرة' } } },
        { id: '2', label: 'Twice each', byLanguage: { ar: { label: 'مرتين' } } },
        { id: '3', label: 'Three times each', hint: 'Long game', byLanguage: { ar: { label: 'ثلاث مرات', hint: 'لعبة طويلة' } } },
      ],
    },
    {
      id: 'time',
      label: 'How long is each turn?',
      labelAr: 'كم مدة كل دور؟',
      choices: [
        { id: '60', label: '60 seconds', byLanguage: { ar: { label: '60 ثانية' } } },
        { id: '45', label: '45 seconds', hint: 'Fast and loud', byLanguage: { ar: { label: '45 ثانية', hint: 'سريع وصاخب' } } },
        { id: '90', label: '90 seconds', hint: 'Relaxed', byLanguage: { ar: { label: '90 ثانية', hint: 'على مهل' } } },
      ],
    },
  ],
};
