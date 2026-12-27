// Quick Fix on the TV: the broken generator, the clock, and what just happened. The clues are only on the phones.
import { useEffect, useState } from 'react';
import type { TvScreenProps } from '@hush/sdk';
import { useTexts } from '@hush/sdk/language';
import { useNotesCue, useSoundCue } from '@hush/sdk/sound';
import type { Fuse } from './generator.ts';
import { FuseIcon, StarIcon } from './FuseIcon.tsx';
import { FIXED, HURRY, HURRY_SECONDS, LOST, SWAP, TOCK, WRONG, litNotes, wonNotes } from './sounds.ts';
import { TEXT, type T } from './texts.ts';
import type { Colour, Shape } from './lights.ts';
import { WRONG_SECONDS, clock, type MachineFace, type News, type QuickFixView } from './types.ts';
import './quickFix.css';

function Generator({ order, works, small }: { order: readonly Fuse[]; works?: boolean; small?: boolean }) {
  const t = useTexts(TEXT);
  return (
    <div className={`qf-machine ${works ? 'works' : ''} ${small ? 'small' : ''}`}>
      <div className="qf-handle" />
      <div className="qf-body sticker">
        <ol className="qf-slots">
          {order.map((fuse, i) => (
            <li key={i} className="qf-slot">
              <span className="qf-no">{i + 1}</span>
              <span key={fuse} className="qf-fuse">
                <FuseIcon fuse={fuse} />
                <span className="qf-fuse-name">{t.fuse[fuse]}</span>
              </span>
            </li>
          ))}
        </ol>
        {!small && (
          <div className="qf-panel" aria-hidden="true">
            <span className="qf-lamp" />
            <span className="qf-vents" />
            <span className="qf-lamp" />
          </div>
        )}
      </div>
    </div>
  );
}

const FLASH_MS = 1100;
/** Which bulb flashes now: one after another, then a short rest, again and again. -1 = none. */
function useFlash(count: number): number {
  const [step, setStep] = useState(-1);
  useEffect(() => {
    const timer = setInterval(() => setStep((s) => (s + 1) % (count + 2)), FLASH_MS);
    return () => clearInterval(timer);
  }, [count]);
  return step < count ? step : -1;
}

/** The party lights: a string of bulbs. Shapes show only while they flash; a bulb that was pressed stays on. */
function Lights({ row, lit, still }: { row: readonly Shape[]; lit: readonly Colour[]; still?: boolean }) {
  const flash = useFlash(row.length);
  return (
    <ol className={`qf-bulbs ${row.length > 5 ? 'many' : ''}`}>
      {row.map((shape, i) => {
        const colour = lit[i];
        const on = !still && flash === i;
        return (
          <li key={i} className="qf-bulb-spot">
            <span className="qf-cap" />
            <span className={`qf-bulb ${on ? 'on' : ''} ${colour ? `qf-${colour}` : ''}`}>
              {(on || colour) && <FuseIcon fuse={shape} plain />}
            </span>
            <span className="qf-no">{i + 1}</span>
          </li>
        );
      })}
    </ol>
  );
}

function MachineView({ face, works, small }: { face: MachineFace; works?: boolean; small?: boolean }) {
  return face.kind === 'generator' ? <Generator order={face.order} works={works} small={small} /> : <Lights row={face.row} lit={face.lit} still={works || small} />;
}

function NewsLine({ news, face, t }: { news: News | null; face: MachineFace; t: T }) {
  if (!news) return <p className="qf-news">{face.kind === 'generator' ? t.talk : face.noClue ? t.talkNoClue : t.talkLights}</p>;
  if (news.kind === 'lit') {
    return (
      <p key={news.no} className="qf-news" role="status">
        <bdi>{news.by}</bdi>
        {t.lit(news.bulb)}
      </p>
    );
  }
  if (news.kind === 'wrong') {
    return (
      <p key={news.no} className="qf-news wrong" role="status">
        {t.wrong(WRONG_SECONDS)}
      </p>
    );
  }
  return (
    <p key={news.no} className="qf-news" role="status">
      <bdi>{news.by}</bdi>
      {t.swapped}
      {t.fuse[news.a]}
      {t.and}
      {t.fuse[news.b]}
    </p>
  );
}

