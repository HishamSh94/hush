// Behind the Door on the phone: your secret clue, the big "I know!" button, and 4 answers with 6 seconds.
import type { PhoneScreenProps } from '@hush/sdk';
import { useTexts } from '@hush/sdk/language';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { TEXT } from './texts.ts';
import type { DoorInput, DoorPrivate, DoorView } from './types.ts';
import './behindTheDoor.css';

export function BehindTheDoorPhone({ view, privateView, me, isLeader, send }: PhoneScreenProps<DoorView | null, DoorPrivate | null>) {
  const t = useTexts(TEXT);
  const say = (input: DoorInput) => send(input);
  const nextReady = useTapGuard(view?.stage === 'reveal' ? view.round : null);
  if (!view) return <div className="bd-phone" />;

  if (view.stage === 'teams') {
    if (!isLeader) return <p className="hint">{t.sorting}</p>;
    return (
      <div className="bd-phone">
        <p className="bd-phone-title">{t.sortTitle}</p>
        <p className="hint">{view.ready ? t.sortHelp : t.needBoth}</p>
        <div className="bd-sort">
          {view.teams.map((team) => (
            <section key={team.id} className={`bd-sort-team sticker tone-${team.id}`}>
              <strong>{t.team[team.id]}</strong>
              {team.members.map((m) => (
                <button key={m.id} className="bd-sort-player" onClick={() => say({ move: m.id })}>
                  <bdi>{m.name}</bdi> ⇄
                </button>
              ))}
            </section>
          ))}
        </div>
        <button className="bd-second" onClick={() => say({ mix: true })}>
          {t.mix}
        </button>
        <button className="button" disabled={!view.ready} onClick={() => say({ go: true })}>
          {t.start}
        </button>
      </div>
    );
  }

  if (view.stage === 'intro') {
    return (
      <div className="bd-phone">
        {isLeader ? (
          <button className="button" onClick={() => say({ next: true })}>
            {t.letsPlay}
          </button>
        ) : (
          <p className="hint">{t.soon}</p>
        )}
      </div>
    );
  }

  const mine = privateView?.round === view.round ? privateView : null;

  if (view.stage === 'reveal') {
    const key = view.teams?.find((team) => team.members.some((m) => m.id === me.id))?.id ?? me.id;
    const row = view.rows.find((r) => r.key === key);
    return (
      <div className="bd-phone">
        {row && (
          <div className={`bd-result sticker ${row.right ? 'tone-teal' : row.clue === null ? 'tone-lavender' : 'tone-coral'}`}>
            <strong>{row.right ? t.right : row.clue === null ? t.noTry : t.wrong}</strong>
            {row.points !== 0 && <span dir="ltr">{row.points > 0 ? `+${row.points}` : `−${-row.points}`}</span>}
            <span>
              {t.itWas} <bdi dir={view.dir}>{view.answer}</bdi>
            </span>
          </div>
        )}
        {isLeader ? (
          <button className="button" disabled={!nextReady} onClick={() => say({ next: true })}>
            {view.last ? t.final : t.next}
          </button>
        ) : (
          <p className="hint">{t.watch}</p>
        )}
      </div>
    );
  }

  if (!mine) return <p className="hint">{t.watch}</p>;

  if (mine.state === 'picking' && mine.choices) {
    return (
      <div className="bd-phone">
        <p className="bd-phone-title">{t.pickNow}</p>
        <div className="bd-fuse" key={view.round}>
          <i />
        </div>
        <div className="bd-choices">
          {mine.choices.map((choice) => (
            <button key={choice} className="bd-choice sticker" dir={view.dir} onClick={() => say({ pick: choice, round: view.round })}>
              {choice}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const secret = (
    <section className="bd-secret sticker">
      <span className="bd-secret-label">🤫 {t.secretClue}</span>
      <p dir={view.dir}>{mine.secret}</p>
      <small>{view.teams ? t.shareTeam : t.keepIt}</small>
    </section>
  );

  if (view.stage === 'secret') {
    return (
      <div className="bd-phone">
        {secret}
        {mine.double === 'can' ? (
          <button className="bd-double sticker tone-yellow" onClick={() => say({ double: view.round })}>
            <strong>{t.doubleAsk} ×2</strong>
            <small>{t.doubleHelp}</small>
          </button>
        ) : (
          <p className="hint">{mine.double === 'on' ? t.doubleOn : t.doubleUsed}</p>
        )}
      </div>
    );
  }

  if (mine.state === 'in') {
    return (
      <div className="bd-phone">
        <div className="bd-result sticker tone-lavender">
          {mine.guess ? (
            <>
              <span>{t.lockedIn}</span>
              <strong dir={view.dir}>{mine.guess}</strong>
              <span>{t.shh}</span>
            </>
          ) : (
            <strong className="small">{t.late}</strong>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bd-phone">
      {secret}
      {mine.state === 'friend' ? (
        <p className="bd-phone-title">
          <bdi>{t.friend(mine.by ?? '')}</bdi>
        </p>
      ) : (
        <>
          <button
            className="bd-know sticker tone-coral"
            onClick={() => {
              say({ buzz: view.round });
              navigator.vibrate?.(20);
            }}
          >
            <strong>{t.iKnow}</strong>
            <span>{t.points(view.points * (mine.double === 'on' ? 2 : 1))}</span>
          </button>
          <p className="hint">{t.oneTry}</p>
        </>
      )}
    </div>
  );
}
