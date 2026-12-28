# What is left to convert

The short answer the task list cannot give you. `docs/PARITY_TASKS.md` is the
long one — every item, with what was built and how it was checked. This file
is the standing summary: what is still open, what each thing is waiting on,
and what is built but has never run on a real phone.

Last updated 28 Nov 2026, after C10 (the sticker editor) and the
screen-by-screen audit, which is now finished.

Screens and features: **nothing is missing any more.** Every Flutter screen
and sheet has a counterpart here. What follows is differences, decisions and
unverified work — not holes.

---

## 1. Waiting on you, not on code

| # | What | Why it is yours |
|---|------|-----------------|
| **A3** | Upload key + application id | The RN build installs as `com.gymmane.app.rn` so it can sit beside the Flutter app. Shipping for real means changing it back to `com.gymmane.app` **and** signing with the same key as the existing Flutter release. Signing is wired to `GYMMANE_UPLOAD_STORE_FILE` / `_STORE_PASSWORD` / `_KEY_ALIAS` / `_KEY_PASSWORD` in `~/.gradle/gradle.properties`; with those unset the release still falls back to the debug keystore, which Play will not accept. No key has been generated — keys are the owner's to hold. |
| **G1** | In-place migration from the Flutter app | Written and tested, and **dormant on purpose**: it reads `flutter.gymmane_v1` out of the Flutter app's own shared prefs, which only works when both builds share a package id. It finds nothing until A3 is settled. Until then, moving data means Export backup (ZIP) → Import backup. |
| **A4** | iOS build ⛔ | Needs macOS. The bundle id is still a placeholder. |

A3 is the one that unblocks another item, so it is the one worth doing first.

## 2. Deliberate differences — each a decision already taken

These are not half-finished. Each would cost a new native dependency or a
transcription risk judged worse than the difference.

- **No gallery save** (F6). Dart writes images to the device gallery through
  `services/gallery.dart`. Here that means `expo-media-library`, which the
  owner ruled out over the permission and APK cost. Two places show it: the
  award celebration has no "Save image", and the sticker editor has Share but
  no Save. If you want it later, the route is native Kotlin writing to
  MediaStore, which needs no permission on API 29+.
- **No frosted-glass blur on Android** (B-blur). `AwardCelebration`, `NavBar`,
  `ParkedPill` and `StartCountdown` ask for `backdropFilter`, which is a web
  style; on Android they render flat. A real blur means a native blur view.
  Parked at your request.
- **No live medal shader** (B21). Dart renders the medal through a 248-line
  GLSL shader with spin physics and a generated back face. RN draws Flutter's
  own pre-rendered artwork instead, with the entrance spin. A 2D fake would
  look worse than the real art sitting still; a true port needs
  react-native-skia.
- **Tool tiles use icons, not Dart's paintings** (B18). `tool_art.dart`
  hand-paints ten bespoke illustrations. Transcribing ten canvas drawings with
  no Flutter runtime here to compare against risks ten subtly wrong pictures.
- **Routine reorder uses arrows, not a drag handle** (D6). Same capability and
  the same insert-before index convention; true drag would mean adding
  react-native-reanimated and react-native-gesture-handler.
- **Push/Firebase is stripped** (F-notifications). `expo-notifications` ships
  Firebase and took the APK from 9 permissions to 27. Every notification this
  app schedules is local, so all of it is removed with `tools:node="remove"`
  in the manifest. An app whose first screen says "No account, no servers"
  must not declare push.
- **Live notification has no custom layout or action buttons** (F4). The
  notification itself is our own Kotlin module and works; Dart's custom
  RemoteViews layout and its buttons are not ported.

## 3. The share export: fixed, and seen working

**C4 is done.** It used to rasterise the card with react-native-svg's
`toDataURL` — which worked — and then die on the first `expo-file-system`
call with Hermes' `RangeError: Maximum call stack size exceeded`.

`ViewShotModule.kt` now draws the view, encodes the PNG, writes it to the
cache and opens the chooser through the app's own FileProvider. JS sends a
view tag and gets back a path, so the 125,000-character base64 string and the
file-system call that threw are both gone.

**Verified on an emulator**, end to end: the chooser opened, and the PNG was
pulled back off the device and looked at (1019x1275, the whole card). The
sticker editor shares this path.

Two bugs only the device could show, both now fixed: `findNodeHandle` on
react-native-svg's `<Svg>` resolves to nothing (the capture targets a plain
`<View collapsable={false})>` now), and the seam imported itself — on Android
`./shareImage` resolves back to `shareImage.native.ts` — which stopped the
native module being called at all. **The same self-import pattern is still in
`buzzer`, `imagePicker` and `widgets`**, none of which has been run on a
device; see the note under C4 in `docs/PARITY_TASKS.md`.

## 4. Built but never run on hardware

Everything here typechecks, is covered by tests where it can be, and has been
exercised on the web build. None of it has been seen on a phone.

- The whole photo path: picking from camera or gallery, the downscale, the
  media store, thumbnails, avatar and cover picking — now including the
  timeline's own pose tiles and `attachShot`, which is how a progress photo
  is taken.
- The sticker editor's photo and Share (its twelve layouts, gestures, colours
  and the Date toggle *were* checked in the running app, at a phone viewport).
- Settings → Widgets, the pin flow: `requestPinWidget` and the five providers.
  Written, never once run — a launcher has to offer the pin.
- The five home-screen widgets themselves beyond a first install.
- G1's device half (above).

## 5. Found by auditing screens against the Dart, not by this list

The task list has never been a reliable measure of what is left — walking
Dart's own files is. Two whole items (C10, D8) had no entry at all, and the
screen audits turned up ten bugs no entry mentioned. One is still open:

- **The finish screen has no "Keep training" button.** Dart's finish hero has
  a `keepTraining` GhostButton calling `fit.continueSession`, above the
  sticker button. The string exists in `en.json`; neither the button nor a
  `continueSession` action exists here. Small, and nothing depends on it.

**Every screen has now been audited against the Dart**: home, onboarding,
session, finish, progress, settings, routines, routine editor, library,
exercise detail, timeline, compare, notes, note editor, tools, moments,
measures, places, awards and the AI plan screen.

Two differences are left standing deliberately, both small: the measure
editor is a full screen where Dart uses a bottom sheet with a big rolling
value, and the note editor has neither Dart's date row (which day a note
belongs to) nor its media grid.

What those sweeps found, all now fixed (D14, D15 and D16 in
`docs/PARITY_TASKS.md`): two missing sheets on Routines (the routine ⋮ menu,
which made Duplicate unreachable, and the share menu), a filtered count and
an empty state on Library, and — the largest — **the Timeline screen was not
Dart's timeline at all**: no muscle-map half, no reminder interval, no dated
photo rows (those had been put on Moments), and no way to add a progress
photo by pose. Tools and Measures were English in all 18 languages. The
AI-plan screen could not copy to the clipboard on a phone at all — the one
thing that screen exists to do. And three features had no way in: an
exercise could not be added to a routine from the exercise, a routine could
not be put in a folder, and a medal could not be opened. The pattern holds:
every one of these screens looked done.

## 6. How to check anything here

- `npm run typecheck` and `npm test` (68 suites, 867 tests) before anything.
- The web build (`npx expo start --web`) is the fast way to look at a screen;
  Metro has served a stale bundle on this machine before, so when something
  looks wrong, check the served bundle, not just the screen.
- Anything touching a photo, a widget, a notification or the gallery can only
  be settled on a device.
