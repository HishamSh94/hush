# Project rules for Claude

You are helping a non-developer build a commercial party-game platform, step by step.
Read this file and TASKS.md at the start of every session.

## Product in one paragraph
Name: **Hush Party** (domain: hushparty.app). Any screen (Google TV app or a browser on a TV/PC) is the HOST. Any phone (mobile app or browser)
is the CONTROLLER. Players join a room with a QR code or a 4-letter PIN. The platform runs many mini-games
(quiz, bluff, guess-the-word, reflex, later drawing and team games). Players log in (Google, or email + password; Apple later) on
their phone; the TV needs no login. Hush Pro (#46; built, but the free limits stay off until it can be bought: dashboard → Pro): free = Quick Quiz + 2 weekly games, up to 4 players; one player with the paid "Hush Pro" plan (Arabic: برو, badge: Pro; #42) (day / month / year)
opens all games and up to 12 players for the whole room, and is always the party leader (docs/DECISIONS.md #46).
Everyone needs an account to play, 13+ (#35; switched on 2026-12-20). Whoever buys Hush Pro must be an adult. Prices: #31.
Full plan: docs/Party-Game-Platform-Product-Document.pdf

## Language policy
- Product UI: ENGLISH AND ARABIC (owner decision 2026-12-16, replaces "English only"). Inside a room the whole
  UI (TV and every phone) follows the room language the party leader picks; outside a room (home, join, about)
  it follows the phone's main language, with an English / العربية switch in the footer. Arabic mirrors the
  layout right-to-left (<html dir="rtl">). Legal pages: the version with accounts was checked by a lawyer in both languages (2026-12-20); tell the owner when a change needs a new check.
- Every UI text lives next to its screen in both languages: `texts({…English…}, {…Arabic…})` and
  `useTexts()` from @hush/sdk/language (TypeScript refuses an Arabic list with a missing entry). Arabic
  counts use `arCount`. Words the server writes (Jakaroo move buttons, Tap Rush results) use
  `options.language`, which every game receives. A game's Arabic name and tagline: `ar` in info.ts;
  option questions: `labelAr`; option choices: `byLanguage.ar`.
- Use start/end (text-align: start, inset-inline-start, margin-inline-end), never left/right, so Arabic mirrors.
  Room codes, the logo and web addresses stay left-to-right (dir="ltr").
- Game content (questions, prompts, words) and player-typed text: ENGLISH AND ARABIC, each item in its own
  direction (Arabic fonts, mixed Arabic/Latin strings, Arabic text input).
- The owner reviews the Arabic UI texts the same way as Arabic game content.

## Tech stack (decided)
- TypeScript everywhere. npm workspaces monorepo (not pnpm: see docs/DECISIONS.md).
- Host and controller: React + Vite. Games are DOM/CSS first; PixiJS only when a game needs it.
- Realtime server: Node + Colyseus. All game code talks to the server only through the Game SDK
  (packages/sdk) so the transport can be swapped later.
- Player accounts: our own, on Cloudflare (D1 database, apps/edge/src/accounts.ts; #36), behind ACCOUNTS in
  packages/shared/src/site.ts ('on' since 2026-12-20). At home: npm run dev plays without accounts, npm run dev:accounts with them. Payments (Phase 2): Stripe on web, Google Play Billing in apps.
- Android app, TV and phone in one (apps/tv-android): Kotlin shell with WebView around the host and controller web apps.
- iPhone app (Phase 2): Capacitor wrapper around the controller web app.

## Folder layout
- apps/host        host web app (TV / PC)
- apps/controller  phone web app (PWA)
- apps/server      realtime server (rooms, players, game state)
- packages/sdk     Game SDK: interface every mini-game implements
- packages/shared  shared types and the host/controller/server message protocol
- packages/theme   the "Toy box" look (cobalt page, chunky toys on a darker edge; since 2026-12-31): colours, fonts, sticker/tag/tone classes (pop.css). Use its
                   CSS variables (var(--ink), var(--coral)…) in every screen and game; no new colours
- games/<id>       one folder per mini-game: rules.ts (server referee), Tv.tsx, Phone.tsx, info.ts, tests.
                   Register a new game in apps/server/src/games.ts, apps/host/src/games.ts, apps/controller/src/games.ts
- content/en, content/ar  game content files (format: see content/en/README.md; a test checks every file)
- docs             plans and decisions

## How to work with me (the owner)
1. I am not a developer. Explain what you are doing in plain language before you do it.
2. Work in SMALL steps. After each step tell me exactly how to run it and what I should see.
3. Give me exact commands to copy and paste. Say where to run them.
4. When something fails, I will paste the error or a screenshot. Diagnose it, fix it, and explain briefly.
5. Never install paid services, create accounts, or change billing for me. Tell me what to do and I will do it.
6. Ask before big decisions (stack changes, new dependencies with licenses or costs, deleting files).
7. Commit to git after each working step with a clear message.
8. At the end of each session: update TASKS.md (tick done items, note what is next) and summarize in 5 lines.

## Engineering rules
- Server is authoritative for game state, scores and timers. Clients only send inputs.
- Reconnect is a core feature: a phone that sleeps or loses Wi-Fi must rejoin the same seat automatically.
- Host UI must work with mouse, keyboard AND TV remote (D-pad focus) from day one.
- Design for TV: large text, safe margins, readable from 3 meters. Phone: big touch targets.
- Keep bundles small. Target low-end Google TV devices.
- Write tests for room logic, reconnect and scoring. Test with fake phones before real phones.
- Room codes: 4 letters, no ambiguous characters (no O/0, I/1/L).
- Moderate text: profanity filter for English and Arabic names and answers.
- Original game formats, names and content only. Never copy other party games.
- No secrets in the repo. Use .env files and keep them out of git.

## Definition of done for any task
It runs, I can see it working on my own devices, there is a test where it makes sense,
it is committed, and TASKS.md is updated.
