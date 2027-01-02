# Hush Party for Android: TV and phone, one app

A small Android app (Kotlin, no libraries) with two screens. The device decides which one opens:
- **TV** (MainActivity.kt): https://hushparty.app/tv, full screen.
- **Phone or tablet** (PhoneActivity.kt, since 2027-01-02): https://hushparty.app/join, the player's page.
- What both share is in SiteActivity.kt. Colours and texts for the TV: `res/values-television`, `res/values-ar-television`.

The games live on the website, so new games and fixes reach the TV without an app update.
App ID: `app.hushparty` (permanent once on Google Play).

What the TV screen does:
- Opening screen: the logo face pops in with our own "hello" sound (`art/make-hello.mjs`), then fades
  once the page has loaded (at least 1.8 s). On Android 12+ it continues the system splash (same face).
- Keeps the screen on while open (party game: no screensaver mid-round).
- Remote: arrows and OK go to the page (apps/host/src/remote.ts moves the highlight). Back asks
  "Leave the game?" while players are in the room (Back again = leave); in an empty room it leaves straight away.
  Google's TV rules: Back may not always be held up by a question, and pressing it again must lead out.
  The page tells the app when to ask: `<html data-ask-leave="yes">` (apps/host/src/leaving.ts).
- No internet (or the site can't be reached): our own screen with "Try again" instead of a blank page; it also tries
  by itself every 5 seconds. If the internet drops during a party, the page itself shows a red banner and reconnects.
- Only hushparty.app opens inside the app; other links are ignored (Google's TV rules: no web browser).
- Sends `HushPartyTV/1` at the end of its user agent, so the site can tell it is in the app.

What the phone screen does (the plan: docs/android-app-plan.md; steps 1 to 4 of 7 are done):
- Opens on the join page; with a seat in a party that is still on, straight back into it (apps/controller/src/App.tsx).
- A party link or QR code (hushparty.app/j/ABCD) opens the app in that room. Android does this by itself only once the site has
  `/.well-known/assetlinks.json` with the app's signing key (step 5); until then it asks, or opens the browser.
- Back first goes to the page (apps/controller/src/appBack.ts): it closes the open window or step (the button marked
  `data-back`), or asks "Leave the room?". Otherwise a page back, and from the first page the app goes to the background.
- "Continue with Google" opens in the phone's browser, over the app, and comes back through `hushparty://signed-in?code=…`.
  How that is kept safe: apps/edge/src/accounts.ts, "Google, from the phone app".
- The screen stays on while in a room. Goal Rush turns the phone sideways and hides the clock and the Back bar.
  The page asks for these through `window.HushApp` (packages/sdk/src/phoneApp.ts).
- Keeps the page clear of the clock, the Back bar and the keyboard; those strips follow the room's night mode.
- No internet: our own screen, as on the TV. If Android takes the page's memory away, it starts again in the same seat.
- "Android System WebView" older than version 90 (TV too): a screen that asks for the update, with a button to the Play Store.
  To see it in the test build: `adb shell am start -S -n app.hushparty/.PhoneActivity --ei browser 70`.
- Email links and other websites open in the phone's own apps.
- Sends `HushPartyPhone/1`, so the site hides "Host a party".

## Build (on the owner's PC)
Needs Java 21 (Microsoft OpenJDK) and the Android SDK in `%LOCALAPPDATA%\Android\Sdk` (`local.properties`).
Run in `apps/tv-android`:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot'
.\gradlew.bat assembleDebug
```

The test app: `app/build/outputs/apk/debug/app-debug.apk`.
This PC's Avast checks secure connections with its own certificate, so `%USERPROFILE%\.gradle\gradle.properties`
tells Gradle to trust the Windows certificate list (not in the project, not needed on other PCs).

Pictures (banner, icons) and the sound are made by scripts, from the project folder:
`node apps/tv-android/art/make-art.mjs` and `node apps/tv-android/art/make-hello.mjs`.

## Test on the TV emulator
Google TV emulator `Hush_GoogleTV` (Android 12, like the TCL). Avast also blocks hushparty.app inside the emulator,
so the **test build only** can open the PC's dev server (`npm run dev`):

```powershell
adb shell am start -S -n app.hushparty/.MainActivity --es url http://10.0.2.2:5173/
```

The Google Play build ignores that and always opens hushparty.app.

## Test on the phone emulator
`Medium_Phone_API_37.0`. The built website with the game server and accounts on port 8790, seen by the phone as its own:

```powershell
adb reverse tcp:8790 tcp:8790
adb shell am start -n app.hushparty/.PhoneActivity --es url http://localhost:8790/join
adb shell pm set-app-links-user-selection --user 0 --package app.hushparty true hushparty.app
adb shell am start -a android.intent.action.VIEW -d https://hushparty.app/j/ABCD
```

The last two: let the app open party links, then open one (with the room's code). Android keeps the screen on while
Chrome's inspector is connected to the app, so check "screen stays on" without it.

## Signed file for Google Play
The owner runs `release/make-key.ps1` once (makes the key, outside the project) and `release/build-release.ps1` for every version
(asks for the password, makes `dist/HushParty-<version>.aab`). Store texts, pictures (`store/`) and form answers: docs/google-play.md.

## Install on a real phone (no Google Play)
Copy the test app to the phone (`dist/HushParty-test-<version>.apk`), open it there and allow this one install. It is signed with this PC's
test key: remove it before installing the one from Google Play.

## Install on the real TV (no Google Play)
1. TV: Settings → System → About → press OK on "Android TV OS build" 7 times ("You are now a developer").
2. TV: Settings → System → Developer options → turn on **USB debugging** and **Wireless debugging**.
3. Wireless debugging → "Pair device with pairing code": the TV shows an address and a 6-digit code.
4. On the PC (Claude runs these): `adb pair <address:port> <code>`, then `adb connect <TV IP>:<port>`,
   then `adb install -r app-debug.apk`. The TV asks once to allow this PC: choose Allow.
5. The app appears in the TV's apps row as "Hush Party". Turn developer options off again afterwards if you like.
