import type { GameInfo } from '@hush/sdk/game';

export const letterGrabInfo: GameInfo = {
  id: 'letter-grab',
  name: 'Letter Grab',
  tagline: 'A race: the answer starts with the letter. The first right answer grabs it.',
  ar: { name: 'اخطف الحرف', tagline: 'سباق: الجواب يبدأ بالحرف، وأول جواب صحيح يخطفه.' },
  minPlayers: 2,
  maxPlayers: 10,
  reports: 'question',
  // Not when everyone plays for themselves.
  teams: (view) => (view as { solo?: unknown } | null)?.solo !== true,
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
      id: 'mode',
      label: 'Who plays against whom?',
      labelAr: 'من ضد من؟',
      choices: [
        { id: 'teams', label: 'Two teams', byLanguage: { ar: { label: 'فريقان' } } },
        { id: 'solo', label: 'Everyone for themselves', byLanguage: { ar: { label: 'كل لاعب لنفسه' } } },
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
