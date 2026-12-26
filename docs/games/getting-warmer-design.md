# Getting Warmer / قرّبت (working name, not checked yet)

Status 2026-12-27: rules agreed with the owner step by step, word test good in both languages, playable design demo made
(docs/games/getting-warmer-demo.html). The game itself is not built yet.
Same family as Contexto (find a secret word by closeness of meaning). Our own name, look, rules and word data.

## The owner's wishes (2026-12-27)
- Teams. Each team has some time to find its word and keeps typing until it reaches the exact word.
- The captain can choose the team name.
- 3 rounds. Many words. Arabic words in an Arabic room, English words in an English room.
- Show how many guesses each team took to find the word.

## Rules
- Two teams, 2 to 10 players (teams, captains and names work as in Line It Up).
- Split screen: both teams play at the same time, each with its own secret word of about the same difficulty (owner's idea).
- 3 rounds of 3 minutes. One team finds its word: the other gets 30 more seconds, or what is left if that is less.
- Every player of the team can type. Each guess gets a place: 1 = the word, 2 = the closest, and so on.
  A word already tried, or one the game does not know, does not count as a guess.
- 3 or more players in each team: after an answer, that player waits 5 seconds (owner). Taken as: only that player's phone,
  not the whole team; with uneven teams (3 against 2) the rule is off. To confirm with the owner.
- One hint per team per round: a closer word, costs 5 guesses.
- Points: finding it 100, minus 2 for each guess, at least 40; first to find it 20 more. Not found: 30 / 20 / 10 for a best
  place within 10 / 50 / 300.
- After each round and at the end: both words and the guesses each team needed.

## Design (owner: "good design, animation and sounds")
- Each half fills with heat from the bottom, lavender to yellow to coral, as the team's best word gets closer.
- A new guess pops up big, then drops into the team's list of 5 best words; the list reorders itself.
- Sounds made in the browser like our others: a low note for a cold word, rising notes for a hot one, a fanfare for the word,
  ticks in the last 10 seconds. The phone shows the number big, and the 5 seconds count down on the Send button.
- Use the Web Animations API as in Don't Blink; check the heat fill on the real TV (it is a large moving area).

## Word data (made once, on the owner's computer; the live game only reads the finished files)
- So far 2,990 Arabic and 4,359 English words, each with the 7 words most linked to it (scripts/word-closeness/links-*.json).
  Goal: about 7,000 per language, and 300 secret words per language. More Arabic first.
- How: a language model lists common words by topic and their links; three embedding models compare the words and their links;
  direct links count extra. Scripts: scripts/word-closeness (needs `npx wrangler login`).
- Test 2026-12-27, first words: مطر > هطول رذاذ مطرة سيل سحاب غيمة; coffee > espresso caffeine brew cappuccino morning.
- Same word: ال and spelling (أ/ا, ة/ه, ى/ي) are handled; plurals still to do (بحار, أمواج count as separate words now).
- Before release: remove odd words, moderate the list, the owner reads the Arabic secret words, check the models' licences.
- Cost: stay inside the free 10,000 neurons a day (about 6,700 used on 2026-12-26 UTC, plus the embeddings).
