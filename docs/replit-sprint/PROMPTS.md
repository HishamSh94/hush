# Prompts for Replit

Prompts 1 and 2 are done (28 Dec): start at prompt 3.
Paste one prompt at a time. Wait until it works, try the checks under it, then paste the next.

## Before prompt 1: add the design skill

In the Replit chat: **+** > **Use a skill** > paste this address in "Add from GitHub" > **Preview skills** > tick only
**ui-ux-pro-max** > **Import**. Then choose it with **+** > **Use a skill** for every message about screens.

    https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/main/.claude/skills/ui-ux-pro-max

Checked on 2026-12-27: MIT licence, free, the main scripts only read their own lists and write design files.

## Prompt 1: rooms, phones and the big screen

```text
Build a web app called "Hush Party" (Arabic tagline: "النسخة الأردنية"). It is a party game platform for family
gatherings in Jordan. One big screen (laptop or TV browser) shows the game. Every player uses their own phone as the
controller. Keep the app name and tagline in one settings file so I can change them easily.

In this first step build only the platform and one tiny test game. I will add real games one by one later.

TECHNICAL
- TypeScript everywhere. React + Vite for the screens. One Node.js server that serves the website AND the live
  connection (WebSocket) on one port.
- Rooms live in the server's memory, so the published app must run as exactly ONE always-on server. Tell me which
  Replit publishing type to choose and what it costs before I publish.
- The server decides everything: timers, scores, right answers. Phones only send taps and text. Never send the right
  answer to a phone or the big screen before it is shown.
- Every game is its own folder and follows one shared interface: name, tagline, min and max players, whether it can be
  played alone, server rules, big screen view, phone view. Adding a game must not change the platform code.

ADDRESSES
- "/" home: two big buttons, "افتح على الشاشة الكبيرة" (go to /tv) and "العب وحدك" (go to /solo), plus a box to
  enter a room code.
- "/tv" big screen: creates a room and shows a QR code, a 4-letter Latin room code (never use O, I or L) and the
  players who joined.
- "/join/CODE" phone: type a name, pick an emoji, and you are in. No accounts, no email.
- "/solo": pick a game that can be played alone and play it on this one phone, with everything on the phone.

ROOMS
- Up to 50 players. The first player is the leader. The leader picks the game and starts it from the phone. If the
  leader is away for 30 seconds, the next player becomes leader.
- Reconnecting is very important: if a phone sleeps, loses Wi-Fi or reloads the page, it returns to the same seat
  with the same score. The big screen also returns to its room after a reload.
- Names: 1 to 14 characters. Block rude words in Arabic and English.
- After a game: a podium, then "جولة ثانية؟" (same game again) or back to the game list.
- Delete a room 30 minutes after everyone left.

LANGUAGE AND DESIGN
- The whole interface is Arabic, right to left (dir="rtl"). Room codes and the logo stay left to right.

Look
- The idea: a Jordanian family living room. Warm, playful, modern. It must not look like a generic AI-made website:
  no purple gradients, no glass effects, no plain white cards in a row.
- Signature: cross-stitch embroidery patterns drawn in code (SVG), our own shapes, used as borders, dividers, the
  timer and the background of the podium. Keep them at the edges, never behind text.
- Colours: sand background #F6EAD7, dark brown text #2B1A17, embroidery red #B3202C (main buttons, white text),
  olive #5E6B2F (white text), Aqaba blue #14637A (white text), Petra rose #E39A83 and mustard #E8B23A (dark text).
  Keep them in one file and use nothing else.
- Fonts: Lalezar for titles and big numbers, Cairo for everything else. Host the files in the project.
- Draw a simple logo of our own: the words "Hush Party" with a small embroidery star.
- Do not use logos, characters, photos or music from anyone else. No flags or political symbols.

Big screen (/tv)
- Readable from 3 metres: questions at least 5% of the screen height, nothing smaller than 2.5%. Keep 5% empty at
  every edge. Never scroll. Nothing cut off with 50 players or long names.
- One main thing at a time. The QR code and room code are huge while waiting, and small in a corner during a game so
  late guests can still join.
- Works with a mouse and with only a keyboard; the selected button is very clear.

Phone
- One task per screen, used with one thumb. Buttons at least 56 px high, main button at the bottom.
- The four answers always have the same four colours AND a different shape each, on the phone and the big screen, so
  nobody depends on colour alone.
- Every tap reacts at once (colour, small press movement, short vibration where the phone allows it).
- The player always knows what to do now. Short texts such as "دورك!", "وصل جوابك" and "استنّى الباقي".
- The on-screen keyboard never covers the text box or the button. Text is large enough without zooming. Works on a small old Android phone and
  an iPhone.

Feeling
- Players drop in with a bounce when they join, scores count up, the winner gets embroidery confetti. Movements are
  short (under half a second) and smooth on a weak TV. Respect the "reduce motion" setting.
- Clear screens for: loading, wrong room code, room full, connection lost ("عم نرجّعك..."), and waiting for others.
- Fast: the phone page opens in under 3 seconds on mobile data.

Design skill
- Use the installed skill "ui-ux-pro-max" for this work. Search it for: playful party game design, big screen (TV)
  layout, touch and feedback, animation, accessibility, and React. Use its right-to-left (--rtl) option.
- My design rules above win over the skill: keep my colours, my fonts, the embroidery idea, and the emoji that players
  pick as their picture. Take from the skill what my rules do not cover: spacing, sizes, button states, movement,
  contrast and accessibility.
- Save the result as one design file in the project and follow it for every later screen and game.
- Before you show me screens, check them with the skill's checklist and tell me what you fixed.

Before you build all screens, make the big screen waiting room, the phone joining page and one question screen (phone
and big screen). Show me these and wait for my OK.

NUMBERS PAGE
- "/numbers", protected by a password that I will save in Replit Secrets as NUMBERS_PASSWORD. It shows, per day and
  per game: rooms opened, players who joined and players who finished a full game. Count only, never save names.
  Keep these counts in a database so they survive a restart.

TEST GAME
- "سؤال تجريبي": one question with 4 answers and a 15-second timer, to prove that everything works.

TESTS
- Write automatic tests for joining, reconnecting to the same seat, the leader changing, and scoring. Also write a
  script that joins 30 pretend players to a room and plays. Run them and show me the results.

Tell me your plan first in simple words. I am not a developer. Then build it.
```

