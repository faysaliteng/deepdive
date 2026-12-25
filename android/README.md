# SwoopDive for Android, in the making

There is nothing to install yet. This is the source of the app, for people who want to look or build it.

It works through Android's accessibility service: it reads what stands on the screen, taps, types, drags and scrolls, with a pointer of its own and a small box that tells what it does. "Ask first" and "Auto", Pause and Stop are there as on the computer.

**Tested** on 25 December 2026 on emulators with Android 11, 14 and 16, 33 of 33 checks on each: a form, a list, a drag, scrolling, a contact, a message, and the questions before sending, deleting and paying. The steps came from a script; people and data were made up. Four jobs with a real AI were done on a simulated phone, not on Android itself.

**Not tried:** a real phone, the voice, the notice in the status bar, the extra permission Android asks for with apps from outside the Play Store.

Google Play does not allow an app that uses this service to plan and carry out actions by itself, so it will have to come from elsewhere.

```bash
./gradlew assembleDebug     # needs JDK 17 or newer and the Android SDK
./device-test.sh            # all checks, on the device or emulator that adb sees; it adds one made-up contact
```
