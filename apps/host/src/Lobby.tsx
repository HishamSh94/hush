import { useState } from 'react';
import { LogoFace } from '@hush/theme/logo';
import { APP_NAME, MAX_PLAYERS, type ButtonId, type RoomSnapshot } from '@hush/shared';
import { TONES, seatTone, toneClass } from '@hush/theme';
import { useSoundCue } from '@hush/sdk/sound';
import { Avatar } from '@hush/theme/avatar';
import { QrCode } from './QrCode.tsx';
import { NewRoomButton } from './NewRoomButton.tsx';
import { GameShow } from './GameShow.tsx';
import { inTvApp, playerPageUrl } from './site.ts';
import { serverChoiceParam } from '@hush/sdk';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  {
    howToJoin: 'How to join',
    joinOnPhone: 'Join on your phone',
    roomCode: (letters: string) => `Room code ${letters}`,
    qr: (code: string) => `QR code to join room ${code}`,
    scanBefore: 'Scan the code, or open ',
    scanAfter: ' on your phone and type the 4 letters.',
    sound: '🔇 Press any button on the remote (or click) to turn on sound',
    playHere: 'Play on this device instead',
    players: 'Players',
    waiting: 'Waiting for players… The first to join becomes the party leader.',
    leader: 'Leader',
    offlineNote: 'Phone lost its connection; the seat is held',
    offline: 'Offline',
    afk: 'AFK',
    leftNote: 'Times this player left the game page',
    left: (n: number) => `left ${n}×`,
    pressed: (button: string) => `pressed ${button}`,
    picking: ' is picking a game…',
  },
  {
    howToJoin: 'طريقة الدخول',
    joinOnPhone: 'ادخل من هاتفك',
    roomCode: (letters) => `رمز الغرفة ${letters}`,
    qr: (code) => `رمز QR لدخول الغرفة ${code}`,
    scanBefore: 'امسح الرمز، أو افتح ',
    scanAfter: ' على هاتفك واكتب الأحرف الأربعة.',
    sound: '🔇 اضغط أي زر في جهاز التحكم (أو انقر) لتشغيل الصوت',
    playHere: 'أو العب من هذا الجهاز',
    players: 'اللاعبون',
    waiting: 'ننتظر اللاعبين… أول من يدخل يصبح قائد الحفلة.',
    leader: 'القائد',
    offlineNote: 'انقطع اتصال الهاتف، والمقعد محفوظ',
    offline: 'غير متصل',
    afk: 'غائب',
    leftNote: 'عدد مرات خروج اللاعب من صفحة اللعبة',
    left: (n) => `خرج ${n}×`,
    pressed: (button) => `ضغط ${button}`,
    picking: ' يختار لعبة…',
  },
);

/** Latest press per player id. `count` goes up with every press. */
export type Presses = Record<string, { button: ButtonId; count: number }>;

interface Props {
  snapshot: RoomSnapshot;
  /** Address phones open to join, e.g. https://hushparty.app (no trailing slash). */
  joinBase: string;
  presses: Presses;
  /** Sound is on but the browser needs one press first: show a hint. */
  soundLocked?: boolean;
  onNewRoom: () => void;
}

