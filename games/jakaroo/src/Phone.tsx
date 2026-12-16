// Jakaroo on the phone: pick a colour (and team), then your cards. On your turn: tap a card, pick what
// it does (the TV highlights it), tap Play. The J asks which of your marbles, then which to swap with;
// when only one swap is possible it happens straight away.
import { useEffect, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { TONES, toneClass, type Tone } from '@hush/theme';
import { TEAM_NAMES, type JakarooInput, type JakarooPrivate, type JakarooView, type MoveOption } from './types.ts';
import { CardFace } from './Tv.tsx';
import './jakaroo.css';

/** What each card does, shown when the player taps it. */
const CARD_HELP: Record<string, string> = {
  A: 'Bring a marble out onto your Base, or move 1 or 11',
  K: 'Bring a marble out, or move 13 and knock out every marble it passes',
  Q: 'Move 12',
  J: 'Swap one of your marbles with another marble on the track',
  '10': 'Move 10, or make the next player skip their turn (they burn a card)',
  '7': 'Move 7, or split the 7 between two of your marbles',
  '5': 'Move any marble 5: yours, your partner\'s or an opponent\'s',
  '4': 'Move 4 backwards',
};
const cardHelp = (rank: string) => CARD_HELP[rank] ?? `Move ${rank}`;

const TONE_NAME: Record<Tone, string> = { coral: 'Coral', teal: 'Teal', yellow: 'Yellow', lavender: 'Lavender' };

export function JakarooPhone({ view, privateView, me, isLeader, send }: PhoneScreenProps<JakarooView | null, JakarooPrivate>) {
  const send_ = (input: JakarooInput) => send(input);
  if (!view) return <div className="jk-phone" />;

  if (view.stage === 'setup') {
    const mine = privateView?.stage === 'setup' ? privateView : { tone: null, team: null };
    const takenBy = (t: Tone) => view.choices.find((c) => c.tone === t && c.id !== me.id);
    const teams = view.mode === '2v2';
    const members = (team: 0 | 1) => view.choices.filter((c) => c.team === team).map((c) => c.name);
    return (
      <div className="jk-phone">
        <h1>Jakaroo</h1>
        <p className="jk-phone-note">Pick your colour</p>
        <div className="jk-tones">
          {TONES.map((t) => {
            const other = takenBy(t);
            return (
              <button
                key={t}
                className={`jk-tone ${toneClass(t)}`}
                aria-pressed={mine.tone === t}
                disabled={!!other}
                onClick={() => send_({ tone: t })}
              >
                {other ? other.name : TONE_NAME[t]}
              </button>
            );
          })}
        </div>
        {teams && (
          <>
            <p className="jk-phone-note">Pick your team (two each, partners sit opposite)</p>
            <div className="jk-teams-pick">
              {([0, 1] as const).map((team) => (
                <button
                  key={team}
                  className="jk-team-pick button secondary"
                  aria-pressed={mine.team === team}
                  disabled={mine.team !== team && members(team).length >= 2}
                  onClick={() => send_({ team })}
                >
                  {TEAM_NAMES[team]}
                  <span className="jk-team-members">{members(team).join(', ') || 'Nobody yet'}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {isLeader ? (
          <button className="button" disabled={!view.ready} onClick={() => send_({ start: true })}>
            {view.ready ? 'Start' : 'Waiting for everyone…'}
          </button>
        ) : (
          <p className="jk-phone-note">The party leader starts when everyone has chosen.</p>
        )}
      </div>
    );
  }

  const seatIndex = view.seats.findIndex((s) => s.id === me.id);
  const seat = view.seats[seatIndex];

  if (view.stage === 'over') {
    const won = seat?.team === view.winner;
    return (
      <div className="jk-phone">
        <p className="jk-win-phone">{seat ? (won ? 'You win!' : 'You lose') : `${TEAM_NAMES[view.winner]} wins!`}</p>
        <p className="jk-phone-note">{seat ? `You knocked out ${seat.knocks} ${seat.knocks === 1 ? 'marble' : 'marbles'}` : ''}</p>
      </div>
    );
  }

  const hand = privateView?.stage === 'play' ? privateView : null;
  if (!seat || !hand) return <p className="jk-phone-note">Watch the TV!</p>;
  const turnName = view.seats[view.turn]?.name ?? '';
  return (
    <div className="jk-phone">
      <p className="jk-status">
        <span className="jk-dot" style={{ background: `var(--${seat.tone})` }} />
        {hand.myTurn ? 'Your turn!' : <><bdi>{turnName}</bdi>&rsquo;s turn</>}
      </p>
      <Turn hand={hand} send={send_} />
    </div>
  );
}

function Turn({ hand, send }: { hand: Extract<JakarooPrivate, { stage: 'play' }>; send: (input: JakarooInput) => void }) {
  const [card, setCard] = useState<number | null>(null);
  /** J, step 1: the player's marble chosen (its label). */
  const [jMine, setJMine] = useState<string | null>(null);
  useEffect(() => {
    setCard(null);
    setJMine(null);
  }, [hand.turn]);

  const optionsFor = (c: number) => hand.options.filter((o) => o.card === c);
  const select = (o: MoveOption) => send({ select: o.id, turn: hand.turn });

  function tapCard(c: number) {
    const opts = optionsFor(c);
    setJMine(null);
    // Not your turn, or this card can't move anything now: just show what it does.
    if (!hand.myTurn || opts.length === 0) return setCard(card === c ? null : c);
    // A J with only one possible swap: swap straight away.
    if (opts.length === 1 && opts[0]!.kind === 'swap') return send({ play: opts[0]!.id, turn: hand.turn });
    setCard(c);
    if (opts.length === 1) select(opts[0]!);
    // A J with only one of your marbles to swap: skip to "with which?".
    const mines = [...new Set(opts.filter((o) => o.swap).map((o) => o.swap!.mine))];
    if (mines.length === 1) setJMine(mines[0]!);
  }

  const opts = card === null ? [] : optionsFor(card);
  const swaps = opts.filter((o) => o.swap);
  const mines = [...new Set(swaps.map((o) => o.swap!.mine))];
  const selected = hand.options.find((o) => o.id === hand.selected && o.card === card) ?? null;

  return (
    <>
      {hand.myTurn && hand.burn !== 'none' && (
        <p className="jk-options-title">
          {hand.burn === 'skipped' ? 'You were skipped: pick a card to burn' : 'No move possible: pick a card to burn'}
        </p>
      )}
      <div className="jk-hand">
        {hand.hand.map((c, i) => (
          <button
            key={`${hand.turn}-${i}`}
            className="jk-hand-btn"
            aria-pressed={card === i}
            data-unplayable={hand.myTurn && optionsFor(i).length === 0}
            onClick={() => tapCard(i)}
            aria-label={`${c.rank} of ${c.suit}`}
          >
            <CardFace card={c} />
          </button>
        ))}
      </div>
      {card !== null && hand.hand[card] && (
        <div className="jk-card-help">
          <strong>{hand.hand[card]!.rank}</strong> {cardHelp(hand.hand[card]!.rank)}
          {hand.myTurn && opts.length === 0 && <span className="jk-card-help-no">This card can't move any marble right now.</span>}
        </div>
      )}
      {!hand.myTurn && card === null && <p className="jk-phone-note">Tap a card to see what it does. Your cards stay here.</p>}

      {hand.myTurn && card !== null && swaps.length > 0 && (
        <div className="jk-options">
          {jMine === null ? (
            <>
              <p className="jk-options-title">Which of your marbles?</p>
              {mines.map((m) => (
                <button key={m} className="jk-option" onClick={() => setJMine(m)}>
                  {m}
                </button>
              ))}
            </>
          ) : (
            <>
              <p className="jk-options-title">Swap {jMine.replace(/^Your/, 'your')} with…</p>
              {swaps
                .filter((o) => o.swap!.mine === jMine)
                .map((o) => (
                  <button key={o.id} className="jk-option" aria-pressed={hand.selected === o.id} onClick={() => select(o)}>
                    {o.swap!.theirs}
                  </button>
                ))}
              {mines.length > 1 && (
                <button className="jk-option" onClick={() => setJMine(null)}>
                  ‹ Another of your marbles
                </button>
              )}
            </>
          )}
        </div>
      )}

      {hand.myTurn && card !== null && swaps.length === 0 && opts.length > 0 && opts[0]!.kind !== 'burn' && (
        <div className="jk-options">
          {opts.map((o) => (
            <button key={o.id} className="jk-option" aria-pressed={hand.selected === o.id} onClick={() => select(o)}>
              {o.label}
            </button>
          ))}
        </div>
      )}

      {hand.myTurn && selected && (
        <button className="button" onClick={() => send({ play: selected.id, turn: hand.turn })}>
          {selected.kind === 'burn' ? 'Burn this card' : 'Play'}
        </button>
      )}
      {hand.myTurn && card === null && <p className="jk-phone-note">Tap a card to see what it can do</p>}
    </>
  );
}
