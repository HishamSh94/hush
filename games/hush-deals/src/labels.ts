// Hush Deals: words shared by the TV and the phones (news lines, place names, money).
import type { RoomLanguage } from '@hush/shared';
import { CARDS, SPACES } from './board.ts';
import type { DealEvent } from './types.ts';

/** "1,240 JD" / "1,240 دينار". */
export const money = (n: number, language: RoomLanguage) => (language === 'ar' ? `${n.toLocaleString('en-US')} دينار` : `${n.toLocaleString('en-US')} JD`);
export const spaceName = (i: number, language: RoomLanguage) => SPACES[i]!.name[language];
export const cardText = (deck: 'wasta' | 'souq', card: number, language: RoomLanguage) => CARDS[deck][card]!.text[language];

/** One news line for something that happened. */
export function eventText(e: DealEvent, nameOf: (id: string) => string, language: RoomLanguage): string {
  const ar = language === 'ar';
  const who = 'who' in e && e.who ? nameOf(e.who) : '';
  const m = (n: number) => money(n, language);
  const place = (i: number) => spaceName(i, language);
  switch (e.kind) {
    case 'roll':
      return ar ? `${who} رمى ${e.dice[0]} و${e.dice[1]}` : `${who} rolled ${e.dice[0]} and ${e.dice[1]}`;
    case 'salary':
      return ar ? `${who} مرّ بالبلد وقبض راتبه` : `${who} passed Downtown and got paid`;
    case 'buy':
      return ar ? `${who} اشترى ${place(e.space)} بـ${m(e.price)}` : `${who} bought ${place(e.space)} for ${m(e.price)}`;
    case 'auction':
      return e.who
        ? ar
          ? `${who} فاز بالمزاد على ${place(e.space)} بـ${m(e.price)}`
          : `${who} won ${place(e.space)} at auction for ${m(e.price)}`
        : ar
          ? `لم يزايد أحد على ${place(e.space)}`
          : `Nobody bid on ${place(e.space)}`;
    case 'rent':
      return ar ? `${who} دفع إيجار ${m(e.amount)} لـ${nameOf(e.to)}` : `${who} paid ${m(e.amount)} rent to ${nameOf(e.to)}`;
    case 'pay':
      return e.to
        ? ar
          ? `${who} دفع ${m(e.amount)} لـ${nameOf(e.to)}`
          : `${who} paid ${nameOf(e.to)} ${m(e.amount)}`
        : ar
          ? `${who} دفع ${m(e.amount)}`
          : `${who} paid ${m(e.amount)}`;
    case 'collect':
      return ar ? `${who} قبض ${m(e.amount)}` : `${who} collected ${m(e.amount)}`;
    case 'card':
      return ar ? `${who} سحب بطاقة ${e.deck === 'wasta' ? 'واسطة' : 'سوق'}` : `${who} drew a ${e.deck === 'wasta' ? 'Wasta' : 'Souq'} card`;
    case 'jam':
      return e.why === 'doubles'
        ? ar
          ? `${who} رمى 3 أزواج: إلى أزمة السير!`
          : `${who} rolled 3 doubles: into the traffic jam!`
        : ar
          ? `${who} علق في أزمة السير!`
          : `${who} is stuck in the traffic jam!`;
    case 'leaveJam':
      return e.how === 'paid'
        ? ar
          ? `${who} دفع المخالفة وخرج من الأزمة`
          : `${who} paid the fine and left the jam`
        : e.how === 'card'
          ? ar
            ? `${who} استعمل بطاقته وخرج من الأزمة`
            : `${who} used a card and left the jam`
          : ar
            ? `${who} رمى زوجًا وخرج من الأزمة`
            : `${who} rolled a double and left the jam`;
    case 'build':
      return e.floors === 5
        ? ar
          ? `${who} بنى برجًا في ${place(e.space)}`
          : `${who} built a tower on ${place(e.space)}`
        : ar
          ? `${who} بنى طابقًا في ${place(e.space)}`
          : `${who} built a floor on ${place(e.space)}`;
    case 'sell':
      return ar ? `${who} باع مبنى في ${place(e.space)}` : `${who} sold a building on ${place(e.space)}`;
    case 'loan':
      return ar ? `${who} أخذ قرضًا على ${place(e.space)}` : `${who} took a loan on ${place(e.space)}`;
    case 'repay':
      return ar ? `${who} سدّد قرض ${place(e.space)}` : `${who} paid back the loan on ${place(e.space)}`;
    case 'trade':
      return e.done
        ? ar
          ? `${who} و${nameOf(e.to)} أتمّا صفقة`
          : `${who} and ${nameOf(e.to)} made a deal`
        : ar
          ? `لم تتم الصفقة بين ${who} و${nameOf(e.to)}`
          : `No deal between ${who} and ${nameOf(e.to)}`;
    case 'out':
      return ar ? `${who} أفلس وخرج من اللعبة` : `${who} went broke and is out`;
  }
}