**Check before you go on**
1. Open `/tv` on the laptop and join with two real phones.
2. Lock one phone for a minute and unlock it: it must return to the same seat.
3. Reload the big screen: the room must still be there.
4. Is all the Arabic joined up, right to left, and nothing cut off?

## Prompt 2: سؤال سريع

```text
Add the first real game and remove the test game from the list. Name: "سؤال سريع".
Tagline: "قدّيش بتعرف الأردن؟"

- 1 to 50 players. It can be played alone.
- 8 questions, each with 4 answers and 15 seconds. The question is on the big screen AND on the phone. The phone has
  4 large answer buttons. One tap is final. Scrolling must never press an answer.
- Everyone who answers right scores: 1000 points for an instant answer, falling evenly to 500 at the end of the time.
  Wrong or no answer: 0.
- When everyone has answered, go on without waiting for the timer.
- After each question: the right answer, how many people chose each answer, one short line of extra information, and
  the five highest scores.
- The last question counts double. Announce it.
- The whole game takes under 3 minutes.
- Do not repeat a question in the same room until all have been used. Mix the order of the answers.
- Categories: أكل، أماكن، تاريخ، حكي وأمثال. Each game mixes all four.
- Questions are in one JSON file: id, category, question, right answer, 3 wrong answers, extra information, source.
  A test checks that every question is complete, has no repeated answers, and fits on the screen.
- Do NOT write the final questions yourself. Add 8 clearly marked sample questions. I will give you the checked list.
- Simple sound effects made in code (no sound files), with a mute button on the leader's phone.

Add tests for the scoring and for the end of the game. Then play a full game with 30 pretend players and show me the
result.
```

**Check before you go on**
1. Play a full game with two phones, then one alone in `/solo`.
2. Publish, then open the link in a private window on a phone that uses mobile data.

# From here: the same games, with the same content (owner, 2026-12-28)

Before prompt 3: drag `hush-content.zip` into the file list of the Replit project.
One prompt at a time, in Free mode. Try the game before you go on. After prompt 3, the order is free.

## Prompt 3: the content, and سؤال سريع with its real rules

