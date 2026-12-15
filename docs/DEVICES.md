# Test devices

Claude uses this to decide what to test. Last updated: 2026-12-15.

| Device | Model / OS version | Browser | Notes |
|---|---|---|---|
| My computer | MSI desktop (MS-7E51), 32 GB RAM, Windows 11 Pro (build 26300) | Chrome (default) | Main dev machine. On Wi-Fi "Shahrouri 5G 2" (5 GHz), IP 192.168.1.8, network set to Private. Acts as host in Step 1. |
| Phone 1 | iPhone 17 Pro Max, iOS 27.2.1 | Chrome | Main real controller phone. Use for sleep / reconnect tests. |
| Phone 2 | Android emulator (BlueStacks) on the PC | Chrome | Shares the PC's network, so it cannot show real Wi-Fi drops or phone sleep. Borrow a real Android phone before the beta. |
| TV or streaming box (Google TV / Android TV) | TCL Smart TV Pro (Google TV), Android TV OS 12, security patch 2026-03-05, build STT2.230203.001.AS24 | - | Reference low/mid-range TV. Target for the Phase 2 TV app. |
| TV browser (if any) | BrowseHere (Chromium-based) on the TCL TV | BrowseHere | For early host tests on the real TV. Fallback: TV Bro from Google Play. |
| Wi-Fi | FiberHome Wi-Fi 6 router | - | Dual band: 2.4 GHz and 5 GHz. Test phones on both bands. |
