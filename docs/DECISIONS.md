# Decisions log

## Decided
- Platforms: Host = Google TV app + web portal; Controller = mobile app + web. Mixed rooms supported.
- Join: QR code and 4-letter PIN.
- Product: multi-game party platform (quiz, bluff, guess-the-word, reflex; more in Phase 2).
- Business: commercial. Host pays, guests play free.
- UI language: English and Arabic (decision 27 below; was English only). Game content: English and Arabic.
- Stack: TypeScript, npm workspaces, React + Vite, Node + Colyseus, Supabase (Phase 2; dropped, see #36), Kotlin Android TV shell, Capacitor.

## Answered questions (2026-12-15)
1. Product name: **Hush Party** (owner, 2026-12-16; was "Hush"). Domain: **hushparty.app** (owner likes it; to buy on
   Cloudflare). Still check trademarks before launch. Hosting proposal: docs/HOSTING.md.
2. Launch: **Jordan first, then the wider Middle East.** Host the server in or near the region for low latency.
3. Arabic content: **simple Modern Standard Arabic** for quiz questions and factual content;
   **Jordanian / Levantine dialect** for fun games (bluff, guess-the-word).
4. First game: **Quick Quiz**. Fake Facts second.
5. Content review: **the owner reviews both Arabic and English**. Claude drafts content and runs automatic
   checks (spelling, duplicates, profanity) first.
6. Android TV shell (Phase 2): **built by Claude Code**, tested by the owner on the TCL Google TV
   (needs free Android Studio and TV developer mode; set up together when we get there).
7. Phase 1 budget: **up to $20 per month** for hosting and tools (not counting the Claude subscription).
   Can go higher if really needed. Claude always asks before anything costs money.
8. Package manager (2026-12-15): **npm workspaces instead of pnpm.** pnpm 12 ships an unsigned
   pnpm.exe that Windows Smart App Control blocked on the owner's PC. npm is already installed and
   fine for a 5-package monorepo, so we keep npm even though pnpm now runs (see 9).
9. Smart App Control (2026-12-15): **turned OFF by the owner** on the dev PC. It blocked unsigned native
   build tools (Vite's rolldown, lightningcss, pnpm). Microsoft Defender antivirus stays on.
10. Party leader (2026-12-15): **the first phone to join is the party leader.** The leader starts the game,
    kicks players, and (later) picks the game and ends it. The TV does not control the game.
    If the leader leaves for good, the player in the lowest seat takes over; a sleeping leader keeps the role
    while their seat is held. Replaces the earlier 'VIP' idea.
11. AFK flag (2026-12-15): **the TV shows 'AFK' while a player is off the game page** (switched app or tab,
    phone locked, notification shade open), or 'Offline' (also red) while the phone has lost its connection, plus a 'left N×' count afterwards. It discourages
    looking up answers on the same phone; it cannot see a second device. Games may later use the count
    (e.g. flag an answer given after leaving during a question).
12. Game structure (2026-12-15): **each game lives in games/<id>/ as three pieces**: rules (run on the server,
    the referee), a TV screen and a phone screen. The platform engine (packages/sdk/src/game.ts) runs phases and
    timers on the server, keeps scores, refuses late or invalid inputs, and ends a crashed game instead of the room.
    Screens show countdowns from the server's clock. The leader picks and starts games on their phone;
    after a game, the leader chooses 'Play again' or 'Back to the lobby'. 'Quick Tap' is the test game.
13. (Replaced by 45 on 2026-12-31.) Visual style (2026-12-15): **'Pop Party'** (look B of the mockups). Cream background, dark-purple ink
    outlines with hard shadows, four bright tones (coral, teal, yellow, lavender) for answers, seats and
    the room code. One font for English and Arabic: Baloo Bhaijaan 2 (free, SIL Open Font License).
    Lives in packages/theme. The font loads from Google Fonts for now; before launch we bundle the font
    files with the app (faster on TVs, works without that outside request).
14. Night mode (2026-12-15): **one setting for the whole room, switched by the party leader** on their phone,
    in the lobby only (not during games or on results). Dark paper and light text; the four tones stay the same so answer colours
    never change. Starts in day mode for every new room.
15. Quick Quiz setup (2026-12-15): **the leader picks the language first (English or Arabic), then a category**
    (Football, General knowledge, or Mix of all). Games declare such choices as 'options' in their info; the
    server checks them and 'Play again' reuses them. Questions live in content/<language>/quick-quiz/<category>.json
    (first answer is the right one; the game shuffles). Arabic sets are written for Arab players, not translated
    one-to-one. The screens' own words (Question 3 of 10, Correct!) stay English, per the language policy.
16. Fake Facts rules (2026-12-15, owner): **+10 for finding the real answer, +5 to the author for each player
    fooled**. The leader picks rounds (7/12/20), writing time (15/30/40 s) and whether the last round counts double.
    A player who writes nothing gets a ready-made fake (a 'decoy' from the content file) that scores nobody.
    Fakes must be in the game's language (Arabic letters in an Arabic game, none in an English one); typed digits
    are shown as 0-9 so they don't stand out. Prompts are very hard, strange or funny TRUE facts.
17. Bad-word filter (2026-12-15): a short list of words that are offensive in any context (English + Arabic),
    checked on player names and typed answers. Innocent look-alikes (دخول, زبيب, Dickens) are allowed.
18. One website (2026-12-16, owner): **hushparty.app** opens the join form on a phone and the TV page on a computer or TV (owner, same day; it first had a Join/Host home page). Each page links to the other.
    The TV page lives at hushparty.app/tv/, the QR link is hushparty.app/j/CODE, the game server is
    play.hushparty.app (Render, Frankfurt). Replaces the earlier idea of a separate tv.hushparty.app.
19. Clue Card rules (2026-12-16): two teams (seats alternate: Coral / Teal). The clue giver sees a secret word
    on their phone and describes it out loud without saying it. Got it +1 for the team, Skip free, and the other
    team (who see the word) can Buzz if it is said: word lost, -1. Everyone gives clues 1/2/3 times; turns 45/60/90 s.
    Both teams get the same number of turns. The TV never shows the word during a turn. 4-10 players.
    Owner, same day: the leader picks the teams first (move players, mix randomly, rename teams; names go
    through the bad-word filter, up to 16 characters, English or Arabic). Fuller how-to-play on the TV and phones.
20. Fonts (2026-12-16, owner): Baloo Bhaijaan 2 served from our own site via @fontsource (free, SIL OFL 1.1),
    not Google Fonts: more reliable on slow or filtered networks, faster first load, no visitor data to Google.
21. Sound (2026-12-16, owner): sound effects play on the TV only, never on phones. Made in code from simple
    tones (Web Audio): no sound files, nothing to license. On by default; the leader switches it for the room.
    Countdown ticks only on timers of 10+ seconds; hidden timers (Quick Tap's GO) never tick.
22. Business model (2026-12-16, owner; replaces "host pays, guests play free"): players log in with Google or
    Apple on their phone; the TV/host needs no login. Free for 2 players. The "Hero" plan (day pass, monthly,
    yearly) unlocks more players; one Hero in the room is enough, and the Hero is the party leader by default.
23. Stopwatch Challenge (2026-12-16, owner): free for all (no 1 v 1 / teams), solo allowed. Target 1.00-15.00 s, above
    10 s in only one round of every 5 (owner 2026-12-19; was 1.00-20.00),
    hidden stopwatch, one red button: first tap starts, second stops (the phone measures, so no network delay).
    Points by distance; exact to the hundredth = PERFECT celebration; 25 s limit = 25.00 and 0 points; 5/10/15 rounds.
25. Tap Rush replaces Quick Tap (2026-12-16, owner): Tap Rush becomes a mixed reflex game (Quick Tap's GO round is
    one of its challenges). Quick Tap leaves the game list once Tap Rush is ready.
26. Dropped (2026-12-16, owner): "mute a player" for the party leader, and background music. Sound effects stay.
24. Avatars (2026-12-16, owner): no emojis. Original drawn characters: 3 male + 3 female free (since 2026-12-31 also a shemagh man, a cat and a robot), and
    3 male + 3 female paid "epic" ones (cooler, special effects) that players buy.
    Price (owner, same day): 1 USD each, sold one at a time; not part of the Hero plan.
27. Website in Arabic and English (2026-12-16, owner; replaces "UI English only"): the party leader picks the
    room language once; the TV, every phone and every game follow it (no language question per game). Before
    joining, a phone shows its own main language and has an English / العربية switch. Arabic mirrors the layout
    right-to-left. The owner reviews the Arabic UI texts. Legal pages stay English until a reviewed translation.
28. Tap Rush in Arabic rooms (2026-12-18, owner): the signal is انطلق! and the fake words are Arabic look-alikes
    (انطلق؟، انزلق!، انطق!…), in games/tap-rush/src/types.ts. English rooms keep GO! and the English fakes.
29. Names (2026-12-18, owner): Jakaroo, Who is the Imposter? and برا السالفة are free to use; we keep them.
30. (Replaced by #35 once accounts are switched on.) Children (2026-12-18, owner): under-13s play as guests: scan the QR code, type a name, play. No sign-in and
    no personal data from children. Only the Hero (the one who pays) must sign in, and must be an adult; in a
    family the parent is the Hero. Keeps us clear of children's-data rules (COPPA, GDPR); the lawyer confirms
    when reviewing the privacy policy. Minimum age stays 7.
31. Hero prices (2026-12-18, owner): day pass $1.99, monthly $4.49, yearly $20.99 (USD; local prices per country
    can come later through Google Play / Apple). Avatars stay $1 each, separate (#24).
32. Behind the Door / مين ورا الباب؟ (2026-12-18, owner): an original clue game (ours: secret clues on phones, hidden
    results until the door opens, double door). No photos, nobody living, no religious figures behind the door.
    2026-12-19, owner: no "mix" category; added "Who is the player?" (football stars, living ones too: only friendly
    facts about their career, no photos or logos); Hard has its own, really hard clues.
33. Act It Out / مثّلها (2026-12-19, owner): act movies, series and songs only, no category choice. We use titles only:
    no posters, pictures, clips, music or lyrics. No religious titles.
34. Goal Rush (2026-12-19, owner): the ball takes the colour of the player who hit it last. Two against two is a race:
    the first team to score 5 goals wins, no lives, no goal closes, and "How many lives?" is only asked with 1-2 players.
    Goals about 16% wider (290 of the 356 long side; were 250).
35. (Email part replaced by #37.) Accounts (2026-12-19, owner; replaces the guest rule in #30): everyone needs an account to play, and the game is 13+.
    No age question: the create-account screen says "Hush Party is for ages 13 and up". Two ways in: Google, or email
    (name + email, then a code we send; no password, Claude's suggestion). The TV needs no login. The Hero (who pays)
    must still be an adult. Built behind an on/off setting: the site stays open to all until the owner switches it on.
    Before switching on: terms and privacy say 13+ (now 7+), lawyer check, and the set-up steps in TASKS.md (Phase 2).
36. Accounts live on Cloudflare, not Supabase (2026-12-19, owner). One account fewer, no pausing, and cheaper: free until
    real players need emailed codes, then Cloudflare's $5/month plan. Our own code (apps/edge/src/accounts.ts), no
    login library: no passwords are stored; codes last 10 minutes, work once and allow 5 tries; the phone stays signed
    in for 180 days after its last visit. Kept per player: email, name, character, Google id, first and last sign-in.
37. Email accounts have a password (2026-12-19, owner; replaces "no password" and "no age question" in #35 and #36). Create account asks:
    name, date of birth (three lists: day, month, year), email, password, confirm password; then a 6-digit code goes to that email and the
    account is made only after the right code. Sign in: email + password, no code. "Forgot your password?": new password, then a
    code; it also signs the other phones out. Under 13 is refused by the server and nothing about them is kept. Passwords
    (at least 8 characters, not a well-known one) are stored only as scrypt hashes; the date of birth is stored (the Hero must
    be an adult), never shown to others, and deleted with the account. Google players are not asked for a date of birth (owner, 2026-12-19).
38. Render is retired (2026-12-19, owner). Everything online runs on Cloudflare; the website no longer falls back to the old server.
    The Colyseus code stays in the repo for now, because many room tests run on it.
39. Player names stay out of the logs (2026-12-19, Claude): Cloudflare's line-per-request log is off, because the address a phone
    uses to join holds the typed name. Only the lines our own code writes are kept.
40. Accounts are on for everyone (2026-12-20, owner). Phones must sign in to join; the TV still needs no login.
41. Security review (2026-12-20, owner asked; docs/SECURITY-REPORT.md). Stronger rule for new passwords, optional two-step sign-in (code by
    email after the password, off by default), limits per internet address, security headers, alerts by email to hello@hushparty.app.
    A new outside service in the pages must be added to the Content-Security-Policy in scripts/build-web.mjs, or it is blocked.
42. The paid plan is called "Hush Pro" (2026-12-20, owner; was "Hero"). Arabic: برو. Badge: Pro. Older decisions above still say
    Hero; the rules and prices are the same (#22, #30, #31).
43. HushGames is the company name (2026-12-20, owner); the game stays Hush Party at hushparty.app, the paid plan Hush Pro.
    Later products may be Hush Kids and Hush Sports (ideas, not planned yet). The company does not exist yet: the site and
    the terms name it only once it is registered. Hush Kids would need its own rules for children's data (accounts are 13+).
    Google Play developer name: Hush Party, same as the game (owner 2026-12-20; "Hush Games" was not accepted). To be registered in Jordan.

44. **Property-trading board game with the classic rules (owner 2026-12-22)**: an exception to "original game formats".
    Same rules as the classic buy-and-rent board game (dice, buying, auctions, rent, building, cards, jail, trading,
    last player with money wins), but our own name (not "-opoly", not Monopoly or Monopolio), board, place names (Amman
    theme), card texts, words and look. Plus a time-limit option. Design first, not built yet; ask the lawyer before selling.
    Name: **Hush Deals**, the same Latin name in Arabic too (not translated; owner 2026-12-22). Money: JOD (دينار),
    play money only. Places, groups and card names: the draft from 2026-12-22 for now (Amman neighbourhoods, Downtown,
    Traffic jam, Speed camera, Coffee break, Wasta and Souq cards, Trips, Floors and a Tower); the owner may rename them later.

45. **Visual style: "Toy box" (owner 2026-12-31, look 3 of the three samples; replaces 13)**: a cobalt-blue page, chunky rounded
    toys without outlines that stand on a darker edge, the four bright tones, night mode in dark blue. Teal became green, so
    "Team Teal" is now "Team Green" / الفريق الأخضر (inside the code the team is still called teal). Fonts: Alexandria for titles (replaced Marhey the same day, owner)
    and buttons, Rubik for reading (both free, SIL Open Font License, English and Arabic), served from our own site.
    A test (packages/theme/src/surfaces.test.ts) checks that every text colour reads well on its background, day and night.
    The old look is kept: git tag design-pop-party, and the folder E:\Hush\backup-2026-12-31-pop-party on the owner's PC.

46. **Hush Pro, new plan (owner 2027-01-02; replaces "free for 2 players" in 22)**. Built the same day, with the limits switched off
    for everybody until Pro can be bought (dashboard → Pro). The owner can give Pro by hand there, for a period of time.
    - Free: Quick Quiz always, plus 2 other games that change every week; rooms of up to 4 players.
    - Hush Pro: all games, rooms of up to 12 players. One person pays and the whole room plays.
    - Whoever has Pro always becomes the party leader, also when they join later.
    - Prices stay as in 31 (day $1.99, month $4.49, year $20.99); avatars stay separate (24).
    - How it was built (proposed by Claude): with two Pro players the first one in leads; while the Pro player's phone is
      off somebody stands in, as today; an evening goes on for 12 hours after Pro runs out. Weeks change on Sunday at midnight, Jordan time.
      If the player with Pro leaves the room for good, the free limits are back once the running game is over.
    - Pro has to be ready before the Android app goes public, so the free limits are there from the first day.

47. **Report a player, remove and block (owner 2027-01-02)**. Google Play asks for both. Everybody in a room can report another player;
    the owner sees the name, the account and the reason in the dashboard for 90 days, never who reported. The leader can remove a player
    (they can come back: a stuck phone) or remove and block (that account stays out until the room closes).

## Open questions
- None right now.
