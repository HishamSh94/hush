// Hush Deals: the board and the cards. Plain data, used by the referee (rules.ts), the TV and the phones.
// Our own names, prices and card texts (docs/DECISIONS.md #44). The owner may rename places and cards
// at any time: only this file changes.

export interface Name {
  en: string;
  ar: string;
}

/** 8 neighbourhood groups, cheapest (1) to most expensive (8). */
export type Group = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type Space =
  | { kind: 'start'; name: Name }
  | { kind: 'place'; name: Name; group: Group; price: number; floorCost: number; rents: readonly number[] }
  | { kind: 'trip'; name: Name; short: Name; price: number }
  | { kind: 'bill'; name: Name; short: Name; price: number }
  | { kind: 'card'; name: Name; deck: Deck }
  | { kind: 'tax'; name: Name; amount: number }
  | { kind: 'jam'; name: Name }
  | { kind: 'coffee'; name: Name }
  | { kind: 'camera'; name: Name };

export type Deck = 'wasta' | 'souq';

/** Money everyone starts with, and the salary for passing Downtown (in JOD). */
export const START_CASH = { normal: 1500, more: 2000 } as const;
export const SALARY = 200;
/** Paying to leave the traffic jam. */
export const JAM_FINE = 50;
export const JAM = 10;
/** A tower is the 5th building step (after 4 floors). */
export const TOWER = 5;
/** Rent for owning 1, 2, 3 or 4 trips. */
export const TRIP_RENT = [0, 25, 50, 100, 200] as const;
/** Bills: dice total times this, with 1 or both bills. */
export const BILL_TIMES = [0, 4, 10] as const;
/** A bank loan gives half the price; paying it back costs that plus 10%. */
export const loanValue = (price: number) => Math.round(price / 2);
export const repayCost = (price: number) => Math.round((price / 2) * 1.1);

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/**
 * Rent with 0..4 floors and a tower. Base rent rises from 5% of the price (group 1) to 12% (group 8);
 * building rents are a share of the price that grows with the floors (cheap groups grow faster).
 */
function rentsFor(group: Group, price: number): number[] {
  const g = (group - 1) / 7;
  const base = Math.max(2, Math.round(price * (0.05 + 0.07 * g)));
  const cheap = [0.2, 0.6, 1.7, 2.8, 4.2];
  const dear = [0.5, 1.5, 3.5, 4.3, 5.1];
  return [base, ...cheap.map((c, i) => round5(price * (c + (dear[i]! - c) * g)))];
}

const place = (en: string, ar: string, group: Group, price: number): Space => ({
  kind: 'place',
  name: { en, ar },
  group,
  price,
  floorCost: [50, 50, 100, 100, 150, 150, 200, 200][group - 1]!,
  rents: rentsFor(group, price),
});
/** On the board a trip shows only its place (the suitcase says it is a trip). */
const trip = (en: string, ar: string): Space => ({ kind: 'trip', name: { en: `Trip: ${en}`, ar: `رحلة ${ar}` }, short: { en, ar }, price: 200 });
const card = (deck: Deck): Space => ({ kind: 'card', deck, name: deck === 'wasta' ? { en: 'Wasta', ar: 'واسطة' } : { en: 'Souq', ar: 'سوق' } });

