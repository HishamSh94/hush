# Phase 1 task list (MVP)

Legend: [ ] todo, [x] done. Update this file at the end of every session.

## Replit sprint, 27 Dec 2026 to 10 Jan 2027 (plan and prompts: docs/replit-sprint/; built on Replit, never in this repo)
- [ ] Owner: email Team@productfolks.co about the name and the old game ideas
- [ ] Owner: prompt 1 in Replit (rooms, phones, big screen), then prompt 2 (سؤال سريع)
- [x] Prompts 1 and 2 done in Replit (28 Dec, Free mode); the eight games' content packed, prompts 3 to 10 written
- [ ] Owner: prompt 3 in Replit with hush-content.zip, then one game at a time
- [ ] First game night with 10+ people on 2 Jan; proof ready 8 Jan; submit 10 Jan 11:59 pm; demo 16 Jan

## Owner to-do (Hisham; tidied 2026-12-17: everything waiting for you, in one list)
Easiest way: one test party with 4+ friends on hushparty.app ticks off most of the first group.

Security review (2026-12-20, done and live; docs/SECURITY-REPORT.md):
- [x] Two-step login for the Cloudflare account (owner 2026-12-20; confirmed at Cloudflare)
- [x] GitHub and Google have two-step login too (owner 2026-12-20)
- [x] Visitor statistics stay on (owner 2026-12-20); named on the privacy page in both languages
- [x] (Owner 2026-12-20: done) Lawyer: check the additions to the privacy page (Visitor statistics; codes for two-step sign-in), both languages
- [x] workers.dev and preview addresses closed, TLS 1.2 or newer required (owner 2026-12-20; checked live)
- [x] DNSSEC: switched on 2026-12-20, active and checked 2026-12-22 (Cloudflare and Google DNS both confirm signed answers)
- [x] Private statistics page (owner 2026-12-26): the dashboard at hushparty.app/admin, only for the owner's account (its email
      fingerprint: OWNERS in wrangler.jsonc). All games together and each game: games, rounds, play time, players, languages,
      settings, days, hours; joining; accounts. The open page /rooms/stats now leads there. Details kept since 2026-12-26
