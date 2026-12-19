// The landing page: what Hush Party is, how to start, and the games.
// Shown at hushparty.app on computers and TVs (phones get the join form there), and at /about everywhere.
// Works with a mouse, a keyboard and a TV remote: the main button has focus and the arrow keys move between links.
import { useEffect, useRef } from 'react';
import { APP_NAME } from '@hush/shared';
import { LogoFace } from '@hush/theme/logo';
import { PHONE_GAMES } from './games.ts';
import { SiteFooter } from './SiteFooter.tsx';
import { isPhoneLike, tvUrl } from './site.ts';
import { arCount, texts, useLanguage, useTexts } from '@hush/sdk/language';
import { gameName, gameTagline } from './gameText.ts';

const ENTRIES = Object.values(PHONE_GAMES);
const GAMES = ENTRIES.map((g) => g.info);
const MAX_PLAYERS = Math.max(...GAMES.map((g) => g.maxPlayers));

const TEXT = texts(
  {
    title: `${APP_NAME}: party games on your TV, played with your phones`,
    players: (min: number, max: number) => (min === max ? `${min} players` : `${min}–${max} players`),
    headline: 'Party games on your TV. Phones are the controllers.',
    lead: "No app to install. Open Hush Party on a TV or computer, friends join with their phones and a free account, and you're ready to play. Ages 13 and up.",
    join: 'Join a game',
    hosting: 'Hosting? Open hushparty.app on your TV or computer.',
    start: 'Start a party on this screen',
    playersHint: 'Players: open hushparty.app on your phone, or scan the code on the TV.',
    joinHere: 'Join a game from this device instead',
    how: 'How it works',
    step1: 'Open hushparty.app on the big screen',
    step1Note: 'A TV, a laptop or a computer. Everyone should be able to see it.',
    step2: 'Friends join with their phones',
    step2Note: (n: number) => `Scan the QR code or type the 4-letter code. Up to ${n} players.`,
    step3: 'Pick a game and play',
    step3Note: 'Watch the TV, answer on your phone. The party leader picks the games.',
    games: 'The games',
    why: 'Made for the living room',
    points: [
      'Play in English or Arabic',
      'Big, clear screens you can read from the sofa',
      'Works with a mouse, a keyboard or a TV remote',
      'A phone that sleeps or drops Wi-Fi rejoins its seat by itself',
      'Free to play, no ads',
    ],
  },
  {
    title: 'هش بارتي: ألعاب جماعية على التلفاز، تلعبها بهاتفك',
    players: (min, max) =>
      min === max
        ? arCount(min, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا')
        : `من ${min} إلى ${max} ${max <= 10 ? 'لاعبين' : 'لاعبًا'}`,
    headline: 'ألعاب جماعية على التلفاز، والهواتف هي أجهزة التحكم.',
    lead: 'بلا تطبيق تنزّله. افتح هش بارتي على التلفاز أو الكمبيوتر، ينضم أصدقاؤك بهواتفهم وبحساب مجاني، وتبدأون اللعب. لعمر 13 عامًا فما فوق.',
    join: 'ادخل لعبة',
    hosting: 'تستضيف الحفلة؟ افتح hushparty.app على التلفاز أو الكمبيوتر.',
    start: 'ابدأ حفلة على هذه الشاشة',
    playersHint: 'اللاعبون: افتحوا hushparty.app على هواتفكم، أو امسحوا الرمز الظاهر على التلفاز.',
    joinHere: 'أو ادخل لعبة من هذا الجهاز',
    how: 'كيف تعمل',
    step1: 'افتح hushparty.app على الشاشة الكبيرة',
    step1Note: 'تلفاز أو حاسوب محمول أو كمبيوتر، بحيث يراه الجميع.',
    step2: 'ينضم الأصدقاء بهواتفهم',
    step2Note: (n) => `امسح رمز QR أو اكتب الرمز المكوّن من 4 أحرف. حتى ${arCount(n, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا')}.`,
    step3: 'اختر لعبة والعب',
    step3Note: 'شاهد التلفاز وأجب من هاتفك. قائد الحفلة يختار الألعاب.',
    games: 'الألعاب',
    why: 'مصممة لغرفة الجلوس',
    points: [
      'العب بالعربية أو الإنجليزية',
      'شاشات كبيرة وواضحة تقرؤها من على الأريكة',
      'تعمل بالفأرة أو لوحة المفاتيح أو جهاز التحكم بالتلفاز',
      'الهاتف الذي ينام أو ينقطع عنه الواي فاي يعود إلى مقعده تلقائيًا',
      'اللعب مجاني وبلا إعلانات',
    ],
  },
);

/** Arrow keys (and a TV remote's D-pad) move focus to the previous / next link or button. */
function useArrowFocus() {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight';
      const back = event.key === 'ArrowUp' || event.key === 'ArrowLeft';
      if (!forward && !back) return;
      const items = [...document.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)')];
      if (items.length === 0) return;
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = at === -1 ? 0 : Math.min(items.length - 1, Math.max(0, at + (forward ? 1 : -1)));
      items[next]!.focus();
      items[next]!.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function Landing() {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const phone = isPhoneLike();
  const main = useRef<HTMLAnchorElement>(null);
  useArrowFocus();
  useEffect(() => {
    document.title = t.title;
    if (!phone) main.current?.focus();
  }, [phone, t]);

  return (
    <div className="landing">
      <header className="landing-hero">
        <div className="brand-lockup">
          <LogoFace />
          <p className="logo brand">{APP_NAME.toLowerCase()}!</p>
        </div>
        <h1>{t.headline}</h1>
        <p className="landing-lead">{t.lead}</p>
        <div className="landing-actions">
          {phone ? (
            <>
              <a ref={main} className="button" href="/">
                {t.join}
              </a>
              <p className="hint">{t.hosting}</p>
            </>
          ) : (
            <>
              <a ref={main} className="button landing-start" href={tvUrl()}>
                {t.start}
              </a>
              <p className="hint">{t.playersHint}</p>
              <a className="switch-link" href="/join">
                {t.joinHere}
              </a>
            </>
          )}
        </div>
      </header>

      <section className="landing-section" aria-labelledby="how">
        <h2 id="how">{t.how}</h2>
        <ol className="landing-steps">
          <li className="sticker">
            <span className="landing-step-no">1</span>
            <strong>{t.step1}</strong>
            <span>{t.step1Note}</span>
          </li>
          <li className="sticker">
            <span className="landing-step-no">2</span>
            <strong>{t.step2}</strong>
            <span>{t.step2Note(MAX_PLAYERS)}</span>
          </li>
          <li className="sticker">
            <span className="landing-step-no">3</span>
            <strong>{t.step3}</strong>
            <span>{t.step3Note}</span>
          </li>
        </ol>
      </section>

      <section className="landing-section" aria-labelledby="games">
        <h2 id="games">{t.games}</h2>
        <ul className="landing-games">
          {ENTRIES.map(({ info: game, Art }) => (
            <li key={game.id} className="sticker">
              <Art />
              <div className="landing-game-text">
                <strong>{gameName(game, language)}</strong>
                <span>{gameTagline(game, language)}</span>
                <span className="tag">{t.players(game.minPlayers, game.maxPlayers)}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="landing-section" aria-labelledby="why">
        <h2 id="why">{t.why}</h2>
        <ul className="landing-points">
          {t.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <SiteFooter />
    </div>
  );
}
