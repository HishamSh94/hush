// Who is the Imposter? on the phone: your secret word (hold to see it, so nobody peeks), your hint when
// it's your turn, your vote, and the caught Imposter's last guess.
import { useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { texts, useTexts } from '@hush/sdk/language';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { visibleLength } from '@hush/shared';
import { HINT_MAX, type HintProblem, type ImposterInput, type ImposterPrivate, type ImposterView } from './types.ts';
import './imposter.css';

const TEXT = texts(
  {
    letsPlay: "Let's play",
    watchTv: 'Read the rules on the TV. The party leader starts when everyone is ready',
    hold: 'Hold to see your word',
    holdImposter: 'Hold to see your role',
    yourWord: 'Your word',
    youAre: 'You are the Imposter!',
    blendIn: "You don't know the word. Listen to the hints and blend in.",
    category: 'Category',
    yourTurn: 'Your turn: type a hint',
    hintPlaceholder: 'One word or two',
    send: 'Send',
    waitHint: (name: string) => `${name} is giving a hint…`,
    problem: {
      TOO_LONG: `Too long: ${HINT_MAX} letters at most.`,
      NOT_ALLOWED: 'That word is not allowed. Try another.',
      SAYS_WORD: "That gives the word away! Don't say it.",
      EMPTY: 'Type a hint first.',
    } as Record<HintProblem, string>,
    voteTitle: 'Who is the Imposter?',
    voteChange: 'You can change your vote until everyone has voted.',
    guessTitle: "You've been caught! Last chance: which is the secret word?",
    guessWait: (name: string) => `${name} is trying to guess the word…`,
    next: 'Next round',
    final: 'Final scores',
    waitLeader: 'Watch the TV…',
  },
  {
    letsPlay: 'هيا نلعب',
    watchTv: 'اقرأ القواعد على التلفاز. يبدأ قائد الحفلة عندما يجهز الجميع',
    hold: 'اضغط مطوّلًا لترى كلمتك',
    holdImposter: 'اضغط مطوّلًا لترى دورك',
    yourWord: 'كلمتك',
    youAre: 'أنت الدخيل!',
    blendIn: 'لا تعرف الكلمة. استمع للتلميحات واندمج معهم.',
    category: 'الفئة',
    yourTurn: 'دورك: اكتب تلميحًا',
    hintPlaceholder: 'كلمة أو كلمتان',
    send: 'أرسل',
    waitHint: (name) => `${name} يكتب تلميحًا…`,
    problem: {
      TOO_LONG: `طويل جدًا: ${HINT_MAX} حرفًا على الأكثر.`,
      NOT_ALLOWED: 'هذه الكلمة غير مسموحة. جرّب غيرها.',
      SAYS_WORD: 'هذا يكشف الكلمة! لا تقلها.',
      EMPTY: 'اكتب تلميحًا أولًا.',
    },
    voteTitle: 'من هو الدخيل؟',
    voteChange: 'يمكنك تغيير صوتك حتى يصوّت الجميع.',
    guessTitle: 'انكشفت! فرصة أخيرة: ما هي الكلمة السرية؟',
    guessWait: (name) => `${name} يحاول تخمين الكلمة…`,
    next: 'الجولة التالية',
    final: 'النتائج النهائية',
    waitLeader: 'تابع التلفاز…',
  },
);

export function ImposterPhone({ view, privateView: me, isLeader, send }: PhoneScreenProps<ImposterView | null, ImposterPrivate | null>) {
  const t = useTexts(TEXT);
  const send_ = (input: ImposterInput) => send(input);
  const revealRound = view?.stage === 'reveal' ? view.round : null;
  const nextReady = useTapGuard(revealRound);
  if (!view) return null;

  if (view.stage === 'intro') {
    return (
      <div className="im-phone">
        {isLeader ? (
          <button className="button" onClick={() => send_({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="hint">{t.watchTv}</p>
        )}
      </div>
    );
  }

  if (view.stage === 'reveal') {
    return (
      <div className="im-phone">
        {isLeader ? (
          <button className="button" disabled={!nextReady} onClick={() => send_({ next: true })}>
            {view.last ? t.final : t.next}
          </button>
        ) : (
          <p className="hint">{t.waitLeader}</p>
        )}
      </div>
    );
  }

  if (!me || me.stage !== 'play') return <p className="hint">{t.waitLeader}</p>;

  const card = <SecretCard me={me} />;

  if (view.stage === 'guess') {
    if (me.guess) {
      return (
        <div className="im-phone">
          <p className="im-phone-title">{t.guessTitle}</p>
          <div className="im-choices">
            {me.guess.map((word) => (
              <button key={word} className="im-choice sticker" dir={me.dir} onClick={() => send_({ guess: word, round: me.round })}>
                {word}
              </button>
            ))}
          </div>
        </div>
      );
    }
    return (
      <div className="im-phone">
        <p className="hint">
          <bdi>{t.guessWait(view.imposterName)}</bdi>
        </p>
        {card}
      </div>
    );
  }

  if (view.stage === 'vote' && me.vote) {
    return (
      <div className="im-phone">
        <p className="im-phone-title">{t.voteTitle}</p>
        <div className="im-choices">
          {me.vote.choices.map((c) => (
            <button
              key={c.id}
              className={`im-choice sticker ${me.vote!.mine === c.id ? 'picked' : ''}`}
              aria-pressed={me.vote!.mine === c.id}
              onClick={() => send_({ vote: c.id, round: me.round })}
            >
              <bdi>{c.name}</bdi>
            </button>
          ))}
        </div>
        <p className="hint">{t.voteChange}</p>
        {card}
      </div>
    );
  }

  if (view.stage === 'hint' && me.myTurn) {
    return (
      <div className="im-phone">
        {card}
        <HintForm problem={me.problem} onSend={(hint) => send_({ hint, round: me.round })} />
      </div>
    );
  }

  return (
    <div className="im-phone">
      {view.stage === 'hint' && (
        <p className="hint">
          <bdi>{t.waitHint(view.turnName)}</bdi>
        </p>
      )}
      {card}
    </div>
  );
}

/** The secret: hidden until you hold it, so the people next to you can't peek. */
function SecretCard({ me }: { me: Extract<ImposterPrivate, { stage: 'play' }> }) {
  const t = useTexts(TEXT);
  const [shown, setShown] = useState(false);
  const show = (on: boolean) => () => setShown(on);
  return (
    <button
      className={`im-secret sticker ${shown ? 'shown' : ''} ${shown && me.imposter ? 'imposter' : ''}`}
      onPointerDown={show(true)}
      onPointerUp={show(false)}
      onPointerCancel={show(false)}
      onPointerLeave={show(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setShown(true)}
      onKeyUp={() => setShown(false)}
    >
      <span className="im-secret-cat">
        {t.category}: <bdi dir={me.dir}>{me.category}</bdi>
      </span>
      {!shown ? (
        <span className="im-secret-hold">{me.imposter ? t.holdImposter : t.hold}</span>
      ) : me.imposter ? (
        <>
          <span className="im-secret-word">{t.youAre}</span>
          <span className="im-secret-small">{t.blendIn}</span>
        </>
      ) : (
        <>
          <span className="im-secret-small">{t.yourWord}</span>
          <bdi className="im-secret-word" dir={me.dir}>
            {me.word}
          </bdi>
        </>
      )}
    </button>
  );
}

function HintForm({ problem, onSend }: { problem: HintProblem | null; onSend(hint: string): void }) {
  const t = useTexts(TEXT);
  const [text, setText] = useState('');
  const length = visibleLength(text.trim());
  const tooLong = length > HINT_MAX;
  return (
    <form
      className="im-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (length > 0 && !tooLong) onSend(text);
      }}
    >
      <label className="im-phone-title" htmlFor="im-hint">
        {t.yourTurn}
      </label>
      <input
        id="im-hint"
        className="input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        dir="auto"
        placeholder={t.hintPlaceholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        maxLength={HINT_MAX * 3}
        autoFocus
      />
      <p className={`im-count ${tooLong ? 'over' : ''}`} dir="ltr">
        {length} / {HINT_MAX}
      </p>
      {problem && (
        <p className="alert" role="alert">
          {t.problem[problem]}
        </p>
      )}
      <button className="button" type="submit" disabled={length === 0 || tooLong}>
        {t.send}
      </button>
    </form>
  );
}
