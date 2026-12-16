// The landing page: what Hush Party is, how to start, and the games.
// Shown at hushparty.app on computers and TVs (phones get the join form there), and at /about everywhere.
// Works with a mouse, a keyboard and a TV remote: the main button has focus and the arrow keys move between links.
import { useEffect, useRef } from 'react';
import { APP_NAME } from '@hush/shared';
import { PHONE_GAMES } from './games.ts';
import { SiteFooter } from './SiteFooter.tsx';
import { isPhoneLike, tvUrl } from './site.ts';

const GAMES = Object.values(PHONE_GAMES).map((g) => g.info);
const MAX_PLAYERS = Math.max(...GAMES.map((g) => g.maxPlayers));

function players(min: number, max: number): string {
  return min === max ? `${min} players` : `${min}–${max} players`;
}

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
  const phone = isPhoneLike();
  const main = useRef<HTMLAnchorElement>(null);
  useArrowFocus();
  useEffect(() => {
    document.title = `${APP_NAME}: party games on your TV, played with your phones`;
    if (!phone) main.current?.focus();
  }, [phone]);

  return (
    <div className="landing">
      <header className="landing-hero">
        <p className="logo brand">{APP_NAME.toLowerCase()}!</p>
        <h1>Party games on your TV. Phones are the controllers.</h1>
        <p className="landing-lead">
          No app to install and no sign-up. Open Hush Party on a TV or computer, friends join with their phones, and
          you're playing in a minute.
        </p>
        <div className="landing-actions">
          {phone ? (
            <>
              <a ref={main} className="button" href="/">
                Join a game
              </a>
              <p className="hint">Hosting? Open hushparty.app on your TV or computer.</p>
            </>
          ) : (
            <>
              <a ref={main} className="button landing-start" href={tvUrl()}>
                Start a party on this screen
              </a>
              <p className="hint">Players: open hushparty.app on your phone, or scan the code on the TV.</p>
              <a className="switch-link" href="/join">
                Join a game from this device instead
              </a>
            </>
          )}
        </div>
      </header>

      <section className="landing-section" aria-labelledby="how">
        <h2 id="how">How it works</h2>
        <ol className="landing-steps">
          <li className="sticker">
            <span className="landing-step-no">1</span>
            <strong>Open hushparty.app on the big screen</strong>
            <span>A TV, a laptop or a computer. Everyone should be able to see it.</span>
          </li>
          <li className="sticker">
            <span className="landing-step-no">2</span>
            <strong>Friends join with their phones</strong>
            <span>Scan the QR code or type the 4-letter code. Up to {MAX_PLAYERS} players.</span>
          </li>
          <li className="sticker">
            <span className="landing-step-no">3</span>
            <strong>Pick a game and play</strong>
            <span>Watch the TV, answer on your phone. The party leader picks the games.</span>
          </li>
        </ol>
      </section>

      <section className="landing-section" aria-labelledby="games">
        <h2 id="games">The games</h2>
        <ul className="landing-games">
          {GAMES.map((game) => (
            <li key={game.id} className="sticker">
              <strong>{game.name}</strong>
              <span>{game.tagline}</span>
              <span className="tag">{players(game.minPlayers, game.maxPlayers)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="landing-section" aria-labelledby="why">
        <h2 id="why">Made for the living room</h2>
        <ul className="landing-points">
          <li>Questions and words in English and Arabic</li>
          <li>Big, clear screens you can read from the sofa</li>
          <li>Works with a mouse, a keyboard or a TV remote</li>
          <li>A phone that sleeps or drops Wi-Fi rejoins its seat by itself</li>
          <li>Free to play, no ads</li>
        </ul>
      </section>

      <SiteFooter />
    </div>
  );
}
