// The lobby's game slideshow: one big card at a time, with the game's picture, name, line and player count,
// changing every few seconds, so people see what they can play while everyone joins.
import { useEffect, useState } from 'react';
import { gameName, gameTagline } from '@hush/sdk';
import { arCount, texts, useTexts, useLanguage } from '@hush/sdk/language';
import { gameIsOff, isLocked, type FreeLimits, type GameSwitches } from '@hush/shared';
import { TV_GAMES } from './games.ts';

/** How long each game stays on screen. */
export const SLIDE_MS = 6000;

const TEXT = texts(
  {
    games: 'Games',
    votes: 'Votes',
    players: (min: number, max: number) => (min === max ? `${min} players` : `${min}–${max} players`),
    slide: (n: number, of: number) => `Game ${n} of ${of}`,
  },
  {
    games: 'الألعاب',
    votes: 'التصويت',
    players: (min, max) => (min === max ? `${arCount(min, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا')}` : `من ${min} إلى ${arCount(max, 'لاعب واحد', 'لاعبَين', 'لاعبين', 'لاعبًا')}`),
    slide: (n, of) => `اللعبة ${n} من ${of}`,
  },
);

/** `votes`: player id -> the game they would like (the leader still chooses). `message`: the owner's, from the dashboard. */
export function GameShow({ votes, off, free, message }: { votes: Record<string, string>; off?: GameSwitches | null; free?: FreeLimits | null; message?: string }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const games = Object.values(TV_GAMES).filter((g) => !gameIsOff(off, g.info.id));
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % games.length), SLIDE_MS);
    return () => clearInterval(timer);
  }, [games.length]);

  const count = (id: string) => Object.values(votes).filter((v) => v === id).length;
  const top = games.map((g) => ({ info: g.info, n: count(g.info.id) })).filter((g) => g.n > 0).sort((a, b) => b.n - a.n).slice(0, 3);

  const { info, Art } = games[index % games.length]!;
  return (
    <section className="game-show sticker" aria-label={t.games} aria-roledescription="carousel">
      {message && <p className="owner-notice" dir="auto">{message}</p>}
      {/* The key changes with the game, so the slide-in animation plays for each one. */}
      <div key={info.id} className="game-show-slide" aria-live="off">
        <div className="game-show-art">
          <Art />
          {isLocked(free, info.id) && <span className="tag pro">Pro</span>}
        </div>
        <div className="game-show-text">
          <h2 className="game-show-name">{gameName(info, language)}</h2>
          <p className="game-show-line">{gameTagline(info, language)}</p>
          <p className="game-show-players">{t.players(info.minPlayers, info.maxPlayers)}</p>
        </div>
      </div>
      {top.length > 0 && (
        <ol className="game-show-votes" aria-label={t.votes}>
          {top.map((g) => (
            <li key={g.info.id}>
              <span>{gameName(g.info, language)}</span>
              <b>👍 {g.n}</b>
            </li>
          ))}
        </ol>
      )}
      <ol className="game-show-dots" aria-label={t.slide(index + 1, games.length)}>
        {games.map(({ info: g }, i) => (
          <li key={g.id} className={i === index ? 'on' : ''} />
        ))}
      </ol>
    </section>
  );
}
