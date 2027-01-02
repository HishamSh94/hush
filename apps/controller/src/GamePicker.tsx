// The party leader's game list. Tapping a game either starts it for everyone or, if the game has
// choices (e.g. Quick Quiz: language, then category), asks them one screen at a time first.
import { useState } from "react";
import type { GameInfo, GameOption, PartyConnection } from "@hush/sdk";
import { openChoices } from "@hush/sdk/game";
import { LANGUAGE_OPTION, categoriesOff, gameIsOff, isLocked, type FreeLimits, type GameSwitches, type RoomLanguage } from "@hush/shared";
import { TONES, toneClass } from "@hush/theme";
import { PHONE_GAMES } from "./games.ts";
import { arCount, texts, useTexts } from "@hush/sdk/language";
import { gameName } from "./gameText.ts";
import { ProSheet } from "./ProInfo.tsx";

const TEXT = texts(
  {
    back: "Back",
    step: (n: number, of: number) => `${n} of ${of}`,
    pick: "Pick a game",
    vote: "Vote for the next game",
    voted: (n: number) => `${n} ${n === 1 ? "vote" : "votes"}`,
    needs: (n: number) => `Needs ${n}+ players`,
    upTo: (n: number) => `Up to ${n} players`,
    players: (min: number, max: number) => (min === max ? `${min} players` : `${min}–${max} players`),
  },
  {
    back: "رجوع",
    step: (n, of) => `${n} من ${of}`,
    pick: "اختر لعبة",
    vote: "صوّت للعبة القادمة",
    voted: (n) => arCount(n, "صوت واحد", "صوتان", "أصوات", "صوتًا"),
    needs: (n) => `تحتاج ${arCount(n, "لاعبًا واحدًا", "لاعبَين", "لاعبين", "لاعبًا")} على الأقل`,
    upTo: (n) => `حتى ${arCount(n, "لاعب واحد", "لاعبَين", "لاعبين", "لاعبًا")}`,
    players: (min, max) => (min === max ? arCount(min, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا') : `من ${min} إلى ${arCount(max, 'لاعب واحد', 'لاعبَين', 'لاعبين', 'لاعبًا')}`),
  },
);

interface Setup {
  info: GameInfo;
  /** The questions, fixed when the leader tapped the game (someone may join meanwhile). */
  options: readonly GameOption[];
  /** Choices made so far, option id -> choice id. */
  chosen: Record<string, string>;
}

/** The questions to ask for a game: not the language (the room's is used), nor those for fewer or more players. */
const askedOptions = (info: GameInfo, playerCount: number) =>
  (info.options ?? []).filter((o) => o.id !== LANGUAGE_OPTION && playerCount <= (o.maxPlayers ?? Infinity) && playerCount >= (o.minPlayers ?? 0));

export function GamePicker({
  connection,
  playerCount,
  language,
  votes,
  voter,
  off,
  free = null,
}: {
  connection: PartyConnection;
  playerCount: number;
  /** The room's language: games are played in it, and content names (e.g. categories) are shown in it. */
  language: RoomLanguage;
  /** Player id -> the game they would like. */
  votes: Record<string, string>;
  /** Set for everyone but the leader: tapping a game votes for it (again: takes the vote back). */
  voter?: string;
  /** What the owner of Hush Party switched off. */
  off?: GameSwitches | null;
  /** A room without Hush Pro: what it can play. Null: everything. */
  free?: FreeLimits | null | undefined;
}) {
  const t = useTexts(TEXT);
  const [setup, setSetup] = useState<Setup | null>(null);

  /** Tapped a game that needs Hush Pro: say what that is. */
  const [asked, setAsked] = useState("");
  const tooManyForFree = free !== null && playerCount > free.players;
  const needsPro = (id: string) => isLocked(free, id) || tooManyForFree;
  // The ones they can play come first.
  const games = Object.values(PHONE_GAMES).filter(({ info }) => !gameIsOff(off, info.id)).sort((a, b) => Number(isLocked(free, a.info.id)) - Number(isLocked(free, b.info.id)));

  const start = (info: GameInfo, options: Record<string, string>) =>
    connection.send({ type: "start", gameId: info.id, options });

  if (setup) {
    const { options } = setup;
    const step = options.findIndex((o) => !(o.id in setup.chosen));
    const option = options[step]!;
    const back = () => {
      if (step === 0) return setSetup(null);
      const previous = { ...setup.chosen };
      delete previous[options[step - 1]!.id];
      setSetup({ ...setup, chosen: previous });
    };
    const question = language === "ar" && option.labelAr ? option.labelAr : option.label;
    return (
      <section className="picker" aria-label={question}>
        <div className="setup-head">
          <button data-back className="setup-back" onClick={back} aria-label={t.back}>
            ‹
          </button>
          <p className="eyebrow">
            {gameName(setup.info, language)} · {t.step(step + 1, options.length)}
          </p>
        </div>
        <h2 className="setup-question">{question}</h2>
        {openChoices(option, categoriesOff(off, setup.info.id)).map((choice, i) => {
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
    <section className="picker" aria-label={voter ? t.vote : t.pick}>
      <p className="eyebrow">{voter ? t.vote : t.pick}</p>
      <div className="game-grid">
        {games.map(({ info, Art }) => {
          const locked = needsPro(info.id);
          const tooFew = playerCount < info.minPlayers;
          const tooMany = playerCount > info.maxPlayers;
          const count = Object.values(votes).filter((v) => v === info.id).length;
          const mine = voter !== undefined && votes[voter] === info.id;
          return (
            <button
              key={info.id}
              className={`game-tile sticker ${mine ? "voted" : ""} ${locked ? "locked" : ""}`}
              disabled={!voter && !locked && (tooFew || tooMany)}
              aria-pressed={voter ? mine : undefined}
              onClick={() => {
                if (locked) return setAsked(info.id);
                if (voter) return connection.send({ type: "vote", gameId: mine ? "" : info.id });
                const options = askedOptions(info, playerCount);
                if (options.length) setSetup({ info, options, chosen: {} });
                else start(info, {});
              }}
            >
              <Art />
              {isLocked(free, info.id) && <span className="game-tile-pro">Pro</span>}
              {count > 0 && <span className="game-tile-votes" aria-label={t.voted(count)}>👍 {count}</span>}
              <span className="game-tile-text">
                <span className="game-tile-name">{gameName(info, language)}</span>
                <span className="game-tile-line">
                  {tooFew
                    ? t.needs(info.minPlayers)
                    : tooMany
                      ? t.upTo(info.maxPlayers)
                      : t.players(info.minPlayers, info.maxPlayers)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {asked && free && <ProSheet free={free} gameId={asked} playerCount={playerCount} onClose={() => setAsked("")} />}
    </section>
  );
}
