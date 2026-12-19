# Jakaroo: design (version 3, with the owner's answers, 2026-12-17)

Our own version of the traditional marbles-and-cards race played across the Arab world. Own board,
own look, own rule choices: nothing is copied from any app. Name chosen by the owner: **Jakaroo**.

![The board](jakaroo-board.svg)

The board above is drawn by `jakaroo-board.mjs` from the same layout the game will use (it shows an
example position). Pop Party style: butter board, ink outlines, hard shadows, one tone per seat
(seat 1 coral, 2 teal, 3 yellow, 4 lavender).

## 1. The board

- A round board with an octagon in the middle (the last played card shows there) and four arms.
- **Track:** 76 squares in one loop, played **clockwise** (the small arrows at the arm tips).
  Each seat's part: 7 squares up the arm, the **tip**, 7 squares down, 4 squares around the middle
  to the next arm.
- **The board follows a real wooden Jakaroo board:** an octagon; each player's side has 19 squares:
  the **Base** (unnumbered, in a corner), then squares 1 to 18 (three inwards, a straight row, out to
  the edge, along the edge to the next player's Base).
- **Home:** each player's marbles start in the round pocket beside their side, close to the Base,
  with the player's name and avatar under it.
- **Base:** the corner square, a plain double ring (not in the marble colour, so a marble standing on
  it is easy to see). A marble that comes out of Home lands here.
- **Seats on the TV:** the first player at the bottom, the next ones clockwise (left, top, right), so in
  1 v 1 the two players sit at the bottom and the top.
- **Safe lane:** four holes that branch off the previous player's square 17, two before the player's
  own Base. A marble goes round the board (74 squares from its Base to that 17), then turns into its
  Safe lane. Square 17 is the end: your own or your partner's cards never take your marble on to 18
  (owner rule 2026-12-17). Only an opponent's 5 can push it onto 18 or beyond; from there it goes on
  round the board, through its own Base, unless a marble standing on that Base blocks it.
- **Marbles have no numbers.** Each player's marbles have their own colour. **Each player picks their
  colour** at the start (coral, teal, yellow or lavender; first come, first served).
- **Beside each Safe lane:** the name and avatar of the player who owns it.
- A phone names a marble by where it is ("Your marble (12 from Safe)", "Omar's marble (on Base)").
  Tapping an option highlights that marble and its landing square on the TV before you press Play.

## 2. Modes and options

The party leader picks these in the game options:

| Mode | Players | Seats |
|---|---|---|
| **2 v 2** | 4 people; partners sit opposite (coral + yellow against teal + lavender) | all four arms |
| **1 v 1** | 2 people; opponents sit opposite (coral against yellow) | two opposite arms |
| **1 v Computer** | 1 person against the computer, opposite | two opposite arms |

| Length | Marbles each | Safe holes |
|---|---|---|
| **Normal** (about 20 to 35 min with 4 players) | 4 | 4 |
| **Short** | 2 | 2 (the two holes nearest the tip; the other two are not drawn) |

- **The mode follows the number of players:** 1 player = 1 v Computer, 2 = 1 v 1, 4 = 2 v 2,
  3 = 2 v 2 with the computer as the fourth player.
- **Start of the game:** each player picks a colour on their phone, and in 2 v 2 also a team (two per
  team). The leader taps Start when everyone has chosen; after 45 seconds anyone who hasn't chosen gets
  a free colour and team. Team 1 sits on two opposite arms, Team 2 on the other two.
- 2 v 2 needs 4 players, so on the free plan (2 players) a room plays 1 v 1 or 1 v Computer;
  2 v 2 needs a Hush Pro player in the room (docs/DECISIONS.md #22).

## 3. Cards and turns

- A normal 52-card deck, no jokers, shuffled by the server.
- **One 52-card deck lasts three deals: 4 cards each, then 4, then 5.** Then a fresh shuffled deck and
  again. Turns go clockwise, one card per turn, until all hands are empty; then the next deal.
  **A random player starts the first deal**; each next deal starts with the next player clockwise.
  The TV and phones show whose turn it is ("Omar's turn") and the deal ("Deal 2 of 3").
- **Tapping any card on the phone shows what it does**, even when it isn't your turn.
- **Knock-out:** a POW! star bursts where the marble was hit, the marble spins back Home, with a
  cartoon bonk-and-boing sound.
- On your turn you **must** play a card. You can't skip.
- **No legal move with any card: you burn one card** (you choose it; it is thrown away face up,
  nothing moves). If any card has a legal move, you must play a card with a move.
- Turn timer: 30 seconds. When it runs out, **the server plays for you**: it picks one of your cards
  and its move the same way the computer player would (section 6). Only if no card has a legal move
  does it burn a card.

### What every card does

| Card | Effect |
|---|---|
| **A** | Bring a marble out of Home onto your Base, **or** move 1, **or** move 11 |
| **K** | Bring a marble out of Home onto your Base, **or** move 13 and **knock out every marble it passes** (see below) |
| **Q** | Move 12 |
| **J** | Swap one of your marbles on the track with any other marble on the track (partner's or opponent's) |
| **10** | **Either** move 10, **or** the next player loses their next turn and must burn one card |
| **9, 8, 6, 3, 2** | Move that many squares forward |
| **7** | Move 7, which you may split between **two** of your marbles (for example 4 + 3) |
| **5** | Move **any** marble on the track 5 forward: yours, your partner's or an opponent's (only yours and your partner's can be pushed into Safe) |
| **4** | Move one of your marbles **backwards** 4 |

- When a card can be used more than one way (A, K, 10, 7, 5), the phone asks which.

### Passing and blocking (owner's rule)

- Your marble **can pass** any opponent's or partner's marble.
- Your marble **can't pass your own marble** (forwards or backwards), and can't finish on it.
- **A marble on its own Base blocks everyone:** no marble can pass it or land on it, and it can't
  be swapped or moved by others, until its owner moves it off.
- **There are no half moves.** A card moves a marble its full count or not at all. If the count
  would take a marble past a blocking marble (your own, or one on its Base), that card **can't be
  used on that marble**: it doesn't stop on the square before. Example: a marble on its Base is 3
  squares ahead of yours and you hold an 8: the 8 can't move that marble. If no card in your hand
  can move any marble, you burn a card.
- You can't bring a marble out while one of your own marbles is on your Base. If someone else's
  marble is on your Base (passing through), bringing yours out knocks it out.

### Knocking out

- Finish your move on a square with an opponent's **or partner's** marble: that marble goes back to
  its Home.
- **The King moving 13** also knocks out **every** opponent's or partner's marble it passes. Like
  every move, it still can't pass your own marble or a marble on its own Base, so the King can't
  be used through those.

### The special cards in detail

- **5 on another marble:** the moved marble follows its owner's rules (it can't pass its owner's
  other marbles or any marble on its Base) and knocks out what it lands on. It can't move a marble
  that stands on its own Base (protected), or marbles in Home or Safe.
  - **Your own or your partner's marble:** the 5 can push it into its Safe lane, with the exact count
    like any move.
  - **An opponent's marble:** the 5 can **never** push it into its Safe lane; if it reaches its Safe
    entrance it is pushed **past** it, onto its Base side, and must go round the board again. This is
    the only way a marble ever goes past its own Safe entrance: your own cards must take it in, with
    the exact count, and a marble in the first Safe hole blocks the way until it moves deeper.
- **10 skip:** the next player in turn order (always an opponent) loses their next turn and burns a
  card of their choice. If their hand is empty, the skip carries to their first turn of the next deal.
- **J swap:** both marbles must be on the track, not in Home or Safe, and neither may be on its own
  Base. You can't swap two of your own marbles.
- **7 split:** each part is a separate move with all the rules above; both parts must be legal.
  If you can only use part of it, the 7 can't be played that way.
- **4 backwards:** going backwards never enters a Safe lane. A marble can go back past its own Base
  (if no marble stands on that Base).

### Entering Safe (owner's rule)

- A marble enters its Safe lane only from **its own tip**, with the **exact** count: it must end on
  a free hole of the lane.
- **Marbles already in the lane count:** a marble can't pass its own marbles, so the farthest hole it
  can reach is the one before the first taken hole. Example: the two deepest holes are taken; a
  marble 1 square before the tip needs exactly a 2 (first hole) or a 3 (second hole); a 4 or 5
  can't move that marble.
- A marble that reaches its own tip never goes round again: it waits there or enters the lane.
- A marble inside the lane may move deeper with an exact card.

### Finishing and partners

- When all your marbles are in Safe, you keep playing: your cards now move **your partner's**
  marbles as if they were yours (including bringing them out with A or K).
- **The game ends** when one team has all its marbles in Safe (2 v 2: 8 marbles, or 4 in a short
  game; 1 v 1: 4, or 2 in a short game). That team wins.
- Results: the winners, plus fun lines such as each player's knock-outs ("Sara knocked out 5 marbles").

## 4. Pause (every game, new for the platform)

- **Pause** sits beside **End game** on the leader's phone, in every game (built 2026-12-17).
- Paused: every timer stops (turn timers, phase timers, the computer player), the TV shows a big
  "Paused" card, phones show "Paused by the leader" and can't send moves.
- The leader taps **Resume**: the timers continue from where they stopped.
- Built into the Game SDK's engine, so every game gets it without changes of its own.

## 5. Screens

### TV (host)

- The board, big, in the middle, with player names and avatars beside their arms and the team names
  at the top.
- **Whose turn:** that player's arm glows, with the turn timer next to the name.
- The **last played card** sits in the centre octagon, big, in the player's tone.
- **Moves animate:** the marble hops square by square, with a sound; a knock-out sends the marble
  flying back to its Home with a bigger sound; a King "sweep" knocks out marbles one after another.
- **Never shows anyone's cards**, only how many each player holds (small card backs).
- "Skipped!" and "Burned a card" show as a short banner over the player's name.

### Phone (controller)

- **Your cards** (up to 4), big, at the bottom. Cards with no legal move are dimmed.
- **Tap a card, then pick the move** from big buttons the server prepares, written as a result:
  - "Your marble (on Base): forward 8"
  - "Your marble (30 from Safe): forward 8, knocks out Omar's marble!"
  - "Bring out a marble"
  - (10) "Your marble (20 from Safe): forward 10" / "Make Omar skip a turn"
  - (5) "Your marble (9 from Safe): forward 5" / "Ali's marble (3 from Safe): into Safe!" / "Omar's marble (40 from Safe): forward 5"
  - (J) first "Which of your marbles?", then "Swap with…" (each step skipped when there is only one
    choice; if only one swap is possible at all, tapping the J swaps straight away)
  - (7) "Your marble (7 from Safe): into Safe!" / "Your marble (on Base) 4 + your marble (50 from Safe) 3" / … every legal split
  - (K) "Your marble (60 from Safe): forward 13, knocks out 2 marbles!"
- While a button is pressed, the TV highlights that marble and where it would land. One tap on
  **Play** sends it.
- Nothing legal: "No move possible: choose a card to burn."
- Not your turn: your cards stay visible (dimmed) so you can plan, plus "Waiting for Sara…".
- The phone never shows the board: the TV is the board, and old small phones stay fast.

## 6. Computer player

- Runs inside the game's rules on the server (no new service, no cost), with a 1 to 2 second pause
  so everyone sees its move on the TV.
- The same choice is used when a person's turn timer runs out (the server plays for them).
- Picks among its legal moves by simple priorities: get a marble into Safe; knock out an opponent's
  marble close to its Safe; bring a marble out; make the safest move; avoid stopping just in front
  of an opponent's marble; use the 10 skip when the opponent is close to finishing; burn its weakest
  card when it must.
- One level ("Normal") for now.

## 7. How it fits the platform

- Folder `games/jakaroo/`: `rules.ts` (server referee: deck, turns, every legal move, the computer),
  `Tv.tsx`, `Phone.tsx`, `info.ts`, tests. Registered in the three `games.ts` files.
- The server works out every legal move for the player whose turn it is and sends it only to that
  phone. The phone picks one; the server checks it again.
- Reconnect: a phone that sleeps gets its hand and its turn back.
- The board is SVG, sized for the TV (readable from 3 m); no PixiJS needed.
- Tests: every card; passing and blocking (own marbles, Base); knock-outs including the King sweep;
  no half moves; the 5 on other marbles (partner's into Safe yes, opponent's never, not off a Base); swaps; the 7 split; exact Safe entry with
  marbles already inside; the 10 skip and burning; partner play after finishing; short game; the win;
  pause; the timeout move; the computer never making an illegal move; full games of computer against computer.

## 8. Build order

1. Pause for every game (Game SDK + leader menu + TV/phone "Paused"), with tests.
2. Jakaroo rules (server) and the computer player, with tests, before any screen.
3. TV board and animations.
4. Phone cards and move buttons.
5. Play-test: 1 v Computer first, then 1 v 1, then 2 v 2 with robots, then the owner on real devices.

## Note on the name

"Jakaroo" is the name of a traditional game, like Ludo, so it should be free to use. Before the Play
Store launch (Phase 2) the owner should still check that nobody has registered it as a trademark for
games.
