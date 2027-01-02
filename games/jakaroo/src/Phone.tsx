// Jakaroo on the phone: pick a colour (and team), then your cards and your numbered marbles. On your turn:
// pick a card and a marble (either order; what can't move is greyed), pick the play if there are several
// (the TV highlights it), tap Play.
import { useEffect, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { TONES, toneClass, type Tone } from '@hush/theme';
import { useTapGuard } from '@hush/sdk/tap-guard';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { SUIT_SYMBOL, TEAM_NAMES, TEAM_NAMES_AR, type JakarooInput, type JakarooPrivate, type JakarooView, type MoveOption, type SeatView } from './types.ts';
import { CardFace, TURN_BEFORE } from './Tv.tsx';
import './jakaroo.css';

const TEXT = texts(
  {
    /** What each card does, shown when the player taps it. */
    cardHelp: {
      A: 'Bring a marble out onto your Base, or move 1 or 11',
      K: 'Bring a marble out, or move 13 and knock out every marble it passes',
      Q: 'Move 12',
      J: 'Swap one of your marbles with another marble on the track',
      '10': 'Move 10, or make the next player skip their turn (they burn a card)',
      '7': 'Move 7, or split the 7 between two of your marbles',
      '5': "Move any marble 5: yours, your partner's or an opponent's",
      '4': 'Move 4 backwards',
    } as Record<string, string>,
    move: (rank: string) => `Move ${rank}`,
    tone: { coral: 'Coral', teal: 'Green', yellow: 'Yellow', lavender: 'Lavender' } as Record<Tone, string>,
    team: TEAM_NAMES as readonly string[],
    title: 'Jakaroo',
    pickColour: 'Pick your colour',
    pickTeam: 'Pick your team (two each, partners sit opposite)',
    nobody: 'Nobody yet',
    start: 'Start',
    startNow: 'Start now',
    notAll: 'Not everyone has chosen: they get a free place.',
    leaderStarts: 'The party leader starts when everyone is ready',
    youWin: 'You win!',
    youLose: 'You lose',
    teamWins: (team: string) => `${team} wins!`,
    knocked: (n: number) => `You knocked out ${n} ${n === 1 ? 'marble' : 'marbles'}`,
    watch: 'Watch the TV!',
    yourTurn: 'Your turn!',
    turn: "'s turn",
    skippedBurn: 'You were skipped: pick a card to burn',
    noMoveBurn: 'No move possible: pick a card to burn',
    cardName: (rank: string, suit: string) => `${rank} of ${suit}`,
    cantMove: "This card can't move any marble right now.",
    tapToSee: 'Tap a card to see what it does. Your cards stay here.',
    whichMine: 'Which of your marbles?',
    swapWith: (mine: string) => `Swap ${mine.replace(/^Your/, 'your')} with…`,
    another: '‹ Another of your marbles',
    burn: 'Burn this card',
    play: 'Play',
    tapToPlay: 'Pick a card, then a marble (or the other way round)',
    marbles: 'Your marbles',
    out: 'Out',
    myMarble: (n: number) => `Your marble ${n}`,
    otherMarble: (name: string, n: number) => `${name}'s marble ${n}`,
    pickMarble: 'Now pick a marble',
    pickCard: 'Now pick a card',
    swapWithShort: 'Swap with',
  },
  {
    cardHelp: {
      A: 'أخرج كرة إلى قاعدتك، أو تحرّك 1 أو 11',
      K: 'أخرج كرة، أو تحرّك 13 وأطِح كل كرة تمرّ عليها',
      Q: 'تحرّك 12',
      J: 'بدّل إحدى كراتك مع كرة أخرى على المسار',
      '10': 'تحرّك 10، أو اجعل اللاعب التالي يخسر دوره (ويحرق ورقة)',
      '7': 'تحرّك 7، أو قسّم الـ7 بين كرتين من كراتك',
      '5': 'حرّك أي كرة 5: كرتك أو كرة شريكك أو كرة خصم',
      '4': 'تحرّك 4 للخلف',
    },
    move: (rank) => `تحرّك ${rank}`,
    tone: { coral: 'مرجاني', teal: 'أخضر', yellow: 'أصفر', lavender: 'بنفسجي' },
    team: TEAM_NAMES_AR,
    title: 'جاكارو',
    pickColour: 'اختر لونك',
    pickTeam: 'اختر فريقك (اثنان في كل فريق، والشريكان متقابلان)',
    nobody: 'لا أحد بعد',
    start: 'ابدأ',
    startNow: 'ابدأ الآن',
    notAll: 'لم يختر الجميع بعد: من لم يختر نختار له.',
    leaderStarts: 'يبدأ قائد الحفلة عندما يجهز الجميع',
    youWin: 'فزت!',
    youLose: 'خسرت',
    teamWins: (team) => `${team} يفوز!`,
    knocked: (n) => `أطحت ${n === 1 ? 'كرة واحدة' : n === 2 ? 'كرتين' : n <= 10 ? `${n} كرات` : `${n} كرة`}`,
    watch: 'انظر إلى التلفاز!',
    yourTurn: 'دورك!',
    turn: '',
    skippedBurn: 'خسرت دورك: اختر ورقة لتحرقها',
    noMoveBurn: 'لا حركة ممكنة: اختر ورقة لتحرقها',
    cardName: (rank, suit) => `${rank} ${suit}`,
    cantMove: 'هذه الورقة لا تحرّك أي كرة الآن.',
    tapToSee: 'اضغط على ورقة لترى ما تفعله. أوراقك تبقى هنا.',
    whichMine: 'أي كرة من كراتك؟',
    swapWith: (mine) => `بدّل ${mine} مع…`,
    another: '‹ كرة أخرى من كراتك',
    burn: 'احرق هذه الورقة',
    play: 'العب',
    tapToPlay: 'اختر ورقة ثم كرة (أو العكس)',
    marbles: 'كراتك',
    out: 'أخرج',
    myMarble: (n) => `كرتك ${n}`,
    otherMarble: (name, n) => `كرة ${name} ${n}`,
    pickMarble: 'الآن اختر كرة',
    pickCard: 'الآن اختر ورقة',
    swapWithShort: 'بدّل مع',
  },
);

export function JakarooPhone({ view, privateView, me, isLeader, send }: PhoneScreenProps<JakarooView | null, JakarooPrivate>) {
  const t = useTexts(TEXT);
  const toneNames = t.tone;
  const language = useLanguage();
  const send_ = (input: JakarooInput) => send(input);
  // "Start now" appears where the leader just tapped: a double tap must not skip the setup.
  const settled = useTapGuard(view?.stage);
  if (!view) return <div className="jk-phone" />;

  if (view.stage === 'setup') {
    const mine = privateView?.stage === 'setup' ? privateView : { tone: null, team: null };
    const takenBy = (t: Tone) => view.choices.find((c) => c.tone === t && c.id !== me.id);
    const teams = view.mode === '2v2';
    const members = (team: 0 | 1) => view.choices.filter((c) => c.team === team).map((c) => c.name);
    return (
      <div className="jk-phone">
        <h1>{t.title}</h1>
        <p className="jk-phone-note">{t.pickColour}</p>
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
                {other ? other.name : toneNames[t]}
              </button>
            );
          })}
        </div>
        {teams && (
          <>
            <p className="jk-phone-note">{t.pickTeam}</p>
            <div className="jk-teams-pick">
              {([0, 1] as const).map((team) => (
                <button
                  key={team}
                  className="jk-team-pick button secondary"
                  aria-pressed={mine.team === team}
                  disabled={mine.team !== team && members(team).length >= 2}
                  onClick={() => send_({ team })}
                >
                  {t.team[team]}
                  <span className="jk-team-members">{members(team).join(language === 'ar' ? '، ' : ', ') || t.nobody}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {isLeader ? (
          <>
            <button className="button" disabled={!settled} onClick={() => send_({ start: true })}>
              {view.ready ? t.start : t.startNow}
            </button>
            {!view.ready && <p className="jk-phone-note">{t.notAll}</p>}
          </>
        ) : (
          <p className="jk-phone-note">{t.leaderStarts}</p>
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
        <p className="jk-win-phone">{seat ? (won ? t.youWin : t.youLose) : t.teamWins(t.team[view.winner]!)}</p>
        <p className="jk-phone-note">{seat ? t.knocked(seat.knocks) : ''}</p>
      </div>
    );
  }

  const hand = privateView?.stage === 'play' ? privateView : null;
  if (!seat || !hand) return <p className="jk-phone-note">{t.watch}</p>;
  const turnName = view.seats[view.turn]?.name ?? '';
  return (
    <div className="jk-phone">
      <p className="jk-status">
        <span className="jk-dot" style={{ background: `var(--${seat.tone})` }} />
        {hand.myTurn ? t.yourTurn : <span>{TURN_BEFORE[language]}<bdi>{turnName}</bdi>{t.turn}</span>}
      </p>
      <Turn hand={hand} seats={view.seats} send={send_} />
    </div>
  );
}

/** One chip in the marble row: a marble on the board (its number), or "Out" (bring one out from Home). */
interface Chip {
  key: string;
  tone: Tone;
  /** The marble's number on the board, or null for "Out". */
  number: number | null;
  mine: boolean;
}

/**
 * Your turn: pick a card and a marble, in either order. Marbles a card can't move are greyed, and so are
 * cards that can't move the marble you picked. One possible play: it is chosen (the TV shows it); several
 * (an A: 1 or 11, a 7 split, a J's partner): pick one. Then Play.
 */
function Turn({ hand, seats, send }: { hand: Extract<JakarooPrivate, { stage: 'play' }>; seats: SeatView[]; send: (input: JakarooInput) => void }) {
  const t = useTexts(TEXT);
  const [card, setCard] = useState<number | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => {
    setCard(null);
    setPick(null);
  }, [hand.turn]);

  const me = hand.seat;
  const options = hand.myTurn ? hand.options : [];
  const has = (o: MoveOption, c: number | null, p: string | null) => (c === null || o.card === c) && (p === null || o.picks.includes(p));
  const can = (c: number | null, p: string | null) => options.some((o) => has(o, c, p));

  // The marble row: your marbles on the board (always, so you learn their numbers), "Out" when one can come
  // out, then any other marble a card can move (a partner's, or an opponent's with a 5).
  const chips: Chip[] = [];
  const add = (key: string) => {
    if (chips.some((c) => c.key === key)) return;
    if (key.startsWith('home.')) {
      const seat = Number(key.slice(5));
      chips.push({ key, tone: seats[seat]!.tone, number: null, mine: seat === me });
    } else {
      const [seat, marble] = key.split('.').map(Number) as [number, number];
      chips.push({ key, tone: seats[seat]!.tone, number: seats[seat]!.numbers?.[marble] ?? 0, mine: seat === me });
    }
  };
  const mySeat = seats[me];
  mySeat?.marbles
    .map((pos, marble) => ({ marble, no: mySeat.numbers?.[marble] ?? 0, pos }))
    .filter((m) => m.no > 0)
    .sort((a, b) => a.no - b.no)
    .forEach((m) => add(`${me}.${m.marble}`));
  const others = [...new Set(options.flatMap((o) => o.picks))].sort((a, b) => Number(b.startsWith(`home.${me}`)) - Number(a.startsWith(`home.${me}`)));
  others.forEach(add);

  // Tapping: a card or marble that doesn't fit what is already picked replaces it.
  function tapCard(c: number) {
    if (card === c) return setCard(null);
    setCard(c);
    if (!hand.myTurn) return;
    const keep = pick !== null && can(c, pick) ? pick : null;
    // Only one marble this card can move: pick it straight away.
    const picks = [...new Set(options.filter((o) => o.card === c).flatMap((o) => o.picks))];
    setPick(keep ?? (picks.length === 1 ? picks[0]! : null));
  }
  function tapChip(key: string) {
    if (pick === key) return setPick(null);
    setPick(key);
    if (card !== null && !can(card, key)) setCard(null);
  }

  // The card's plays: those for the picked marble, and those that need no marble (a 10's skip, a burn).
  const cardMoves = card === null ? [] : options.filter((o) => o.card === card);
  const fitting = pick === null ? [] : cardMoves.filter((o) => o.picks.includes(pick));
  const extra = cardMoves.filter((o) => o.picks.length === 0);
  const onlyExtra = cardMoves.length > 0 && cardMoves.length === extra.length;
  // One play to choose: choose it, so the TV shows it.
  const single = fitting.length === 1 ? fitting[0]! : onlyExtra && extra.length === 1 ? extra[0]! : null;
  useEffect(() => {
    if (single && hand.selected !== single.id) send({ select: single.id, turn: hand.turn });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [single?.id, hand.turn]);
  const selected = options.find((o) => o.id === hand.selected) ?? null;
  const shown = selected && (fitting.includes(selected) || extra.includes(selected)) ? selected : null;
  // Buttons when there is a choice to make: several plays for the marble, and the no-marble plays.
  const buttons = [...(fitting.length > 1 ? fitting : []), ...(single && onlyExtra ? [] : extra)];
  const needsMarble = card !== null && pick === null && cardMoves.some((o) => o.picks.length > 0);

  return (
    <>
      {hand.myTurn && hand.burn !== 'none' && <p className="jk-options-title">{hand.burn === 'skipped' ? t.skippedBurn : t.noMoveBurn}</p>}
      <div className="jk-hand">
        {hand.hand.map((c, i) => (
          <button
            key={`${hand.turn}-${i}`}
            className="jk-hand-btn"
            aria-pressed={card === i}
            data-unplayable={hand.myTurn && !can(i, pick)}
            onClick={() => tapCard(i)}
            aria-label={t.cardName(c.rank, SUIT_SYMBOL[c.suit])}
          >
            <CardFace card={c} />
          </button>
        ))}
      </div>
      {card !== null && hand.hand[card] && (
        <div className="jk-card-help">
          <strong>{hand.hand[card]!.rank}</strong> {t.cardHelp[hand.hand[card]!.rank] ?? t.move(hand.hand[card]!.rank)}
          {hand.myTurn && cardMoves.length === 0 && <span className="jk-card-help-no">{t.cantMove}</span>}
        </div>
      )}

      {chips.length > 0 && hand.burn === 'none' && (
        <section className="jk-marbles" aria-label={t.marbles}>
          <p className="jk-options-title">{t.marbles}</p>
          <div className="jk-marble-row">
            {chips.map((chip) => {
              const able = hand.myTurn && can(card, chip.key);
              return (
                <button
                  key={chip.key}
                  className={`jk-chip ${chip.mine ? '' : 'other'}`}
                  aria-pressed={pick === chip.key}
                  disabled={!able}
                  onClick={() => tapChip(chip.key)}
                  aria-label={chip.number === null ? t.out : chip.mine ? t.myMarble(chip.number) : t.otherMarble(seats[Number(chip.key.split('.')[0])]?.name ?? '', chip.number)}
                >
                  <span className="jk-chip-ball" style={{ background: `var(--${chip.tone})` }}>
                    {chip.number ?? '+'}
                  </span>
                  {chip.number === null && <span className="jk-chip-text">{t.out}</span>}
                  {chip.number !== null && !chip.mine && <bdi className="jk-chip-text">{seats[Number(chip.key.split('.')[0])]?.name}</bdi>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {hand.myTurn && needsMarble && <p className="jk-phone-note">{t.pickMarble}</p>}
      {hand.myTurn && buttons.length > 0 && (
        <div className="jk-options">
          {buttons.map((o) => (
            <button key={o.id} className="jk-option" aria-pressed={hand.selected === o.id} onClick={() => send({ select: o.id, turn: hand.turn })}>
              {o.swap && pick !== null ? `${t.swapWithShort} ${o.swap.theirs}` : o.label}
            </button>
          ))}
        </div>
      )}
      {hand.myTurn && shown && !buttons.includes(shown) && shown.kind !== 'burn' && <p className="jk-chosen">{shown.label}</p>}

      {hand.myTurn && shown && (
        <button className="button" onClick={() => send({ play: shown.id, turn: hand.turn })}>
          {shown.kind === 'burn' ? t.burn : t.play}
        </button>
      )}
      {hand.myTurn && card === null && <p className="jk-phone-note">{pick === null ? t.tapToPlay : t.pickCard}</p>}
      {!hand.myTurn && card === null && <p className="jk-phone-note">{t.tapToSee}</p>}
    </>
  );
}
