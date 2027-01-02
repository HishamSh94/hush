import type { GameInfo } from '@hush/sdk/game';

export const lineItUpInfo: GameInfo = {
  id: 'line-it-up',
  name: 'Line It Up',
  tagline: 'Two teams, six hidden answers. The harder the place, the more it pays.',
  ar: { name: 'وين مكاني؟', tagline: 'فريقان وستة أجوبة مخفية. كلما صعب المكان زادت نقاطه.' },
  minPlayers: 4,
  maxPlayers: 12,
  reports: 'question',
  teams: true,
  categories: [
    { id: 'space', label: 'Space', byLanguage: { ar: { label: 'الفضاء' } } },
    { id: 'places', label: 'Places', byLanguage: { ar: { label: 'أماكن' } } },
    { id: 'people', label: 'People and population', byLanguage: { ar: { label: 'الناس والسكان' } } },
    { id: 'countries', label: 'Countries', byLanguage: { ar: { label: 'دول' } } },
    { id: 'money', label: 'Money', byLanguage: { ar: { label: 'المال' } } },
    { id: 'food', label: 'Food', byLanguage: { ar: { label: 'أكل' } } },
    { id: 'science', label: 'Science', byLanguage: { ar: { label: 'علوم' } } },
    { id: 'words', label: 'Words and order', byLanguage: { ar: { label: 'كلمات وترتيب' } } },
    { id: 'screen', label: 'Movies and TV', byLanguage: { ar: { label: 'أفلام وتلفزيون' } } },
    { id: 'sport', label: 'Sport', byLanguage: { ar: { label: 'رياضة' } } },
    { id: 'flags', label: 'Flags', byLanguage: { ar: { label: 'أعلام' } } },
    { id: 'maps', label: 'Maps', byLanguage: { ar: { label: 'خرائط' } } },
    { id: 'famous', label: 'Famous people', byLanguage: { ar: { label: 'مشاهير' } } },
    { id: 'history', label: 'History', byLanguage: { ar: { label: 'تاريخ' } } },
    { id: 'emoji', label: 'Emoji puzzles', byLanguage: { ar: { label: 'رموز' } } },
    { id: 'riddles', label: 'Riddles and proverbs', byLanguage: { ar: { label: 'ألغاز وأمثال' } } },
  ],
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
  ],
};
