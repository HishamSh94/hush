import type { GameInfo } from '@hush/sdk/game';

export const quickQuizInfo: GameInfo = {
  id: 'quick-quiz',
  name: 'Quick Quiz',
  tagline: 'Pick a category. Answer fast for more points.',
  ar: { name: 'سؤال سريع', tagline: 'اختر فئة، وأجب بسرعة لتربح نقاطًا أكثر.' },
  minPlayers: 1,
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
      id: 'category',
      label: 'Pick a category',
      labelAr: 'اختر فئة',
      choices: [
        { id: 'general', label: 'General knowledge', byLanguage: { ar: { label: 'معلومات عامة' } } },
        { id: 'football', label: 'Football', byLanguage: { ar: { label: 'كرة القدم' } } },
        { id: 'movies', label: 'Movies & TV', byLanguage: { ar: { label: 'أفلام ومسلسلات' } } },
        { id: 'music', label: 'Music', byLanguage: { ar: { label: 'موسيقى' } } },
        { id: 'geography', label: 'Geography & flags', byLanguage: { ar: { label: 'جغرافيا وأعلام' } } },
        { id: 'food', label: 'Food', byLanguage: { ar: { label: 'أكل' } } },
        { id: 'science', label: 'Science & nature', byLanguage: { ar: { label: 'علوم وطبيعة' } } },
        { id: 'arab-world', label: 'Arab world', hint: 'History, places, culture', byLanguage: { ar: { label: 'العالم العربي', hint: 'تاريخ، أماكن، ثقافة' } } },
        { id: 'gulf', label: 'The Gulf', hint: 'Saudi, UAE, Kuwait, Qatar, Bahrain, Oman', byLanguage: { ar: { label: 'الخليج', hint: 'السعودية والإمارات والكويت وقطر والبحرين وعُمان' } } },
        { id: 'kids', label: 'Kids', hint: 'For younger players', byLanguage: { ar: { label: 'أطفال', hint: 'للاعبين الصغار' } } },
        { id: 'mix', label: 'Mix', hint: 'Every category', byLanguage: { ar: { label: 'منوّعات', hint: 'كل الفئات' } } },
      ],
    },
    {
      id: 'level',
      label: 'How hard?',
      labelAr: 'ما مستوى الصعوبة؟',
      choices: [
        { id: 'easy', label: 'Easy', hint: 'Everyone can answer', byLanguage: { ar: { label: 'سهل', hint: 'الكل يعرف الإجابة' } } },
        { id: 'hard', label: 'Hard', hint: 'Medium and hard questions', byLanguage: { ar: { label: 'صعب', hint: 'أسئلة متوسطة وصعبة' } } },
      ],
    },
    {
      id: 'questions',
      label: 'How many questions?',
      labelAr: 'كم سؤالًا؟',
      choices: [
        { id: '10', label: '10 questions', hint: 'About 4 minutes', byLanguage: { ar: { label: '10 أسئلة', hint: 'حوالي 4 دقائق' } } },
        { id: '15', label: '15 questions', hint: 'About 6 minutes', byLanguage: { ar: { label: '15 سؤالًا', hint: 'حوالي 6 دقائق' } } },
        { id: '20', label: '20 questions', hint: 'About 8 minutes', byLanguage: { ar: { label: '20 سؤالًا', hint: 'حوالي 8 دقائق' } } },
      ],
    },
  ],
};
