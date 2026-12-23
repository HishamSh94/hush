# Hush Party for Google TV / Android TV

A small Android app (Kotlin, no libraries) that shows **https://hushparty.app/tv** full screen.
The games live on the website, so new games and fixes reach the TV without an app update.
App ID: `app.hushparty` (permanent once on Google Play).

What the app itself does:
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

## Install on the real TV (no Google Play)
1. TV: Settings → System → About → press OK on "Android TV OS build" 7 times ("You are now a developer").
2. TV: Settings → System → Developer options → turn on **USB debugging** and **Wireless debugging**.
3. Wireless debugging → "Pair device with pairing code": the TV shows an address and a 6-digit code.
4. On the PC (Claude runs these): `adb pair <address:port> <code>`, then `adb connect <TV IP>:<port>`,
   then `adb install -r app-debug.apk`. The TV asks once to allow this PC: choose Allow.
5. The app appears in the TV's apps row as "Hush Party". Turn developer options off again afterwards if you like.
