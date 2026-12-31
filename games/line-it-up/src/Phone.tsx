// Line It Up on the phone. The captain types the answer (and taps an idea to use it) or suggests one, teammates send
// ideas, the other team thinks ahead. The party leader can always reveal all the answers (after "are you sure?").
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { visibleLength } from '@hush/shared';
import { useTexts } from '@hush/sdk/language';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { TEXT, teamLabel } from './texts.ts';
import { ANSWER_MAX, TEAM_NAME_MAX, pointsFor, type Idea, type LineInput, type LinePrivate, type LineView } from './types.ts';
import './lineItUp.css';

type Say = (input: LineInput) => void;

function TextForm(props: { value: string; onChange(text: string): void; onSend(text: string): void; label: string; placeholder: string; button: string; max: number; focus?: boolean; second?: { label: string; onSend(text: string): void } }) {
  const length = visibleLength(props.value.trim());
  const bad = length === 0 || length > props.max;
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      className={`li-form ${props.second ? 'two' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.focus(); // the keyboard stays open (iPhone)
        if (!bad) props.onSend(props.value);
      }}
    >
      <input
        ref={input}
        className="input li-input"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        dir="auto"
        placeholder={props.placeholder}
        aria-label={props.label}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        maxLength={props.max * 3}
        autoFocus={props.focus}
      />
      <button className="button" type="submit" aria-disabled={bad} onMouseDown={(e) => e.preventDefault()}>
        {props.button}
      </button>
      {props.second && (
        <button
          className="button secondary"
          type="button"
          aria-disabled={bad}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            input.current?.focus();
            if (!bad) props.second!.onSend(props.value);
          }}
        >
          {props.second.label}
        </button>
      )}
    </form>
  );
}

/** The captain's box. What is in it goes to the server while typing, for when the time runs out. */
function AnswerBox({ turn, ideas, problem, say }: { turn: number; ideas: Idea[]; problem: LinePrivate['problem']; say: Say }) {
  const t = useTexts(TEXT);
  const [text, setText] = useState('');
  const latest = useRef(say);
  latest.current = say;
  useEffect(() => {
    // Not for every letter: a short pause after the last one.
    const timer = setTimeout(() => latest.current({ draft: text, turn }), 150);
    return () => clearTimeout(timer);
  }, [text, turn]);
  return (
    <>
      <h2 className="li-head">{t.yourTurn}</h2>
      <TextForm
        value={text}
        onChange={setText}
        onSend={(answer) => {
          say({ answer, turn });
          setText('');
        }}
        label={t.answerLabel}
        placeholder={t.answerPlaceholder}
        button={t.sendAnswer}
        second={{
          label: t.suggest,
          onSend: (idea) => {
            say({ idea, turn });
            setText('');
          },
        }}
        max={ANSWER_MAX}
        focus
      />
      {problem && !text && (
        <p className="alert" role="alert">
          {t.problem[problem]}
        </p>
      )}
      <section className="li-ideas">
        <span className="li-small">{ideas.length ? t.ideas : t.noIdeas}</span>
        {ideas.map((idea) => (
          <button key={idea.id} className="li-idea" onClick={() => setText(idea.text)}>
            <bdi className="li-idea-text">{idea.text}</bdi>
            <bdi className="li-idea-from">{idea.from}</bdi>
          </button>
        ))}
      </section>
    </>
  );
}

/** The team's ideas, for the teammates (only the captain can tap them). */
function IdeaList({ ideas }: { ideas: Idea[] }) {
  const t = useTexts(TEXT);
  return ideas.length === 0 ? null : (
    <section className="li-ideas">
      <span className="li-small">{t.ideas}</span>
      {ideas.map((idea) => (
        <p key={idea.id} className="li-idea">
          <bdi className="li-idea-text">{idea.text}</bdi>
          <bdi className="li-idea-from">{idea.from}</bdi>
        </p>
      ))}
    </section>
  );
}

function IdeaBox({ turn, ideas, say }: { turn: number; ideas: Idea[]; say: Say }) {
  const t = useTexts(TEXT);
  const [text, setText] = useState('');
  return (
    <>
      <h2 className="li-head">{t.helpCaptain}</h2>
      <TextForm
        value={text}
        onChange={setText}
        onSend={(idea) => {
          say({ idea, turn });
          setText('');
        }}
        label={t.helpCaptain}
        placeholder={t.ideaPlaceholder}
        button={t.send}
        max={ANSWER_MAX}
      />
      <IdeaList ideas={ideas} />
    </>
  );
}

function RevealButton({ say }: { say: Say }) {
  const t = useTexts(TEXT);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button className="button secondary li-reveal" onClick={() => setAsking(true)}>
        {t.reveal}
      </button>
      {asking && (
        <div className="li-shade" onClick={() => setAsking(false)}>
          <div className="li-sure sticker" role="alertdialog" aria-modal="true" aria-label={t.revealAsk} onClick={(e) => e.stopPropagation()}>
            <h2 className="li-head">{t.revealAsk}</h2>
            <p className="hint">{t.revealInfo}</p>
            <button className="button danger" onClick={() => (setAsking(false), say({ reveal: true }))}>
              {t.revealYes}
            </button>
            <button className="button secondary" autoFocus onClick={() => setAsking(false)}>
              {t.revealNo}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function NameBox({ problem, say }: { problem: LinePrivate['nameProblem']; say: Say }) {
  const t = useTexts(TEXT);
  const [text, setText] = useState('');
  return (
    <>
      <h2 className="li-head">{t.nameLabel}</h2>
      <TextForm value={text} onChange={setText} onSend={(name) => say({ name })} label={t.nameLabel} placeholder={t.namePlaceholder} button={t.save} max={TEAM_NAME_MAX} />
      {problem && (
        <p className="alert" role="alert">
          {t.nameProblem[problem]}
        </p>
      )}
    </>
  );
}

export function LineItUpPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<LineView | null, LinePrivate | null>) {
  const t = useTexts(TEXT);
  const ready = useTapGuard(view?.stage === 'round' ? `${view.round}-${view.step === 'board'}` : view?.stage);
  if (!view) return <div className="li-phone" />;
  const say: Say = (input) => send(input);
  const myTeam = view.teams.find((team) => team.members.some((m) => m.id === me.id));
  const amCaptain = myTeam?.captain === me.id;
  const mine = myTeam && (
    <div className={`li-panel sticker tone-${myTeam.id}`}>
      <span className="li-small">{t.youAreIn}</span>
      <bdi className="li-big">{teamLabel(t, myTeam)}</bdi>
      {amCaptain && <span className="li-small">{t.youCaptain}</span>}
    </div>
  );
  const next = (label: string) =>
    isLeader && (
      <button className="button li-button" disabled={!ready} onClick={() => say({ next: true })}>
        {label}
      </button>
    );
  const middle = (children: ReactNode) => <div className="li-phone li-middle">{children}</div>;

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
      <div className="li-phone">
        <h2 className="li-head">{t.pickTeams}</h2>
        <p className="hint li-mid">{t.tapHint}</p>
        <div className="li-sort">
          {view.teams.map((team) => (
            <section key={team.id} className={`li-sort-team sticker tone-${team.id}`}>
              <strong>{t.team[team.id]}</strong>
              {team.members.map((m) => (
                <div key={m.id} className="li-sort-row">
                  <button className="li-sort-player" onClick={() => say({ move: m.id })}>
                    <bdi>{m.name}</bdi>
                  </button>
                  <button
                    className={`li-star ${team.captain === m.id ? 'on' : ''}`}
                    aria-label={t.makeCaptain(m.name)}
                    aria-pressed={team.captain === m.id}
                    onClick={() => say({ captain: m.id })}
                  >
                    ★
                  </button>
                </div>
              ))}
            </section>
          ))}
        </div>
        <button className="button secondary" onClick={() => say({ mix: true })}>
          {t.mix}
        </button>
        <button className="button li-button" disabled={!view.ready} onClick={() => say({ go: true })}>
          {t.start}
        </button>
        {!view.ready && <p className="hint li-mid">{t.need}</p>}
      </div>
    );
  }

  if (view.stage === 'names') {
    return middle(
      <>
        {mine}
        {amCaptain ? <NameBox problem={privateView?.nameProblem ?? null} say={say} /> : <p className="hint">{myTeam?.name ? t.lookTv : t.captainNames}</p>}
        {next(t.letsPlay)}
      </>,
    );
  }

  if (view.stage === 'coin') return middle(<p className="li-big">{t.coin}</p>);

  if (view.stage === 'final') {
    const winner = view.teams.find((x) => x.id === view.winner);
    return middle(
      <>
        <div className={`li-panel sticker tone-${winner?.id ?? 'lavender'}`}>
          <span className="li-big">{winner ? <>{t.wins} <bdi>{teamLabel(t, winner)}</bdi></> : t.tie}</span>
        </div>
        {next(t.finish)}
      </>,
    );
  }

  const playing = view.teams.find((x) => x.id === view.team)!;
  const myTurn = myTeam?.id === view.team;
  const timed = view.step === 'turn' || view.step === 'extra';
  const priv = privateView?.turn === view.turn ? privateView : null;
  const header = (
    <>
      <header className="li-phone-bar">
        <span className="eyebrow">{t.roundOf(view.round, view.rounds)}</span>
        {timed && <span className={`li-phone-timer ${view.step === 'extra' ? 'hurry' : ''}`}>{secondsLeft}</span>}
      </header>
      <p className="li-question">{view.question}</p>
    </>
  );

  if (timed) {
    return (
      <div className="li-phone">
        {header}
        {view.step === 'extra' && myTurn && <p className="li-extra">{t.extra}</p>}
        {myTurn && amCaptain ? (
          <AnswerBox key={view.turn} turn={view.turn} ideas={priv?.ideas ?? []} problem={priv?.problem ?? null} say={say} />
        ) : myTurn ? (
          <IdeaBox key={view.turn} turn={view.turn} ideas={priv?.ideas ?? []} say={say} />
        ) : (
          <div className={`li-panel sticker tone-${view.team}`}>
            <span className="li-small">{t.turnOf}</span>
            <bdi className="li-big">{teamLabel(t, playing)}</bdi>
            <span className="li-small">{t.thinkAhead}</span>
          </div>
        )}
        {isLeader && <RevealButton say={say} />}
      </div>
    );
  }

  const o = view.step === 'result' ? view.outcome : null;
  return (
    <div className="li-phone">
      {header}
      <div className={`li-panel sticker ${o ? `tone-${o.team}` : 'tone-lavender'}`}>
        {o && o.kind !== 'none' && <bdi className="li-big">{o.text}</bdi>}
        <span className={o && o.kind !== 'none' ? 'li-small' : 'li-big'}>
          {!o
            ? view.step === 'question'
              ? t.getReady
              : t.lookTv
            : o.kind === 'right'
              ? t.right(pointsFor(o.place))
              : o.kind === 'near'
                ? t.near(o.place)
                : t[o.kind]}
        </span>
      </div>
      {view.step === 'board' ? next(view.round < view.rounds ? t.nextRound : t.toWinner) : isLeader && <RevealButton say={say} />}
    </div>
  );
}
