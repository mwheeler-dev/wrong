#!/usr/bin/env bash
# One shell retains the Gradle result while collecting UI diagnostics.
set +e
bash gradlew :app:connectedDebugAndroidTest --no-daemon
native_test_result=$?
adb shell uiautomator dump /sdcard/wrong-ui.xml || true
adb pull /sdcard/wrong-ui.xml app/build/reports/wrong-ui.xml || true
exit "$native_test_result"
