# Prompts for Replit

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

## Next
The prompts for the other seven games are written one by one, after we see what Replit built.
