# DayReel v1

One second of video a day, plus a mood and a one-line note. The app turns them into montages you can save or share. It's built with Expo (React Native) for Android and iOS, free, and paid for by AdMob ads.

## What's in v1
- **Today:** the daily prompt, record up to 5 seconds or pick a video from your gallery, then choose your best second
- **Pick your second:** a slider with a looping preview, a mood (5 levels) and an optional caption
- **Streaks:** current, best and total days. If you missed yesterday, watch a rewarded ad to use a ❄️ streak freeze
- **Calendar:** a month grid of thumbnails, plus a mood view with a color per day and counts. Tap a day to view, edit, replace or delete it, or to fill in a past day from your gallery
- **Montage:** pick the days (this month, last month, last 30 days, all time), the format (9:16, 1:1, 16:9) and the style (1s or 0.5s per clip). Export at 720p for free, or at 1080p HD after a rewarded ad. Then save it to your gallery or share it
- **Daily reminder:** a local notification at a time you choose
- **Privacy:** everything is stored on the phone (SQLite plus the app's own files), with no account and no uploads
- **Ads:** Google's consent form (GDPR/UMP), a banner on the calendar, rewarded ads for the streak freeze and HD export, and an interstitial after you save or share (at most once every 3 minutes). Google's **test ads** are on by default

## Build an APK to install on your phone

There's no Expo Go support, because the app has its own native video module. Use one of these methods:

### Option A: Expo EAS Build (easiest, runs in the cloud)
```bash
npm install
npm install -g eas-cli
eas login                # free Expo account
eas build -p android --profile preview
```
When it finishes, EAS gives you a link and a QR code for the `.apk`. Open it on your phone and install it. You may need to allow "Install unknown apps" for your browser.

### Option B: GitHub Actions (no tools needed on your computer)
1. Create a GitHub repo and push this folder to it (the `android/` folder is ignored on purpose).
2. Go to the **Actions** tab, open **Build Android APK**, and let it run. It also runs on every push to `main`.
3. Download the **DayReel-v1-apk** artifact, unzip it, and install `app-release.apk`.

### Option C: Locally with Android Studio installed
```bash
npm install
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```
Or run `npx expo run:android --variant release` with a phone connected by USB.

> The test APK is signed with the debug key. For the Play Store, build an AAB with `eas build -p android --profile production`, and let EAS manage your upload key.

## Before you publish
1. Create the app and its ad units in AdMob. Paste the IDs into `src/config.ts`, set `USE_TEST_ADS = false`, and replace the two app IDs in `app.json` (the `react-native-google-mobile-ads` plugin).
2. In AdMob, set up the **Privacy & messaging** GDPR message. Without it, the consent form won't appear for users in Europe.
3. Write a privacy policy. Store listings require one, and you need to mention AdMob.
4. Replace `com.dayreel.app` in `app.json` with your own package ID, and check that the "DayReel" name is free to use.

## Design (v2)
A dark, modern UI: Inter typography, a coral-to-violet gradient brand, a floating tab bar with a raised record button, full-bleed video cards and bottom-sheet editors. Colors, fonts and spacing are in `src/theme.ts`.

## Browser preview (design only)
To look at the UI in a browser with sample data, without a phone:
```bash
npx expo start --web
```
Files ending in `.web.ts` / `.web.tsx` replace the phone-only parts (database, camera files, ads, video) with sample data. Recording and exporting only work in the phone app.

## Project layout
```
App.tsx                      navigation (tabs + stack), startup
src/screens/                 Today, Capture, Trim, Calendar, Day, Montage, Settings
src/db.ts                    SQLite: entries, streak freezes, settings
src/storage.ts               clip files, thumbnails, saving and deleting days
src/streak.ts                streak calculation
src/ads.tsx                  consent, rewarded, interstitial, banner
src/notifications.ts         daily reminder
modules/dayreel-video/       native module: trimVideo + composeMontage
  android/ …Module.kt        Media3 Transformer (H.264, no audio)
  ios/ …Module.swift         AVFoundation (written for parity, not yet tested)
```

## Known limits in v1
- Montages are silent. Music tracks (royalty-free and bundled with the app) are planned for v1.1
- Montages have no date or caption overlay yet. That's planned for v1.1 using Media3 `OverlayEffect`
- Video only. Photo days aren't supported yet
- There's no backup, so deleting the app deletes the diary. Export to Google Drive or iCloud is planned for Phase 2
