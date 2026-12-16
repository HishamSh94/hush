# Marble race with cards: design (draft for the owner's review)

Working name: **Marbles** (the final name is still to choose, see the end). Our own version of the
traditional marbles-and-cards race played across the Arab world. Own name, own board, own look, own
rule choices: nothing is copied from any app.

![The board](marbles-board.svg)

The board above is drawn by `marbles-board.mjs` from the same layout the game will use (it shows an
example position). Pop Party style: butter board, ink outlines, hard shadows, one tone per seat
(seat 1 coral, 2 teal, 3 yellow, 4 lavender).

## 1. The board

- A round board with an octagon in the middle (the played card shows there) and four arms.
- **Track:** 76 squares in one loop, played **clockwise** (the small arrows at the arm tips).
  Each seat's part of the track: 7 squares up the arm, the **tip**, 7 squares down, 4 squares around
  the middle to the next arm (19 per seat).
- **Home:** each seat's four marbles start in the round pocket in the corner beside its arm.
- **Base:** the big coloured square at the bottom of the arm, next to the pocket. A marble that comes
  out of Home lands here.
- **Safe lane:** the four coloured holes in the middle of each arm. A marble goes round the whole board
  (69 squares from Base to its own tip), and from its own tip turns into its Safe lane.
- **Marbles are numbered 1 to 4** on the TV, so a phone can name them ("Marble 2").

## 2. Modes

| Mode | Players | Board |
|---|---|---|
| **2 v 2** | 4 people, partners sit opposite (coral + yellow against teal + lavender) | all four arms |
| **1 v 1** | 2 people | opposite arms (coral against yellow) |
| **1 v Computer** | 1 person against the computer | opposite arms |

- The party leader picks the mode in the game options. The teams for 2 v 2 come from the leader's
  team picker that the platform already has.