- [x] Dashboard rebuilt with seven tabs (owner 2027-01-01): Home (now, this week, what needs you), Statistics, Reports (with "Copy this
      list"), Games on/off, Questions (how many, read and search all), Message (a line in every lobby), Health. Games and categories
      (Quick Quiz, Behind the Door, Act It Out, Line It Up, Imposter) are switched off for every room by the server; "Mix" leaves
      closed categories out; a running game is finished. Code: apps/edge/src/controls.ts, apps/controller/src/admin
- [x] Content round (owner 2027-01-01): Quick Quiz has a category The Gulf (Arabic 61, English 60) and 40 new Arabic General knowledge
      questions; Line It Up has 37 new Arabic rounds, none about the USA: 14 with flags (1 and 2 easy, 6 very hard), 10 "who is it?", 13 lists; Behind the Door's
      Hard level gives a hard, then a medium, then an easy clue
- [ ] Owner: read the new Arabic questions (dashboard, Questions)
- [x] Line It Up: 11 Arabic rounds with country shapes (owner's OK for the map file 2027-01-01; Natural Earth, public domain)
- [ ] Owner: look at the 13 reported questions: Reports, "Copy this list", paste it in the chat; Claude checks and fixes them
- [x] Players can report a question or card from the phone (during the game and on its results); the reports are in the dashboard,
      nothing is emailed and it is not kept who reported. No blocking of players (owner: friends sitting together)
- [ ] Lawyer: check the two small additions to the privacy page (play statistics; reporting a question), both languages
- [ ] Decide: delete the old Colyseus server
- [ ] Try the two-step switch in My account with your own account
- [ ] Before charging money or opening store pages: a lawyer checks the name "Hush Party" (US application 97780613 for HUSH PARTY,
      filed 2023-02-03 for organizing social events; DEAD: abandoned 2024-02-05 after an objection, owner checked 2026-12-20) and "Hush Pro".
      The refusal (2023-11-02): too close to two registered US marks HUSH, 6278403 (HUSHTech, silent discos) and 7095997
      (Hush Tours, social entertainment events); "party" was treated as descriptive. Ask BEFORE spending on the brand or store pages.
      Ask about the whole family: HushGames (company), Hush Party, Hush Pro, later Hush Kids and Hush Sports (DECISIONS #43)

Cloudflare server (2026-12-17; since step 3 every party plays on it, no ?server= needed):
- [x] On the TV open hushparty.app/tv/?server=edge, scan the QR with 1-2 phones, play Stopwatch Challenge
      (owner 2026-12-17: "felt the same and works well")
- [ ] Lock a phone for 30 s mid-game, and refresh the TV page: both should come back into the same game
- [x] (No longer needed: Cloudflare is now the default. ?server=render on a device tries the old Render server.)
- [x] Decide: move every game to Cloudflare (owner 2026-12-17: yes, in 4 steps)
- [ ] Play a few games with friends at hushparty.app as usual (Goal Rush and Tap Rush especially): as smooth as before?
      (Until 2026-12-19; Render is retired now.) If something is wrong, tell Claude: going back to Render for everyone is a one-line change
- [ ] At home (npm run dev): the first time, Windows may ask to let "workerd" use the network: allow it on
      Private networks, or phones on the Wi-Fi can't join
- [x] Owner said go ahead with retiring Render (2026-12-19); what is left: move step 4b and 4c below

Play on real devices (TV + phones) and send notes:
- [ ] Line It Up / وين مكاني؟ (new 2026-12-23): play once with 4+ friends, once in each language. Are 45 seconds enough? Was a right
      answer ever refused, or a wrong one accepted? (Tell Claude the word: each answer has a list of accepted names.)
- [x] Line It Up: 40 more Arabic rounds (2027-01-02): emoji puzzles, riddles, proverbs, childhood cartoons, dice names, keyboard letters…; two new categories
- [ ] Line It Up: review the Arabic (screens and the 187 questions in content/ar/line-it-up; the last 40 are new, 2027-01-02)
- [ ] Letter Grab / اخطف الحرف (new 2026-12-24): play once with 4+ friends, once in each language. Are 25 seconds enough? Too hard?
      Was a right answer ever refused, or a wrong one accepted?
- [ ] Letter Grab: review the Arabic (screens and the 240 questions in content/ar/letter-grab)
- [x] Letter Grab: all 460 questions checked against sources (2026-12-24), 17 reworded
- [ ] Act It Out (new 2026-12-19): with 3 players (everyone guesses) and with 4+ in two teams, once with silly rules.
      Is 90 s right? Which titles are too hard, unknown or missing? Review the Arabic list (content/ar/act-it-out/titles.json)
- [x] Behind the Door: played by the owner (2026-12-19)
- [ ] Behind the Door, if anything felt off: are the first clues too hard, the
      last ones too easy? Are 7 s per clue and 6 s to pick right? Review the Arabic clues
      (content/ar/behind-the-door/mysteries.json)
- [ ] Who is the Imposter? with 4+ phones, English and Arabic, both modes (now 10 categories)
- [ ] Goal Rush: 1 v Computer, then 1 v 1 and 2 v 2: is the ball too fast or slow? New 2026-12-19: the ball takes the
      colour of whoever hit it, and 2 v 2 is first team to 5 goals (no lives)
- [ ] Quick Quiz, Easy and Hard, both languages (Kids now has 50 Hard questions)
- [ ] Jakaroo: 1 v Computer, then with friends; the marble picker (2+ marbles out, a 5, a 7 split, a J)
- [ ] Clue Card (4+ players), Fake Facts, Tap Rush, Stopwatch Challenge
- [ ] Hush Deals (new 2026-12-22): 2+ phones, a 30-minute game; buy, auction, build a floor, a bank loan, a deal;
      check the Amman places and the Wasta / Souq card texts in both languages (games/hush-deals/src/board.ts)
- [ ] Lock a phone mid-game for 30 s, unlock: it should rejoin by itself within a few seconds
- [ ] Stopwatch solo: the Next round button waits 1.5 s before it can be tapped
- [ ] Over mobile data (not Wi-Fi), at least once

On the TCL TV:
- [ ] Open hushparty.app: it should go straight to the TV page
- [ ] The arrows + OK on the remote
- [ ] Time how long the room code takes to appear, first and second visit (on Cloudflare there is no waking up:
      it should be quick even after a quiet day)
- [ ] The TV sounds: too loud, too quiet, any annoying?

Look and read:
- [ ] The game grid on the phone and the TV slideshow: pictures OK? Any to redraw?
- [ ] Your avatar on your phone: what do you think of the characters?
- [ ] The Arabic website: tap العربية at the bottom of hushparty.app, then play each game in an Arabic room
      (names I chose: سؤال سريع، حقيقة ولا خرط؟، كلمة السر، برا السالفة، مين ورا الباب؟، تحدّي الساعة، جاكارو، جوول رش، اضغط بسرعة)
- [ ] Arabic content: quiz questions (content/ar/quick-quiz), Fake Facts (ids 41+), Clue Card words (ids 175+),
      Imposter word pairs (content/ar/imposter/words.json)
- [ ] hushparty.app/privacy and /terms in English and the new Arabic draft; have a lawyer check both before charging money

Decide:
- [x] Tap Rush in Arabic rooms: Arabic (owner 2026-12-18): انطلق! and Arabic fake words. Try it in an Arabic room
      and say if any fake word is too easy or too hard to tell apart
- [x] Names: Jakaroo, Who is the Imposter?, برا السالفة are free to use (owner 2026-12-18)
- [x] Phase 2 (owner 2026-12-18): under-13s play as guests, only the paying adult (Hush Pro) signs in (DECISIONS #30);
      Hush Pro prices $1.99 day / $4.49 month / $20.99 year (#31)

Set up (free unless noted; I give click-by-click steps):
- [x] Turn on hello@hushparty.app (owner 2026-12-18; Cloudflare Email Routing forwards it to the owner's inbox, mail settings checked live)
- [x] (owner 2026-12-18: test email received) Send a test email to hello@hushparty.app from another account (a friend's or a work one): it should reach your Gmail
- [ ] Share hushparty.app in a WhatsApp chat: the card with the logo and games should show; on your phone,
      Add to Home Screen: the yellow "h!" icon should appear and open full-screen
- [x] For Phase 2: the Google sign-in keys (2026-12-19). Supabase is not needed (DECISIONS #36)
- [ ] Review the Arabic texts of the sign-in screens and the code email (apps/controller/src/SignIn.tsx, MyAccount.tsx, apps/edge/src/codeEmail.ts)

## Game ended in the middle of a party (owner's game night, 2026-12-31)
- [x] Cause: two updates published during the party; each restarted the rooms, and any update ended the running game
- [x] Fix: a running game goes on after an update, unless that game itself changed (scripts/game-versions.mjs; tried with a real server restart)
- [ ] Goal Rush still ends at a restart (too many moves a second to keep)

## New look "Toy box" (owner 2026-12-31; decision 45)
- [x] Title font changed from Marhey to Alexandria, English and Arabic (owner, 2026-12-31); all screens and the longest quiz questions checked
- [x] Backup of the old look (git tag design-pop-party + folder backup-2026-12-31-pop-party)
- [x] Whole site in the new look: TV, phone, all 16 games, results, sign-in, legal pages, emails; English, Arabic, night mode
- [ ] Owner: look at it on the real TV and phones, and play one game
- [ ] Later, if wanted: app icons, the link preview picture and the Google Play pictures in the new look

## Step 0 - Setup (week 1)
- [x] Claude plan that includes Claude Code (Pro, Max, Team, Enterprise or Console account)
- [x] Node.js (current LTS) installed (v26.15.0)
- [x] Git installed (2.56.1)
- [x] Claude Code installed and logged in (using the Claude desktop app, Code tab)
- [x] Package manager: npm (comes with Node). pnpm dropped, see DECISIONS.md
- [x] Git name and email set (git config --global)
- [x] Local Git repository created (branch main)
- [x] Code editor installed (VS Code, optional but useful for viewing files) (optional; closed by the owner 2026-12-23)
- [x] GitHub account + private repository created (HishamSh94/hush)
- [x] Project folder created from the starter kit, first commit pushed
- [x] Test devices listed in docs/DEVICES.md (phones, TV or laptop, Wi-Fi)
- [x] Decisions in docs/DECISIONS.md reviewed and open questions answered
- [x] Claude Code opened in the project folder and the first prompt run (see docs/FIRST-PROMPT.md)

## Step 1 - Prototype (weeks 2-4)
- [x] npm workspaces monorepo created with host, controller, server, sdk, shared packages
- [x] Room code rules (4 letters, no O/I/L, rude words blocked) + name rules + message protocol, with tests
- [x] Server: create room with 4-letter code
- [x] Server: join room by code, with errors (not found, full, already started)
- [x] Party leader = first phone to join; leader starts the game and kicks players; passes to lowest seat
- [x] Host page shows the code and a QR code (plus live player list with leader badge)
- [x] Controller page /j/CODE and manual PIN entry
- [x] Player enters name; host shows players live
- [x] Phone button press appears on the host (with round-trip time on the phone)
- [x] Reconnect: phone drops or reloads and rejoins the same seat (seat held 60 s; automated tests + browser check)
- [x] Reconnect on the real iPhone: screen off 30 s, then back (owner confirmed same seat)
- [x] AFK flag: TV shows 'AFK' while a player leaves the game page, then 'left N×' (anti-cheat hint)
- [x] AFK on the real iPhone: switch app, check the TV (owner confirmed)
- [x] Tested on my real phone and real TV or laptop browser (iPhone 17 Pro Max + TCL Google TV in BrowseHere: text readable, AFK works, round trip ~20 ms)
- [x] Demo recorded or screenshots saved (optional: drop photos into docs/screenshots/) (closed by the owner 2026-12-23)

Step 1 status (2026-12-15): DONE. Next: Step 2. Host reconnect, Game SDK v0, timers and Quick Tap done; Pop Party look picked and applied to every screen; Quick Quiz v1 playable (English/Arabic, Football/General/Mix); Fake Facts v1 playable; next: owner tests both games on real devices.

## Step 2 - Platform core (weeks 5-10)
- [x] Name filter (English and Arabic bad words; the same filter checks typed answers)
- [ ] Avatars (owner 2026-12-16; free ones done, paid ones left): NOT emojis. Original character art in the Pop Party look, drawn for us
      (SVG, readable on the TV from 3 m and on a phone). Player picks one when joining; shown on the TV, scores, results
      - [x] Free: 3 male + 3 female characters, Sticker style (owner picked it 2026-12-16): Curly, Cap & beard,
            Glasses, Long hair, Hijab, Space buns. Picked on the join form or in the player menu; shown in the TV
            lobby (with a seat-colour dot), on the podium and results, and on the phone. Drawings: packages/theme/src/avatar.tsx
      - [x] Three more free ones that look different (owner 2026-12-31): Shemagh & sunglasses, Cat, Robot; nine in all
      - [x] Show avatars inside the games too: scoreboards, results rows, voters, team lists, colour key
      - Paid (players buy them): 3 male + 3 female EPIC characters, clearly cooler than the free ones
        (e.g. special outfits, glow, animated details on the TV). Bought avatars stay with the player's account
      - Price: 1 USD per epic avatar, bought one at a time. NOT included in the Hush Pro plan (sold separately)
      - Free avatars can ship first; paid ones need player login + payments (Phase 2)
- [x] Party leader: hand leadership to another player (player menu); leader picks the game and ends the game
- [x] Leader controls on the phone: pick game, start, end game, play again, remove a player
- [x] Player menu (tap your name in the lobby): change name, make someone else leader, remove a player, leave the room
- [x] Host reconnect (host refresh keeps the room; held 60 s; phones show 'Waiting for the TV')
- [x] Host reconnect on the real TCL TV: refresh the page, check the code and players stay (owner confirmed)
- [x] Game SDK v0: rules interface (start, input, phase end, player left, end), scoring, private views, test helper
- [x] Game SDK: content access (questions/prompts from content/en and content/ar) - with Quick Quiz
- [x] Game SDK: game options (the leader picks e.g. language and category before a game; Play again reuses them)
- [x] Phase and timer engine, server-authoritative (late inputs refused; countdowns use the server clock)
- [x] Test game 'Quick Tap' (games/quick-tap): picker, play, results, play again
- [x] Quick Tap on the real iPhone + TCL TV (owner confirmed)
- [x] Show 2-3 visual style options as mockups (TV lobby, phone, question screen) - 3 looks: A Neon Night, B Pop Party, C Desert Evening: https://claude.ai/artifact/EbfyeBKHCBPG2sGUsopy6r (private to the owner)
- [x] Owner picks a look: B 'Pop Party'
- [x] Design system for TV and phone (packages/theme); one font for Arabic and Latin; lobby, Quick Tap, results restyled
- [x] Owner checked the new look on the real iPhone + TCL TV (looks nice)
- [x] Night mode: the leader switches it on their phone in the lobby; TV and all phones follow
- [x] Sound effects on the TV, made in code (packages/sdk/src/sound.ts): join, last-5-second ticks, start, ding, buzz, whoosh, reveal, time up, winner fanfare; leader's "Sound on TV" switch
- [x] Font served from our own site (@fontsource/baloo-bhaijaan-2, SIL OFL 1.1), no Google Fonts
- [x] TV remote: arrow keys move a big highlight between the TV page's buttons and links (apps/host/src/remote.ts)
- [ ] Owner tries the arrows + OK on the TCL TV remote at hushparty.app
- [x] Scoreboard and results screens (TV podium for the top 3)
- [x] Play statistics at play.hushparty.app/stats (counts only, no names): join success, median join time,
      reconnect rate (the Phase 1 goals), rooms, players per room, party length, games started/finished/stopped;
      phones report how joining went; one "[stats]" line per closed room in the Render log
- [x] Keep the statistics after a server restart: done on Cloudflare (move step 2), no database needed
- [x] Room language: the leader picks English or العربية once in the lobby; every game uses it (no language
      question per game; category names shown in the room language; Play again follows a switch)
- [x] Website in Arabic and English (owner 2026-12-16): TV, phones and all six games follow the room language;
      Arabic mirrors right-to-left; home/join/about follow the phone's main language with a footer switch; the
      first leader's phone language starts the room's; server-written words (Jakaroo buttons, Tap Rush results) too
- [x] Arabic privacy policy and terms: DRAFT translation (2026-12-17), shown on Arabic pages with a note that the
      English text counts until a lawyer has checked it (apps/controller/src/LegalAr.tsx)
- [x] Tap Rush in Arabic rooms: انطلق! and Arabic fake words (DECISIONS #28, 2026-12-18)
- [x] Error tracking: phones, TV, server -> Sentry (EU), projects hush-party-web and hush-party-server; own small code, no library; IP storage off in both projects; test errors confirmed
- [x] Three fixes from the Sentry reports of 2026-12-22 (2026-12-23): a missing code file is a real "not found" nobody keeps
      (apps/edge/src/files.ts; code files now live in /files/); no automatic page translation (likely cause of the Android crash);
      a crash shows "Something went wrong" + Reload instead of a blank page (packages/sdk/src/crashGuard.ts)
- [ ] Owner reviews the Arabic of the crash screen: حدث خطأ ما / أعد التحميل لتكمل من حيث كنت. / إعادة التحميل
- [x] Readable crash reports: the build sends source maps to Sentry, never to the website (scripts/build-web.mjs; 2026-12-24; tested with a real report)
- [x] SENTRY_AUTH_TOKEN added as a build secret by the owner; published 2026-12-24, the upload from Cloudflare worked, the maps are not public

- [x] Game pictures (owner idea, 2026-12-17): every game has its own drawing (games/<id>/src/Art.tsx, theme colours,
      no words). Phone: the leader picks from a grid of picture squares (greyed when the room has too few/many players).
      TV lobby: a slideshow of the games (picture, name, line, players) next to the room code, a new game every 6 s
- [ ] Owner looks at the game grid and the TV slideshow: pictures OK? Want any redrawn, or real artwork later?

## Step 3 - Games 1 and 2 (weeks 11-15)
- [x] Quick Quiz v1: leader picks language (English/Arabic) then category (Football, General knowledge, Mix); 10 questions; read 4 s, answer 20 s (ends early when all answered), reveal, scoreboard; 500 + up to 500 speed points
- [x] Starter questions: 30 per category per language (120), content checker test
- [x] Quick Quiz owner feedback: leader picks 10/15/20 questions; reveal 3 s; scoreboard waits for the leader's "Next question" (30 s fallback); A/B test buttons hidden on the leader's lobby
- [ ] Quick Quiz on the real iPhone + TCL TV (owner)
- [x] No repeated questions in a room until a set is used up (games get a per-room memory: ctx.memory)
- [x] More categories and questions (owner picked, 2026-12-17): 7 new categories (Movies & TV, Music, Geography & flags,
      Food, Science & nature, Arab world, Kids) + General and Football grown to 60 each: 529 questions in English,
      538 in Arabic (Arabic files have their own Arab films, singers, food and history). Every question has a level
- [x] Leader picks Easy (easy questions only) or Hard (medium + hard) before the game; the TV shows the level
- [ ] Owner plays Quick Quiz in both levels and both languages: are the Easy / Hard labels right? Send questions
      to move, fix or remove (especially Arabic: content/ar/quick-quiz/*.json)
- [x] Fake Facts v1: leader picks language, rounds (7/12/20), writing time (15/30/40 s), double last round (on/off); write a fake, vote, reveal all answers at once (real one marked, who wrote and who picked each), scoreboard waits for the leader; +10 truth, +5 per player fooled; a decoy fills in for players who write nothing (scores nobody); fakes must be in the game's language, not the real answer, no bad words
- [x] Fake Facts content: 40 hard/strange/funny true facts per language (Arabic in Levantine dialect), content checker
- [ ] Fake Facts on the real iPhone + TCL TV (owner); owner reviews the Arabic prompts
- [x] Content schema; first 100 questions per language
- [x] Arabic text: comparing typed answers (letter shapes, diacritics, "ال", Arabic digits, number words); Arabic input in Fake Facts
- [ ] Arabic text: search normalization (later, when there is search)

## Step 4 - Games 3 and 4 (weeks 16-19)
- [x] Clue Card v1: teams, secret word on the clue giver's phone, Got it / Skip / Buzz, 159 English + 174 Arabic words
- [x] Clue Card: the leader picks teams and team names; how-to-play on the TV and phones, tips for each role
- [ ] Clue Card on real phones with friends (owner); owner reviews the Arabic word list
- [x] Tap Rush v1 (games/tap-rush), replaced Quick Tap: 5/10/15 rounds, a surprise challenge each round:
      GO!, Traps (fake words), Your colour, Tap race, Exactly N; solo works
- [ ] Tap Rush on real phones with friends (owner)
- [x] Jakaroo design v2 with the owner's answers (docs/games/jakaroo-design.md), board drawn in Pop Party style
- [x] Pause for every game: Pause beside End game on the leader's phone; timers, game clock and moves stop; Paused card on TV and phones; Resume (Game SDK); 6 tests
- [x] Jakaroo v1 (games/jakaroo): colour + team pick, board on the TV with names/avatars by each Safe, cards on phones,
      every card rule, J asks which marbles (one swap = automatic), 30 s turn (server plays for you), computer player;
      1 player = v Computer, 2 = 1 v 1, 3-4 = 2 v 2; normal/short; 30 tests
- [ ] Jakaroo on real devices (owner): 1 v Computer, then 1 v 1 and 2 v 2 with friends; send notes
- [x] Jakaroo marble picker (owner 2026-12-17): marbles on the board carry numbers 1, 2, 3 on the TV; the phone shows them, pick a card and a marble in either order, what cannot move is greyed
- [ ] Owner tries the new marble picker on a real phone (2+ marbles out, a 5, a 7 split, a J)
- [x] 7 split shown clearly (owner report 2026-12-17: "computer put a marble 2 from Safe in with a 7" was a split): the TV now says "played 7 split: 2 + 5" and the two marbles move one after the other; a test plays 300 short games and checks every 7 adds up to exactly 7
- [x] Safe entrance moved to square 17 (owner rule 2026-12-17): your own or partner's cards never take your marble on to 18; only an opponent's 5 can push it past, and from 18 it goes on round through its Base unless a marble on the Base blocks it
- [x] Jakaroo v1.1: board like a real wooden board (octagon, 1-18 per side, Base in the corner), name +
      avatar under each Home pocket, deals 4-4-5 per deck, random first player, "Omar's turn" on TV and
      phones, tap any card to see what it does, POW! knock-out with a bonk-and-boing sound
- [x] Jakaroo v1.2: plain Bases, first player at the bottom, an opponent's 5 pushes your marble past
      your Safe entrance (the only way past it), Safe tests
- [x] Night mode readable everywhere: every game checked on TV and phone (all text 4.5:1 or more);
      playing cards stay white; theme rule: text never in --ink
- [x] Jakaroo: marbles hop square by square (about 0.1 s a square, long moves capped near 1.3 s); the knocked
      marble flies Home, the POW and bonk come when the hitter lands
- [x] Before the Play Store launch: check "Jakaroo" is free to use (owner 2026-12-18: free)
- [x] Stopwatch Challenge v1 (games/stopwatch): free for all, solo works too; 5/10/15 rounds; target 1.00-20.00 s;
      one round red button (tap = start, tap = stop), no clock anywhere; points by distance (1000 - 40 per 0.1 s),
      exact to the hundredth = PERFECT (1500 + confetti + fanfare); past 25 s = stopped at 25.00, 0 points
- [ ] Stopwatch Challenge on real phones (owner)
- [x] Sound effects on the TV; how-to-play in Clue Card
- [x] How-to-play in every game (Quick Quiz and Fake Facts added: 20 s, the leader can skip with Let's play)

## Step 4b - More games (owner picks, 2026-12-17)
- [x] **Who is the Imposter?** (Arabic: **برا السالفة**), hidden word, 4-10 players: everyone gets the same secret
      word on their phone except the Imposter, who gets a close but different word (or no word);
      each player gives a one-word hint in turn, then everyone votes who the Imposter is on the phone;
      the Imposter scores by surviving the vote or by guessing the real word. Content: word pairs per language
      Built 2026-12-17 (games/imposter): leader picks "No word" (Imposter knows, bluffs; if caught, guesses the word
      from 4 choices for +200) or "A similar word" (Imposter doesn't know), and 1, 3 or 5 rounds. Hold the card to
      see your word. Hints typed in turn (twice round with 4-5 players), 30 s each; a hint that says the word is
      refused. Points: right vote +100, Imposter escapes +300. 90 word pairs per language in 6 categories
      (content/en|ar/imposter/words.json, checked by a test). Played in the browser in English and Arabic.
- [x] **Goal Rush** (Arabic: **جوول رش**), live action, 1 v 1 or 2 v 2 (computer fills empty seats; 1 player = v Computer):
      an octagon arena on the TV in the Pop Party look (our own design, not a copy of any table game);
      each player guards a goal on one side (1 v 1: two goals facing, the other sides walls; 2 v 2: four goals,
      teammates opposite). Phone = controller: hold ◀ Left / Right ▶ to slide your paddle along your goal,
      Shoot kicks the ball hard when it is near; the phone buzzes on a hit. Each player starts with 5 points,
      every goal let in takes one; at 0 your goal is walled off; last player or team standing wins (2-3 min).
      The ball speeds up over time; sometimes a second ball. Server runs the ball ~30 times a second, the TV
      smooths the movement; no new paid tools (own simple physics). Best on the Render Starter plan
      Phone held sideways (landscape) like a game pad: ◀ ▶ under the left thumb, Shoot under the right (big buttons,
      no scrolling, no accidental zoom). Browser: a "turn your phone sideways" picture until it is turned (iPhone
      Safari cannot lock it; Android Chrome locks it in full screen); in the phone apps (Phase 2) the game screen
      locks to landscape by itself. Back to upright when the game ends
      Built 2026-12-17 (games/goal-rush): 3/5/7 lives; second ball every 30 s; ball speeds up; computer fills empty
      goals and takes over an offline phone; a goal = 100 points to whoever touched the ball last, winners +300;
      "Full screen, sideways" on Android, "Play upright" fallback; SDK ctx.every() for live games; results say
      "The computer wins!" when it does (Jakaroo too)
- [x] **Behind the Door** (Arabic: **مين ورا الباب؟**; owner picked it 2026-12-18), 1-10 players: our own clue game.
      5 clues on the TV from very hard to very easy (500, 400, 300, 200, 100 points), a different secret clue on each
      phone, "I know!" shows 4 answers with 6 s to pick, one try per door. Right or wrong stays secret until the door
      opens (so a lucky first guess doesn't end the round). Double door once per game: x2 or -200. Everyone for
      themselves or two teams (one answer per team), Easy (5 clues) or Hard (3 really hard clues), 5/10/15 doors.
      Built 2026-12-18 (games/behind-the-door): 75 mysteries per language in 5 categories (animals, places, food,
      people from history; Gulf & Arab heritage removed by the owner 2026-12-22). 2026-12-19: mix category removed, "Who is the player?" added (60
      football stars, today's and retired), and Hard has its own clues (4 for each of the 135 mysteries, both languages). Played in the browser in English (solo) and Arabic (teams)
- [x] Bug hunt through all 12 games (owner 2026-12-23: "fix all bugs"): Behind the Door names the winning team; Jakaroo and Hush Deals
      no longer stop when someone leaves at a bad moment; Imposter votes stay counted; an empty room shows its code again; "Play again"
      is off with too few players. New tests: random careless players in every game (apps/edge/src/careless.ts), all screens drawn
- [x] **Line It Up** (Arabic: **وين مكاني؟**; the owner's rules, 2026-12-23), 4-10 players in two teams: six hidden answers in order,
      10 to 60 points, 3 rounds, captains type, teammates send ideas. Rules: docs/games/line-it-up-design.md. 69 questions per language (Arabic 99 since 2027-01-01, owner: Arabic only).
- [x] **Letter Grab** (Arabic: **اخطف الحرف**; owner 2026-12-24), 2-10 players in two teams: 20 letters, the answer starts with the letter,
      everyone types at once, touching letters pay more, the last 5 are golden. Rules: docs/games/letter-grab-design.md. 460 questions,
      medium and hard only (owner). Played in the browser in English (whole game) and Arabic. Answer checking is shared with Line It Up
      (packages/shared/src/typedAnswer.ts)
- [x] Act It Out (teams) and Clue Card (fixed 2026-12-23): the last scores screen said "It's a tie!" when a team wins (teammates have equal points).
      Now "The winning team!", with `teams` in the game's info.ts.
- [x] **Act It Out** (Arabic: **مثّلها**; owner picked it 2026-12-19), 3-10 players: one player acts without a sound.
      Only movies, series and songs, mixed, no category to choose (owner). The actor's phone offers an easy one
      (1 point) and a hard one (2). Two teams (the other team sees the answer and taps "They spoke!") or everyone
      guesses (the actor taps who got it, both score). Optional silly rule each turn (slow motion, like a robot…).
      Built 2026-12-19 (games/act-it-out): 140 titles per language, checked by a test. Played in the browser in
      English (teams) and Arabic (teams and everyone guesses)
- [x] **Hush Deals** (owner 2026-12-22, DECISIONS #44): the property game with the classic rules, our own names
      and look, set in Amman, play money in JOD. Built 2026-12-22 (games/hush-deals, design: docs/games/hush-deals-design.md):
      2-6 players, board on the TV, money and buttons on phones (Play / My places / Deal); buy or auction, rent,
      floors and a tower, bank loans, Wasta and Souq cards (16 each, our own texts), traffic jam, deals between
      players, time limit 30 / 60 min or none, start money 1,500 or 2,000. Every step has a timer so a sleeping
      phone never stops the game. Tested with fake phones (3 whole games) and played in the browser in English and Arabic
- [x] Hush Deals, owner changes 2026-12-22: board fills the TV, players and a Log box in the middle, this turn's
      news stays in big letters until the turn ends, name pins in seat colours that walk space by space, dice that
      tumble; phone: you + money on top, Your turn banner, big Roll button, the place you land on as a card with
      Buy / Auction under it, the Wasta/Souq card you drew, places list (tap to build / sell / borrow), deal in 3 steps
- [x] Hush Deals cards (owner 2026-12-22): the Wasta and Souq piles sit in the middle of the board; a drawn card
      flies out big in the middle of the TV (and shows on every phone) for 5 s after the piece arrives, then it happens
- [x] Hush Deals computer players (2026-12-24): play alone, or add 1-3 (6 players in all); they buy, bid, build, borrow and make deals (games/hush-deals/src/bot.ts)
- [x] Hush Deals: names of players sharing a corner pile up towards the middle of the board, so none is cut off (2026-12-24)
- [x] Hush Deals: names on the same space of the top and bottom rows stack too, so none is hidden (2026-12-24)
- [x] Rules screens (owner 2026-12-24): no time limit in any game, the party leader starts; Hush Deals has a rules screen too (TV and
      phones); Jakaroo's setup also waits, and the leader can start before everyone has chosen
- [ ] Owner reads the Arabic: Hush Deals rules (games/hush-deals/src/Intro.tsx), "جاهزون؟ قائد الحفلة يبدأ اللعبة", Jakaroo's "ابدأ الآن"
- [ ] Owner tries Hush Deals against the computer: too strong or weak? too fast or slow? Arabic: لاعبون من الكمبيوتر؟ / تلعب وحدك؟ ينضم إليك واحد / الكمبيوتر يلعب…
- [ ] Hush Deals later: the classic details left out (see the design file), moving pieces step by step
- [ ] Lawyer: Hush Deals uses the classic property-game rules with our own names and look: fine to sell? (before Hush Pro)
- [ ] Behind the Door, more content (the plan was about 200 per language): inventions, more players, more of each category
  - 2026-12-22 top-up done: all 9 Behind the Door categories at 100 (900 per language); Quick Quiz every category at 100+ (both languages); Fake Facts 163 English, 153 Arabic. Owner to review the new Arabic (Behind the Door clues, quiz questions, Levantine Fake Facts).
  - 2026-12-23 fact check done: doubtful and time-sensitive facts checked on the web and fixed in both languages (not every single fact was looked up); about 50 repeated quiz questions per language replaced. Check again when records or clubs change (football mostly).
- [ ] Owner plays Who is the Imposter? with 4+ real phones (English and Arabic, both modes): are the word pairs
      fun? Are 30 s per hint and 45 s to vote right? Review the Arabic word list (content/ar/imposter/words.json)
- [ ] Owner plays Goal Rush on the TV + phones (1 v Computer, then 1 v 1 and 2 v 2): is the ball too fast or slow?
      the computer too strong or weak? do the buttons feel instant over Wi-Fi / mobile data?
- [x] Owner: check the names "Who is the Imposter?" and "برا السالفة" are free to use (owner 2026-12-18: free) (an Arabic party app
      already uses "برا السالفة"; ours must stay our own format, look and words)

## Step 5 - Content, polish, deploy (weeks 20-22)
- [x] Content volume: 300 questions (done: 537 EN / 546 AR), 100 bluff prompts (done: 100 EN / 101 AR), 300 clue words (done: 300 EN / 323 AR)
- [x] More content (2026-12-17): Who is the Imposter? 4 new categories (Countries, At school, Clothes, Sweets and
      drinks): 150 pairs per language; Quick Quiz Kids: 26 more medium questions per language (50 for Hard)
- [x] 2026 World Cup questions (Spain beat Argentina 1-0 a.e.t.; Mbappé Golden Boot; Rodri Golden Ball): 8 per language
      in Football; "most World Cups" stays Brazil (5)
- [x] Website polish (2026-12-17): app icon (browser tab, bookmarks, phone home screen), link preview card for
      WhatsApp and others (og-image.png), Add to Home Screen opens full-screen (manifest), game pictures on the about page
- [x] Logo face (owner 2026-12-17): the owner's own drawing (avatar style, yellow badge; packages/theme/src/logo-face.webp)
      above the "hush party!" badge on every page and beside it in the TV lobby; app icons, browser icons and the link
      card are made from it
- [ ] Owner reviews the new Fake Facts prompts (ids 41+) and Clue Card words (ids 160+ EN, 175+ AR), Arabic especially
- [x] Landing page (computers and TVs at hushparty.app, everyone at /about), privacy policy (/privacy), terms (/terms)
- [x] Name: Hush Party (screens, page titles); domain picked: hushparty.app
- [x] Hosting comparison and recommendation (docs/HOSTING.md)
- [x] One website: home page (Join / Host), TV at /tv/, code ready to go online (docs/HOSTING.md)
- [x] Owner bought hushparty.app; server on Render (play.hushparty.app, Frankfurt, Free); website on Cloudflare Workers (hushparty.app + www)
- [x] Deploy server and web apps; domain and HTTPS (2026-12-16; every push to main redeploys both)
- [ ] Owner tests hushparty.app on the TV + phones over mobile data
- [x] (Not needed any more: Cloudflare never sleeps, so no paid Render plan; 2026-12-18)
- [x] Faster start (2026-12-17): each game's screens download only when needed (all fetched in the background once the
      lobby is up); the website tells TVs and phones to keep its files, so a second visit starts from memory
- [x] "Waking up the game server…" on the TV with a moving bar when the free server is asleep; the TV keeps
      trying for 90 s instead of showing an error
- [x] Cloudflare room server test (2026-12-17): apps/edge, one Durable Object per room at hushparty.app/rooms/ (same
      Worker as the website). Same room rules as the Render server (seats, leader, held seats, pause, kick); Stopwatch
      only. Only pages opened with ?server=edge use it (remembered on that device; the QR code carries it).
      Local: `npx wrangler dev --port 8787` + the TV/phone pages with ?server=edge. Tests: apps/edge/src/room.test.ts.
- [x] Move step 1 (2026-12-17): all 8 games on the Cloudflare server (apps/edge/src/games.ts, same list as Render);
      the server sends only the parts of the room that changed (Goal Rush: just the game, 30 times a second);
      a test plays every game for 5 minutes of game time with fake phones (apps/edge/src/games.test.ts)
- [x] Move step 2 (2026-12-17): play statistics on Cloudflare at hushparty.app/rooms/stats (same page and counts as
      play.hushparty.app/stats). Rooms report to one statistics Durable Object (StatsObject in apps/edge/src/worker.ts),
      which saves the counts: they survive restarts and new versions (Render's start from zero). Phones on
      ?server=edge send their join report there too
- [x] Move step 3 (2026-12-17): Cloudflare is the default for everyone (DEFAULT_GAME_SERVER in packages/shared/src/site.ts;
      'render' + push to go back). Render on standby: a device can still use it with ?server=render. Switch-over safety:
      a phone that can't find a code on Cloudflare asks Render for 4 s (TV pages opened before the switch), and seats
      taken on Render are taken back there. npm run dev runs the Cloudflare server (apps/edge/dev.ts, port 8787, with
      the PC's Wi-Fi address for the QR code); npm run dev:render runs the old one
- [x] Rooms survive a server restart (2026-12-19): the owner's Behind the Door game was cut off at 01:14 because Claude had
      published Act It Out at 01:09 and Cloudflare restarted the room. Players, leader and settings are now saved and
      everyone reconnects to the lobby. Owner: no need to check for players before publishing
- [x] Move step 4a (2026-12-19): the website no longer uses Render for anything (no standby, ?server=render works only on the PC)
- [x] Move step 4b (2026-12-19): owner suspended the Render service; the "play" DNS record is removed (it was: CNAME play -> hushparty.onrender.com, DNS only)
- [ ] Move step 4c: remove the Colyseus server code (its room tests first have to move to the Cloudflare rooms)
- [ ] Low-end device performance check (owner: time how long hushparty.app/tv takes to show the code on the TCL, first and second visit)

## Phase 2 - Player accounts and the Hush Pro plan (owner decision 2026-12-16)
Players log in; the TV never does. The game is free for 2 players. One Pro player in the room unlocks more players.
- [ ] Player login on the phone, required to play, 13+ (owner 2026-12-19, DECISIONS #35): "Continue with Google" or
      email + code, on Cloudflare (#36), behind ACCOUNTS in packages/shared/src/site.ts. Apple sign-in later
      - [x] (2026-12-19) Built and tested at home with npm run dev:accounts: create account, sign in, email code,
            My account (name, character, sign out, delete), straight into the room next time, English and Arabic
      - [x] Google button (2026-12-19): the owner signed in with Google on the live site (hushparty.app/join?accounts=on)
      - [x] App published at Google (owner, 2026-12-20: "In production"), without a logo, so no Google review
      - [ ] After 'on': Google branding verification and logo, if wanted (a reviewer needs the privacy page with accounts)
      - [x] Real emails connected (2026-12-19): Cloudflare Email Sending for hushparty.app (free plan: confirmed addresses only)
      - [x] Cloudflare $5/month plan bought by the owner (2026-12-19)
      - [x] Owner tried the new sign-up on the live site (2026-12-19): form, emailed code, sign out, sign in with the password, delete
      - [ ] Check that a code from the site reaches an address that is not confirmed in Cloudflare (a direct Cloudflare test email was accepted 2026-12-19, minutes after the upgrade)
      - [x] Owner signed in with an email code on the live site (2026-12-19, an address confirmed in Cloudflare)
      - [x] (2026-12-19) Create account with name, date of birth (13+), email, password, confirm, then the emailed code; sign in with
            the password; "Forgot your password?" (DECISIONS #37)
      - [x] Owner decided (2026-12-19): Google players are not asked for a date of birth
      - [x] (2026-12-19) Privacy policy and terms for accounts, 13+, English and Arabic draft. Everyone sees them once accounts are
            switched on; until then: hushparty.app/privacy?accounts=on and /terms?accounts=on
      - [x] Owner confirmed (2026-12-20): the new texts are read and checked by a lawyer
      - [x] The check covered the Arabic too (owner, 2026-12-20): "draft" note removed from the version with accounts
      - [x] (2026-12-19) Kept true to the policy: expired sign-ups and try-counts are cleared every hour, a room nobody came back to
            is cleared after a few minutes, and Cloudflare no longer logs web addresses (they held the names of joining players)
      - [ ] ACCOUNTS is 'test' (2026-12-19): try it on real phones with ?accounts=on, then decide about 'on'
      Owner sets up (I give click-by-click steps): Google Cloud sign-in keys (free),
      Apple Developer account (about $99/year, needed for Sign in with Apple)
- [ ] TV / host page stays login-free (open the site, get a room code)
(New Hush Pro plan, owner 2027-01-02, DECISIONS #46. Needed before the Android app goes public.)
- [x] Free plan: Quick Quiz always + 2 games that change every week, up to 4 players in a room (built 2027-01-02, limits still OFF for everybody:
      dashboard → Pro → "Switch the limits on", only when Pro can be bought; "Open a test room" has them already)
  - [ ] Owner: give Pro to one account, open a test room and try both sides on real phones
  - [ ] Owner: review the new Arabic texts (ProInfo.tsx, "room is full", My account) and tell the lawyer about the new "Hush Pro" line in the privacy policy
- [x] The week's 2 free games (2027-01-02, change on Sundays; they choose themselves if the owner doesn't): chosen in the dashboard (games that work with 4 players or fewer), locked games shown with a Pro badge
- [x] Rooms of up to 12 players (2027-01-02): for everybody until Pro exists. 13 games take 12; Jakaroo and Goal Rush stay at 4, Hush Deals at 6.
      Don't Blink has two new objects (car, crown); Quick Fix gives two phones the same light clue with 11 or 12. Every screen looked at with 12
  - [ ] Owner: a party with more than 10 people on real phones; are the small names on the TV readable from the sofa?
- [x] Hush Pro plan (2027-01-02): one Pro player in the room opens all games and up to 12 players for everybody
- [x] The Pro player always becomes the party leader (2027-01-02), also when they join later, with a "Pro" badge on the TV and phones
- [x] What Hush Pro is: shown when a 5th player tries to join a free room, or somebody taps a locked game (2027-01-02)
  - [x] A tapped locked game shows its picture and a teaser (owner 2027-01-02; texts in apps/controller/src/gameTeasers.ts)
    - [ ] Owner: review the 16 Arabic teasers
  - [ ] With the payments: a "Get Hush Pro" button and the prices there
- [ ] Hush Pro plans: day pass $1.99, monthly $4.49, yearly $20.99 (owner 2026-12-18, DECISIONS #31)
- [ ] Where the money can arrive (looked up 2027-01-02): Google's list has Jordan for selling on Google Play (check it in Play Console);
      Stripe accounts seem not to be offered in Jordan, so the website needs another company (Paddle or Polar: to be confirmed with them)
- [ ] Payments: Stripe (or another company, see above) on the website; Google Play / Apple in-app purchase inside the phone apps (their store rules)
      Owner opens the Stripe account; nothing is charged until the owner switches it on
- [ ] Privacy policy + terms updated for accounts and payments (before charging anyone); add the governing country
- [x] Accounts switched on for everyone (owner, 2026-12-20): ACCOUNTS = 'on' in packages/shared/src/site.ts ('test' + push to go back).
      Home page no longer says "no sign-up". npm run dev still plays without accounts; npm run dev:accounts with them
- [x] Cloudflare raised the email limit from 200 to 1,000 a day (owner, 2026-12-22); our own daily cap (codesPerDay) is also 1,000
- [ ] See one emailed code arrive at an address that is not the owner's (Cloudflare allows any address; only the owner's were used so far)

## Phase 2 - Owner admin dashboard (owner 2026-12-16)
A private page at hushparty.app/admin, only for the owner.
- [ ] Locked: only the owner's own Google/Apple login gets in (everyone else sees "not allowed"); no password in the code
- [ ] Players and logins: new sign-ups, daily/monthly active players, Google vs Apple, search a player
- [ ] Money: Hush Pro sales by plan (day / month / year), revenue after store and Stripe fees, active subscriptions, cancellations
- [x] Play statistics: rooms opened, games played per game, players per room, join success, party length (dashboard, 2026-12-26)
- [x] Give Hush Pro to a player (dashboard → Pro, 2027-01-02): search by email, a day / week / month / year or an exact end date, take back
- [x] A list of every Hush Pro given by hand (who, when, until when), so gifts are never mixed up with real sales

## Phase 2 - Apps (required, owner 2026-12-16)
The apps wrap the same website, so every game and fix reaches the apps too.
- [x] Google TV app, first version (apps/tv-android, ID app.hushparty, 2026-12-20): full-screen hushparty.app/tv, opening screen with
      the logo face and our own sound, remote arrows/OK/Back, screen stays on, icon and banner. Works on the Google TV emulator
  - [ ] Owner tests it on the TCL TV (install steps: apps/tv-android/README.md) and says what feels wrong
  - [x] "No internet" screen that recovers by itself, and Back asks "Leave the game?" while players are in the room
        (2026-12-23; tested on the Google TV emulator; the owner checked both on the TV 2026-12-24)
  - [ ] Then: signed release build, Google Play upload (internal test) - owner: not before Friday 2026-12-25, more app changes may come first
- [ ] Google TV app: test on the owner's TCL TV, then publish on Google Play (Android TV / Google TV section)
- [ ] Phone app for Android, together with the TV app as one Google Play app: plan in docs/android-app-plan.md (owner's OK 2027-01-02)
  - [x] Step 1: the phone screen (2027-01-02). Tried on the phone emulator (Android 17): join, play, close and reopen, no internet, night, sideways
  - [x] Step 2: links and QR codes open the app; Back asks in a party; Goal Rush sideways; screen stays on (2027-01-02)
    - [ ] With step 5: put the signing key's fingerprint in apps/controller/public/.well-known/assetlinks.json, so links open the app without asking
    - [ ] Owner: read the new Arabic sentence in "Leave the room?" during a game (PlayerMenu.tsx, leaveGame)
  - [x] Step 3: Google sign-in through the phone's browser (the button is hidden in the app until then) (2027-01-02)
    - [ ] With step 4: one real "Continue with Google" on a real phone (tested so far with a stand-in for Google)
  - [x] Step 4, our part (2027-01-02): a whole evening with the TV app, the phone app and two more phones, English and Arabic; browsers from 2021
        get what they miss (packages/sdk/src/oldBrowsers.ts), older ones an "update first" screen; "left ×2" no longer sticks out of the TV card
    - [ ] Owner: install the test file (version 0.2) on an Android phone and try it with the TV; sign in with Google once; read the Arabic of the "update first" screen
  - [x] Step 5, our part (2027-01-02): signing scripts (tried with a throwaway key), store texts and 27 pictures in both languages, form answers, reviewer steps: docs/google-play.md
    - [ ] Owner: make the key (release/make-key.ps1), keep two copies; build the signed file (release/build-release.ps1)
    - [ ] Owner: read the Arabic store text; make the reviewer account; confirm the form answers
    - [x] "Report a player" (dashboard → Reports) and "Remove and block" for the leader, until the room closes (2027-01-02, owner's OK)
    - [ ] Owner: the lawyer checks the new privacy part "If someone reports a player"; read its Arabic
    - [ ] After the first upload: assetlinks.json with Google's fingerprints, so the QR code opens the app
  - [ ] Steps 6 and 7: closed test, production
  - [x] The TV app's own screens, its picture in the apps row, and the website's icons are on the blue of the page (owner 2027-01-02, app version 0.3)
- [x] New game **Don't Blink** (لا ترمش; first called Float Count, so its folder and id stay float-count), the owner's idea (2026-12-26): ten objects, one kind per player, float up the TV, slow to
      fastest, sometimes two together; one tap = one counted; results show each count, the real number and who was perfect.
      1 round (about a minute) or 3. Each object comes 5 to 9 times; kinds nobody owns float by too
- [x] Don't Blink made harder and funnier (owner: "boring", 2026-12-26): objects jump up and drop back, 3-4 together; five surprises
      (lights out, clouds, upside down, tiny, all at once); crossed-out fakes, ×2, double jumps; 3 rounds by default (warm-up,
      tricks, chaos with a SWITCH of objects); the room counts up together at the end. Idea kept for later: attack a friend
- [x] New game **Getting Warmer** (قرّبت; 2026-12-27, the owner's idea; docs/games/getting-warmer-design.md): split screen, two teams each hunt
      a secret word at the same time; every word typed gets a number for how close its meaning is. 3 rounds, hints, team names, guesses shown
- [ ] Owner: play Getting Warmer with friends (are 3 minutes right? are the words too hard? the sounds? smooth on the TV?), read its Arabic
      texts and the secret words (scripts/word-closeness/secrets.mjs); add the name to the lawyer's list
- [ ] Owner: play Don't Blink with friends: is the end too fast or too slow? Read its Arabic texts
- [ ] LG TV app (webOS), later, before Samsung. LG's pages, read 2026-12-26 (webostv.developer.lge.com): a "hosted" app that opens
      our live website is an official app type (the pages don't say if the store review treats it differently), and a person
      without a company can be a seller. Not found: fees, whether Jordan is accepted. Needs: Back on the first page asks
      "exit?" (webOS 6+), every button shows its focus, LG's checklist filled in. webOS 24+ has Chromium 108+; webOS 23 has 94
- [ ] Samsung TV app (Tizen), later. Samsung's pages, read 2026-12-26 (developer.samsung.com/smarttv, /tv-seller-office):
      an app that only loads a live website is "not allowed to submit" (exceptions through a Samsung contact), so our TV
      page would be packed into the app and every new game needs an app update; a public seller publishes only in the USA,
      other countries need a signed partner contract (company first). Our TV page needs about a 2024 or newer model
      (Chromium 108+; older ones miss CSS we use). Until then: hushparty.app in the TV's own browser; test it on a real Samsung
- [x] Three small things both stores ask for (2026-12-27, owner's yes):
      - Age: somebody new with Google gives their date of birth before the account is made (13+; too young = nothing kept).
        Accounts made with Google before this day have no date of birth and are not asked. Hush Pro needs to know who is an
        adult, so ask them then
      - hushparty.app/delete-account: how it works, what goes, and a button that does it
      - hushparty.app/games: every game with its own page (/games/tap-rush), in both languages; sitemap.xml and robots.txt for Google
- [ ] Owner: sign up once with a Google account that has never played (the question about the birthday can't be tried without one)
- [ ] Lawyer: small changes in the privacy policy, both languages: the date of birth is now asked with Google too, the link to
      /delete-account, and the earlier line about reported questions
- [ ] Phone app for iPhone: Capacitor wrapper; Sign in with Apple; publish on the App Store
      Building iPhone apps needs a Mac (Xcode), or a cloud build service; decide before starting
      Apple's rules, read 2026-12-26 (developer.apple.com/app-store/review/guidelines, version of 2026-10-16):
      - 4.2: must be more than "a repackaged website" (the biggest risk); web games are allowed under 4.7, with conditions:
        filter, report button, block players, a list of all games with links, an age check
      - 4.8: Google sign-in needs an equal option that can hide the email: plan on Sign in with Apple
      - 5.1.1(v): delete the account inside the app; 2.1: a test account for Apple's reviewers
      - 3.1: Hush Pro must also be sold as Apple in-app purchase, and the app may not point to the website price
      - $99 a year; a personal account needs no D-U-N-S number; the pages name no minimum number of testers
      - Recommended order: Android first, iPhone after it (iPhone players use the website meanwhile)
- [ ] Hush Pro plan inside the apps: Google Play Billing (Android) and Apple in-app purchase (iPhone), as the stores require
- [ ] Google Play rules to follow (read 2026-12-20: Console terms, Distribution Agreement of 2025-09-15, payments policy):
  - Decide what is free BEFORE the Android app is published: what starts free must stay free (3.7), so the 2-player limit
    must not arrive as a surprise later. Ask the lawyer how Hush Pro should be introduced
  - If the app sells Hush Pro, it uses Google Play billing and never mentions or links to the Stripe price (email and website may)
  - [x] A public web page on how to delete an account, with a link that works without the app (2026-12-27): for the Data
        safety form, use https://hushparty.app/delete-account (keep this address)
  - Answer support mail about paid things within 3 business days, within 24 hours when Google calls it urgent (4.7)
  - Only names, songs, film titles and pictures we may use (11.2): ask the lawyer about the titles in Act It Out
- [ ] Store pages: name, icon, screenshots, description, age rating, privacy details
- [x] Google Play developer account: personal, created and paid by the owner (2026-12-20)
  - [ ] Google has checked the owner's identity (and phone, if asked)
  - [ ] Google's rule for new personal accounts (checked 2026-12-26, support.google.com/googleplay/android-developer/answer/14151465):
        a CLOSED test with 12+ testers who stay in for 14 days in a row, then ask Google for production access. Google also asks
        whether the testers really used the app. An internal test does not count. Google's page does not say if a TV app's testers
        need a TV; ours only installs on a TV (leanback required), so assume yes
  - Company account: the rule names only personal accounts. It needs the registered company, a D-U-N-S number (free, up to 30 days),
    a website and a new $25 account; apps can be moved there later, closed-test groups cannot. HushGames is not registered yet
- [ ] Owner sets up (I give click-by-click steps): Apple Developer account (about $99/year, the same one as Sign in with Apple)

## Step 6 - Closed beta (weeks 23-26)
- [ ] 20+ real sessions with feedback
- [ ] KPIs: join success above 95%, median join time under 20 s, reconnect above 90%
- [ ] Bug fixes and go/no-go for Phase 2

## Fixes from the owner's game night (played 2026-12-24 with 9-10 players, list sent 2026-12-26)
Dropping out and leaving
- [x] Players dropped out when their phone locked (Act It Out): keep the screen on, keep the seat much longer, let them back in
- [x] Stopwatch went back to the lobby after round 1. Cause: Cloudflare restarted the room's server by itself (24 Dec 21:30 UTC), no crash. A running game must survive that
- [x] Every game: a small notice when a player leaves the game page or the room
Every game
- [x] The rules screen waits for the leader in every game (Line It Up started by itself)
- [x] Team games: the final results show the teams and their points, not the players
Letter Grab
- [x] Solo and teams (was teams only)
- [x] The keyboard opens by itself when it is time to type and stays open after a wrong answer (iPhone)
Behind the Door
- [x] A category that mixes all categories
Quick Fix
- [x] More time with more than 4 players
Stopwatch
- [x] Two boards after each round: this round, and the total
- [x] All players fit on the boards (9 played, only 7 showed)
Goal Rush
- [x] Solo: everyone for themselves, first to 5 goals wins
- [x] Teams side by side, not facing each other
Quick Quiz
- [x] Remove the number beside each name in the results
- [x] Show the question on the phones too
- [x] Scrolling on the phone must not press an answer
- [x] Show who scored in each question
- [x] Arabic room: the movies and series questions are about Arabic ones, mostly Egyptian (owner 2026-12-26)
Act It Out
- [x] Arabic room: Arabic titles only, mostly Egyptian; English room: English titles only
- [x] Easy 90 seconds, hard 60 seconds
- [x] The turn ended right after choosing the second word: check the clock
- [x] Remove "تكلّم" (talking) for teams
Line It Up
- [x] Everyone sees the words suggested to the captain, not only the captain
Fake Facts
- [x] All answers fit on the TV with 9-10 players
General
- [x] A button on the TV to close the party and open a new room
- [x] All players see the games in the lobby and vote; the leader still chooses
- [x] Also fixed on the way: the scoreboards of Quick Quiz and Fake Facts and the player list in the lobby cut off the 9th and 10th player
Owner to check
- [ ] Play again with friends at hushparty.app: iPhone keyboard in Letter Grab, phones that lock, 9-10 players on every board
- [ ] Read the new Arabic: 96 movie and series questions (content/ar/quick-quiz/movies.json) and the titles of Act It Out (content/ar/act-it-out/titles.json): 32 more were added on 2 January 2027 (Jordan, Syria, Lebanon, the Gulf, Palestine; ids ar-act-222 to 253)
- [x] Line It Up: only the captain's own team sees the suggested words (owner 2026-12-26)
- [x] Line It Up: all suggested words of a turn stay, and the captain has a second button to suggest a word to the team (owner 2027-01-01)

## Game ideas to choose from (2026-12-24, after the owner asked to look at kilija.net; nothing decided, nothing copied)
- [ ] Lawyer, with the name "Hush Party": also the game name "Quick Fix" (a web search found no live US trademark for a game)
- [x] Quick Fix, step 1: the generator, English and Arabic (on the website since 2026-12-24)
- [x] Quick Fix, step 2: the party lights; a game is now 4 machines in 6 minutes
- [x] Quick Fix: its own sounds on the TV (swap, bulbs, mistakes, repaired, last 30 seconds, stars, out of time), 2026-12-27
- [x] Getting Warmer: the typing box no longer opens again every second (owner 2026-12-31; it hit whoever gave the first answer of a game).
      The screen test now checks all 16 games for this mistake
- [x] Arabic rooms: only Arab movies, series, music and singers in Quick Quiz and Behind the Door (owner; 2026-12-31). About 35 foreign quiz
      questions and 130 foreign mysteries out; 36 new titles, 15 new singers and 32 new questions in
- [ ] Owner: read the new Arabic items (Behind the Door ar-bd-716 and up, Quick Quiz ar-mu-102 and up)
- [ ] Owner: listen to the Quick Fix sounds on the real TV: too loud, too quiet, any annoying?
- [ ] Owner tries the generator and the party lights with friends at hushparty.app: is the talking fun? Is 6 minutes too long or too short? Read the Arabic (games/quick-fix/src/texts.ts)
- [ ] Quick Fix / صلّحها بسرعة (plan in docs/games/quick-fix-design.md; name chosen by the owner 2026-12-24): the first game where everyone is on one team. The TV shows a broken machine, each phone
      holds a different part of the instructions, and the room must talk to repair it before the time runs out. New machine every time.
- [ ] Four Families (working name): 16 words on the TV, find the four hidden groups of four; two teams race.
- [ ] Daily puzzle on the phone, alone, one a day: a reason to open Hush Party between parties.
- [ ] Not worth building: letter board (we have Letter Grab), category quiz (Quick Quiz), hangman, and Codenames (a known brand).
