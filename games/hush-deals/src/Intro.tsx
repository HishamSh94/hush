// Hush Deals: how to play, on the TV and on every phone. No timer: the party leader starts the game.
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { SALARY } from './board.ts';
import { money } from './labels.ts';
import type { DealsInput, DealsIntro } from './types.ts';

const TEXT = texts(
  {
    title: 'Hush Deals',
    how: 'How to play',
    lines: (salary: string) => [
      `Roll the dice on your phone and move round Amman. Pass Downtown and collect ${salary}.`,
      'Land on a free place: buy it, or it goes to auction.',
      "Land on someone else's place: you pay them rent.",
      'Own a whole neighbourhood? Build floors, then a tower. Rent goes up a lot.',
      'Short of money? Sell floors, take a bank loan, or make a deal with another player.',
      "Can't pay? You're out.",
    ],
    lastWins: 'The last player with money wins.',
    timeWins: (n: number) => `The last player with money wins. After ${n} minutes, the richest wins.`,
    start: (m: string) => `Everyone starts with ${m}`,
    leaderStarts: 'Ready? The party leader starts the game',
    letsPlay: "Let's play",
    waitStart: 'The party leader starts when everyone is ready',
  },
  {
    title: 'Hush Deals',
    how: 'طريقة اللعب',
    lines: (salary) => [
      `ارمِ النرد من هاتفك وتحرّك في عمّان. كلما مررت بالبلد تقبض ${salary}.`,
      'وقفت على مكان بلا مالك؟ اشترِه، أو يذهب إلى المزاد.',
      'وقفت على مكان يملكه غيرك؟ تدفع له الإيجار.',
      'امتلكت الحيّ كله؟ ابنِ طوابق ثم برجًا، فيرتفع الإيجار كثيرًا.',
      'ينقصك المال؟ بِع طوابق، أو خذ قرضًا من البنك، أو اعقد صفقة مع لاعب آخر.',
      'لا تستطيع الدفع؟ تخرج من اللعبة.',
    ],
    lastWins: 'يفوز آخر من يبقى معه مال.',
    timeWins: (n) => `يفوز آخر من يبقى معه مال. وبعد ${n} دقيقة يفوز الأغنى.`,
    start: (m) => `يبدأ كل لاعب ومعه ${m}`,
    leaderStarts: 'جاهزون؟ قائد الحفلة يبدأ اللعبة',
    letsPlay: 'هيا نلعب',
    waitStart: 'يبدأ قائد الحفلة عندما يجهز الجميع',
  },
);

function useRules(view: DealsIntro) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const lines = [...t.lines(money(SALARY, language)), view.minutes ? t.timeWins(view.minutes) : t.lastWins];
  return { t, lines, start: t.start(money(view.cash, language)) };
}

export function IntroTv({ view }: { view: DealsIntro }) {
  const { t, lines, start } = useRules(view);
  return (
    <main className="hd-tv">
      <section className="hd-how sticker">
        <span className="tag">{t.title}</span>
        <h1>{t.how}</h1>
        <ol>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
        <p>{start}</p>
        <p>{t.leaderStarts}</p>
      </section>
    </main>
  );
}

export function IntroPhone({ view, isLeader, say }: { view: DealsIntro; isLeader: boolean; say(input: DealsInput): void }) {
  const { t, lines } = useRules(view);
  return (
    <div className="hd-phone">
      <section className="hd-phone-how sticker">
        <h2>{t.how}</h2>
        <ol>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </section>
      {isLeader ? (
        <button className="button" onClick={() => say({ next: true })}>
          {t.letsPlay}
        </button>
      ) : (
        <p className="hint">{t.waitStart}</p>
      )}
    </div>
  );
}
