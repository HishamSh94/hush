// Quick Fix on the TV: the broken generator, the clock, and what just happened. The clues are only on the phones.
import type { TvScreenProps } from '@hush/sdk';
import { useTexts } from '@hush/sdk/language';
import { useSoundCue } from '@hush/sdk/sound';
import type { Fuse } from './generator.ts';
import { FuseIcon, StarIcon } from './FuseIcon.tsx';
import { TEXT, type T } from './texts.ts';
import { WRONG_SECONDS, clock, type News, type QuickFixView } from './types.ts';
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

function NewsLine({ news, t }: { news: News | null; t: T }) {
  if (!news) return <p className="qf-news">{t.talk}</p>;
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

export function QuickFixTv({ view, secondsLeft }: TvScreenProps<QuickFixView | null>) {
  const t = useTexts(TEXT);
  const news = view?.stage === 'play' ? view.news : null;
  const stage = view?.stage;
  useSoundCue('buzz', news?.kind === 'wrong' ? news.no : null);
  useSoundCue('bonk', news?.kind === 'swap' ? news.no : null);
  useSoundCue('ding', stage === 'fixed' ? `fixed ${view && 'machine' in view ? view.machine : 0}` : null);
  useSoundCue('fanfare', stage === 'won' ? 'won' : null);
  useSoundCue('timeUp', stage === 'lost' ? 'lost' : null);
  if (!view) return <main className="qf-tv" />;

  if (view.stage === 'intro') {
    return (
      <main className="qf-tv">
        <section className="qf-how sticker">
          <span className="tag">{t.name}</span>
          <h1>{t.how}</h1>
          <ol>
            {t.lines.map((line) => (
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
        <Generator order={view.answer} small />
      </main>
    );
  }

  const left = view.stage === 'fixed' ? view.left : (secondsLeft ?? 0);
  return (
    <main className="qf-tv">
      <header className="qf-bar">
        <span className="tag qf-tag">{t.machine(view.machine, view.machines)}</span>
        <span className={`qf-clock sticker ${view.stage === 'play' && left <= 30 ? 'hurry' : ''}`}>{clock(left)}</span>
        <span className="qf-pips" aria-hidden="true">
          {Array.from({ length: view.machines }, (_, i) => (
            <i key={i} className={i + 1 < view.machine || (i + 1 === view.machine && view.stage === 'fixed') ? 'done' : ''} />
          ))}
        </span>
      </header>
      <Generator order={view.order} works={view.stage === 'fixed'} />
      {view.stage === 'fixed' ? (
        <p className="qf-news good" role="status">
          {t.fixed} {t.nextSoon}
        </p>
      ) : (
        <NewsLine news={view.news} t={t} />
      )}
    </main>
  );
}
