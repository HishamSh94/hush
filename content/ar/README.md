Arabic game content (questions, prompts, words).

## Quick Quiz: quick-quiz/<category>.json

```json
{
  "title": "كرة القدم",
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


## Fake Facts: fake-facts/facts.json (Arabic: Jordanian / Levantine dialect)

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
- Answers and decoys up to 40 characters, in this file's language only (an Arabic file uses Arabic letters only; digits 0-9 are fine).
- Numbers as digits (3, not "three").


## Clue Card: clue-card/words.json (Arabic: words Jordanians use every day)

```json
{
  "title": "Clue Card",
  "cards": [
    { "id": "ar-cc-001", "word": "مظلة" }
  ]
}
```

- One word or a short phrase (up to 24 characters) that a player can describe without saying it.
- Everyday things everyone knows: objects, animals, food, places, jobs. No brand names, no people.
- Friendly for families. In this file's language only.
- Ids never change once used: `ar-cc-<number>`. At least 120 words (a test checks).


## Who is the Imposter?: imposter/words.json

```json
{
  "title": "برا السالفة",
  "categories": [
    { "id": "food", "name": "أكل", "pairs": [ { "id": "ar-im-001", "word": "بيتزا", "close": "برغر" } ] }
  ]
}
```

- Everyone gets `word`; with "A similar word", the Imposter gets `close` instead (and doesn't know).
- `close` must be near enough that the Imposter's hints fit (same category, same kind of thing),
  but clearly a different thing. The category name is shown to everyone, the Imposter too.
- With "No word", the Imposter tries to guess the word at the end from 4 choices: the word and 3 others
  from the same category, so each category needs at least 4 pairs (a test checks; aim for 15).
- Up to 24 characters, everyday things, no brand names, no people, friendly for families. In this file's
  language only. Ids never change once used: `ar-im-<number>`.


## Behind the Door (مين ورا الباب؟): behind-the-door/mysteries.json

Same format and rules as content/en/README.md, ids `ar-bd-<number>`. The clues are written for Arabic, not
translated: check that a clue about a name's meaning doesn't give the answer away in Arabic.

## Act It Out (مثّلها): act-it-out/titles.json

Same format and rules as content/en/README.md, ids `ar-act-<number>`. Only Arabic movies, series and songs, most of
them Egyptian (owner 2026-12-26). The same goes for quick-quiz/movies.json. Since 2026-12-31 also: quick-quiz/music.json (Arab singers, no foreign ones) and the singers and movies of behind-the-door/mysteries.json (Arab only, the wrong answers too). The English list has only English-language titles.

## Line It Up: line-it-up/questions.json

```json
{ "id": "en-li-planets-big", "topic": "space", "question": "The largest planets in our solar system", "source": "NASA", "answers": [{ "text": "Jupiter" }, { "text": "Venus", "also": ["…"] }], "near": [{ "text": "Mars" }] }
```

- `answers`: exactly 6, in order. Place 1 gives 10 points, place 6 gives 60. `near`: places 7 to 10, only when known for sure.
- `also`: other names for the same thing (USA, America). Small typos, "the" and "ال" are accepted without listing them.
- `year` for facts that change. `source` always. No question where two places are too close to call or disputed.
- `topic`: the three questions of a game come from different topics. `notTypos`: real names that never count as a typo.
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
