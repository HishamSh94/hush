// Quick Fix on the phone: my clues on top (to read out loud), my buttons under them.
import type { PhoneScreenProps } from '@hush/sdk';
import { useTexts } from '@hush/sdk/language';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { FuseIcon } from './FuseIcon.tsx';
import { TEXT } from './texts.ts';
import type { Colour } from './lights.ts';
import { WRONG_SECONDS, clock, type QuickFixInput, type QuickFixPrivate, type QuickFixView } from './types.ts';
import './quickFix.css';

/** Each colour has its own mark too, for players who cannot tell two colours apart. */
const MARK: Record<Colour, string> = { red: '●', green: '▲', yellow: '■', purple: '◆', white: '✚' };

export function QuickFixPhone({ view, privateView, isLeader, secondsLeft, send }: PhoneScreenProps<QuickFixView | null, QuickFixPrivate>) {
  const t = useTexts(TEXT);
  const wrongs = view?.stage === 'play' && view.news?.kind === 'wrong' ? view.news.no : 0;
  const machine = view && 'machine' in view ? view.machine : 0;
  // New machine, or a wrong try: a second tap must not cost time again.
  const settled = useTapGuard(`${view?.stage} ${machine} ${wrongs}`);
  const say = (input: QuickFixInput) => send(input);
  if (!view) return <div className="qf-phone" />;

  if (view.stage === 'intro') {
    return (
      <div className="qf-phone">
        <section className="qf-phone-how sticker">
          <h2>{t.how}</h2>
          <ol>
            {[...t.lines, t.goal(clock(view.seconds))].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
        {isLeader ? (
          <button className="button" disabled={!settled} onClick={() => say({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="hint">{t.waitStart}</p>
        )}
      </div>
    );
  }

  if (view.stage !== 'play') {
    const title = { fixed: t.fixed, won: t.won, lost: t.lost, alone: t.alone }[view.stage];
    return (
      <div className="qf-phone middle">
        <h1 className="qf-phone-title">{title}</h1>
        <p className="hint">{view.stage === 'fixed' ? t.nextSoon : view.stage === 'won' ? t.timeLeft(clock(view.left)) : t.lookTv}</p>
        {isLeader && (view.stage === 'won' || view.stage === 'lost') && (
          <button className="button" disabled={!settled} onClick={() => say({ next: true })}>
            {t.results}
          </button>
        )}
      </div>
    );
  }

  // The secret view and the shared one arrive one after the other: wait until both are about this machine.
  const mine = privateView?.machine === view.machine ? privateView : null;
  const nothing = !mine || (mine.clues.length === 0 && mine.fuses.length === 0 && mine.colours.length === 0 && !mine.lever);
  const face = view.face;
  const left = secondsLeft ?? 0;
  return (
    <div className="qf-phone">
      <p className="qf-phone-bar">
        <span>
          {t.machine(view.machine, view.machines)} · {t.kind[face.kind]}
        </span>
        <strong className={left <= 30 ? 'hurry' : ''}>{clock(left)}</strong>
      </p>
      {view.news?.kind === 'wrong' && (
        <p key={view.news.no} className="qf-phone-wrong" role="status">
          {t.wrong(WRONG_SECONDS)}
        </p>
      )}
      {nothing ? (
        <p className="hint">{t.empty}</p>
      ) : (
        <>
          <section className="qf-clues">
            <h2>{mine.clues.length > 0 ? t.myClues : t.noClues}</h2>
            {mine.clues.map((c) => (
              <div key={JSON.stringify(c)} className="qf-clue sticker">
                <span className="qf-clue-icons">
                  <FuseIcon fuse={c.a} plain={c.kind === 'means'} />
                  {'b' in c && <FuseIcon fuse={c.b} />}
                  {c.kind === 'means' && <span className={`qf-chip qf-${c.colour}`}>{MARK[c.colour]}</span>}
                </span>
                <p>{t.clue(c)}</p>
              </div>
            ))}
            {face.kind === 'lights' && face.noClue && <p className="hint">{t.talkNoClue}</p>}
          </section>
          {face.kind === 'generator' && mine.fuses.length > 0 && (
            <section className="qf-mine">
              <h2>{t.myFuses}</h2>
              {mine.fuses.map((fuse) => (
                <div key={fuse} className="qf-move">
                  <span className="qf-move-who">
                    <FuseIcon fuse={fuse} />
                    <span>{t.fuse[fuse]}</span>
                  </span>
                  <span className="qf-places">
                    {face.order.map((at, to) => (
                      <button
                        key={to}
                        className={at === fuse ? 'here' : ''}
                        aria-label={t.place(t.fuse[fuse], to + 1)}
                        aria-pressed={at === fuse}
                        disabled={!settled}
                        onClick={() => at !== fuse && say({ fuse, to, machine: view.machine })}
                      >
                        {to + 1}
                      </button>
                    ))}
                  </span>
                </div>
              ))}
            </section>
          )}
          {mine.colours.length > 0 && (
            <section className="qf-mine">
              <h2>{t.myColours}</h2>
              <div className="qf-colours">
                {mine.colours.map((colour) => (
                  <button key={colour} className={`sticker qf-${colour}`} disabled={!settled} onClick={() => say({ press: colour, machine: view.machine })}>
                    <span aria-hidden="true">{MARK[colour]}</span>
                    {t.colour[colour]}
                  </button>
                ))}
              </div>
              <p className="hint">{t.pressNote(WRONG_SECONDS)}</p>
            </section>
          )}
          {mine.lever && (
            <section className="qf-lever">
              <button className="button qf-start" disabled={!settled} onClick={() => say({ pull: view.machine })}>
                {t.start}
              </button>
              <p className="hint">{t.startNote}</p>
            </section>
          )}
          {mine.fuses.length === 0 && mine.colours.length === 0 && !mine.lever && <p className="hint">{t.noButtons}</p>}
        </>
      )}
    </div>
  );
}