```text
I added hush-content.zip to the project. It holds my own Arabic content for all my games. Unzip it into a folder
"content" on the server and delete the zip. Never send these files to the browser: they contain the answers.
Do not change, translate or add to the texts. Do not redesign anything.

Now change the game "سؤال سريع" to use content/quick-quiz.json instead of the sample questions, and delete the samples.
- File: categories[] with id, title and questions[]. A question has id, level (easy, medium, hard), question and
  answers. The FIRST answer is the right one: mix the order on the server every time.
- Before the game the leader chooses on the phone: the category (or "منوّعات" = all), the level ("سهل" = easy
  questions, "صعب" = medium and hard) and the number of questions (10, 15 or 20). Start with منوّعات, سهل, 10.
- Each question: 4 seconds to read it, then 20 seconds to answer. If everyone has answered, go on at once.
- Points: a right answer gives 500, plus up to 500 more for speed. Wrong or none: 0. The last question is not doubled.
- Then show the right answer, how many chose each answer and who scored (7 seconds), then the scores of everyone. The
  leader taps "السؤال التالي"; after 30 seconds it goes on by itself.
- Do not repeat a question in the same room until all matching ones have been used.
- Playing alone uses the same questions.
Add a test that every question has 4 different answers. Run the tests. Do not publish.
```

## Prompt 4: مين ورا الباب؟

```text
Add the game "مين ورا الباب؟". Tagline: "تلميح بعد تلميح: من أو ماذا يختبئ؟ خمّن مبكرًا لتربح أكثر."
Same design and same shared game interface as "سؤال سريع". 1 player or more, also alone.
Content: content/behind-the-door.json, categories[] with id, name and mysteries[]. A mystery has answer, clues (5, from
hard to easy), secrets (3), hard (4) and decoys (3 wrong answers).
- The leader chooses the category (or "منوّعات"), the level (سهل or صعب) and 5, 10 or 15 doors.
- Each door starts with 10 seconds: every phone privately shows one of the 3 secret clues (spread them evenly), and a
  button "الباب المزدوج", once per player per game: a right answer counts double, a wrong one or none costs 200.
- Then the clues appear one by one on the big screen, 7 seconds each, 10 for the last. They stay visible.
- A player presses "عرفته!" at any time and has 6 seconds to choose from 4 answers in mixed order (the answer and the
  3 decoys). One try per door. Others see that the player answered, not whether it was right.
- Points by the number of clues showing when "عرفته!" was pressed: 500, 400, 300, 200, 100.
- Level صعب: the big screen shows only the first 3 texts of "hard"; the secret clues are the 4th text of "hard" and the
  first 2 of "clues".
- The door opens when everyone has answered or the time is over: big animation, the answer, and who won what (15 seconds
  or the leader goes on).
The server never sends the answer early; the 4 choices go only to the phone that pressed "عرفته!".
Test the points and the double door. Do not change other games. Do not publish.
```

## Prompt 5: تحدّي الساعة

```text
Add the game "تحدّي الساعة". Tagline: "أوقف ساعتك السرية عند الوقت المستهدف بالضبط. بلا ساعة تنظر إليها!"
Same design and interface as the other games. 1 player or more, also alone. 5, 10 or 15 rounds.
- Each round the big screen shows a target time such as 7.35 seconds. Each player presses START on the phone when ready
  and then STOP when they think that time has passed. No running clock is shown anywhere.
- Targets are random from 1.00 to 10.00 seconds; one round in every 5 is long, from 10.01 to 15.00.
- The phone measures its own time between START and STOP (use performance.now()), so a slow network does not matter.
- Points: 1000 minus 4 for each hundredth of a second away, never below 0. Exactly right: 1500 and a celebration.
- A watch still running after 25 seconds is stopped with 0 points. A round lasts at most 45 seconds.
- During the round the big screen shows only who has started. It never shows who has stopped.
- Then two boards: this round (time, how early or late, points) and the total. 12 seconds, or the leader goes on.
Test the points. Do not change other games. Do not publish.
```

## Prompt 6: حقيقة ولا خرط؟

