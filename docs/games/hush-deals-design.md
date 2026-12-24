# Hush Deals: design

The property game with the classic rules (owner's decision, docs/DECISIONS.md #44), with our own name,
board, place names (Amman), card texts, words and look. The name stays "Hush Deals" in Arabic too.
Play money in JOD (دينار).

Code: games/hush-deals. Board and cards: `src/board.ts` (the owner may rename places and cards at any time:
only that file changes). Money rules: `src/engine.ts`. Referee: `src/rules.ts`.

## Screens
- TV: the board (40 spaces round the edge), each player's piece (their face, in a ring of their seat colour),
  owners shown by their seat number, floors as squares, a tower as a triangle. In the middle: whose turn,
  the dice, what to do now, the card just drawn, auctions and deals, the last 3 things that happened.
  Beside it: every player's money and number of places. Arabic mirrors the board.
- Phone: your money, and three tabs: Play (the button(s) you need now), My places (build, sell, loan,
  repay), Deal (offer places and cash to another player).

## Our names for the classic parts
Downtown (البلد, salary 200 when passing) · Traffic jam (أزمة سير) · Speed camera (رادار: go to the jam) ·
Coffee break (استراحة قهوة) · Wasta and Souq cards (16 each, our own texts) · Trips (Aqaba, Petra,
Wadi Rum, Dead Sea) · Electricity and Water bills · Floors (up to 4) and a Tower · bank loans.

## Rules (the classic ones)
- Roll 2 dice and move. A double rolls again; 3 doubles in a row go to the traffic jam.
- Land on a free place: buy it at its price, or it goes to auction (everyone bids from their phone;
  a bid in the last 6 seconds gives everyone 6 more seconds).
- Land on someone's place: pay rent. A whole neighbourhood with no buildings: double rent. Floors and a
  tower raise the rent. Trips: 25 / 50 / 100 / 200 for owning 1-4. Bills: 4x the dice, 10x with both.
- No rent while a place has a bank loan. A loan gives half the price; paying it back costs that plus 10%.
- Build on a whole neighbourhood with no loans, evenly (one floor at a time across the group). Selling a
  building gives back half its cost, also evenly.
- Traffic jam: pay 50, use a "leave free" card, or try for a double for 3 turns (then pay 50 and go).
- Can't pay? Sell buildings and take loans, then Pay; or give up: everything goes to the player you owe
  (buildings are sold to the bank first), or back to the bank. Last player with money wins.
- Option: a time limit (30 or 60 minutes). Then the richest player (cash + places + buildings) wins.
- Option: starting money 1,500 or 2,000.

## Timers (so a sleeping phone never stops the game)
How to play (TV and phones): no timer, the party leader starts the game; the time limit starts then.
Roll 30 s (then rolled for you) · Buy 25 s (then auction) · Auction 12 s · After moving 40 s (then the turn
ends) · Debt 60 s (then the referee sells and borrows for you, or you are out) · Deal answer 30 s (then no).

## Computer players
- Option "Computer players?": none, 1, 2 or 3 (6 players in all). Someone playing alone always gets at least one.
- `src/bot.ts` decides, `src/rules.ts` checks: a computer can only do what a phone could, and knows only what the TV shows.
- It buys what it can afford, keeps cash for the rents ahead, bids more for places that finish a neighbourhood (or stop
  someone else's), builds on whole neighbourhoods, borrows or sells to pay, and takes deals that are fair to it.
- It offers a deal at most every 5 rounds, and asks for the same place 3 times at most.
- It waits about 1.3 s before each step (3 s before answering a deal) so everyone can follow.
- When only computers are left the game ends. If a computer is the richest, the results say "The computer wins!".

## Where we differ from the classic rules (to keep it simple; can be added later)
- The bank never runs out of floors or towers.
- Places of a player who goes broke to the bank go back to the bank unowned (not auctioned).
- "Go to the nearest trip / bill" cards charge the normal rent (not double / 10x).
- Taking over a place with a loan in a deal costs no extra 10%.
- You build, borrow and offer deals on your own turn (not between other players' turns).
- A player who leaves the room for good is out, and their places go back to the bank.
