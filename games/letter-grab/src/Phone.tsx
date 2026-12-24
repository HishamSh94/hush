// Letter Grab on the phone: the picker taps a letter, then everyone types. A wrong answer makes this phone wait 3 seconds.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { visibleLength } from '@hush/shared';
import { useTexts } from '@hush/sdk/language';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { Hint } from './Hint.tsx';
import { face } from './letters.ts';
import { TEXT } from './texts.ts';
import { ANSWER_MAX, LOCK_SECONDS, type Cell, type GrabInput, type GrabPrivate, type GrabView } from './types.ts';
import './letterGrab.css';

type Say = (input: GrabInput) => void;

function AnswerBox({ turn, letter, priv, say }: { turn: number; letter: string; priv: GrabPrivate | null; say: Say }) {
  const t = useTexts(TEXT);
  const [text, setText] = useState('');
  const [locked, setLocked] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const tries = priv?.tries ?? 0;
  const verdict = priv?.verdict ?? null;
  useEffect(() => {
    if (!tries) return;
    // The next letter typed replaces the wrong answer.
    input.current?.select();
    if (verdict !== 'WRONG') return;
    setLocked(true);
    // A little longer than the server's wait, so the next answer always counts.
    const timer = setTimeout(() => setLocked(false), LOCK_SECONDS * 1000 + 150);
    return () => {
      clearTimeout(timer);
      setLocked(false);
    };
  }, [tries, verdict]);
  const length = visibleLength(text.trim());
  const bad = locked || length === 0 || length > ANSWER_MAX;
  return (
    <>
      <form
        className="lg-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!bad) say({ answer: text, turn });
        }}
      >
        <input
          ref={input}
          className="input lg-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          dir={text ? 'auto' : undefined}
          placeholder={t.startsWith(letter)}
          aria-label={t.answerLabel}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          maxLength={ANSWER_MAX * 3}
          autoFocus
        />
        <button className="button" type="submit" disabled={bad}>
          {t.send}
        </button>
      </form>
      {verdict && (
        <p className={`lg-verdict ${verdict === 'LETTER' ? 'close' : ''}`} role="alert">
          {verdict === 'LETTER' ? t.otherLetter(letter) : locked ? t.wrong : t.tryAgain}
        </p>
      )}
    </>
  );
}

function PickBoard({ cells, turn, say }: { cells: Cell[]; turn: number; say: Say }) {
  const t = useTexts(TEXT);
  return (
    <div className="lg-pick">
      {cells.map((c, i) => (
        <button key={i} className={`lg-pick-cell ${c.state} ${c.gold ? 'gold' : ''}`} disabled={c.state !== 'open'} aria-label={t.pickFor(face(c.letter))} onClick={() => say({ letter: i, turn })}>
          {face(c.letter)}
        </button>
      ))}
    </div>
  );
}

export function LetterGrabPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<GrabView | null, GrabPrivate | null>) {
  const t = useTexts(TEXT);
  const ready = useTapGuard(view?.stage);
  if (!view) return <div className="lg-phone" />;
  const say: Say = (input) => send(input);
  const myTeam = view.teams.find((team) => team.members.some((m) => m.id === me.id))?.id;
  const middle = (children: ReactNode) => <div className="lg-phone lg-middle">{children}</div>;
  const mine = myTeam && (
    <div className={`lg-panel sticker tone-${myTeam}`}>
      <span className="lg-small">{t.youAreIn}</span>
      <span className="lg-phone-big">{t.team[myTeam]}</span>
    </div>
  );

  if (view.stage === 'teams') {
    if (!isLeader) {
      return middle(
        <>
          <span className="tag">{t.name}</span>
          {mine}
          <p className="hint">{t.choosing}</p>
        </>,
      );
    }
    return (
      <div className="lg-phone">
        <h2 className="lg-head">{t.pickTeams}</h2>
        <p className="hint lg-mid">{t.tapHint}</p>
        <div className="lg-sort">
          {view.teams.map((team) => (
            <section key={team.id} className={`lg-sort-team sticker tone-${team.id}`}>
              <strong>{t.team[team.id]}</strong>
              {team.members.map((m) => (
                <button key={m.id} className="lg-sort-player" onClick={() => say({ move: m.id })}>
                  <bdi>{m.name}</bdi>
                </button>
              ))}
            </section>
          ))}
        </div>
        <button className="button secondary" onClick={() => say({ mix: true })}>
          {t.mix}
        </button>
        <button className="button lg-button" disabled={!view.ready} onClick={() => say({ go: true })}>
          {t.start}
        </button>
        {!view.ready && <p className="hint lg-mid">{t.need}</p>}
      </div>
    );
  }

  if (view.stage === 'coin') return middle(<>{mine}<p className="hint">{t.lookTv}</p></>);

  if (view.stage === 'final') {
    return middle(
      <>
        <div className={`lg-panel sticker tone-${view.winner ?? 'lavender'}`}>
          <span className="lg-phone-big">{view.winner ? `${t.wins} ${t.team[view.winner]}` : t.tie}</span>
        </div>
        {isLeader && (
          <button className="button lg-button" disabled={!ready} onClick={() => say({ next: true })}>
            {t.finish}
          </button>
        )}
      </>,
    );
  }

  const cell = view.at === null ? null : view.cells[view.at]!;
  const bar = (
    <header className="lg-phone-bar">
      {cell ? <span className={`lg-phone-letter ${cell.gold ? 'gold' : ''}`}>{face(cell.letter)}</span> : <span />}
      {myTeam && <span className={`lg-chip tone-${myTeam}`}>{t.team[myTeam]}</span>}
      {view.step === 'result' ? <span /> : <span className={`lg-phone-timer ${(secondsLeft ?? 99) <= 5 ? 'hurry' : ''}`}>{secondsLeft}</span>}
    </header>
  );

  if (view.step === 'pick' || !cell) {
    const myPick = view.picker.id === me.id;
    return (
      <div className="lg-phone">
        {bar}
        {myPick ? (
          <>
            <h2 className="lg-head">{t.yourPick}</h2>
            <PickBoard cells={view.cells} turn={view.turn} say={say} />
          </>
        ) : (
          <div className={`lg-panel sticker tone-${view.team}`}>
            <span className="lg-small">{t.picking}</span>
            <bdi className="lg-phone-big">{view.picker.name}</bdi>
          </div>
        )}
      </div>
    );
  }

  if (view.step === 'ask') {
    return (
      <div className="lg-phone">
        {bar}
        <p className="lg-phone-question">{view.question}</p>
        {view.hint && <Hint hint={view.hint} label={t.hint} />}
        <AnswerBox key={view.turn} turn={view.turn} letter={face(cell.letter)} priv={privateView?.turn === view.turn ? privateView : null} say={say} />
      </div>
    );
  }

  const o = view.outcome;
  return (
    <div className="lg-phone">
      {bar}
      {o && (
        <div className={`lg-panel sticker tone-${o.team ?? 'lavender'}`}>
          <span className="lg-small">{t.answerWas}</span>
          <bdi className="lg-phone-big">{o.answer}</bdi>
          <span className="lg-small">
            {o.team ? (
              <>
                <bdi>{o.by}</bdi> {t.grabbedBy} {t.grabbed(o.points)}
              </>
            ) : (
              t.nobody
            )}
          </span>
        </div>
      )}
    </div>
  );
}
