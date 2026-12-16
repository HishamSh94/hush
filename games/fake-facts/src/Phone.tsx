// Fake Facts on the phone: type a fake answer, vote for the real one, see how you did.
import { useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { visibleLength } from '@hush/shared';
import { TONES, toneClass } from '@hush/theme';
import { Fact, TEXT } from './Tv.tsx';
import { useTexts } from '@hush/sdk/language';
import { FAKE_MAX, placeOf, type FactsInput, type FactsPrivate, type FactsView, type FakeProblem } from './types.ts';
import './fakeFacts.css';

function problemText(t: (typeof TEXT)['en'], problem: FakeProblem, arabic: boolean) {
  switch (problem) {
    case 'TRUTH':
      return t.truth;
    case 'NOT_ALLOWED':
      return t.notAllowed;
    case 'TOO_LONG':
      return t.tooLong(FAKE_MAX);
    case 'WRONG_LANGUAGE':
      return arabic ? t.inArabic : t.inEnglish;
  }
}

export function FakeFactsPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<FactsView | null, FactsPrivate | null>) {
  const t = useTexts(TEXT);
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
        {view.title !== t.name && <span className="tag ff-game-tag">{t.name}</span>}
        <p className="ff-phone-title" dir={view.dir}>
          {view.title}
        </p>
        <section className="ff-phone-how sticker">
          <h2>{t.how}</h2>
          <ul>
            {t.howToPlay.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        {isLeader ? (
          <button className="button" onClick={() => send({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="hint">{t.coming}</p>
        )}
      </div>
    );
  }

  const mine = privateView?.number === view.number ? privateView : null;
  const header = (
    <header className="ff-phone-bar">
      <span className="eyebrow">
        {t.round(view.number, view.total)}
        {view.double && t.doublePoints}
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
            <span className="ff-result-small">{t.yourFake}</span>
            <span className="ff-result-big" dir="auto">
              {mine.fake}
            </span>
            <span className="ff-result-small">{t.sent}</span>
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
            <span className="ff-result-small">{t.votedFor}</span>
            <span className="ff-result-big" dir={view.dir}>
              {view.choices[mine.vote]}
            </span>
            <span className="ff-result-small">{t.waiting}</span>
          </div>
        </div>
      );
    }
    const own = mine?.own ?? [];
    return (
      <div className="ff-phone">
        {header}
        <p className="ff-phone-ask">{t.whichReal}</p>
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
                {isOwn && <span className="ff-own">{t.ownFake}</span>}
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
            <span className="ff-result-big">{result.foundTruth ? t.youFound : mine?.vote !== undefined ? t.fooled : t.noVote}</span>
            {result.fooled > 0 && (
              <span className="ff-result-small">
                {t.fooledN(result.fooled)}
              </span>
            )}
            <span className="ff-result-small">{t.gained(result.gained)}</span>
          </div>
        )}
        {next(view.number >= view.total ? t.final : t.showScores) ?? (
          <p className="hint">{t.watch}</p>
        )}
      </div>
    );
  }

  // Scoreboard
  const row = view.board.find((r) => r.id === me.id);
  return (
    <div className="ff-phone ff-phone-center">
      <p className="eyebrow">
        {t.after(view.number, view.total)}
      </p>
      {row && (
        <div className="ff-result sticker tone-lavender">
          <span className="ff-result-big">{t.place(placeOf(view.board, row.score))}</span>
          <span className="ff-result-small">{t.points(row.score)}</span>
        </div>
      )}
      {next(t.nextRound) ?? <p className="hint">{t.waitLeader}</p>}
    </div>
  );
}

function WriteForm({ arabic, problem, onSend }: { arabic: boolean; problem?: FakeProblem; onSend(fake: string): void }) {
  const t = useTexts(TEXT);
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
        aria-label={t.yourFakeLabel}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        maxLength={FAKE_MAX * 3}
      />
      <p className={`ff-count ${tooLong ? 'over' : ''}`}>
        {length} / {FAKE_MAX}
        {arabic ? t.arabicOnly : t.englishOnly}
      </p>
      {problem && (
        <p className="alert" role="alert">
          {problemText(t, problem, arabic)}
        </p>
      )}
      <button className="button" type="submit" disabled={length === 0 || tooLong}>
        {t.send}
      </button>
    </form>
  );
}
