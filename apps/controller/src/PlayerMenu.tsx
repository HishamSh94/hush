// Opens when a player taps their own name in the lobby.
// Everyone: change name, report a player, leave. The party leader also: hand over the leader role, remove a player.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PLAYER_NAME_MAX, checkPlayerName, PLAYER_REPORT_REASONS, type AvatarId, type PlayerInfo, type RoomSnapshot } from '@hush/shared';
import { Avatar } from '@hush/theme/avatar';
import { AvatarPicker } from './AvatarPicker.tsx';
import type { PartyConnection } from '@hush/sdk';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  {
    options: 'Options',
    rename: 'Change name',
    character: 'Change character',
    pickCharacter: 'Pick your character',
    makeLeader: 'Make someone else leader',
    remove: 'Remove a player',
    leave: 'Leave the room',
    whoLeads: 'Who should lead?',
    removeWho: 'Remove who?',
    removeTitle: 'Remove player?',
    removeNote: ' leaves the room. They can join again with the code.',
    removeButton: 'Remove',
    blockNote: 'Or keep them out until this room closes:',
    blockButton: 'Remove and block',
    report: 'Report a player',
    reportWho: 'Report who?',
    reportWhy: 'What is wrong?',
    reasons: { name: 'Offensive name', texts: 'Offensive answers', bullying: 'Bullying or threats', other: 'Something else' },
    reportNote: "Your report goes to Hush Party. We don't tell the player.",
    thanks: "Thank you. We'll look into it.",
    leaveTitle: 'Leave the room?',
    leaveLeader: 'Your seat is freed and the next player becomes the leader. ',
    leaveSeat: 'Your seat is freed. ',
    leaveAgain: 'You can join again with the code on the TV.',
    leaveGame: 'You can join again when this game is over, with the code on the TV.',
    leaveButton: 'Leave',
    back: 'Back',
    close: 'Close',
    newName: 'New name',
    tooLong: (n: number) => `Up to ${n} characters.`,
    notAllowed: "Let's keep names friendly. Try another one.",
    save: 'Save',
  },
  {
    options: 'خيارات',
    rename: 'غيّر الاسم',
    character: 'غيّر الشخصية',
    pickCharacter: 'اختر شخصيتك',
    makeLeader: 'اجعل لاعبًا آخر القائد',
    remove: 'أخرج لاعبًا',
    leave: 'غادر الغرفة',
    whoLeads: 'من سيكون القائد؟',
    removeWho: 'من تريد إخراجه؟',
    removeTitle: 'إخراج اللاعب؟',
    removeNote: ' سيخرج من الغرفة، ويمكنه الدخول مجددًا بالرمز.',
    removeButton: 'أخرِجه',
    blockNote: 'أو امنعه من العودة حتى تُغلق هذه الغرفة:',
    blockButton: 'أخرِجه وامنعه من العودة',
    report: 'أبلغ عن لاعب',
    reportWho: 'عن أي لاعب؟',
    reportWhy: 'ما المشكلة؟',
    reasons: { name: 'اسم مسيء', texts: 'إجابات مسيئة', bullying: 'تنمّر أو تهديد', other: 'شيء آخر' },
    reportNote: 'يصل بلاغك إلى هش بارتي، ولا نخبر اللاعب بذلك.',
    thanks: 'شكرًا لك. سنراجع الأمر.',
    leaveTitle: 'مغادرة الغرفة؟',
    leaveLeader: 'سيُترك مقعدك ويصبح اللاعب التالي هو القائد. ',
    leaveSeat: 'سيُترك مقعدك. ',
    leaveAgain: 'يمكنك الدخول مجددًا بالرمز الظاهر على التلفاز.',
    leaveGame: 'يمكنك الدخول مجددًا عند انتهاء هذه اللعبة، بالرمز الظاهر على التلفاز.',
    leaveButton: 'غادر',
    back: 'رجوع',
    close: 'إغلاق',
    newName: 'الاسم الجديد',
    tooLong: (n) => `حتى ${n} حرفًا.`,
    notAllowed: 'لنجعل الأسماء لطيفة. جرّب اسمًا آخر.',
    save: 'احفظ',
  },
);

