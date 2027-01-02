// A tapped game that needs Hush Pro: a teaser for it, and what Pro opens. Only seen where the free limits hold (docs/DECISIONS.md #46).
// Nothing is for sale yet, so there is no price and no button to buy.
import { useEffect, useRef } from 'react';
import { MAX_PLAYERS, isLocked, type FreeLimits } from '@hush/shared';
import { arCount, texts, useLanguage, useTexts } from '@hush/sdk/language';
import { PHONE_GAMES } from './games.ts';
import { GAME_TEASERS } from './gameTeasers.ts';
import { gameName } from './gameText.ts';

const TEXT = texts(
  {
    title: 'Hush Pro',
    game: (name: string) => `${name} comes with Hush Pro.`,
    tooMany: (max: number) => `Free parties are for up to ${max} players.`,
    opens: `One player with Hush Pro opens every game for the whole room, up to ${MAX_PLAYERS} players.`,
    free: 'Free this week:',
    players: (max: number) => `Up to ${max} players.`,
    close: 'OK',
  },
  {
    title: 'برو',
    game: (name) => `لعبة «${name}» ضمن خطة برو.`,
    tooMany: (max) => `الحفلات المجانية حتى ${arCount(max, 'لاعب واحد', 'لاعبَين', 'لاعبين', 'لاعبًا')}.`,
    opens: `لاعب واحد لديه خطة برو يفتح جميع الألعاب لكل من في الغرفة، حتى ${arCount(MAX_PLAYERS, 'لاعب واحد', 'لاعبَين', 'لاعبين', 'لاعبًا')}.`,
    free: 'المجاني هذا الأسبوع:',
    players: (max) => `حتى ${arCount(max, 'لاعب واحد', 'لاعبَين', 'لاعبين', 'لاعبًا')}.`,
    close: 'حسنًا',
  },
);

interface Props {
  free: FreeLimits;
  /** The game that was tapped, and how many players are here. */
  gameId: string;
  playerCount: number;
}

/** Why this game can't start: it is not one of the free ones, or there are too many players. */
export function ProReason({ free, gameId, playerCount }: Props) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const info = PHONE_GAMES[gameId]?.info;
  return <p>{info && !free.games.includes(gameId) ? t.game(gameName(info, language)) : playerCount > free.players ? t.tooMany(free.players) : ''}</p>;
}

export function ProSheet({ onClose, ...props }: Props & { onClose: () => void }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ok.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  const game = PHONE_GAMES[props.gameId];
  const name = game ? gameName(game.info, language) : t.title;
  const names = props.free.games.flatMap((id) => (PHONE_GAMES[id] ? [gameName(PHONE_GAMES[id].info, language)] : []));
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet sticker pro-sheet" role="dialog" aria-modal="true" aria-label={name} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{name}</h2>
          <span className="tag pro">Pro</span>
        </div>
        {game && (
          <div className="pro-art">
            <game.Art />
          </div>
        )}
        <p className="pro-teaser">{GAME_TEASERS[props.gameId]?.[language]}</p>
        {/* The badge says it already, unless it is a free game with too many players. */}
        {!isLocked(props.free, props.gameId) && <ProReason {...props} />}
        <p>{t.opens}</p>
        <p className="pro-free">
          <b>{t.free}</b> {names.join(language === 'ar' ? '، ' : ', ')}. {t.players(props.free.players)}
        </p>
        <button data-back ref={ok} className="button" onClick={onClose}>
          {t.close}
        </button>
      </div>
    </div>
  );
}
