// Getting Warmer on the phone: one box to type in, the number of your last word, and all your team's words.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { visibleLength } from '@hush/shared';
import { useTexts } from '@hush/sdk/language';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { TEXT, clock, num, teamLabel } from './texts.ts';
import { TEAM_NAME_MAX, WORD_MAX, heatOf, levelOf, type HeatLevel, type WarmInput, type WarmPrivate, type WarmView } from './types.ts';
import './gettingWarmer.css';

type Say = (input: WarmInput) => void;

const TONE: Record<HeatLevel, string> = { freezing: 'lavender', cold: 'lavender', warm: 'yellow', hot: 'yellow', boiling: 'coral' };

/** Seconds until this phone may answer again. A new answer (`no`) starts the wait. */
function useWait(no: number | undefined, waitMs: number): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (waitMs <= 0) return setLeft(0);
    const until = Date.now() + waitMs;
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
    // Teammates' words send the private view again: only this player's own answer restarts the wait.
  }, [no]); // eslint-disable-line react-hooks/exhaustive-deps
  return left;
}

function TextForm(props: { onSend(text: string): void; label: string; placeholder: string; button: string; wait?: number; max: number; focus?: boolean }) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const wait = props.wait ?? 0;
  const bad = wait > 0 || !text.trim() || visibleLength(text.trim()) > props.max;
  return (
    <form
      className="gw-form"
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.focus(); // the keyboard stays open (iPhone)
        if (bad) return;
        props.onSend(text);
        setText('');
      }}
    >
      <input
        ref={input}
        className="input gw-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        dir="auto"
        placeholder={props.placeholder}
        aria-label={props.label}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="send"
        maxLength={props.max * 3}
        autoFocus={props.focus}
      />
      <button className="button gw-send" type="submit" aria-disabled={bad} onMouseDown={(e) => e.preventDefault()}>
        {wait > 0 ? wait : props.button}
      </button>
    </form>
  );
}

