# Getting Warmer / قرّبت (working name, not checked yet)

Status 2026-12-27: design from the owner's wishes; the word test is done, nothing is built yet.
Same family as Contexto (find a secret word by closeness of meaning). Our own name, look, rules and word data.

## The owner's wishes (2026-12-27)
- Teams. Each team has some time to find its word and keeps typing until it reaches the exact word.
- The captain can choose the team name.
- 3 rounds. Many words. Arabic words in an Arabic room, English words in an English room.
- Show how many guesses each team took to find the word.

## Rules (Claude's proposal where the owner did not say)
- Two teams, 2 to 10 players (teams, captains and names work as in Line It Up).
- Teams take turns. Each round, each team gets its own secret word of about the same difficulty, and 2 minutes.
- Every player of the team can type, as often as they like. Each guess gets a place: 1 = the word, 2 = the closest, and so on.
  A word already tried, or one the game does not know, does not count as a guess.
- The TV shows a ladder from freezing to boiling with the best guesses, the newest guess, the number of guesses and the clock.
- The waiting team sees the secret word on their phones: they must keep a straight face.
- Points: finding it 100, minus 2 for each guess, at least 40. Not found: 30 / 20 / 10 for a best place within 10 / 50 / 300.
- After each round and at the end: both words, the guesses each team needed, and the closest words.

## Word data (made once, on the owner's computer; the live game only reads the finished files)
- About 7,000 known words and 300 secret words per language.
- Closeness comes from open language models on Cloudflare Workers AI. Test 2026-12-27 (about 110 words per language):
  single words alone give good nearest words but nonsense further down (قمر > مرآب, موز). Describing each word by the
  things linked to it, then mixing three models, was clearly better in English; in Arabic most links did not come
  back (25 of 113), so Arabic still has to prove itself.
- Next test: 10 secret words per language against the full word list, read by the owner before the screens are built.
- Same word: ال, plurals and spelling (أ/ا, ة/ه, ى/ي) in Arabic; plurals in English.
- Cost: stay inside the free 10,000 neurons a day. Check each model's licence for commercial use before using its results.