/** Every sound of the game: what just happened, and the end of the clock. */
function useSounds(view: QuickFixView | null, secondsLeft: number | null) {
  const news = view?.stage === 'play' ? view.news : null;
  const kind = view && 'face' in view ? view.face.kind : 'generator';
  const machine = view && 'machine' in view ? view.machine : 0;
  // While a machine is being celebrated the clock stands still, but it is still the same clock.
  const left = view?.stage === 'play' ? secondsLeft : view?.stage === 'fixed' ? view.left : null;
  const hurry = left !== null && left > 0 && left <= HURRY_SECONDS;
  const happened = news ? `${machine} ${news.no}` : null;

  useSoundCue('start', view?.stage === 'play' ? machine : null);
  useNotesCue(news?.kind === 'swap' ? SWAP : news?.kind === 'lit' ? litNotes(news.bulb) : news ? WRONG[kind] : null, happened);
  useNotesCue(FIXED[kind], view?.stage === 'fixed' ? machine : null);
  useNotesCue(HURRY, hurry ? 'hurry' : null);
  // Every second second; the last 5 have the tick of every game.
  useNotesCue(TOCK, hurry && view?.stage === 'play' && left > 5 && left < HURRY_SECONDS && left % 2 === 0 ? left : null);
  useNotesCue(view?.stage === 'won' ? wonNotes(view.stars, view.newBest) : null, view?.stage === 'won' ? 'won' : null);
  useNotesCue(LOST, view?.stage === 'lost' ? 'lost' : null);
}

export function QuickFixTv({ view, secondsLeft }: TvScreenProps<QuickFixView | null>) {
  const t = useTexts(TEXT);
  useSounds(view, secondsLeft);
  if (!view) return <main className="qf-tv" />;

  if (view.stage === 'intro') {
    return (
      <main className="qf-tv">
        <section className="qf-how sticker">
          <span className="tag">{t.name}</span>
          <h1>{t.how}</h1>
          <ol>
            {[...t.lines, t.goal(clock(view.seconds))].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p>{t.leaderStarts}</p>
        </section>
      </main>
    );
  }

  if (view.stage === 'alone') {
    return (
      <main className="qf-tv">
        <h1 className="qf-big">{t.alone}</h1>
      </main>
    );
  }

  if (view.stage === 'won') {
    return (
      <main className="qf-tv">
        <h1 className="qf-big">{t.won}</h1>
        <div className="qf-stars">
          {[1, 2, 3].map((n) => (
            <StarIcon key={n} on={n <= view.stars} />
          ))}
        </div>
        <p className="qf-left">{t.timeLeft(clock(view.left))}</p>
        <p className="qf-news">{view.newBest ? t.newBest : t.best(clock(view.best))}</p>
      </main>
    );
  }

  if (view.stage === 'lost') {
    return (
      <main className="qf-tv">
        <h1 className="qf-big">{t.lost}</h1>
        <p className="qf-news">{t.rightOrder}</p>
        <MachineView face={view.face} small />
      </main>
    );
  }

  const left = view.stage === 'fixed' ? view.left : (secondsLeft ?? 0);
  return (
    <main className="qf-tv">
      <header className="qf-bar">
        <span className="tag qf-tag">{t.machine(view.machine, view.machines)} · {t.kind[view.face.kind]}</span>
        <span className={`qf-clock sticker ${view.stage === 'play' && left <= HURRY_SECONDS ? 'hurry' : ''}`}>{clock(left)}</span>
        <span className="qf-pips" aria-hidden="true">
          {Array.from({ length: view.machines }, (_, i) => (
            <i key={i} className={i + 1 < view.machine || (i + 1 === view.machine && view.stage === 'fixed') ? 'done' : ''} />
          ))}
        </span>
      </header>
      <MachineView key={view.machine} face={view.face} works={view.stage === 'fixed'} />
      {view.stage === 'fixed' ? (
        <p className="qf-news good" role="status">
          {t.fixed} {t.nextSoon}
        </p>
      ) : (
        <NewsLine news={view.news} face={view.face} t={t} />
      )}
    </main>
  );
}
