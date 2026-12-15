// The party leader's game list. Tapping a game starts it for everyone.
import type { PartyConnection } from '@hush/sdk';
import { PHONE_GAMES } from './games.ts';

export function GamePicker({ connection, playerCount }: { connection: PartyConnection; playerCount: number }) {
  return (
    <section className="picker" aria-label="Pick a game">
      <p className="eyebrow">Pick a game</p>
      {Object.values(PHONE_GAMES).map(({ info }) => {
        const tooFew = playerCount < info.minPlayers;
        const tooMany = playerCount > info.maxPlayers;
        return (
          <button
            key={info.id}
            className="game-card sticker"
            disabled={tooFew || tooMany}
            onClick={() => connection.send({ type: 'start', gameId: info.id })}
          >
            <span className="game-name">{info.name}</span>
            <span className="game-tagline">
              {tooFew
                ? `Needs ${info.minPlayers}+ players`
                : tooMany
                  ? `Up to ${info.maxPlayers} players`
                  : info.tagline}
            </span>
          </button>
        );
      })}
    </section>
  );
}
