// Jakaroo on the phone: pick a colour (and team), then your cards. On your turn: tap a card, pick what
// it does (the TV highlights it), tap Play. The J asks which of your marbles, then which to swap with;
// when only one swap is possible it happens straight away.
import { useEffect, useState } from 'react';
import type { PhoneScreenProps } from '@hush/sdk';
import { TONES, toneClass, type Tone } from '@hush/theme';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { SUIT_SYMBOL, TEAM_NAMES, TEAM_NAMES_AR, type JakarooInput, type JakarooPrivate, type JakarooView, type MoveOption } from './types.ts';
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
    tone: { coral: 'Coral', teal: 'Teal', yellow: 'Yellow', lavender: 'Lavender' } as Record<Tone, string>,
    team: TEAM_NAMES as readonly string[],
    title: 'Jakaroo',
    pickColour: 'Pick your colour',
    pickTeam: 'Pick your team (two each, partners sit opposite)',
    nobody: 'Nobody yet',
    start: 'Start',
    waitingAll: 'Waiting for everyone…',
    leaderStarts: 'The party leader starts when everyone has chosen.',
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
    tapToPlay: 'Tap a card to see what it can do',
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
    tone: { coral: 'مرجاني', teal: 'فيروزي', yellow: 'أصفر', lavender: 'بنفسجي' },
    team: TEAM_NAMES_AR,
    title: 'جاكارو',
    pickColour: 'اختر لونك',
    pickTeam: 'اختر فريقك (اثنان في كل فريق، والشريكان متقابلان)',
    nobody: 'لا أحد بعد',
    start: 'ابدأ',
    waitingAll: 'ننتظر الجميع…',
    leaderStarts: 'يبدأ قائد الحفلة عندما يختار الجميع.',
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
    tapToPlay: 'اضغط على ورقة لترى ما تستطيع فعله',
  },
);

export function JakarooPhone({ view, privateView, me, isLeader, send }: PhoneScreenProps<JakarooView | null, JakarooPrivate>) {
  const t = useTexts(TEXT);
  const toneNames = t.tone;
  const language = useLanguage();
  const send_ = (input: JakarooInput) => send(input);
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
          <button className="button" disabled={!view.ready} onClick={() => send_({ start: true })}>
            {view.ready ? t.start : t.waitingAll}
          </button>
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
        {hand.myTurn ? t.yourTurn : <>{TURN_BEFORE[language]}<bdi>{turnName}</bdi>{t.turn}</>}
      </p>
      <Turn hand={hand} send={send_} />
    </div>
  );
}

function Turn({ hand, send }: { hand: Extract<JakarooPrivate, { stage: 'play' }>; send: (input: JakarooInput) => void }) {
  const t = useTexts(TEXT);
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
          {hand.burn === 'skipped' ? t.skippedBurn : t.noMoveBurn}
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
            aria-label={t.cardName(c.rank, SUIT_SYMBOL[c.suit])}
          >
            <CardFace card={c} />
          </button>
        ))}
      </div>
      {card !== null && hand.hand[card] && (
        <div className="jk-card-help">
          <strong>{hand.hand[card]!.rank}</strong> {t.cardHelp[hand.hand[card]!.rank] ?? t.move(hand.hand[card]!.rank)}
          {hand.myTurn && opts.length === 0 && <span className="jk-card-help-no">{t.cantMove}</span>}
        </div>
      )}
      {!hand.myTurn && card === null && <p className="jk-phone-note">{t.tapToSee}</p>}

      {hand.myTurn && card !== null && swaps.length > 0 && (
        <div className="jk-options">
          {jMine === null ? (
            <>
              <p className="jk-options-title">{t.whichMine}</p>
              {mines.map((m) => (
                <button key={m} className="jk-option" onClick={() => setJMine(m)}>
                  {m}
                </button>
              ))}
            </>
          ) : (
            <>
              <p className="jk-options-title">{t.swapWith(jMine)}</p>
              {swaps
                .filter((o) => o.swap!.mine === jMine)
                .map((o) => (
                  <button key={o.id} className="jk-option" aria-pressed={hand.selected === o.id} onClick={() => select(o)}>
                    {o.swap!.theirs}
                  </button>
                ))}
              {mines.length > 1 && (
                <button className="jk-option" onClick={() => setJMine(null)}>
                  {t.another}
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
          {selected.kind === 'burn' ? t.burn : t.play}
        </button>
      )}
      {hand.myTurn && card === null && <p className="jk-phone-note">{t.tapToPlay}</p>}
    </>
  );
}
