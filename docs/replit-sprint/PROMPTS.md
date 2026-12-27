# Prompts for Replit

Paste one prompt at a time. Wait until it works, try the checks under it, then paste the next.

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
- The whole interface is Arabic, right to left (dir="rtl"). Use an Arabic font with an open licence that reads well
  from far away. Room codes and the logo stay left to right.
- Friendly, bright and original, with a Jordanian feeling (for example patterns inspired by cross-stitch embroidery).
  Do not use logos, characters, photos or music from anyone else. No flags or political symbols.
- Big screen: very large text, readable from 3 metres, nothing cut off with 50 players. Also works with only a
  keyboard. Phones: large buttons, no zooming, works on an old Android phone and an iPhone.
- Fast: the phone page should open in under 3 seconds on mobile data.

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

## Next
The prompts for the other seven games are written one by one, after we see what Replit built.
