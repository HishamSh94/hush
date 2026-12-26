# Security review, 2026-12-20

All 26 points of the owner's checklist, in order. Severity is what the problem meant for Hush Party, before the fix.
Tests after the fixes: 751 automated tests pass; 33 attacks blocked on a local copy, 31 on the live site (the two left
out live need a real account, or would have added a false number to the play statistics).

## Found and fixed

| # | Problem | Where | Severity | What changed |
|---|---|---|---|---|
| 1 | A signed-in player who typed the room code (no QR) joined twice; the empty first seat became leader. Not a security fault; found while testing | apps/controller/src/App.tsx | High (game) | One join only. Checked in the browser with typed code, QR address and reload; no automated test |
| 2 | http:// pages opened without moving to https:// (browsers already force https for .app, other programs don't) | Cloudflare setting | Medium | "Always Use HTTPS" is on; HSTS header for one year |
| 3 | No security headers | scripts/build-web.mjs, apps/edge/src/security.ts | Medium | Content-Security-Policy (only our own code and Cloudflare's visitor statistics run), no framing, nosniff, referrer and permissions rules, on every page and answer |
| 4 | Seat tickets (they give a phone its seat back) came from predictable random numbers | apps/edge/src/room.ts | Medium | Real cryptographic randomness |
| 5 | No request limits on rooms and parts of sign-in | apps/edge/src/worker.ts, wrangler.jsonc | Medium | Per internet address and minute: 300 account requests, 600 room requests, 60 new rooms; then HTTP 429 |
| 6 | Suspicious activity was neither logged nor reported | apps/edge/src/security.ts, accounts.ts | Medium | `[security]` log lines; an email to hello@hushparty.app when something repeats (at most one per kind per 6 hours). No passwords, codes, names or email addresses in them |
| 7 | Easy passwords such as "P@ssw0rd!" or a birthday were accepted | packages/shared/src/account.ts | Medium | Refused for new passwords; existing ones keep working |
| 8 | 7 npm audit warnings (semver, used only by the old server, which is not online) | package.json | Low | Updated; 0 left |
| 9 | Answers to requests without a website name allowed "*" (CORS) | apps/edge/src/security.ts | Low | Only our own address, with https |
| 10 | Other emailed codes still worked after a password change | apps/edge/src/accounts.ts | Low | All cancelled at once |
| 11 | Huge forms and room messages were read completely | accounts.ts, room.ts | Low | Forms over 8 KB: 413; room messages over 16,000 characters: disconnected |
| 12 | Someone with IPv6 could get fresh password tries by changing address | apps/edge/src/security.ts | Low | A whole IPv6 home counts as one |

New: **two-step sign-in**, a switch in My account, off by default. After the password, a code by email.

During the work, the new page rules stopped Cloudflare's visitor statistics for a few minutes; they are allowed again.

## The 26 points

1. Login: 10 wrong tries an hour per account and address, 100 a day from everywhere, then locked for a while. The answer is the same
   whether the email exists or not. Stronger passwords and two-step sign-in are new.
2. API keys: none in browser code. (The Sentry address is there; it is public by design and can only send error reports.)
3. Database: the server works only with the signed-in player's own account. D1 has no row-level security and no database
   users; only our server is connected to it, and only to this database.
4. HTTPS: fixed (2).
5. Passwords: already stored with scrypt, made for passwords like Argon2id and bcrypt. Nothing to change.
6. Forms: already checked on the server; size limits added (11).
7. XSS: no player text is ever inserted as HTML. The page rules (3) are a second wall.
8. Activity log and alerts: added (6). One real alert was triggered and delivered.
9. Admin pages: does not apply, there are none.
10. Prepared statements: already used everywhere.
11. Secrets: only one, the Google client secret, stored at Cloudflare. .env files are ignored by git.
12. Rate limits: added (5).
13. CORS: fixed (9).
14. Headers: added (3).
15. Cookies: already HttpOnly, Secure, SameSite=Lax; changes are refused from other websites (CSRF).
16. Password recovery: a code, not a link. 10 minutes, works once; a change now cancels the others (10).
17. File uploads: does not apply, there are none.
18. Prices and payments: does not apply yet. To do with the Hush Pro plan: prices and checks on the server only.
19. Development mode: off online; players only see general error messages.
20. Libraries: fixed (8).
21. Unused parts: the old Colyseus server and render.yaml. Not deleted: needs the owner's OK, many tests still use them.
22. Exposed files: .env, .git, backups, source maps and settings can't be opened on the site.
23. Git history: automatic search for common kinds of keys in all commits: nothing found.
24. Key rotation: nothing leaked, so nothing to replace.
25. Full audit: this document.
26. Attack tests: password guessing, SQL injection, forged cookies and seats, other websites, scripts, huge messages,
    floods, hidden files: all blocked. Uploads and price changes: there is nothing to attack; such requests are refused.

## For the owner to decide or do

| What | Why | Severity |
|---|---|---|
| DONE 2026-12-20 for Cloudflare: two-step login for the account. GitHub and Google too (owner) | Whoever gets that password owns the site and all player data | High |
| DONE 2026-12-20: lawyer check of two additions to the privacy page: visitor statistics (owner keeps them on) and codes for two-step sign-in | The page said "no tracking" and didn't name the statistics; corrected 2026-12-20 | Medium |
| DONE 2026-12-20: close the second address of the site (workers.dev) and the preview addresses | They bypass the domain's settings | Low |
| DONE 2026-12-20: oldest allowed encryption: TLS 1.0 → 1.2 | Very old devices could no longer open the site | Low |
| DNSSEC on (switched on 2026-12-20, active since 2026-12-22) | Protects the domain name against forged answers | Low |
| /rooms/stats is open to everyone | Fixed 2026-12-26: private dashboard at /admin, only the owner's account | Done |
| Delete the old Colyseus server | Less code to look after; its tests must move first | Low |

Known limit: someone could lock a player's password sign-in for a day with 100 wrong tries. "Forgot your password?"
does not unlock it sooner, but setting a new password signs that phone in, and Google sign-in keeps working.
