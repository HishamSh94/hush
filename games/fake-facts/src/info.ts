import type { GameInfo } from '@hush/sdk/game';

export const fakeFactsInfo: GameInfo = {
  id: 'fake-facts',
  name: 'Fake Facts',
  tagline: 'Write a fake answer, fool your friends, find the real one.',
  ar: { name: 'حقيقة ولا خرط؟', tagline: 'اكتب إجابة مزيّفة، اخدع أصدقاءك، واكتشف الحقيقية.' },
  minPlayers: 3,
  maxPlayers: 10,
  reports: 'question',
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
      labelAr: 'كم جولة؟',
      choices: [
        { id: '7', label: '7 rounds', hint: 'About 10 minutes', byLanguage: { ar: { label: '7 جولات', hint: 'حوالي 10 دقائق' } } },
        { id: '12', label: '12 rounds', hint: 'About 17 minutes', byLanguage: { ar: { label: '12 جولة', hint: 'حوالي 17 دقيقة' } } },
        { id: '20', label: '20 rounds', hint: 'About 28 minutes', byLanguage: { ar: { label: '20 جولة', hint: 'حوالي 28 دقيقة' } } },
      ],
    },
    {
      id: 'time',
      label: 'Time to write a fake answer?',
      labelAr: 'كم وقتًا لكتابة الإجابة المزيّفة؟',
      choices: [
        { id: '15', label: '15 seconds', hint: 'Fast and chaotic', byLanguage: { ar: { label: '15 ثانية', hint: 'سريع وفوضوي' } } },
        { id: '30', label: '30 seconds', byLanguage: { ar: { label: '30 ثانية' } } },
        { id: '40', label: '40 seconds', hint: 'Time to think', byLanguage: { ar: { label: '40 ثانية', hint: 'وقت للتفكير' } } },
      ],
    },
    {
      id: 'double',
      label: 'Double points in the last round?',
      labelAr: 'نقاط مضاعفة في الجولة الأخيرة؟',
      choices: [
        { id: 'on', label: 'Yes, double it', hint: 'Anyone can still win at the end', byLanguage: { ar: { label: 'نعم، ضاعِفها', hint: 'يبقى الفوز ممكنًا للجميع حتى النهاية' } } },
        { id: 'off', label: 'No', byLanguage: { ar: { label: 'لا' } } },
      ],
    },
  ],
};
