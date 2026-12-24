# Quick Fix · صلّحها بسرعة (plan 2026-12-24, approved by the owner; the generator and the party lights are built, on the git branch quick-fix)

The guests are at the door and everything is broken. The TV shows a broken machine. Every phone holds a different
piece of the instructions, and different buttons. Nobody can fix it alone: talk, fix every machine, save the party.
The first game where the whole room wins or loses together.

## Rules
1. 2 to 10 players, one team, about 5 to 8 minutes. No computer player: the game is the talking.
2. The rules screen waits for the leader (as in every game). Then one clock starts for the whole party.
3. The TV shows one machine at a time. Everybody sees it.
4. Each phone shows its own clue cards (one short sentence or picture each) and its own controls. Read your cards out loud.
5. A wrong try costs 15 seconds. Nobody is ever out.
6. Machine fixed: a short celebration (the clock stops), then the next one with new cards.
7. All machines fixed before the clock ends: the party is saved. Clock at zero: the TV shows the answer that was
   missing, and "Try again" gives a new party.

## The machines (each one is made new by the server every time)
First version, three machines:
1. **The generator:** five fuses in a row, each its own colour and shape, in the wrong order. Cards: "The star is next to
   the moon", "The circle is not at an end". The players who hold fuses swap them; one player holds the Start lever.
2. **The sound system:** four dials from 1 to 9. Cards: "Bass is double Treble", "Mic is 2 more than Bass".
   Each dial is on a different phone; one player holds the Test button.
3. **The party lights:** the TV flashes a row of shapes. Cards say which button each shape means ("Star: press green").
   The buttons are spread over the phones, and must be pressed in the right order.

Second version, after the owner has played the first:
4. **The coffee machine:** three odd symbols on the TV, many that look alike on the phones. Describe, find, press in order.
5. **The air conditioner:** several players hold their buttons together and let go at the number on somebody else's card.
6. **The door code:** a busy party picture on the TV. Cards: "First digit: the balloons", "Third digit: guests in hats".

## Levels (the leader picks)
| Level | Machines | Clock | What changes |
|---|---|---|---|
| Easy | 3 | 6 min | direct clues |
| Normal | 4 | 6 min | some "not" clues |
| Hard | 5 | 6 min | more "not" clues, the lights row is longer |
The times are a first guess: they need real games. In the first version a machine type comes back with a new puzzle.

## Fair for every group
- The server checks each puzzle before showing it: exactly one answer, and the cards together are enough to find it.
- Everyone always has something: a card, a control or both. With 2 players each has several; with 10, some have only one.
- Nobody holds all the cards about their own control, so talking is always needed.
- Colours always come with a shape and a name, for colour-blind players.
- A phone offline for 10 seconds: its cards and controls move to the others, so the room is never stuck. When it is back,
  it gets cards again at the next machine. If only one player is left, the game ends kindly.
- Controls do nothing in the first 1.5 seconds of each machine (no accidental taps).
- Looking at a friend's phone is possible and allowed. Cards are short, so saying them is faster.

## Result
- No places and no points per player. The room gets 1 to 3 stars for the time left: saved, over 1 minute, over 2 minutes.
- The TV keeps this room's best result of the evening ("Your best: 1:42 left").
- Party Night, if we build it: everyone in the room gets the same points for this game.

## Screens
- TV: the machine large in the middle, the clock on top, small pictures of the machines left, what just happened. No cards.
- Phone: my cards on top in large text, my controls under them. English and Arabic, right-to-left.
- The machine drawings are our own, in the Pop Party look. The last 30 seconds get a sound, not a loud alarm.

## Our own game
Talking games where one side sees and the other knows already exist (one is about a bomb with a manual, one about a
spaceship). An idea like that can be shared, but we keep away from their look and parts: no bomb, no wires, no manual, no
expert, no three mistakes, no spaceship. Our theme, machines, clues, names and drawings are original. Search the name before publishing.

## Built so far (2026-12-24, branch quick-fix, NOT on the website)
Four machines on one 6-minute clock: generator, party lights, harder generator (some "not" clues), harder lights.
Party lights: five shapes, each one means one of five buttons (red, green, yellow, purple, white, each with its own mark). The TV
flashes a row of 4 shapes, again and again; the hard one has 6, and one shape has no clue (it is the colour nobody mentions). A pressed
bulb stays on. A wrong button costs 15 seconds and the row starts again; the same button twice within a second is not a mistake.
The fuses are star, moon, heart, drop and cloud. Somebody new has the Start button each time. No level choice yet.
Results: "You did it together!" or "Not this time!", without places or points (`together` in info.ts).

## Building steps
1. The puzzle maker and its tests: thousands of puzzles per machine, each with exactly one answer, for 2 to 10 players.
2. The game rules and tests: clock, wrong tries, cards moving when a phone drops, the end.
3. TV and phone screens with the generator only. The owner tries it: is the talking fun?
4. The sound system and the lights, levels, stars, Arabic, picture for the game grid.
5. A full game with pretend players, then publish.
6. After real play: change the times, then machines 4 to 6.

## Name check (2026-12-24, a web search only, not a lawyer's check)
- Found: a small free puzzle game called Quick Fix on itch.io (Global Game Jam 2020). No party game with this name, and nothing in Arabic.
- US trademark serial 75512195 "QUICK-FIX" was for toy vehicles and is listed as abandoned in 2002. No live US trademark for a game
  turned up. "Quick Fix" is a common phrase, so others may use it too: add it to the lawyer's list with "Hush Party".
