# Letter Grab · اخطف الحرف (approved and built 2026-12-24)

A board of 20 letters. Pick a letter, a question appears, and its answer starts with that letter. Two teams race:
the first right answer grabs the letter. Letters that touch are worth more.

## Rules
1. 2 to 10 players in two teams. The leader sorts the teams (as in Line It Up). About 10 minutes.
2. The board: 20 different letters, 5 across and 4 down, new every game. A coin flip decides who picks first.
3. The picking team's picker (a new teammate each time) has 10 s to tap a letter. Time up: a random letter.
4. The question shows on the TV and phones for 25 s. EVERYONE in both teams types on their own phone, no buzzer.
   - The first right answer, from any phone, grabs the letter for that team.
   - A wrong answer locks only that phone for 3 s. The TV says "Sara tried", never what was typed.
   - Hint after 12 s: how many letters the answer has, and its first two letters.
5. Nobody got it: the TV shows the answer, and the letter stays with a new question. Missed twice: it closes (grey).
6. The team that grabbed the letter picks next. Nobody did: the other team picks.
7. The last 5 letters are golden: worth double, so the team that is behind can still win.
8. The end: every letter is taken or closed. Each letter 10 points (golden 20), plus 10 for every letter in the team's
   biggest group of touching letters (up, down, side to side). Most points wins; level is a tie.

## Which letter counts
- Arabic: "ال" does not count (المغرب is م). أ إ آ ا are one letter. Not used: ث ذ ض ظ (too few good answers).
- English: "the", "a", "an" do not count. Not used: Q X Y Z.
- Typing: the same checking as Line It Up (small typos, other names, letter shapes). A right answer that starts with
  another letter gets "Right idea, but it must start with ب", with no lock.

## Options for the leader
- Level: Mix / Medium / Hard. No easy questions (owner 2026-12-24). Categories: maybe later.

## Screens
- TV: the letter board in team colours, both scores, the question in large letters with the timer, who grabbed it.
- Phone: picker: the letters to tap. Everyone: the question, a text box with the letter shown beside it, Send.

## Questions (the biggest part of the work)
- content/<language>/letter-grab/questions.json: { id, letter, level, question, answer, also: [other names] }.
- Each question must have ONE clear answer for its letter ("A fruit starting with ت" is bad: تفاح, توت, تين).
- At least 10 for each letter (5 medium, 5 hard): 24 Arabic letters = 240, 22 English letters = 220.
  A game uses 20 to 30, so with one level about 4 to 6 games before repeats. Later: 20 for each letter.
- Facts checked 2026-12-24 (capitals against Wikidata, the rest mostly against Wikipedia; 17 questions reworded); the owner reviews both languages. A test checks letter, answer, level and doubles.

## Reuse
Teams and captains' screens and answer checking (Line It Up), lock after a wrong try (Behind the Door), results.

## Ours, not a copy
A letter board with questions is an old quiz idea (Blockbusters on TV; خلية الحروف apps). There, teams connect two sides
of a honeycomb. Ours: square tiles, no path to connect, points for groups, golden letters, everyone types at once.

## Still to do
Try it on real phones; the owner reviews the questions in both languages.
