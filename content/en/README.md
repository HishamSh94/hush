English game content (questions, prompts, words).

## Quick Quiz: quick-quiz/<category>.json

```json
{
  "title": "Football",
  "questions": [
    { "id": "en-fb-01", "level": "medium", "question": "Which country won the first World Cup, in 1930?", "answers": ["Uruguay", "Argentina", "Brazil", "Italy"] }
  ]
}
```

- `level`: "easy", "medium" or "hard". The leader picks Easy (easy questions only) or Hard (medium and hard).
  Easy: most people at the party know it, kids too. Medium: about half the room. Hard: only a few.
  Each category needs at least 20 easy and 20 medium + hard questions (a test checks); aim for 60 in all.
- The FIRST answer is the correct one. The game shuffles the answers every time.
- Always 4 answers, all different. Question up to 140 characters, answers up to 40 (they must fit on the TV).
- Ids never change once used: `<language>-<category short>-<number>`.
- Only facts that will not go out of date (no "current champion" questions).
- Original questions only. Never copy questions from other quiz games or sites.
- Run `npm test` after editing: a checker finds mistakes (missing answers, duplicates, too long).
- The Arabic file for the same category is in content/ar/quick-quiz/ and has its own questions.


## Fake Facts: fake-facts/facts.json

```json
{
  "title": "Fake Facts",
  "prompts": [
    { "id": "en-ff-01", "prompt": "A group of flamingos is called a ___.", "answer": "flamboyance", "decoys": ["pinkening", "fandango", "parade", "glamour"] }
  ]
}
```

- A TRUE fact that sounds made up, with one gap written as `___`. Very hard, strange, or funny.
- `answer`: what goes in the gap. Keep it short (players must be able to fake it).
- `decoys`: 3 or more believable WRONG answers. The game uses one for each player who writes nothing.
  Make sure every decoy is really wrong (careful with "up to", "more than": smaller numbers can be true too).
- Answers and decoys up to 40 characters, in this file's language only (an English file has no Arabic letters).
- Numbers as digits (3, not "three").


## Clue Card: clue-card/words.json

```json
{
  "title": "Clue Card",
  "cards": [
    { "id": "en-cc-001", "word": "umbrella" }
  ]
}
```

- One word or a short phrase (up to 24 characters) that a player can describe without saying it.
- Everyday things everyone knows: objects, animals, food, places, jobs. No brand names, no people.
- Friendly for families. In this file's language only.
- Ids never change once used: `en-cc-<number>`. At least 120 words (a test checks).


## Who is the Imposter?: imposter/words.json

```json
{
  "title": "Who is the Imposter?",
  "categories": [
    { "id": "food", "name": "Food", "pairs": [ { "id": "en-im-001", "word": "pizza", "close": "burger" } ] }
  ]
}
```

- Everyone gets `word`; with "A similar word", the Imposter gets `close` instead (and doesn't know).
- `close` must be near enough that the Imposter's hints fit (same category, same kind of thing),
  but clearly a different thing. The category name is shown to everyone, the Imposter too.
- With "No word", the Imposter tries to guess the word at the end from 4 choices: the word and 3 others
  from the same category, so each category needs at least 4 pairs (a test checks; aim for 15).
- Up to 24 characters, everyday things, no brand names, no people, friendly for families. In this file's
  language only. Ids never change once used: `en-im-<number>`.


## Behind the Door: behind-the-door/mysteries.json

```json
{ "id": "en-bd-001", "answer": "camel", "clues": ["5 clues, very hard to very easy"], "secrets": ["3 extra clues"], "hard": ["4 really hard clues"] }
```

- The thing behind the door speaks: "I have three eyelids…". Clue 1 stumps almost everyone, clue 5 gives it away.
- `hard`: 4 clues for the Hard level that only a fan or an expert knows. Hard shows 3 clues on the TV:
  the first of these (hard), then clue 3 (medium), then clue 5 (easy) (owner, 2027-01-01). Phones get the 4th of these, or clue 1 or 2.
- `secrets`: each phone gets one, so they help but don't decide (about as hard as clue 2 or 3).
- The 3 wrong answers come from the same category, so every category needs mysteries of the same kind
  (at least 15; a test checks). No clue may contain the answer. Clues up to 80 characters, answers up to 28.
- Only true facts that don't go out of date. People: only from history, nobody living, no religious figures. The exception
  is "Who is the player?": famous footballers, living too, with friendly facts about their football and career only.
- The Arabic file has its own clues: a word's meaning often gives it away in Arabic.

## Act It Out: act-it-out/titles.json

```json
{ "id": "en-act-001", "text": "Titanic", "kind": "movie", "level": "easy" }
```

- `kind`: movie, series or song. `level`: easy (1 point: famous, simple to act) or hard (2 points).
- Titles only: no lyrics, quotes or artist names. Family friendly, nothing religious. Up to 34 characters.
- At least 15 of every kind and level (a test checks).

## Line It Up: line-it-up/questions.json

```json
{ "id": "en-li-planets-big", "topic": "space", "question": "The largest planets in our solar system", "source": "NASA", "answers": [{ "text": "Jupiter" }, { "text": "Venus", "also": ["…"] }], "near": [{ "text": "Mars" }] }
```

- `answers`: exactly 6, in order. Place 1 gives 10 points, place 6 gives 60. `near`: places 7 to 10, only when known for sure.
- `also`: other names for the same thing (USA, America). Small typos, "the" and "ال" are accepted without listing them.
- `year` for facts that change. `source` always. No question where two places are too close to call or disputed.
- `topic`: the three questions of a game come from different topics. `notTypos`: real names that never count as a typo.
- Flags, maps and clues ("who is it?", riddles, proverbs, emoji; Arabic only so far): every answer has `flag` (a name in games/line-it-up/src/flags.ts), `map` (a name
  in scripts/line-it-up-maps.mjs; no countries with disputed borders) or `clue` (up to 50
  characters, never with the answer in it). The places then go from easy (10) to hard (60); no `near`. Flags that look the same
  (Indonesia and Monaco) go in questions that name different parts of the world.
- At least 60 questions (a test checks).

## Letter Grab: letter-grab/questions.json

```json
{ "id": "en-lg-001", "letter": "A", "level": "medium", "question": "Which continent has the South Pole?", "answer": "Antarctica", "also": ["…"] }
```

- `answer` starts with `letter` ("the", "a", "an" and "ال" do not count; أ إ آ ا are one letter). ONE clear answer for that letter.
- `level`: medium or hard. No easy questions (owner). At least 5 of each level for every letter (a test checks).
- `also`: other names for the same thing. One that starts with another letter is not a wrong answer: the phone says
  "Right idea! But the answer must start with…". Small typos are accepted without listing them.
- Questions up to 90 characters, no facts that change, never the same answer twice. `notTypos`: as in Line It Up.