```text
Add the game "حقيقة ولا خرط؟". Tagline: "اكتب إجابة مزيّفة، اخدع أصدقاءك، واكتشف الحقيقية."
Same design and interface as the other games. 3 to 10 players, not alone.
Content: content/fake-facts.json, prompts[] with prompt (a true fact with a gap ___), answer and decoys.
- The leader chooses 7, 12 or 20 rounds, 15, 30 or 40 seconds to write (start with 30), and whether the last round is
  doubled (start with yes).
- Writing: the fact with the gap is on every screen. Each player writes a fake answer, up to 40 characters, Arabic
  letters and digits only. Refuse rude words. If it equals the real answer, say so privately and ask for another one.
- For each player who wrote nothing, add one of the decoys. Two players with the same fake share one answer.
- Voting: all answers in mixed order, 20 seconds. Players cannot vote for their own answer.
- Points: finding the real answer 10; for each player your fake fooled 5.
- Then show all answers at once: the real one, who wrote each fake and who chose it (12 seconds or the leader goes on),
  then the scores.
- Go on as soon as everyone has written or voted. Everything must fit on the big screen with 10 players.
- When comparing texts, ignore spaces, harakat, "ال" at the start, and the differences أ/إ/آ/ا, ة/ه and ى/ي.
Test the points and shared fakes. Do not change other games. Do not publish.
```

## Prompt 7: وين مكاني؟

```text
Add the game "وين مكاني؟". Tagline: "فريقان وستة أجوبة مخفية. كلما صعب المكان زادت نقاطه."
Same design and interface as the other games. Two teams, 4 to 10 players, at least 2 in each team, not alone.
Build the teams part so other games can use it: the leader moves players between the teams, can mix them and picks each
captain. Each captain may name the team (up to 14 characters, no rude words).
Content: content/line-it-up.json. A question has topic, question, answers (exactly 6, in order), maybe near (places 7 to
10) and year. An answer has text and maybe also (other names). notTypos is a list of real names.
- 3 rounds, one question each, from different topics. The big screen shows the question and 6 closed places. Place 1
  gives 10 points, place 2 gives 20, up to 60 for place 6. If the question has a year, show it.
- A coin flip decides who starts round 1, the other team starts round 2, the team that is behind starts round 3.
- The teams take turns of 45 seconds. The captain types ONE answer. Teammates send ideas from their phones; only their own
  team sees them, and the captain can tap one to use it. If the captain is still typing at the end: 5 more seconds, once.
- Right: the place opens and the team gets its points. Wrong: show it on the big screen. If it is in near: "قريب! هذا رقم 8"
  without points. An answer that is already open or was already tried: ask for another one, the turn goes on.
- Accept small spelling mistakes (none up to 3 letters, 1 up to 7, 2 up to 11, then 3), the names in also, with or
  without "ال", and أ/إ/آ/ا, ة/ه, ى/ي as the same. But if the text is exactly another known name (another answer or one in
  notTypos), it is never treated as a spelling mistake.
- The round ends when all 6 are open or the leader reveals all ("هل أنت متأكد؟"). A captain offline for 15 seconds is replaced.
- Most points after 3 rounds wins; equal is a tie.
Test the answer checking and the turns. Do not change other games. Do not publish.
```

## Prompt 8: مثّلها

```text
Add the game "مثّلها". Tagline: "مثّل فيلمًا أو مسلسلًا أو أغنية دون أي صوت. هل سيعرفونها؟"
Same design and interface as the other games. 3 to 10 players, not alone. Use the existing teams part.
Content: content/act-it-out.json, titles[] with text, kind (movie, series, song) and level (easy, hard).
- The leader chooses: two teams (4 players or more) or everyone guesses; 1, 2 or 3 turns each; silly rules on or off.
- Each turn one player acts. They choose on the phone: easy (90 seconds, 1 point a title) or hard (60 seconds, 2 points).
- The secret title is only on the actor's phone, and in teams also on the phones of the other team. The big screen shows
  the kind, the number of words, the time and the score. Never the title.
- The actor acts without a sound, the others shout. The actor taps "عرفوها" or "تخطّي" (free) and gets the next title, as many
  as possible in the time.
- Everyone guesses: the actor taps who guessed it, and both the actor and that player get the points.
- Silly rules, one per turn: استخدم يدًا واحدة فقط، بدون يدين!، ابقَ جالسًا، مثّل بالحركة البطيئة، تحرّك مثل الروبوت، لا تتوقف
  عن الابتسام، ارقص وأنت تمثّل، مثّل وأنت نعسان جدًا.
- After each turn show the titles and what was guessed (12 seconds or the leader goes on). No repeats in a room.
Test the turns, the points and that the title never reaches the big screen or a guesser. Do not change other games. Do not
publish.
```

## Prompt 9: قرّبت

```text
Add the game "قرّبت". Tagline: "فريقان يبحثان عن كلمة سرية. كل محاولة أبرد أو أسخن!"
Same design and interface as the other games. Two teams, 2 to 10 players, not alone. Use the existing teams part.
Content, on the server only:
- content/getting-warmer.json: words[] (5301 words) and secrets[] (331) with word and level (easy, hard).
- content/getting-warmer-order.bin: 16-bit little-endian numbers. For secret number s and position i, the number at
  s * 5301 + i is the place in words[] of the word that is i-th closest. Position 0 is the secret itself. So the place of a
  guess is its position + 1. Load it once as a Uint16Array.
Rules:
- 3 rounds of 2, 3 or 5 minutes (start with 3). Rounds 1 and 2 use easy secrets, round 3 hard ones.
- The big screen is split in two. Both teams play at the same time, each with its OWN secret word.
- Every player types words. Each guess gets its place: 1 is the word, 2 the closest, and so on. Words the game does not
  know, or already tried by the team, do not count as guesses.
- Compare words without harakat, without "ال" at the start of longer words, and with أ/إ/آ/ا, ة/ه, ى/ي as the same.
- Each half fills with heat as the team's best word gets closer, and lists its 5 best words. The phone shows the place in
  large numbers and the team's list, closest first. A team never sees the other team's words on its phones.
- If both teams have 3 or more players, a player waits 5 seconds after each guess.
- One hint per team per round: a new word about twice as close as the team's best one, never the secret. It counts as 5 guesses.
- When one team finds its word, the other has at most 30 more seconds.
- Points: found = 100 minus 2 per guess, at least 40, and 20 more for the first team. Not found: best place up to 10 gives
  30, up to 50 gives 20, up to 300 gives 10.
- After each round show both words and how many guesses each team needed.
Test the places (for بحر the first ones are بحر، موج، شاطئ), the points and the hint. Do not change other games. Do not publish.
```

## Prompt 10: Hush Deals (the biggest one: only if there is time; it may need several parts)

```text
Add the game "Hush Deals". Tagline: "اشترِ عمّان، اقبض الإيجار، وابنِ الأبراج. آخر من يبقى معه مال يفوز."
Same design and interface as the other games. 2 to 6 players for now. Build it in 3 parts. After each part run the tests,
stop, and tell me how to try it. All drawings are our own.
Content: content/hush-deals.json: spaces[] (40, in order) and cards (wasta and souq). rents = no floor, 1, 2, 3, 4 floors,
tower. In cards: moveTo is a space number, back is steps back, each is per player, repairs is per floor and per tower.
Part 1, moving and rent:
- Start with 1500 JD. Passing البلد gives 200. Roll 2 dice; a double rolls again; 3 doubles in a row go to the traffic jam.
- A free place: buy it at its price, or everyone bids for it (12 seconds; a bid in the last 6 seconds adds time).
- Someone's place: pay rent. A whole group without buildings pays double. Trips pay 25, 50, 100 or 200 for owning 1 to 4.
  Bills pay 4 times the dice, or 10 times with both.
- Cards, taxes, the coffee break (nothing happens), and the speed camera (go to the traffic jam, space 10, no 200).
- Traffic jam: pay 50, use a free card, or try for a double for 3 turns, then pay.
- Roll within 30 seconds and buy within 25, or the server goes on. The game ends after 10, 30 or 60 minutes: the richest
  player wins (cash + places + buildings).
Part 2, building and loans:
- Build on a whole group without loans, evenly, up to 4 floors and then a tower (floorCost each). Selling gives half back.
- A bank loan gives half the price of a place, which then earns no rent. Paying it back costs that plus 10%.
- A player who cannot pay has 60 seconds to sell and borrow, and is then out; everything goes to the player they owe.
Part 3, deals: on your turn, offer another player places and cash for theirs. They have 30 seconds to answer.
The big screen shows the board round the edge, the dice and what is happening in the middle, and everyone's money. The phone
shows my money, the buttons I need now, and my places.
Test the rent, the cards, debts and passing البلد. Do not change other games. Do not publish.
```

## Short messages that save money
- Something is wrong: `In <game>, when I <do this>, I see <this>. It should be <this>. Fix only this and run the tests.`
- It stopped at the limit: `Continue from where you stopped. Do not start over and do not redesign anything.`