type View =
  | { kind: 'menu' }
  | { kind: 'rename' }
  | { kind: 'avatar' }
  | { kind: 'pick'; action: 'leader' | 'remove' | 'report' }
  | { kind: 'confirmRemove'; player: PlayerInfo }
  | { kind: 'reportWhy'; player: PlayerInfo }
  | { kind: 'reported' }
  | { kind: 'confirmLeave' };

interface Props {
  snapshot: RoomSnapshot;
  me: PlayerInfo;
  isLeader: boolean;
  connection: PartyConnection;
  onRename: (name: string) => void;
  onAvatar: (avatar: AvatarId) => void;
  onLeave: () => void;
  onClose: () => void;
  /** Opened by the phone's Back button: only the question "Leave the room?". */
  leaving?: boolean;
  /** Opened at the results: only "Report a player". */
  reporting?: boolean;
}

export function PlayerMenu({ snapshot, me, isLeader, connection, onRename, onAvatar, onLeave, onClose, leaving = false, reporting = false }: Props) {
  const t = useTexts(TEXT);
  const first: View = reporting ? { kind: 'pick', action: 'report' } : { kind: leaving ? 'confirmLeave' : 'menu' };
  const [view, setView] = useState<View>(first);
  const others = snapshot.players.filter((p) => p.id !== me.id);
  /** Whoever has Hush Pro leads: only another player with Pro can take over. */
  const canLead = snapshot.players.some((p) => p.pro) ? others.filter((p) => p.pro) : others;
  const sheet = useRef<HTMLDivElement>(null);

  // Escape closes; focus moves into the sheet so keyboard and screen-reader users land in it.
  useEffect(() => {
    const box = sheet.current;
    (box?.querySelector<HTMLElement>('input') ?? box?.querySelector<HTMLElement>('.menu-list button'))?.focus();
  }, [view.kind]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const canGoBack = view.kind !== 'menu' && view.kind !== 'reported' && !leaving && !(reporting && view.kind === 'pick');
  let title = t.options;
  let body;
  if (view.kind === 'menu') {
    body = (
      <div className="menu-list">
        <button className="menu-item" onClick={() => setView({ kind: 'rename' })}>
          {t.rename}
        </button>
        <button className="menu-item" onClick={() => setView({ kind: 'avatar' })}>
          {t.character}
        </button>
        {isLeader && others.length > 0 && (
          <>
            {canLead.length > 0 && (
              <button className="menu-item" onClick={() => setView({ kind: 'pick', action: 'leader' })}>
                {t.makeLeader}
              </button>
            )}
            <button className="menu-item" onClick={() => setView({ kind: 'pick', action: 'remove' })}>
              {t.remove}
            </button>
          </>
        )}
        {others.length > 0 && (
          <button className="menu-item" onClick={() => setView({ kind: 'pick', action: 'report' })}>
            {t.report}
          </button>
        )}
        <button className="menu-item danger" onClick={() => setView({ kind: 'confirmLeave' })}>
          {t.leave}
        </button>
      </div>
    );
  } else if (view.kind === 'rename') {
    title = t.rename;
    body = <RenameForm current={me.name} onSave={(name) => (onRename(name), onClose())} />;
  } else if (view.kind === 'avatar') {
    title = t.character;
    body = (
      <div className="menu-list">
        <AvatarPicker value={me.avatar} onPick={(avatar) => (onAvatar(avatar), onClose())} label={t.pickCharacter} />
      </div>
    );
  } else if (view.kind === 'pick') {
    title = view.action === 'leader' ? t.whoLeads : view.action === 'report' ? t.reportWho : t.removeWho;
    body = (
      <div className="menu-list">
        {(view.action === 'leader' ? canLead : others).map((p) => (
          <button
            key={p.id}
            className="menu-item player-item"
            onClick={() => {
              if (view.action === 'leader') {
                connection.send({ type: 'makeLeader', playerId: p.id });
                onClose();
              } else {
                setView({ kind: view.action === 'report' ? 'reportWhy' : 'confirmRemove', player: p });
              }
            }}
          >
            <Avatar avatar={p.avatar} size={40} decorative />
            <span className="name" dir="auto">
              {p.name}
            </span>
          </button>
        ))}
      </div>
    );
  } else if (view.kind === 'confirmRemove') {
    const target = view.player;
    title = t.removeTitle;
    body = (
      <div className="menu-list">
        <p className="hint">
          <bdi>{target.name}</bdi>
          {t.removeNote}
        </p>
        <button
          className="button danger"
          onClick={() => {
            connection.send({ type: 'kick', playerId: target.id });
            onClose();
          }}
        >
          {t.removeButton}
        </button>
        <p className="hint">{t.blockNote}</p>
        <button
          className="menu-item danger"
          onClick={() => {
            connection.send({ type: 'kick', playerId: target.id, block: true });
            onClose();
          }}
        >
          {t.blockButton}
        </button>
      </div>
    );
  } else if (view.kind === 'reportWhy') {
    const about = view.player;
    title = t.reportWhy;
    body = (
      <div className="menu-list">
        <p className="hint">
          <bdi>{about.name}</bdi>
        </p>
        {PLAYER_REPORT_REASONS.map((reason) => (
          <button
            key={reason}
            className="menu-item"
            onClick={() => {
              connection.send({ type: 'reportPlayer', playerId: about.id, reason });
              setView({ kind: 'reported' });
            }}
          >
            {t.reasons[reason]}
          </button>
        ))}
        <p className="hint">{t.reportNote}</p>
      </div>
    );
  } else if (view.kind === 'reported') {
    title = t.report;
    body = (
      <p className="report-thanks" role="status">
        {t.thanks}
      </p>
    );
  } else {
    title = t.leaveTitle;
    body = (
      <div className="menu-list">
        <p className="hint">
          {isLeader && others.length > 0 ? t.leaveLeader : t.leaveSeat}
          {snapshot.phase === 'playing' ? t.leaveGame : t.leaveAgain}
        </p>
        <button className="button danger" onClick={onLeave}>
          {t.leaveButton}
        </button>
      </div>
    );
  }

  return (
    // Tapping the dimmed background closes the menu.
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheet}
        className="sheet sticker"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          {canGoBack && (
            <button data-back className="sheet-back" onClick={() => setView(reporting || view.kind === 'reportWhy' ? { kind: 'pick', action: 'report' } : { kind: 'menu' })} aria-label={t.back}>
              ‹
            </button>
          )}
          <h2>{title}</h2>
          <button data-back={canGoBack ? undefined : ''} className="sheet-close" onClick={onClose} aria-label={t.close}>
            ×
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}

function RenameForm({ current, onSave }: { current: string; onSave: (name: string) => void }) {
  const t = useTexts(TEXT);
  const [name, setName] = useState(current);
  const check = checkPlayerName(name);
  const canSave = check.ok && check.name !== current;
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.select(), []);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (canSave && check.ok) onSave(check.name);
  }

  return (
    <form className="menu-list" onSubmit={submit} noValidate>
      <input
        ref={input}
        className="input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        dir="auto"
        aria-label={t.newName}
        autoComplete="nickname"
        autoCorrect="off"
        spellCheck={false}
        maxLength={PLAYER_NAME_MAX * 4}
        enterKeyHint="done"
      />
      {!check.ok && check.problem === 'TOO_LONG' && (
        <p className="alert" role="alert">
          {t.tooLong(PLAYER_NAME_MAX)}
        </p>
      )}
      {!check.ok && check.problem === 'NOT_ALLOWED' && (
        <p className="alert" role="alert">
          {t.notAllowed}
        </p>
      )}
      <button className="button" type="submit" disabled={!canSave}>
        {t.save}
      </button>
    </form>
  );
}
