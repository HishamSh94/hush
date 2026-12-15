Arabic game content (questions, prompts, words).

## Quick Quiz: quick-quiz/<category>.json

```json
{
  "title": "كرة القدم",
  "questions": [
    { "id": "en-fb-01", "question": "Which country won the first World Cup, in 1930?", "answers": ["Uruguay", "Argentina", "Brazil", "Italy"] }
  ]
}
```

- The FIRST answer is the correct one. The game shuffles the answers every time.
- Always 4 answers, all different. Question up to 140 characters, answers up to 40 (they must fit on the TV).
- Ids never change once used: `<language>-<category short>-<number>`.
- Only facts that will not go out of date (no "current champion" questions).
- Original questions only. Never copy questions from other quiz games or sites.
- Run `npm test` after editing: a checker finds mistakes (missing answers, duplicates, too long).
- The Arabic file for the same category is in content/ar/quick-quiz/ and has its own questions.