function EndButton({ say }: { say: Say }) {
  const t = useTexts(TEXT);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button className="button secondary gw-end" onClick={() => setAsking(true)}>
        {t.endRound}
      </button>
      {asking && (
        <div className="gw-shade" onClick={() => setAsking(false)}>
          <div className="gw-sure sticker" role="alertdialog" aria-modal="true" aria-label={t.endAsk} onClick={(e) => e.stopPropagation()}>
            <h2 className="gw-head">{t.endAsk}</h2>
            <p className="hint">{t.endInfo}</p>
            <button className="button danger" onClick={() => (setAsking(false), say({ endRound: true }))}>
              {t.endYes}
            </button>
            <button className="button secondary" autoFocus onClick={() => setAsking(false)}>
              {t.endNo}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function GettingWarmerPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<WarmView | null, WarmPrivate | null>) {
  const t = useTexts(TEXT);
  const ready = useTapGuard(view ? `${view.stage}-${'round' in view ? view.round : 0}` : undefined);
  const answer = privateView?.answer ?? null;
  const wait = useWait(answer?.no, privateView?.waitMs ?? 0);
  if (!view) return <div className="gw-phone" />;
  const say: Say = (input) => send(input);
  const myTeam = view.teams.find((team) => team.members.some((m) => m.id === me.id));
  const amCaptain = myTeam?.captain === me.id;
  const mine = myTeam && (
    <div className={`gw-card sticker tone-${myTeam.id}`}>
      <span className="gw-small">{t.youAreIn}</span>
      <bdi className="gw-big">{teamLabel(t, myTeam)}</bdi>
      {amCaptain && <span className="gw-small">{t.youCaptain}</span>}
    </div>
  );
  const next = (label: string) =>
    isLeader && (
      <button className="button gw-button" disabled={!ready} onClick={() => say({ next: true })}>
        {label}
      </button>
    );
  const middle = (children: ReactNode) => <div className="gw-phone gw-mid-page">{children}</div>;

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
      <div className="gw-phone">
        <h2 className="gw-head">{t.pickTeams}</h2>
        <p className="hint gw-mid">{t.tapHint}</p>
        <div className="gw-sort">
          {view.teams.map((team) => (
            <section key={team.id} className={`gw-sort-team sticker tone-${team.id}`}>
              <strong>{t.team[team.id]}</strong>
              {team.members.map((m) => (
                <div key={m.id} className="gw-sort-row">
                  <button className="gw-sort-player" onClick={() => say({ move: m.id })}>
                    <bdi>{m.name}</bdi>
                  </button>
                  <button
                    className={`gw-star ${team.captain === m.id ? 'on' : ''}`}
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
        <button className="button gw-button" disabled={!view.ready} onClick={() => say({ go: true })}>
          {t.start}
        </button>
        {!view.ready && <p className="hint gw-mid">{t.need}</p>}
      </div>
    );
  }

  if (view.stage === 'names') {
    const problem = privateView?.nameProblem;
    return middle(
      <>
        {mine}
        {amCaptain ? (
          <>
            <h2 className="gw-head">{t.nameLabel}</h2>
            <TextForm onSend={(name) => say({ name })} label={t.nameLabel} placeholder={t.namePlaceholder} button={t.save} max={TEAM_NAME_MAX} />
            {problem && (
              <p className="alert" role="alert">
                {t.nameProblem[problem]}
              </p>
            )}
          </>
        ) : (
          <p className="hint">{myTeam?.name ? t.lookTv : t.captainNames}</p>
        )}
        {next(t.letsPlay)}
      </>,
    );
  }

  if (view.stage === 'result') {
    const r = view.results.find((x) => x.team === myTeam?.id);
    return middle(
      <>
        {r && (
          <div className={`gw-card sticker tone-${r.team}`}>
            <span className="gw-small">{t.theWord}</span>
            <bdi className="gw-big">{r.word}</bdi>
            <span className="gw-small">{r.found ? t.guesses(r.guesses) : r.guesses ? t.notFound(r.guesses) : t.noGuess}</span>
            <strong className="gw-big">{t.points(r.points)}</strong>
          </div>
        )}
        {next(view.round < view.rounds ? t.nextRound : t.toWinner)}
      </>,
    );
  }

  if (view.stage === 'final') {
    const winner = view.teams.find((x) => x.id === view.winner);
    return middle(
      <>
        <div className={`gw-card sticker tone-${winner?.id ?? 'lavender'}`}>
          <span className="gw-big">
            {winner ? (
              <>
                {t.wins} <bdi>{teamLabel(t, winner)}</bdi>
              </>
            ) : (
              t.tie
            )}
          </span>
        </div>
        {next(t.finish)}
      </>,
    );
  }

  if (view.step === 'ready') return middle(<>{mine}<p className="gw-big">{t.getReady}</p></>);

  const side = view.sides.find((s) => s.team === myTeam?.id);
  const list = privateView?.round === view.round ? privateView.list : [];
  const mineNow = privateView?.round === view.round ? answer : null;
  const heat = mineNow?.place ? heatOf(mineNow.place, view.known) : 0;
  const level = levelOf(heat);
  return (
    <div className="gw-phone">
      <header className="gw-bar">
        <span className="eyebrow">{t.roundOf(view.round, view.rounds)}</span>
        <strong>{t.guesses(side?.count ?? 0)}</strong>
        {view.step === 'play' && <span className={`gw-timer ${(secondsLeft ?? 99) <= 10 || view.lastChance ? 'hurry' : ''}`} dir="ltr">{secondsLeft !== null && clock(secondsLeft)}</span>}
      </header>
      {side?.found ? (
        <div className="gw-card sticker tone-yellow">
          <span className="gw-small">{t.foundIt}</span>
          <bdi className="gw-big">{side.best[0]!.word}</bdi>
          <span className="gw-small">{t.inGuesses(side.count)}</span>
          {view.step === 'play' && <span className="gw-small">{t.otherStill}</span>}
        </div>
      ) : (
        <>
          {view.lastChance && <p className="gw-hurry">{t.lastChance}</p>}
          {/* Neighbours need different keys: round 1 and answer 1 must not look the same to React. */}
          <TextForm key={`box-${view.round}`} onSend={(guess) => say({ guess, round: view.round })} label={t.wordLabel} placeholder={t.wordPlaceholder} button={t.send} wait={wait} max={WORD_MAX} focus />
          <div
            key={`answer-${mineNow?.no ?? 0}`}
            className={`gw-answer-card sticker ${mineNow ? (mineNow.problem ? 'bad' : `tone-${TONE[level]} good`) : ''}`}
            role="status"
          >
            {!mineNow ? (
              <span className="gw-small">{t.firstWord}</span>
            ) : (
              <>
                {mineNow.word && <bdi className="gw-mine">{mineNow.word}</bdi>}
                {mineNow.place !== null && <strong className="gw-number">{num(mineNow.place)}</strong>}
                <span className="gw-small">{mineNow.problem ? t.problem[mineNow.problem] : t.level[level]}</span>
              </>
            )}
          </div>
          {amCaptain && (
            <button className="button secondary gw-hint" disabled={side?.hintUsed || view.step !== 'play'} onClick={() => say({ hint: true, round: view.round })}>
              {side?.hintUsed ? t.hintGone : t.hint}
            </button>
          )}
        </>
      )}
      {list.length > 0 && (
        <section className="gw-words">
          <span className="gw-small">{t.teamWords}</span>
          <ol>
            {list.map((g) => {
              const h = heatOf(g.place, view.known);
              return (
                <li key={g.no}>
                  <i className={`tone-${TONE[levelOf(h)]}`} style={{ inlineSize: `${h * 100}%` }} />
                  <bdi>{g.word}</bdi>
                  <span>{num(g.place)}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {isLeader && view.step === 'play' && <EndButton say={say} />}
    </div>
  );
}
