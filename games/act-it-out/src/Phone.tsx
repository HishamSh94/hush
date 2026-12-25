// Act It Out on the phone. During a turn:
//   the actor: one secret after another, "Guessed!" (or who guessed it) and "Skip";
//   the other team: the secret;
//   everyone else: no secret, just shout.
import type { PhoneScreenProps } from '@hush/sdk';
import { useTexts } from '@hush/sdk/language';
import { KIND_ICON, TEXT } from './texts.ts';
import { POINTS, SECONDS, type ActInput, type ActPrivate, type ActView, type Title } from './types.ts';
import './actItOut.css';

function Secret({ title, dir }: { title: Title; dir: 'ltr' | 'rtl' }) {
  const t = useTexts(TEXT);
  return (
    <>
      <span className="ai-small">
        {KIND_ICON[title.kind]} {t.kind[title.kind]} · {t.points(title.points)}
      </span>
      <span className="ai-secret" dir={dir}>
        {title.text}
      </span>
    </>
  );
}

export function ActItOutPhone({ view, privateView, me, isLeader, send, secondsLeft }: PhoneScreenProps<ActView | null, ActPrivate | null>) {
  const t = useTexts(TEXT);
  if (!view) return <div className="ai-phone" />;
  const say = (input: ActInput) => send(input);
  const myTeam = view.teams?.find((team) => team.members.some((m) => m.id === me.id))?.id ?? null;

  if (view.stage === 'teams') {
    if (!isLeader) {
      return (
        <div className="ai-phone ai-middle">
          <span className="tag">{t.name}</span>
          {myTeam && (
            <div className={`ai-panel sticker tone-${myTeam}`}>
              <span className="ai-small">{t.youAreIn}</span>
              <span className="ai-big">{t.team[myTeam]}</span>
            </div>
          )}
          <p className="hint">{t.choosing}</p>
        </div>
      );
    }
    return (
      <div className="ai-phone">
        <h2 className="ai-ask">{t.pickTeams}</h2>
        <p className="hint ai-ask">{t.tapToMove}</p>
        <div className="ai-sort">
          {view.teams.map((team) => (
            <section key={team.id} className={`ai-sort-team sticker tone-${team.id}`}>
              <strong>{t.team[team.id]}</strong>
              {team.members.map((m) => (
                <button key={m.id} className="ai-sort-player" onClick={() => say({ move: m.id })}>
                  <bdi>{m.name}</bdi> ⇄
                </button>
              ))}
            </section>
          ))}
        </div>
        <button className="button secondary" onClick={() => say({ mix: true })}>
          {t.mix}
        </button>
        <button className="button ai-button" disabled={!view.ready} onClick={() => say({ go: true })}>
          {t.start}
        </button>
        {!view.ready && <p className="hint ai-ask">{t.need}</p>}
      </div>
    );
  }

  if (view.stage === 'intro') {
    return (
      <div className="ai-phone ai-middle">
        <span className="tag">{t.name}</span>
        <p className="hint">{t.soon}</p>
        {isLeader && (
          <button className="button ai-button" onClick={() => say({ next: true })}>
            {t.letsPlay}
          </button>
        )}
      </div>
    );
  }

  const acting = view.actor.id === me.id;
  const tone = `tone-${view.team ?? 'lavender'}`;
  const header = (
    <header className="ai-phone-bar">
      <span className="eyebrow">{t.turnOf(view.turn, view.total)}</span>
      {view.stage === 'turn' && <span className="ai-phone-timer">{secondsLeft}</span>}
    </header>
  );
  const twist = view.twist && (
    <p className="ai-phone-twist">
      {t.sillyRule}: <strong>{t.twist[view.twist]}</strong>
    </p>
  );

  if (view.stage === 'ready') {
    return (
      <div className="ai-phone ai-middle">
        {header}
        {acting ? (
          <>
            <div className={`ai-panel sticker ${tone}`}>
              <span className="ai-big">{t.yourTurn}</span>
              <ul className="ai-tips">
                {t.tips.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            {twist}
            <h2 className="ai-ask">{t.pickRound}</h2>
            {(['easy', 'hard'] as const).map((level) => (
              <button key={level} className={`ai-option sticker ${level === 'easy' ? 'tone-teal' : 'tone-coral'}`} onClick={() => say({ start: level })}>
                <strong>{t.level[level]}</strong>
                <span className="ai-small">{t.roundInfo(SECONDS[level], POINTS[level])}</span>
              </button>
            ))}
          </>
        ) : (
          <div className={`ai-panel sticker ${tone}`}>
            <bdi className="ai-big">{view.actor.name}</bdi>
            <span className="ai-small">{t.actsNext}</span>
            <span className="ai-small">{view.team && view.team !== myTeam ? t.youWatch : t.youGuess}</span>
          </div>
        )}
      </div>
    );
  }

  if (view.stage === 'turn') {
    const mine = privateView?.turn === view.turn ? privateView : null;

    if (mine?.role === 'actor') {
      return (
        <div className="ai-phone">
          {header}
          <div className={`ai-card sticker ${tone}`}>
            <span className="ai-small">{t.actIt}</span>
            <Secret title={mine.title} dir={mine.dir} />
          </div>
          {twist}
          {mine.guessers ? (
            <>
              <h2 className="ai-ask">{t.whoGot}</h2>
              <div className="ai-guessers">
                {mine.guessers.map((p) => (
                  <button
                    key={p.id}
                    className="ai-guesser"
                    onClick={() => {
                      say({ got: mine.card, by: p.id });
                      navigator.vibrate?.(20);
                    }}
                  >
                    <bdi>{p.name}</bdi>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button
              className="button ai-button ai-got"
              onClick={() => {
                say({ got: mine.card });
                navigator.vibrate?.(20);
              }}
            >
              {t.guessedButton}
            </button>
          )}
          <button className="button secondary" onClick={() => say({ skip: mine.card })}>
            {t.skip}
          </button>
        </div>
      );
    }

    if (mine?.role === 'watch') {
      return (
        <div className="ai-phone">
          {header}
          <div className={`ai-card sticker ${tone}`}>
            <Secret title={mine.title} dir={mine.dir} />
            <span className="ai-small">{t.shh}</span>
          </div>
        </div>
      );
    }

    return (
      <div className="ai-phone ai-middle">
        {header}
        <div className={`ai-panel sticker ${tone}`}>
          <span className="ai-big">{t.guessLoud}</span>
          <span className="ai-small">
            {KIND_ICON[view.acting.kind]} {t.kind[view.acting.kind]} · {t.words(view.acting.words)}
          </span>
          <span className="ai-small">{t.guessed(view.got)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="ai-phone ai-middle">
      {header}
      <div className={`ai-panel sticker ${tone}`}>
        <span className="ai-small">
          <bdi>{view.team ? t.team[view.team] : view.actor.name}</bdi> {t.thisTurn}
        </span>
        <span className="ai-big" dir="ltr">
          +{view.gained}
        </span>
        <span className="ai-small">{t.lookTv}</span>
      </div>
      {isLeader && (
        <button className="button ai-button" onClick={() => say({ next: true })}>
          {view.turn >= view.total ? t.final : t.nextTurn}
        </button>
      )}
    </div>
  );
}
