# Plan: the Android app (phone + TV in one Google Play app)

Written 2026-12-26. Status: owner's OK 2027-01-02; steps 1 to 3 done that day; step 4: checked on the test phone and TV, the owner's own phone is next; step 5: texts, pictures, form answers and signing scripts are ready (docs/google-play.md). Facts marked (G) were read on Google's own pages that day; links at the end.

## In short
One app on Google Play, "Hush Party". On a phone it opens the player page; on a TV it opens the TV page.
It shows the same website as today, so new games and fixes reach it without an app update.
Everyone can still play in the browser: the app is never needed to join a party.

## Why one app
- Google strongly recommends the same app name and ID for phone and TV, and one upload can hold both (G).
- Google's pages describe going public ("production access") as one application per app, with no separate one for TV (G).
  So testers on phones should be enough. Google does not state this in so many words: we check it in Play Console before inviting anyone.
- Google still reviews the TV side separately (G).

## How we build it: one change to an earlier decision
The old plan was Capacitor (a ready-made kit) for the phone app. New proposal for Android: extend our own small TV app
(apps/tv-android, Kotlin, no outside parts) with a phone screen.
- Capacitor's own guide says that showing a live website is "not intended for use in production". That is exactly what we do.
- The TV app already does most of the work: opening screen, no-internet screen, only hushparty.app opens inside.
- One project is one upload for Google. Nothing to license or pay.
- The iPhone app is a separate decision later; Capacitor stays possible there.

Also looked at: a "Trusted Web Activity" (the app opens the site inside Chrome). Less code and Google sign-in just works, but we
could not control the screen, the no-internet page or the Back button, and it depends on the browser the phone has.

## What the first version does
1. Opens on the join page: 4-letter code, or continue the party you were in.
2. A party link or QR code (hushparty.app/j/CODE) opens the app when it is installed, the website when it is not.
3. Keeps the screen on during a game, built into Android instead of asked of the browser.
4. Back asks "Leave the game?" during a party.
5. Our own no-internet screen, which tries again by itself.
6. Goal Rush turns sideways by itself.
7. Buzzes as on the website. English and Arabic, like the website.

Not in the first version: notifications, buying Hush Pro, contacts, camera, location. The app asks for no permissions.

Locked phones: the app keeps the screen from switching off by itself. If a player locks the phone or opens another app, the
connection still drops, as today; the seat is kept 30 minutes and they come back into the game. The app does not remove that.

## The one hard part: "Continue with Google"
Google does not allow its sign-in inside an app's built-in browser (G). Email and password works as it is. For Google:
1. The button opens the phone's normal browser for the Google page.
2. Google sends the player back to our site, which makes a code that works once and for one minute.
3. That code opens the app again, and the app swaps it for the normal sign-in. The code only works together with a secret that
   the app made before leaving, so somebody else who catches the code can do nothing with it.
No new Google project, no outside parts. Built in step 3: apps/edge/src/accounts.ts ("Google, from the phone app") explains it,
accounts.test.ts tries to misuse it.

## Steps
Each step ends with something to look at, tests, and a commit.

| Step | What | You see |
|---|---|---|
| 1 | Phone screen in the same project; the TV part unchanged | The app on the phone emulator, joining a real room |
| 2 | Links and QR codes open the app; Back, sideways, keep-awake | Scan the TV's code: the app opens in the room |
| 3 | Google sign-in through the browser | Sign in with Google in the app |
| 4 | Full check, English and Arabic, phone + TV | Test file for a friend's Android phone, and for your TV |
| 5 | Signed version, store page texts and pictures, Google's forms | Everything ready to upload |
| 6 | You upload to a CLOSED test and invite the testers | The 14 days start when 12 have joined |
| 7 | Fix what they find; then you ask Google for production access | Google answers |

## What you do (I give click-by-click steps)
- Make the signing key with a password only you know. Losing it is a serious problem: keep two copies. Never in chat or in the project.
- Check in Play Console that Google has confirmed your identity.
- Find 12 to 15 friends with an Android phone and a Google account. They must stay in for 14 days in a row (G), and Google
  asks whether they really used the app (G): one or two party evenings in those two weeks would be ideal.
- One friend with an Android phone who tries step 4 before the test starts.
- Upload, and press the final buttons in Google Play.

## Google's forms: what we need ready
- Privacy page: exists. Data form: name, email, avatar; I prepare the answers, you confirm them.
- A public page that explains how to delete an account: to be written, English and Arabic (the button itself exists in My account).
- A test account for Google's reviewers and a short explanation, because the app needs a sign-in and a second screen.
- Age rating questions; audience 13+.
- Phone apps must be made for Android 16 (G). Ours already is.

## Decide before the app goes public (not before the test)
1. **What stays free.** Decided 2027-01-02 (DECISIONS #46): Quick Quiz + 2 weekly games, up to 4 players; Pro opens all games and 12
   players. So Hush Pro must be built before production (the test can start without it). Ask the lawyer to check it.
2. **The name.** The lawyer's answer about "Hush Party".
3. **Film, series and song titles** in Act It Out: also on the lawyer's list.

## Risks
- Google may find the app "only a website". Showing your own site is allowed with the owner's permission (G), and the app adds real
  things (links, keep-awake, no-internet screen), but a refusal is possible. Then we add more to the app and ask again.
- 12 testers for 14 days is the slowest part. Nothing in the building can shorten it.
- Old phones with an outdated browser part: the app says so and offers the website instead of a white page.

## Sources
- Testers: https://support.google.com/googleplay/android-developer/answer/14151465
- One app for phone and TV: https://developer.android.com/training/tv/publishing/distribute
- TV releases: https://support.google.com/googleplay/android-developer/answer/13295490
- Google sign-in rule: https://developers.google.com/identity/protocols/oauth2/policies
- Website apps: https://support.google.com/googleplay/android-developer/answer/9899034
- Android version: https://support.google.com/googleplay/android-developer/answer/11926878
- Capacitor: https://capacitorjs.com/docs/config
- Trusted Web Activity: https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities
