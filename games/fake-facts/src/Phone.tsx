// Fake Facts on the phone: type a fake answer, vote for the real one, see how you did.
import { useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { visibleLength } from '@hush/shared';
import { TONES, toneClass } from '@hush/theme';
import { Fact, HOW_TO_PLAY } from './Tv.tsx';
import { FAKE_MAX, placeOf, type FactsInput, type FactsPrivate, type FactsView, type FakeProblem } from './types.ts';
import './fakeFacts.css';

const ORDINAL = ['', '1st', '2nd', '3rd'];
const placeText = (place: number) => ORDINAL[place] ?? `${place}th`;

function problemText(problem: FakeProblem, arabic: boolean) {
  switch (problem) {
    case 'TRUTH':
      return "That's the real answer! Write a fake one.";
    case 'NOT_ALLOWED':
      return "Let's keep it friendly. Try another one.";
    case 'TOO_LONG':
      return `Too long: up to ${FAKE_MAX} characters.`;
    case 'WRONG_LANGUAGE':
      return arabic ? 'Write it in Arabic letters.' : 'Write it in English letters.';
  }
}

export function FakeFactsPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<FactsView | null, FactsPrivate | null>) {
  if (!view) return <div className="ff-phone" />;
  const say = (input: FactsInput) => send(input);

  const next = (label: string) =>
    isLeader ? (
      <button className="button ff-next" onClick={() => say({ next: true })}>
        {label}
      </button>
    ) : null;

  if (view.stage === 'intro') {
    return (
      <div className="ff-phone ff-phone-center">
        {view.title !== 'Fake Facts' && <span className="tag ff-game-tag">Fake Facts</span>}
        <p className="ff-phone-title" dir={view.dir}>
          {view.title}
        </p>
        <section className="ff-phone-how sticker">
          <h2>How to play</h2>
          <ul>
            {HOW_TO_PLAY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        {isLeader ? (
          <button className="button" onClick={() => send({ next: true })}>
            Let's play
          </button>
        ) : (
          <p className="hint">The first fact is coming…</p>
        )}
      </div>
    );
  }

  const mine = privateView?.number === view.number ? privateView : null;
  const header = (
    <header className="ff-phone-bar">
      <span className="eyebrow">
        Round {view.number} of {view.total}
        {view.double && ' · double points'}
      </span>
      {(view.stage === 'write' || view.stage === 'vote') && <span className="ff-phone-timer">{secondsLeft}</span>}
    </header>
  );

  if (view.stage === 'write') {
    if (mine?.fake) {
      return (
        <div className="ff-phone ff-phone-center">
          {header}
          <div className="ff-result sticker tone-lavender">
            <span className="ff-result-small">Your fake answer</span>
            <span className="ff-result-big" dir="auto">
              {mine.fake}
            </span>
            <span className="ff-result-small">Sent! Waiting for the others…</span>
          </div>
        </div>
      );
    }
    return (
      <div className="ff-phone">
        {header}
        <div className="ff-phone-fact">
          <Fact text={view.prompt} dir={view.dir} />
        </div>
        <WriteForm key={view.number} arabic={view.dir === 'rtl'} problem={mine?.problem} onSend={(fake) => say({ fake })} />
      </div>
    );
  }

  if (view.stage === 'vote') {
    if (mine?.vote !== undefined) {
      return (
        <div className="ff-phone ff-phone-center">
          {header}
          <div className={`ff-result sticker ${toneClass(TONES[mine.vote % TONES.length]!)}`}>
            <span className="ff-result-small">You voted for</span>
            <span className="ff-result-big" dir={view.dir}>
              {view.choices[mine.vote]}
            </span>
            <span className="ff-result-small">Waiting for the others…</span>
          </div>
        </div>
      );
    }
    const own = mine?.own ?? [];
    return (
      <div className="ff-phone">
        {header}
        <p className="ff-phone-ask">Which one is real?</p>
        <div className="ff-vote-list">
          {view.choices.map((text, i) => {
            const isOwn = own.includes(i);
            return (
              <button
                key={i}
                className={`ff-vote sticker ${toneClass(TONES[i % TONES.length]!)}`}
                disabled={isOwn}
                onClick={() => {
                  say({ vote: i });
                  navigator.vibrate?.(15);
                }}
              >
                <span className="ff-vote-text" dir={view.dir}>
                  {text}
                </span>
                {isOwn && <span className="ff-own">Your fake</span>}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (view.stage === 'reveal') {
    const result = mine?.result;
    return (
      <div className="ff-phone ff-phone-center">
        {header}
        {result && (
          <div className={`ff-result sticker ${result.foundTruth ? 'tone-teal' : 'tone-coral'}`}>
            <span className="ff-result-big">{result.foundTruth ? 'You found it!' : mine?.vote !== undefined ? 'Fooled!' : 'No vote'}</span>
            {result.fooled > 0 && (
              <span className="ff-result-small">
                Your fake fooled {result.fooled} {result.fooled === 1 ? 'player' : 'players'}
              </span>
            )}
            <span className="ff-result-small">+{result.gained} points this round</span>
          </div>
        )}
        {next(view.number >= view.total ? 'See final results' : 'Show scores') ?? (
          <p className="hint">Watch the TV!</p>
        )}
      </div>
    );
  }

  // Scoreboard
  const row = view.board.find((r) => r.id === me.id);
  return (
    <div className="ff-phone ff-phone-center">
      <p className="eyebrow">
        After round {view.number} of {view.total}
      </p>
      {row && (
        <div className="ff-result sticker tone-lavender">
          <span className="ff-result-big">You're {placeText(placeOf(view.board, row.score))}</span>
          <span className="ff-result-small">{row.score} points</span>
        </div>
      )}
      {next('Next round') ?? <p className="hint">Waiting for the leader to continue…</p>}
    </div>
  );
}

function WriteForm({ arabic, problem, onSend }: { arabic: boolean; problem?: FakeProblem; onSend(fake: string): void }) {
  const [text, setText] = useState('');
  const length = visibleLength(text.trim());
  const tooLong = length > FAKE_MAX;
  return (
    <form
      className="ff-write"
      onSubmit={(e) => {
        e.preventDefault();
        if (length > 0 && !tooLong) onSend(text);
      }}
    >
      <input
        className="input ff-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        dir={arabic ? 'rtl' : 'ltr'}
        lang={arabic ? 'ar' : 'en'}
        placeholder={arabic ? 'اكتب جواب مزيّف' : 'Type a fake answer'}
        aria-label="Your fake answer"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        maxLength={FAKE_MAX * 3}
      />
      <p className={`ff-count ${tooLong ? 'over' : ''}`}>
        {length} / {FAKE_MAX}
        {arabic ? ' · Arabic letters only' : ' · English letters only'}
      </p>
      {problem && (
        <p className="alert" role="alert">
          {problemText(problem, arabic)}
        </p>
      )}
      <button className="button" type="submit" disabled={length === 0 || tooLong}>
        Send
      </button>
    </form>
  );
}