- 2 v 2 needs 4 players, so a room on the free plan (2 players) plays 1 v 1 or 1 v Computer;
  2 v 2 needs a Hero in the room (docs/DECISIONS.md #22).
- Proposal: in 2 v 2 the computer can fill an empty seat (3 people + computer).

## 3. Cards and turns

- A normal 52-card deck, no jokers, shuffled by the server.
- **Each deal: 4 cards to every player.** Players take turns clockwise, one card per turn, until all
  hands are empty; then a new deal. When the deck runs out, all played cards are shuffled back in.
  The first player moves one seat clockwise every deal.
- On your turn you **must** play one card. You can't skip.
- **No legal move with any card: you burn one card** (you choose which; it is thrown away face up,
  nothing moves). If every card in your hand has a legal move, you must make one.
- Turn timer: 30 seconds. When it runs out, the server burns your first card for you.
  (Server-side, like every game timer.)

### What every card does

| Card | Effect |
|---|---|
| **A** | Bring a marble out of Home onto your Base, **or** move 1, **or** move 11 |
| **K** | Bring a marble out of Home onto your Base, **or** move 13 |
| **Q** | Move 12 |
| **J** | Swap one of your marbles on the track with any other marble on the track (see protections) |
| **10** | **Either** move 10, **or** the next player loses their next turn and must burn one card |
| **9, 8, 6, 3, 2** | Move that many squares forward |
| **7** | Move 7, which you may split between **two** of your marbles (for example 4 + 3) |
| **5** | Move 5 |
| **4** | Move **backwards** 4 |

- When a card can be used more than one way (A, K, 10, 7), the phone asks which.
- 10 "skip" option: the next player in turn order (an opponent in 2 v 2) loses their next turn and
  burns a card of their choice from their hand. If their hand is empty it does nothing more.

### Moving rules

- **Knock out:** finish your move on a square with any other marble (opponent's **or partner's**)
  and that marble goes back to its Home. You can't finish on your own marble.
- **Protected Base:** a marble standing on **its own** Base can't be knocked out, swapped or
  jumped over by anyone. It blocks the track there until it moves on.
- You **can** jump over all other marbles.
- **Backwards (4):** any of your marbles on the track can go back 4, also past its own Base.
  Useful to knock out a marble just behind you. Going backwards never enters a Safe lane.
- **Swap (J):** both marbles must be on the track: not in Home, not in Safe, and the other marble
  not on its own Base. Your marble on your own Base can't be swapped either.
- **The 7 split:** each part is a separate move with all the rules above; both parts must be legal.
  If you can only use part of it, you can't play the 7 (burn instead, or play another card).

### Entering Safe (owner's rule 3)

- A marble enters its Safe lane only from **its own tip**, and only with the **exact** count:
  it must end its move on a free hole of the lane.
- **Marbles already in the lane count:** a marble can't jump over a marble in the lane, so the
  farthest hole it can reach is the one just before the first taken hole. Example: two marbles
  already fill the two deepest holes; a marble 1 square before the tip needs exactly a 2 (tip +
  first hole) or a 3 (second hole). A 4 or 5 doesn't fit, so that card can't move that marble.
- A marble that reaches its own tip never goes round again: it waits there or enters the lane.
- A marble inside the lane may move deeper with an exact card (no jumping over).

### Finishing and partners (owner's rule 4)

- When all four of your marbles are in Safe, you keep playing: your cards move **your partner's**
  marbles (including bringing them out with A or K).
- **The game ends** when one team has all 8 marbles in Safe (1 v 1: all 4). That team wins.
- Result screen: the winners, plus each player's knock-outs, as a fun line ("Sara knocked out 5
  marbles").

## 4. Screens

### TV (host)

- The board, big, in the middle of the screen, with the player names and avatars beside their arms
  and the team names at the top.
- **Whose turn:** that player's arm glows and their name says "Your turn" with the turn timer.
- The **last played card** sits in the centre octagon, in big type, with the player's tone.
- **Moves animate:** the marble hops square by square (counting is part of the fun), with a sound;
  a knock-out flies the marble back to its Home with a bigger sound.
- **Never shows anyone's hand.** Only how many cards each player still holds (small card backs).
- "Skipped!" and "Burned a card" show as a short banner over the player's name.

### Phone (controller)

- **Your 4 cards**, big, at the bottom of the screen. Cards with no legal move are dimmed.
- **Tap a card, then pick the move** from big buttons the server prepares, written as a result:
  - "Marble 2: forward 8"
  - "Marble 1: forward 8, knocks out Omar's marble!"
  - "Bring a marble out"
  - (10) "Move 10" / "Make Sara skip a turn"
  - (J) "Swap your Marble 3 with Omar's Marble 1"
  - (7) "Marble 1: 7" / "Marble 1: 4 + Marble 2: 3" / … every legal split listed
- The TV highlights the marble (and its landing square) while the button is pressed, so the player
  can check on the board before confirming. One tap on **Play** sends it.
- When nothing is legal: "No move possible: choose a card to burn."
- Not your turn: your cards stay visible (dimmed) so you can plan, plus "Waiting for Sara…".
- The phone never shows the whole board. It works on small, old phones, and the TV is the board.

### Remote

- Nothing to do with the remote during play: all choices are on the phones.

## 5. Computer player

- Runs inside the game's rules on the server (no new service, no cost). It plays like a decent casual
  player, with a short pause (1 to 2 seconds) so the TV shows its move clearly.
- Picks among its legal moves by simple priorities: get a marble into Safe; knock out an opponent's
  marble that is close to its Safe; bring a marble out; move the marble that is safest to move;
  avoid ending right in front of an opponent's marble; burn its weakest card when it must.
- One level for now ("Normal"). Easy / Hard can come later.

## 6. How it fits the platform

- Folder `games/marbles/`: `rules.ts` (server referee: deck, turns, legal moves, the computer),
  `Tv.tsx`, `Phone.tsx`, `info.ts`, tests. Registered in the three `games.ts` files like every game.
- The server works out **every legal move** for the player whose turn it is and sends it only to
  that phone (private view). The phone can only pick one of them; the server checks it again.
- Reconnect: a phone that sleeps gets its hand and turn back (the server keeps everything).
- Tests: every card, knock-outs, protected Base, swaps, the 7 split, exact Safe entry with marbles
  already inside, the 10 skip, burning, partner play after finishing, the win, the computer never
  making an illegal move, and full games played by computers against each other.
- The board is drawn with SVG, sized for the TV (readable from 3 m), no PixiJS needed.

## 7. Questions for the owner

1. **Name.** Ideas: *Marble Run*, *Round the Board*, *Home Run*, *Four Corners*. Or your own.
2. **The 5:** plain "move 5" (as above), or "move **any** marble 5, even an opponent's"?
3. **Pairs:** some versions protect a marble when two marbles stand next to each other. Left out
   above to keep it simple. Keep it out?
4. **Knocking out your partner:** allowed above (it's in most versions). OK?
5. **King:** above it can only bring out or move 13. Some versions let it knock out every marble
   it passes. Keep it simple?
6. **Length:** one game is likely 20 to 35 minutes with 4 players. OK, or a "short game" option
   (for example only 2 marbles each)?
