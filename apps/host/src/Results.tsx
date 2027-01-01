// After a game: a podium for the top three, everyone else below. Same score = same place.
import { rankPlayers, type RoomSnapshot } from '@hush/shared';
import { playedInTeams } from '@hush/sdk/game';
import { TEAM_LABEL, teamResults } from '@hush/sdk/teams';
import { NewRoomButton } from './NewRoomButton.tsx';
import { useSoundCue } from '@hush/sdk/sound';
import { Avatar } from '@hush/theme/avatar';
import { TV_GAMES } from './games.ts';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  {
    game: 'Game',
    final: 'Final scores',
    wins: ' wins!',
    tie: "It's a tie!",
    team: 'The winning team!',
    over: 'Game over',
    computerWins: 'The computer wins!',
    together: 'You did it together!',
    notThisTime: 'Not this time!',
    togetherTag: 'One team',
    next: 'The party leader can play again or go back to the lobby on their phone.',
  },
  {
    game: 'اللعبة',
    final: 'النتائج النهائية',
    wins: ' يفوز!',
    tie: 'تعادل!',
    team: 'الفريق الفائز!',
    over: 'انتهت اللعبة',
    computerWins: 'الكمبيوتر فاز!',
    together: 'نجحتم معًا!',
    notThisTime: 'ليس هذه المرة!',
    togetherTag: 'فريق واحد',
    next: 'يستطيع قائد الحفلة اللعب مجددًا أو العودة إلى الردهة من هاتفه.',
  },
);

/** Podium order on screen: 2nd on the left, 1st in the middle, 3rd on the right. */
const PODIUM_SLOTS = [1, 0, 2];
const PODIUM_TONE = ['tone-yellow', 'tone-teal', 'tone-coral'];

export function Results({ snapshot, onNewRoom }: { snapshot: RoomSnapshot; onNewRoom: () => void }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const info = snapshot.game ? TV_GAMES[snapshot.game.id]?.info : undefined;
  const name = info ? (language === 'ar' && info.ar ? info.ar.name : info.name) : t.game;
  const label = useTexts(TEAM_LABEL);
  const teams = teamResults(info, snapshot.game?.view);
  const teamName = (team: { id: string; name: string | null }) => team.name ?? label[team.id] ?? '';
  const ranked = rankPlayers(snapshot.players);
  const winners = ranked.filter((p) => p.place === 1);
  /** One team against the clock: won or lost together, so no places and no points. */
  const together = info?.together === true;
  const won = (snapshot.game?.view as { won?: boolean } | null)?.won === true;
  const podium = together || teams ? [] : ranked.slice(0, 3);
  const rest = teams ? [] : together ? ranked : ranked.slice(3);
  useSoundCue('fanfare', together ? null : 'results');

  return (
    <main className="results">
      <span className="tag game-tag tone-teal">{name} · {together ? t.togetherTag : t.final}</span>
      <h1 className="results-title">
        {together ? (
          won ? t.together : t.notThisTime
        ) : snapshot.game?.computerWon ? (
          t.computerWins
        ) : teams ? (
          teams[1]!.place === 1 ? (
            t.tie
          ) : (
            <>
              <bdi>{teamName(teams[0]!)}</bdi>
              {t.wins}
            </>
          )
        ) : playedInTeams(info, snapshot.game?.view) && winners.length > 0 && winners.length < ranked.length ? (
          t.team
        ) : winners.length === 1 ? (
          <>
            <bdi>{winners[0]!.name}</bdi>
            {t.wins}
          </>
        ) : winners.length > 1 ? (
          t.tie
        ) : (
          t.over
        )}
      </h1>
      {teams && (
        <ol className="team-results">
          {teams.map((team) => (
            <li key={team.id} className={`team-result sticker tone-${team.tone} ${team.place === 1 ? 'first' : ''}`}>
              <span className="team-result-name" dir="auto">{teamName(team)}</span>
              {team.score !== null && <span className="team-result-points">{team.score.toLocaleString('en')}</span>}
              <span className="team-result-members">
                {snapshot.players
                  .filter((p) => team.members.includes(p.id))
                  .map((p) => (
                    <span key={p.id} className="team-result-member">
                      <Avatar avatar={p.avatar} size="4.6vh" decorative />
                      <span className="name" dir="auto">{p.name}</span>
                    </span>
                  ))}
              </span>
            </li>
          ))}
        </ol>
      )}
      {podium.length > 0 && <ol className="podium">
        {PODIUM_SLOTS.map((index) => {
          const p = podium[index];
          if (!p) return null;
          return (
            <li key={p.id} className={`podium-spot spot-${index + 1}`}>
              <span className="podium-who">
                <Avatar avatar={p.avatar} size={index === 0 ? '8vh' : '6.4vh'} decorative />
                <span className="name" dir="auto">
                  {p.name}
                </span>
              </span>
              <div className={`podium-block sticker ${PODIUM_TONE[index]}`}>
                <span className="podium-place">{p.place}</span>
                <span className="podium-points">{p.score.toLocaleString('en')}</span>
              </div>
            </li>
          );
        })}
      </ol>}
      {rest.length > 0 && (
        <ol className={`results-rest ${together ? 'together' : rest.length > 7 ? 'many' : ''}`}>
          {rest.map((p) => (
            <li key={p.id} className="rest-pill">
              {!together && <span className="rest-place">{p.place}</span>}
              <Avatar avatar={p.avatar} size="4.6vh" decorative />
              <span className="name" dir="auto">
                {p.name}
              </span>
              {!together && <span className="rest-points">{p.score.toLocaleString('en')}</span>}
            </li>
          ))}
        </ol>
      )}
      <p className="subtitle">{t.next}</p>
      <NewRoomButton people={snapshot.players.length} onNewRoom={onNewRoom} />
    </main>
  );
}