/** The 40 spaces, clockwise from Downtown. */
export const SPACES: readonly Space[] = [
  { kind: 'start', name: { en: 'Downtown', ar: 'البلد' } },
  place('Marka', 'ماركا', 1, 60),
  card('souq'),
  place('Al-Hashmi', 'الهاشمي', 1, 70),
  { kind: 'tax', name: { en: 'Income tax', ar: 'ضريبة الدخل' }, amount: 200 },
  trip('Aqaba', 'العقبة'),
  place('Jabal Al-Nuzha', 'جبل النزهة', 2, 100),
  card('wasta'),
  place('Jabal Al-Hussein', 'جبل الحسين', 2, 100),
  place("Tla' Al-Ali", 'تلاع العلي', 2, 120),
  { kind: 'jam', name: { en: 'Traffic jam', ar: 'أزمة سير' } },
  place('Sweileh', 'صويلح', 3, 140),
  { kind: 'bill', name: { en: 'Electricity bill', ar: 'فاتورة الكهرباء' }, short: { en: 'Electricity', ar: 'الكهرباء' }, price: 150 },
  place('Al-Jubeiha', 'الجبيهة', 3, 140),
  place('Shafa Badran', 'شفا بدران', 3, 160),
  trip('Petra', 'البترا'),
  place('Jabal Al-Weibdeh', 'جبل اللويبدة', 4, 180),
  card('souq'),
  place('Jabal Amman', 'جبل عمّان', 4, 180),
  place('Rainbow Street', 'شارع الرينبو', 4, 200),
  { kind: 'coffee', name: { en: 'Coffee break', ar: 'استراحة قهوة' } },
  place('Khalda', 'خلدا', 5, 220),
  card('wasta'),
  place('Um Al-Summaq', 'أم السماق', 5, 220),
  place('Al-Rabieh', 'الرابية', 5, 240),
  trip('Wadi Rum', 'وادي رم'),
  place('Sweifieh', 'الصويفية', 6, 260),
  place('Um Uthaina', 'أم أذينة', 6, 260),
  { kind: 'bill', name: { en: 'Water bill', ar: 'فاتورة المياه' }, short: { en: 'Water', ar: 'المياه' }, price: 150 },
  place('Shmeisani', 'الشميساني', 6, 280),
  { kind: 'camera', name: { en: 'Speed camera', ar: 'رادار' } },
  place('5th Circle', 'الدوار الخامس', 7, 300),
  place('6th Circle', 'الدوار السادس', 7, 300),
  card('souq'),
  place('7th Circle', 'الدوار السابع', 7, 320),
  trip('Dead Sea', 'البحر الميت'),
  card('wasta'),
  place('Dabouq', 'دابوق', 8, 350),
  { kind: 'tax', name: { en: 'Parking ticket', ar: 'مخالفة اصطفاف' }, amount: 100 },
  place('Abdoun', 'عبدون', 8, 400),
];

/** Spaces that can be owned. */
export type Ownable = Extract<Space, { kind: 'place' | 'trip' | 'bill' }>;
export const isOwnable = (s: Space): s is Ownable => s.kind === 'place' || s.kind === 'trip' || s.kind === 'bill';
export const ownable = (i: number): Ownable | null => {
  const s = SPACES[i];
  return s && isOwnable(s) ? s : null;
};
/** The spaces of a group (all places of one neighbourhood, or all trips, or both bills). */
export function groupOf(i: number): number[] {
  const s = SPACES[i]!;
  return SPACES.flatMap((o, j) =>
    (s.kind === 'place' && o.kind === 'place' && o.group === s.group) || (s.kind !== 'place' && o.kind === s.kind) ? [j] : [],
  );
}

// ---------- Cards ----------

export type CardEffect =
  | { money: number }
  | { moveTo: number }
  | { back: number }
  | { jam: true }
  | { free: true }
  | { repairs: readonly [perFloor: number, perTower: number] }
  /** Positive: collect this from each player. Negative: pay each player. */
  | { each: number }
  | { nearest: 'trip' | 'bill' };

export interface CardInfo {
  text: Name;
  effect: CardEffect;
}

