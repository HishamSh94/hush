# Hosting plan: putting Hush Party online (2026-12-16)

> **Out of date since 2026-12-19:** the game server moved to Cloudflare (same website, /rooms/) and Render is retired.
> Everything about Render below is history; do not set it up again.

Status: **decided, code ready** (one website, see below). Nothing is bought or set up yet. The owner creates every account and pays for every service.

## What has to be online

| Part | What it is | Needs |
|---|---|---|
| Website: home page, phone pages, TV page (/tv/) | Static web files | Any static host + HTTPS |
| Game server | Node + Colyseus, keeps rooms in memory, WebSockets | A server that **stays on** (one instance for now) |
| Domain | hushparty.app | Registrar; `.app` always requires HTTPS (fine, every option below gives HTTPS) |

Players are in Jordan / the Middle East first (DECISIONS.md #2). No option below has a server in Jordan;
**Frankfurt** is the usual choice (roughly 60-90 ms from Amman), fine for these games.

## Game server options (prices from public pages, Dec 2026: check before paying)

| Option | Monthly cost | Stays on? | Frankfurt? | Effort for the owner | Notes |
|---|---|---|---|---|---|
| **Render** Free | $0 | No: sleeps after 15 min idle, ~1 min to wake | Yes | Very low: dashboard, deploys itself from GitHub | OK for testing with friends; the first TV of the evening waits ~1 min |
| **Render** Starter | ~$7 | Yes | Yes | Very low | Same as above, never sleeps. Upgrade in one click |
| **Fly.io** shared-cpu-1x | ~$2-4 (pay as you go) | Yes | Yes (`fra`) | Medium: command-line tool, credit card | Cheapest that stays on; no free plan any more |
| **Railway** Hobby | $5 incl. $5 usage | Yes | EU region (check plan) | Low | Region choice on Hobby unclear |
| **Hetzner** VPS | ~EUR 5-7 | Yes | Yes | High: we run the whole server (updates, security) | New orders limited since mid-2026 |
| Cloudflare Workers | ~$5 | Yes | Global | Very high | Would need a rewrite of the server (no Colyseus) |

## Decision

1. **Domain:** **hushparty.app** on Cloudflare Registrar (sold at cost: about **$14/year** to renew).
2. **One website** on **Cloudflare Pages** (free, same account as the domain):
   - `hushparty.app` on a **phone** opens the join form; on a **computer or TV** it opens the landing page, whose "Start a party on this screen" button opens the TV page (`/tv/`). `/about`, `/privacy` and `/terms` work on every device.
     Each has a small switch link ("Host a party on this screen instead" / "Play on this device instead").
   - `hushparty.app/j/ABCD` is the QR-code link: straight to the join form with the code filled in.
   - `hushparty.app/tv/` is the TV page. Phones never download it (it is its own small app).
3. **Game server:** **Render**, Frankfurt, at `play.hushparty.app`.
   - Start on **Free** while we test with friends ($0; the first connection of the evening waits ~1 minute).
   - Switch to **Starter (~$7/month)** before real parties or the beta, so it never sleeps.
   - Render redeploys by itself every time we push to GitHub.
4. Later, if cost matters more than simplicity: move the server to Fly.io (~$3/month). The code does not change.

**Total to start: about $14/year (domain). Later: + ~$7/month.**

## What is already in the code

| What | Where |
|---|---|
| Online addresses (website, game server) | `packages/shared/src/site.ts` |
| The game server: Cloudflare (`edge`, rooms at hushparty.app/rooms/, since 2026-12-17); `render` = the old server, only on the PC | `DEFAULT_GAME_SERVER` in `packages/shared/src/site.ts`; `apps/edge` |
| Pages use the online game server when built; the PC itself during `npm run dev` | `apps/*/src/site.ts`, `configureServer` in `packages/sdk` |
| TV shows `hushparty.app` + the code; the QR code opens `hushparty.app/j/CODE` | `apps/host/src/Lobby.tsx` |
| Phone or computer/TV check at hushparty.app | `apps/controller/src/main.tsx`, `isPhoneLike` in `site.ts` |
| One command builds the whole website into `apps/controller/dist` (TV in `/tv/`) | `npm run build:web` (`scripts/build-web.mjs`) |
| Server: only our website may use it (`ALLOWED_ORIGINS`); the home Wi-Fi address is hidden online | `apps/server/src/origins.ts`, `app.ts` |
| Render settings (Frankfurt, health check, auto-deploy, domain) | `render.yaml` |

No secrets are needed: the addresses are public.

## What the owner does, click by click

Do the steps in this order. If any page asks for a credit card when it should be free, stop and ask Claude.

### Step 1. Buy the domain (Cloudflare)

1. Log in at dash.cloudflare.com.
2. Left menu: **Domain Registration → Register Domains**.
3. Search `hushparty.app`, choose **1 year**, keep **auto-renew** on, and pay.
4. Wait for the "active" email (a few minutes to an hour).

### Step 2. Game server (Render)

1. Go to render.com and choose **Get Started → GitHub** (sign in with GitHub).
2. When GitHub asks which repositories Render may see, choose **Only select repositories → hush**.
3. In Render: **New + → Blueprint** → pick the `hush` repository → **Apply**.
   Render reads `render.yaml` and creates **hush-party-server** (Frankfurt, Free).
4. Wait until it says **Live** (5-10 minutes the first time). Open the `…onrender.com` address it shows:
   you should see `{"name":"Hush Party server","status":"ok",…}`.
5. In the service: **Settings → Custom Domains**. `play.hushparty.app` is listed, and Render shows a
   target like `hush-party-server.onrender.com`. Copy it.
6. In Cloudflare: **hushparty.app → DNS → Records → Add record**:
   Type **CNAME**, Name **play**, Target *(the address you copied)*, Proxy status **DNS only (grey cloud)** → Save.
7. Back in Render, press **Verify** next to the domain. After a few minutes it shows a certificate (HTTPS).
   Check: `https://play.hushparty.app` shows the same `status: ok` text.

### Step 3. Website (Cloudflare Workers, static files)

Cloudflare's dashboard now offers Workers first (Pages is hidden); `wrangler.jsonc` has the settings.

1. In Cloudflare: **Compute → Workers & Pages → Create application → Import a repository** → GitHub → **hush**.
2. Settings:
   - Project name: `hushparty`
   - Build command: `npm run build:web`
   - Deploy command: `npx wrangler deploy` (already filled in)
   - Under advanced settings → Build variables: `NODE_VERSION` = `26`
3. **Deploy**. Wait for Success and open the `….workers.dev` address: the home page appears.
   (Since 2026-12-20 that address is closed on purpose: use hushparty.app.)
   (Joining from that address is refused on purpose: the server only accepts hushparty.app.)
4. In the project: **Settings → Domains & Routes → Add → Custom domain** → `hushparty.app`.
   Do the same for `www.hushparty.app`.

### Step 4. Try it

1. On the TV or computer: open `hushparty.app` → **Host a party**.
2. On a phone (on mobile data, not Wi-Fi, to be sure it works from anywhere): scan the QR code.
3. Tell Claude what you see. If something fails, send a screenshot.

After this, every `git push` to `main` updates both the website and the server by itself.

**Readable crash reports (Sentry).** The build sends the website's source maps to our private Sentry project, so a
report shows our real file and line. They never go on the website. It needs one secret, made by the owner:
1. Sentry: https://hushparty.sentry.io/settings/auth-tokens/ → create an organization token named `cloudflare-build`; copy it (shown once).
2. Cloudflare: **hushparty → Settings → Build → Variables and secrets** (the build ones, not the ones at the top of
   the page) → add `SENTRY_AUTH_TOKEN`, type **Secret**, paste, save.
Without it, or when Sentry is down, the website still goes live; new reports are just hard to read.

**What players notice.** Cloudflare restarts every open room about 5 minutes after an update. Since 2026-12-19
the room is saved, so everyone gets back in by themselves. Since 2026-12-31 a running game goes on too, after a pause of a few seconds,
unless the update changed that game's rules or questions (or the game engine): then they land in the lobby. Each game has
a fingerprint for this (scripts/game-versions.mjs). Goal Rush is never kept (30 moves a second).
