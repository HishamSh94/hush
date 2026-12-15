# Hosting plan: putting Hush Party online (2026-12-16)

Status: **proposal**. Nothing is bought or set up yet. The owner creates every account and pays for every service.

## What has to be online

| Part | What it is | Needs |
|---|---|---|
| Phone page (controller) | Static web files | Any static host + HTTPS |
| TV page (host) | Static web files | Any static host + HTTPS |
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

## Recommendation

1. **Domain:** buy **hushparty.app** on Cloudflare Registrar (sold at cost: about **$14/year** to renew).
2. **TV and phone pages:** **Cloudflare Pages**, free, same account as the domain.
   - `hushparty.app` = phone page (short to type on a phone)
   - `tv.hushparty.app` = TV page
3. **Game server:** **Render**, Frankfurt, at `play.hushparty.app`.
   - Start on **Free** while we test with friends (cost $0; first connection of the evening waits ~1 minute).
   - Switch to **Starter (~$7/month)** before real parties or the beta, so it never sleeps.
   - Render redeploys by itself every time we push to GitHub: no manual uploads.
4. Later, if cost matters more than simplicity: move the server to Fly.io (~$3/month). The code does not change.

**Total to start: about $14/year (domain). Later: + ~$7/month.**

## What Claude changes in the code (no cost)

- Server address from settings instead of "same PC, port 2567" (`VITE_SERVER_URL`).
- The TV shows `hushparty.app` + the code, and the QR code points there.
- Allow only our own web addresses to connect to the server (CORS).
- Build commands for Cloudflare Pages and Render; a health check for Render.

## What the owner does (Claude guides click by click)

1. Buy hushparty.app on Cloudflare.
2. Create a Render account (sign in with GitHub) and give it access to the `hush` repository.
3. Connect Cloudflare Pages to the same GitHub repository.
