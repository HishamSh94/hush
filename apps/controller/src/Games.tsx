// The list of games (/games) and a page for each one (/games/tap-rush), open to everybody, in both languages.
// Apple's rules for games inside an app (4.7) ask for a list of all games with a link to each; it also helps people
// find a game with a search engine (scripts/build-web.mjs lists the same addresses in sitemap.xml).
import { useEffect } from 'react';
import { APP_NAME } from '@hush/shared';
import type { GameInfo, GameOption } from '@hush/sdk';
import { arCount, texts, useLanguage, useTexts } from '@hush/sdk/language';
import { gameName, gameTagline } from './gameText.ts';
import { PHONE_GAMES, type PhoneGame } from './games.ts';
import { Page } from './Legal.tsx';
import { SiteFooter } from './SiteFooter.tsx';
import { LogoFace } from '@hush/theme/logo';
import { isPhoneLike, tvUrl } from './site.ts';

const TEXT = texts(
  {
    title: 'All the games',
    players: (min: number, max: number) => (min === max ? `${min} players` : `${min}–${max} players`),
    lead: (n: number) => `${n} party games in English and Arabic, all in ${APP_NAME}. Pick one on the TV and play it with your phones.`,
    back: 'All the games',
    choose: 'What you can choose',
    play: 'How to play it',
    steps: [
      'Open hushparty.app on a TV or computer.',
      'Friends scan the code on the screen with their phones.',
      'The party leader picks the game.',
    ],
    start: 'Start a party on this screen',
    join: 'Join a game',
  },
  {
    title: 'كل الألعاب',
    players: (min, max) =>
      min === max
        ? arCount(min, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا')
        : `من ${min} إلى ${max} ${max <= 10 ? 'لاعبين' : 'لاعبًا'}`,
    lead: (n) => `${n} لعبة جماعية بالعربية والإنجليزية، كلها في هش بارتي. اختاروا لعبة على التلفاز والعبوها بهواتفكم.`,
    back: 'كل الألعاب',
    choose: 'ما يمكنكم اختياره',
    play: 'كيف تلعبونها',
    steps: [
      'افتحوا hushparty.app على التلفاز أو الكمبيوتر.',
      'يمسح الأصدقاء الرمز الظاهر على الشاشة بهواتفهم.',
      'يختار قائد الحفلة اللعبة.',
    ],
    start: 'ابدأ حفلة على هذه الشاشة',
    join: 'ادخل لعبة',
  },
);

export const gamePath = (info: GameInfo) => `/games/${info.id}`;

/** What a search engine shows under the title. */
function useDescription(text: string) {
  useEffect(() => {
    document.querySelector('meta[name="description"]')?.setAttribute('content', text);
  }, [text]);
}

/** Every game as a card with its own link. */
export function GameCards() {
  const language = useLanguage();
  const players = useTexts(TEXT).players;
  return (
    <ul className="landing-games">
      {Object.values(PHONE_GAMES).map(({ info, Art }) => (
        <li key={info.id} className="sticker">
          <a href={gamePath(info)}>
            <Art />
            <div className="landing-game-text">
              <strong>{gameName(info, language)}</strong>
              <span>{gameTagline(info, language)}</span>
              <span className="tag">{players(info.minPlayers, info.maxPlayers)}</span>
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** /games, or one game's page. An address of a game we don't have shows the list. */
export function Games({ id }: { id: string }) {
  const game = Object.hasOwn(PHONE_GAMES, id) ? PHONE_GAMES[id] : undefined;
  return game ? <GamePage game={game} /> : <GameList />;
}

function GameList() {
  const t = useTexts(TEXT);
  const lead = t.lead(Object.keys(PHONE_GAMES).length);
  useDescription(lead);
  useEffect(() => {
    document.title = `${t.title} · ${APP_NAME}`;
  }, [t]);
  return (
    <div className="landing">
      <header className="landing-hero">
        <a className="brand-lockup legal-logo" href="/about" aria-label={APP_NAME}>
          <LogoFace />
          <span className="logo brand" dir="ltr">
            {APP_NAME.toLowerCase()}!
          </span>
        </a>
        <h1>{t.title}</h1>
        <p className="landing-lead">{lead}</p>
      </header>
      <GameCards />
      <SiteFooter about />
    </div>
  );
}

function GamePage({ game: { info, Art } }: { game: PhoneGame }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const tagline = gameTagline(info, language);
  useDescription(tagline);
  // The room's language decides this one; nobody is asked.
  const options = (info.options ?? []).filter((o) => o.id !== 'language');
  const phone = isPhoneLike();
  return (
    <Page title={gameName(info, language)}>
      <div className="game-page-art">
        <Art />
      </div>
      <p className="game-page-line">{tagline}</p>
      <p>
        <span className="tag">{t.players(info.minPlayers, info.maxPlayers)}</span>
      </p>
      {options.length > 0 && (
        <>
          <h2>{t.choose}</h2>
          <ul>
            {options.map((option) => (
              <li key={option.id}>
                <strong>{language === 'ar' ? (option.labelAr ?? option.label) : option.label}</strong> {choicesOf(option, language)}
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>{t.play}</h2>
      <ol>
        {t.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p>
        <a className="button page-button" href={phone ? '/' : tvUrl()}>
          {phone ? t.join : t.start}
        </a>
      </p>
      <p>
        <a href="/games">{t.back}</a>
      </p>
    </Page>
  );
}

const choicesOf = (option: GameOption, language: 'en' | 'ar') =>
  option.choices.map((c) => c.byLanguage?.[language]?.label ?? c.label).join(language === 'ar' ? '، ' : ', ');
