// The party leader's game list. Tapping a game either starts it for everyone or, if the game has
// choices (e.g. Quick Quiz: language, then category), asks them one screen at a time first.
import { useState } from "react";
import type { GameInfo, PartyConnection } from "@hush/sdk";
import { LANGUAGE_OPTION, type RoomLanguage } from "@hush/shared";
import { TONES, toneClass } from "@hush/theme";
import { PHONE_GAMES } from "./games.ts";

interface Setup {
  info: GameInfo;
  /** Choices made so far, option id -> choice id. */
  chosen: Record<string, string>;
}

/** The questions to ask for a game: its options, except the language (the room's language is used). */
const askedOptions = (info: GameInfo) => (info.options ?? []).filter((o) => o.id !== LANGUAGE_OPTION);

export function GamePicker({
  connection,
  playerCount,
  language,
}: {
  connection: PartyConnection;
  playerCount: number;
  /** The room's language: games are played in it, and content names (e.g. categories) are shown in it. */
  language: RoomLanguage;
}) {
  const [setup, setSetup] = useState<Setup | null>(null);

  const start = (info: GameInfo, options: Record<string, string>) =>
    connection.send({ type: "start", gameId: info.id, options });

  if (setup) {
    const options = askedOptions(setup.info);
    const step = options.findIndex((o) => !(o.id in setup.chosen));
    const option = options[step]!;
    const back = () => {
      if (step === 0) return setSetup(null);
      const previous = { ...setup.chosen };
      delete previous[options[step - 1]!.id];
      setSetup({ ...setup, chosen: previous });
    };
    return (
      <section className="picker" aria-label={option.label}>
        <div className="setup-head">
          <button className="setup-back" onClick={back} aria-label="Back">
            ‹
          </button>
          <p className="eyebrow">
            {setup.info.name} · {step + 1} of {options.length}
          </p>
        </div>
        <h2 className="setup-question">{option.label}</h2>
        {option.choices.map((choice, i) => {
          // Content names follow the language picked earlier (e.g. Arabic category names after "Arabic").
          const named = choice.byLanguage?.[language] ?? choice;
          return (
            <button
              key={choice.id}
              className={`game-card sticker setup-choice ${toneClass(TONES[i % TONES.length]!)}`}
              onClick={() => {
                const chosen = { ...setup.chosen, [option.id]: choice.id };
                // Last question answered: start the game with all the choices.
                if (step === options.length - 1) {
                  start(setup.info, chosen);
                  setSetup(null);
                } else {
                  setSetup({ ...setup, chosen });
                }
              }}
            >
              <span className="game-name" dir="auto">
                {named.label}
              </span>
              {named.hint && (
                <span className="game-tagline" dir="auto">
                  {named.hint}
                </span>
              )}
            </button>
          );
        })}
      </section>
    );
  }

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
            onClick={() =>
              askedOptions(info).length
                ? setSetup({ info, chosen: {} })
                : start(info, {})
            }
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
