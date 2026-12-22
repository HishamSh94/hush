import type { GameInfo } from '@hush/sdk/game';

// The name stays "Hush Deals" in Arabic too (owner, docs/DECISIONS.md #44).
export const hushDealsInfo: GameInfo = {
  id: 'hush-deals',
  name: 'Hush Deals',
  tagline: 'Buy Amman, collect rent, build towers. The last one with money wins.',
  ar: { name: 'Hush Deals', tagline: 'اشترِ عمّان، اقبض الإيجار، وابنِ الأبراج. آخر من يبقى معه مال يفوز.' },
  minPlayers: 2,
  maxPlayers: 6,
  options: [
    {
      id: 'time',
      label: 'How long?',
      labelAr: 'كم مدة اللعبة؟',
      choices: [
        { id: 'none', label: 'No time limit', hint: 'Play until one player is left', byLanguage: { ar: { label: 'بلا وقت محدد', hint: 'حتى يبقى لاعب واحد' } } },
        { id: '60', label: '60 minutes', hint: 'Then the richest player wins', byLanguage: { ar: { label: '60 دقيقة', hint: 'ثم يفوز الأغنى' } } },
        { id: '30', label: '30 minutes', hint: 'Then the richest player wins', byLanguage: { ar: { label: '30 دقيقة', hint: 'ثم يفوز الأغنى' } } },
      ],
    },
    {
      id: 'money',
      label: 'Starting money?',
      labelAr: 'المال في البداية؟',
      choices: [
        { id: 'normal', label: '1,500 JD', hint: 'The usual', byLanguage: { ar: { label: '1,500 دينار', hint: 'المعتاد' } } },
        { id: 'more', label: '2,000 JD', hint: 'More buying, faster building', byLanguage: { ar: { label: '2,000 دينار', hint: 'شراء أكثر وبناء أسرع' } } },
      ],
    },
  ],
};