export const CARDS: Readonly<Record<Deck, readonly CardInfo[]>> = {
  wasta: [
    { text: { en: 'Your cousin knows someone. Go to Downtown and collect your salary.', ar: 'ابن عمك يعرف أحدًا. اذهب إلى البلد واقبض راتبك.' }, effect: { moveTo: 0 } },
    { text: { en: 'A friend saved you a table on Rainbow Street. Go there.', ar: 'صديقك حجز لك طاولة في شارع الرينبو. اذهب إلى هناك.' }, effect: { moveTo: 19 } },
    { text: { en: 'Weekend getaway! Go to the nearest trip.', ar: 'عطلة نهاية الأسبوع! اذهب إلى أقرب رحلة.' }, effect: { nearest: 'trip' } },
    { text: { en: 'Dinner invitation in Abdoun. Go to Abdoun.', ar: 'دعوة عشاء في عبدون. اذهب إلى عبدون.' }, effect: { moveTo: 39 } },
    { text: { en: 'Meeting at the 5th Circle. Go there.', ar: 'اجتماع عند الدوار الخامس. اذهب إلى هناك.' }, effect: { moveTo: 31 } },
    { text: { en: 'Your wasta works: leave the traffic jam free. Keep this card.', ar: 'واسطتك نفعت: اخرج من أزمة السير مجانًا. احتفظ بهذه البطاقة.' }, effect: { free: true } },
    { text: { en: 'You forgot your keys. Go back 3 spaces.', ar: 'نسيت مفاتيحك. ارجع 3 خانات.' }, effect: { back: 3 } },
    { text: { en: 'Flash! The speed camera caught you. Go to the traffic jam.', ar: 'فلاش! صوّرك الرادار. اذهب إلى أزمة السير.' }, effect: { jam: true } },
    { text: { en: 'Your startup idea wins a prize. Collect 150 JD.', ar: 'فكرة مشروعك فازت بجائزة. اقبض 150 دينارًا.' }, effect: { money: 150 } },
    { text: { en: 'Lucky scratch card. Collect 50 JD.', ar: 'بطاقة حظ رابحة. اقبض 50 دينارًا.' }, effect: { money: 50 } },
    { text: { en: 'Speeding ticket. Pay 15 JD.', ar: 'مخالفة سرعة. ادفع 15 دينارًا.' }, effect: { money: -15 } },
    { text: { en: 'Building maintenance: pay 25 JD per floor and 100 JD per tower.', ar: 'صيانة المباني: ادفع 25 دينارًا عن كل طابق و100 عن كل برج.' }, effect: { repairs: [25, 100] } },
    { text: { en: 'You are the new head of the building committee. Pay each player 50 JD.', ar: 'صرت رئيس لجنة العمارة. ادفع لكل لاعب 50 دينارًا.' }, effect: { each: -50 } },
    { text: { en: 'An old loan you gave is paid back. Collect 100 JD.', ar: 'رجع لك دين قديم. اقبض 100 دينار.' }, effect: { money: 100 } },
    { text: { en: 'Off to pay a bill. Go to the nearest bill.', ar: 'وقت دفع الفواتير. اذهب إلى أقرب فاتورة.' }, effect: { nearest: 'bill' } },
    { text: { en: 'Coffee with friends in Jabal Al-Weibdeh. Go there.', ar: 'قهوة مع الأصحاب في جبل اللويبدة. اذهب إلى هناك.' }, effect: { moveTo: 16 } },
  ],
  souq: [
    { text: { en: 'Go to Downtown and collect your salary.', ar: 'اذهب إلى البلد واقبض راتبك.' }, effect: { moveTo: 0 } },
    { text: { en: 'You sold your old car. Collect 200 JD.', ar: 'بعت سيارتك القديمة. اقبض 200 دينار.' }, effect: { money: 200 } },
    { text: { en: "Doctor's visit. Pay 50 JD.", ar: 'زيارة الطبيب. ادفع 50 دينارًا.' }, effect: { money: -50 } },
    { text: { en: 'You sold your old phone at the souq. Collect 50 JD.', ar: 'بعت هاتفك القديم في السوق. اقبض 50 دينارًا.' }, effect: { money: 50 } },
    { text: { en: 'A friend in traffic police helps: leave the traffic jam free. Keep this card.', ar: 'صديق في شرطة السير ساعدك: اخرج من أزمة السير مجانًا. احتفظ بهذه البطاقة.' }, effect: { free: true } },
    { text: { en: 'Wrong turn! Go to the traffic jam.', ar: 'أخذت الطريق الغلط! اذهب إلى أزمة السير.' }, effect: { jam: true } },
    { text: { en: 'Mansaf night at your place. Collect 10 JD from each player.', ar: 'عزومة منسف عندك. اقبض 10 دنانير من كل لاعب.' }, effect: { each: 10 } },
    { text: { en: 'Eid money from your aunt. Collect 100 JD.', ar: 'عيدية من عمتك. اقبض 100 دينار.' }, effect: { money: 100 } },
    { text: { en: 'Tax refund. Collect 20 JD.', ar: 'استرداد ضريبة. اقبض 20 دينارًا.' }, effect: { money: 20 } },
    { text: { en: "Your cousin's wedding. Pay 50 JD.", ar: 'عرس ابن عمك. ادفع 50 دينارًا.' }, effect: { money: -50 } },
    { text: { en: 'School fees. Pay 100 JD.', ar: 'أقساط المدرسة. ادفع 100 دينار.' }, effect: { money: -100 } },
    { text: { en: 'A freelance job. Collect 25 JD.', ar: 'شغل حر. اقبض 25 دينارًا.' }, effect: { money: 25 } },
    { text: { en: 'Street repairs: pay 40 JD per floor and 115 JD per tower.', ar: 'تصليح الشارع: ادفع 40 دينارًا عن كل طابق و115 عن كل برج.' }, effect: { repairs: [40, 115] } },
    { text: { en: 'Second place in a backgammon tournament. Collect 10 JD.', ar: 'المركز الثاني في بطولة طاولة زهر. اقبض 10 دنانير.' }, effect: { money: 10 } },
    { text: { en: 'Your savings grew. Collect 100 JD.', ar: 'كبرت مدخراتك. اقبض 100 دينار.' }, effect: { money: 100 } },
    { text: { en: 'Knafeh for the whole office. Pay 30 JD.', ar: 'كنافة للمكتب كله. ادفع 30 دينارًا.' }, effect: { money: -30 } },
  ],
};
