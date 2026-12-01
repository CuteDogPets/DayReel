#!/usr/bin/env bash
# Installs the APK on the running emulator, opens it, and prints any crash.
set -u
APK=android/app/build/outputs/apk/release/DayReel.apk
PKG=com.dayreel.app

adb install -r "$APK"
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 30

echo "================ APP PROCESS ================"
if adb shell pidof "$PKG"; then RUNNING=1; else echo "APP NOT RUNNING"; RUNNING=0; fi

echo "================ CRASH BUFFER ================"
adb logcat -d -b crash || true

echo "================ RELEVANT LOG ================"
adb logcat -d | grep -E "AndroidRuntime|ReactNativeJS|ReactNative|FATAL|Expo|com\.dayreel|Exception|Error:" | tail -250 || true

if [ "$RUNNING" = "1" ]; then
  echo "SMOKE TEST PASSED: app is running after 30 seconds"
else
  echo "SMOKE TEST FAILED: app crashed or closed"
  exit 1
fi
