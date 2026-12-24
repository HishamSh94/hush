import type { GameInfo } from '@hush/sdk/game';

export const letterGrabInfo: GameInfo = {
  id: 'letter-grab',
  name: 'Letter Grab',
  tagline: 'Two teams race: the answer starts with the letter. First right answer grabs it.',
  ar: { name: 'اخطف الحرف', tagline: 'فريقان يتسابقان: الجواب يبدأ بالحرف، وأول جواب صحيح يخطفه.' },
  minPlayers: 2,
  maxPlayers: 10,
  teams: true,
  options: [
    {
      // The room's language (set by the platform, never asked).
      id: 'language',
      label: 'Which language?',
      choices: [
        { id: 'en', label: 'English' },
        { id: 'ar', label: 'العربية', hint: 'Arabic' },
      ],
    },
    {
      id: 'level',
      label: 'How hard?',
      labelAr: 'ما مستوى الأسئلة؟',
      choices: [
        { id: 'mix', label: 'Mix', hint: 'Medium and hard questions', byLanguage: { ar: { label: 'منوّع', hint: 'أسئلة متوسطة وصعبة' } } },
        { id: 'medium', label: 'Medium', hint: 'Countries, planets, nature', byLanguage: { ar: { label: 'متوسط', hint: 'دول وكواكب وطبيعة' } } },
        { id: 'hard', label: 'Hard', hint: 'History, science, art', byLanguage: { ar: { label: 'صعب', hint: 'تاريخ وعلوم وأدب' } } },
      ],
    },
  ],
};