/** The TV lobby: big code, QR code, a slideshow of the games, and the players who have joined. */
export function Lobby({ snapshot, joinBase, presses, soundLocked, onNewRoom }: Props) {
  const t = useTexts(TEXT);
  // A pop each time someone joins (not for players already here when the TV page opens).
  const count = snapshot.players.length;
  const [seen] = useState(count);
  useSoundCue('join', count > seen ? count : null);
  // A TV on the other game server (?server=…) sends phones there too.
  const url = `${joinBase}/j/${snapshot.code}${serverChoiceParam()}`;
  // What people type: "hushparty.app" online, "192.168.1.8:5174" at home.
  const shortUrl = joinBase.replace(/^https?:\/\//, '');
  const { players, leaderId } = snapshot;
  /** The owner's message, written on the dashboard. */
  const message = snapshot.notice?.[snapshot.language];
  const leaderName = players.find((p) => p.id === leaderId)?.name;

  return (
    <main className="lobby">
      <section className="join-panel" aria-label={t.howToJoin}>
        <div className="lobby-head">
          <div className="brand-lockup brand-lockup-row">
            <LogoFace />
            <span className="brand brand-tv">{APP_NAME.toLowerCase()}!</span>
          </div>
          {soundLocked && (
            <p className="sound-hint" role="status">
              {t.sound}
            </p>
          )}
        </div>
        <p className="room-code" dir="ltr" aria-label={t.roomCode(snapshot.code.split('').join(' '))}>
          {snapshot.code.split('').map((letter, i) => (
            <span key={i} className={`code-tile sticker ${toneClass(TONES[i % TONES.length]!)}`} aria-hidden="true">
              {letter}
            </span>
          ))}
        </p>
        <div className="join-how sticker">
          <div className="qr-card">
            <QrCode text={url} label={t.qr(snapshot.code)} />
          </div>
          <div>
            <h2>{t.joinOnPhone}</h2>
            <p>
              {t.scanBefore}
              <strong dir="ltr">{shortUrl}</strong>
              {t.scanAfter}
            </p>
          </div>
        </div>
      </section>

      <GameShow votes={snapshot.votes ?? {}} off={snapshot.off} free={snapshot.free} message={message} />

      <section className="players-panel" aria-label={t.players}>
        <div className="players-head">
          <h2>
            {t.players}{' '}
            <span className="count" dir="ltr">
              {players.length} / {snapshot.free?.players ?? MAX_PLAYERS}
            </span>
          </h2>
          {leaderName && (
            <p className="waiting next-step">
              <bdi>{leaderName}</bdi>
              {t.picking}
            </p>
          )}
          <div className="join-links">
            <NewRoomButton people={players.length} onNewRoom={onNewRoom} />
            {!inTvApp() && (
              <a className="switch-link" href={playerPageUrl()}>
                {t.playHere}
              </a>
            )}
          </div>
        </div>
        {players.length === 0 ? (
          <p className="waiting">{t.waiting}</p>
        ) : (
          <ol className={players.length > 10 ? 'players compact six' : players.length > 5 ? 'players compact' : 'players'}>
            {players.map((p) => {
              // The toy has the seat's colour (games use seat colours).
              const classes = ['player', toneClass(seatTone(p.seat))];
              if (!p.connected || p.away) classes.push('dim');
              return (
                <li key={p.id} className={classes.join(' ')}>
                  <span className="seat-avatar">
                    <Avatar avatar={p.avatar} size="100%" decorative />
                  </span>
                  {/* Each name gets its own direction from its first letter:
                      "هِشام" reads right-to-left, "Ali علي" stays left-to-right. */}
                  <span className="player-who">
                    <span className="name" dir="auto">
                      {p.name}
                    </span>
                    <span className="player-tags">
                      {p.pro && <span className="tag pro">Pro</span>}
                      {p.id === leaderId && <span className="leader-word">{t.leader}</span>}
                      {/* AFK = left the game page (switched app, locked phone…). Helps spot answer-searching. */}
                      {/* One status tag, so the row always fits: lost connection beats "off the page". */}
                      {!p.connected ? (
                        <span className="tag afk" title={t.offlineNote}>
                          {t.offline}
                        </span>
                      ) : (
                        p.away && <span className="tag afk">{t.afk}</span>
                      )}
                      {!p.away && p.awayCount > 0 && (
                        <span className="left-count" title={t.leftNote}>
                          {t.left(p.awayCount)}
                        </span>
                      )}
                    </span>
                  </span>
                  {presses[p.id] && (
                    // The key changes on every press, so the flash animation plays again.
                    <span
                      key={presses[p.id]!.count}
                      className={`press press-${presses[p.id]!.button}`}
                      aria-label={t.pressed(presses[p.id]!.button)}
                    >
                      {presses[p.id]!.button}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </main>
  );
}
