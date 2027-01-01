// After a game: your place. The leader chooses what happens next.
import { gameIsOff, isLocked, rankPlayers, type PlayerInfo, type RoomSnapshot } from '@hush/shared';
import type { PartyConnection } from '@hush/sdk';
import { playedInTeams } from '@hush/sdk/game';
import { teamResults } from '@hush/sdk/teams';
import { PHONE_GAMES } from './games.ts';
import { ProReason } from './ProInfo.tsx';
import { ReportQuestion } from './ReportQuestion.tsx';

import { arCount, texts, useLanguage, useTexts } from '@hush/sdk/language';
import { gameName as nameOf } from './gameText.ts';

const ORDINAL = ['', '1st', '2nd', '3rd'];
const AR_ORDINAL = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];

const TEXT = texts(
  {
    over: 'Game over',
    won: 'You won!',
    computerWon: 'The computer won',
    together: 'You did it together!',
    notThisTime: 'Not this time!',
    teamWon: 'Your team won!',
    teamTie: "It's a tie!",
    teamSecond: 'Your team came 2nd',
    place: (place: number) => `You came ${ORDINAL[place] ?? `${place}th`}`,
    points: (n: number) => `${n.toLocaleString('en')} points`,
    again: (game: string) => `Play ${game} again`,
    needs: (n: number) => `Needs ${n}+ players`,
    lobby: 'Back to the lobby',
    theLeader: 'the party leader',
    theGame: 'the game',
    waitingBefore: 'Waiting for ',
    waitingAfter: " to choose what's next…",
  },
  {
    over: 'انتهت اللعبة',
    won: 'فزت!',
    computerWon: 'الكمبيوتر فاز',
    together: 'نجحتم معًا!',
    notThisTime: 'ليس هذه المرة!',
    teamWon: 'فاز فريقك!',
    teamTie: 'تعادل!',
    teamSecond: 'فريقك في المركز الثاني',
    place: (place) => `جئت في المركز ${AR_ORDINAL[place] ?? place}`,
    points: (n) => arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة'),
    again: (game) => `العب ${game} مرة أخرى`,
    needs: (n) => `تحتاج ${arCount(n, 'لاعبًا واحدًا', 'لاعبَين', 'لاعبين', 'لاعبًا')} على الأقل`,
    lobby: 'العودة إلى الردهة',
    theLeader: 'قائد الحفلة',
    theGame: 'اللعبة',
    waitingBefore: 'ننتظر ',
    waitingAfter: ' ليختار ما التالي…',
  },
);

interface Props {
  snapshot: RoomSnapshot;
  connection: PartyConnection;
  me: PlayerInfo;
  isLeader: boolean;
}

export function PhoneResults({ snapshot, connection, me, isLeader }: Props) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const ranked = rankPlayers(snapshot.players);
  const mine = ranked.find((p) => p.id === me.id);
  const myTeam = teamResults(PHONE_GAMES[snapshot.game?.id ?? '']?.info, snapshot.game?.view)?.find((team) => team.members.includes(me.id));
  const computerWon = snapshot.game?.computerWon === true;
  const leaderName = snapshot.players.find((p) => p.id === snapshot.leaderId)?.name ?? t.theLeader;
  const gameId = snapshot.game?.id ?? '';
  const info = PHONE_GAMES[gameId]?.info;
  /** One team against the clock: won or lost together, no places or points. */
  const together = info?.together === true;
  const won = together ? (snapshot.game?.view as { won?: boolean } | null)?.won === true : mine?.place === 1 && !computerWon;
  /** In a team game teammates share a place, so it is the team that won, tied or came second. */
  const place = (n: number) =>
    playedInTeams(info, snapshot.game?.view) ? (n > 1 ? t.teamSecond : ranked.every((p) => p.place === 1) ? t.teamTie : t.teamWon) : n === 1 ? t.won : t.place(n);
  /** Someone left: the server would not start the game again. */
  const tooFew = !!info && snapshot.players.length < info.minPlayers;
  const switchedOff = gameIsOff(snapshot.off, gameId);
  /** Whoever had Hush Pro left: this room can't start the game again. */
  const free = snapshot.free ?? null;
  const needsPro = free !== null && (isLocked(free, gameId) || snapshot.players.length > free.players);
  const gameName = info ? nameOf(info, language) : t.theGame;

  return (
    <section className="phone-results">
      <p className="tag game-over">{t.over}</p>
      {mine && (
        <>
          <div className={`place-card sticker ${won ? 'tone-yellow' : 'tone-lavender'}`}>
            <span className="place-big">{together ? (won ? t.together : t.notThisTime) : computerWon ? t.computerWon : place(mine.place)}</span>
            {!together && <span className="place-points">{t.points(myTeam?.score ?? mine.score)}</span>}
          </div>
        </>
      )}
      {isLeader ? (
        <div className="leader-actions">
          {!switchedOff && !needsPro && (
            <button className="button" disabled={tooFew} onClick={() => connection.send({ type: 'start', gameId })}>
              {t.again(gameName)}
            </button>
          )}
          {needsPro ? (
            <div className="hint">
              <ProReason free={free} gameId={gameId} playerCount={snapshot.players.length} />
            </div>
          ) : (
            tooFew && <p className="hint">{t.needs(info.minPlayers)}</p>
          )}
          <button className="button secondary" onClick={() => connection.send({ type: 'lobby' })}>
            {t.lobby}
          </button>
        </div>
      ) : (
        <p className="hint">
          {t.waitingBefore}
          <bdi>{leaderName}</bdi>
          {t.waitingAfter}
        </p>
      )}
      {snapshot.game && <ReportQuestion game={snapshot.game} connection={connection} />}
    </section>
  );
}
