// Letter Grab on the phone: the picker taps a letter, then everyone types. A wrong answer makes this phone wait 3 seconds.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { visibleLength } from '@hush/shared';
import { useTexts } from '@hush/sdk/language';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { Hint } from './Hint.tsx';
import { face } from './letters.ts';
import { TEXT, sideName } from './texts.ts';
import { ANSWER_MAX, LOCK_SECONDS, type GrabInput, type GrabPrivate, type GrabView } from './types.ts';
import './letterGrab.css';

type Say = (input: GrabInput) => void;

/**
 * Stays on the screen for the whole game, also between questions: an iPhone only opens its keyboard after a touch,
 * but a keyboard that is open stays open as long as its box does (owner's game night, 2026-12-24).
 * `open`: a question is waiting for an answer.
 */
function AnswerBox(props: { open: boolean; turn: number; letter: string; priv: GrabPrivate | null; say: Say; input: RefObject<HTMLInputElement | null> }) {
  const { open, turn, letter, priv, say, input } = props;
  const t = useTexts(TEXT);
  const [text, setText] = useState('');
  const [locked, setLocked] = useState(false);
  const tries = priv?.tries ?? 0;
  const verdict = priv?.verdict ?? null;
  useEffect(() => setText(''), [turn]);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open, turn]);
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
  const bad = !open || locked || length === 0 || length > ANSWER_MAX;
  return (
    <>
      <form
        className={`lg-form ${open ? '' : 'waiting'}`}
        onSubmit={(e) => {
          e.preventDefault();
          input.current?.focus();
          if (!bad) say({ answer: text, turn });
        }}
      >
        <input
          ref={input}
          className="input lg-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          dir={text ? 'auto' : undefined}
          placeholder={open ? t.startsWith(letter) : t.keepOpen}
          aria-label={t.answerLabel}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          maxLength={ANSWER_MAX * 3}
        />
        <button className="button" type="submit" aria-disabled={bad} onMouseDown={(e) => e.preventDefault()}>
          {t.send}
        </button>
      </form>
      {open && verdict && (
        <p className={`lg-verdict ${verdict === 'LETTER' ? 'close' : ''}`} role="alert">
          {verdict === 'LETTER' ? t.otherLetter(letter) : locked ? t.wrong : t.tryAgain}
        </p>
      )}
    </>
  );
}

function PickBoard({ view, onPick }: { view: GrabView & { stage: 'play' }; onPick(at: number): void }) {
  const t = useTexts(TEXT);
  return (
    <div className="lg-pick">
      {view.cells.map((c, i) => (
        <button key={i} className={`lg-pick-cell ${view.teams.find((x) => x.id === c.state)?.tone ?? c.state} ${c.gold ? 'gold' : ''}`} disabled={c.state !== 'open'} aria-label={t.pickFor(face(c.letter))} onClick={() => onPick(i)}>
          {face(c.letter)}
        </button>
      ))}
    </div>
  );
}

export function LetterGrabPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<GrabView | null, GrabPrivate | null>) {
  const t = useTexts(TEXT);
  const ready = useTapGuard(view?.stage);
  const input = useRef<HTMLInputElement>(null);
  const myPick = view?.stage === 'play' && view.step === 'pick' && view.picker.id === me.id;
  // The keyboard would hide the letters.
  useEffect(() => {
    if (myPick) input.current?.blur();
  }, [myPick]);
  if (!view) return <div className="lg-phone" />;
  const say: Say = (input) => send(input);
  const myTeam = view.teams.find((team) => team.members.some((m) => m.id === me.id));
  const toneOf = (id: string | null) => view.teams.find((x) => x.id === id)?.tone ?? 'lavender';
  const middle = (children: ReactNode) => <div className="lg-phone lg-middle">{children}</div>;
  const mine = myTeam && !view.solo && (
    <div className={`lg-panel sticker tone-${myTeam.tone}`}>
      <span className="lg-small">{t.youAreIn}</span>
      <span className="lg-phone-big">{sideName(t, myTeam, false)}</span>
    </div>
  );

  if (view.stage === 'teams') {
    if (!isLeader) {
      return middle(
        <>
          <span className="tag">{t.name}</span>
          {mine}
          <p className="hint">{view.solo ? t.leaderStarts : t.choosing}</p>
        </>,
      );
    }
    if (view.solo) {
      return middle(
        <>
          <span className="tag">{t.name}</span>
          <h2 className="lg-head">{t.solo}</h2>
          <button className="button lg-button" disabled={!view.ready} onClick={() => say({ go: true })}>
            {t.start}
          </button>
          {!view.ready && <p className="hint lg-mid">{t.needSolo}</p>}
        </>,
      );
    }
    return (
      <div className="lg-phone">
        <h2 className="lg-head">{t.pickTeams}</h2>
        <p className="hint lg-mid">{t.tapHint}</p>
        <div className="lg-sort">
          {view.teams.map((team) => (
            <section key={team.id} className={`lg-sort-team sticker tone-${team.tone}`}>
              <strong>{sideName(t, team, false)}</strong>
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
        <div className={`lg-panel sticker tone-${toneOf(view.winner)}`}>
          <span className="lg-phone-big">
            {view.winner ? (
              <>
                {view.solo ? t.winsSolo : t.wins} <bdi>{sideName(t, view.teams.find((x) => x.id === view.winner), view.solo)}</bdi>
              </>
            ) : (
              t.tie
            )}
          </span>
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
      {myTeam && (
        <span className={`lg-chip tone-${myTeam.tone}`}>
          <bdi>{sideName(t, myTeam, view.solo)}</bdi> · {myTeam.score}
        </span>
      )}
      {view.step === 'result' ? <span /> : <span className={`lg-phone-timer ${(secondsLeft ?? 99) <= 5 ? 'hurry' : ''}`}>{secondsLeft}</span>}
    </header>
  );

  const o = view.outcome;
  let body: ReactNode;
  if (view.step === 'pick' || !cell) {
    body = myPick ? (
      <>
        <h2 className="lg-head">{t.yourPick}</h2>
        <PickBoard
          view={view}
          onPick={(letter) => {
            // Inside the tap, so the keyboard may open for the question that comes now.
            input.current?.focus();
            say({ letter, turn: view.turn });
          }}
        />
      </>
    ) : (
      <div className={`lg-panel sticker tone-${toneOf(view.team)}`}>
        <span className="lg-small">{t.picking}</span>
        <bdi className="lg-phone-big">{view.picker.name}</bdi>
      </div>
    );
  } else if (view.step === 'ask') {
    body = <p className="lg-phone-question">{view.question}</p>;
  } else {
    body = o && (
      <div className={`lg-panel sticker tone-${toneOf(o.team)}`}>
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
    );
  }
  return (
    <div className="lg-phone">
      {bar}
      <div className="lg-body">{body}</div>
      <AnswerBox
        open={view.step === 'ask'}
        turn={view.turn}
        letter={cell ? face(cell.letter) : ''}
        priv={privateView?.turn === view.turn ? privateView : null}
        say={say}
        input={input}
      />
      {/* Under the button: a hint that comes while you tap must not move it. */}
      {view.step === 'ask' && view.hint && <Hint hint={view.hint} label={t.hint} />}
    </div>
  );
}
