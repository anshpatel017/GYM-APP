# GymMane → React Native: Migration Audit (Phase 1 baseline)

Audited source: `E:\gym\GymMane` (Flutter, GPL-3.0-only + attribution term, art CC BY-SA 4.0).
Audit is read-only; no Flutter file was modified.

## Repository state at audit time
- Branch `main`, last commit `3478b4d` (2026-10-10).
- Remote `https://github.com/InlitX/GymMane.git`.
- Tracked, locally **modified**: `.metadata`, `analysis_options.yaml`, `assets/shaders/medal.frag` (a `fwidth()` → constant change with the comment "unsupported on web (SkSL)"), `pubspec.lock`.
- **Untracked** (generated locally on Oct 11, NOT in upstream): `ios/`, `web/`, `macos/`, `linux/`, `windows/`, `android/app/src/main/kotlin/com/gymmane/gymmane/`, `test/widget_test.dart` (the Flutter counter template, references a nonexistent `MyApp`, does not compile).
- Upstream ships **Android only**. README status table: Android 7.0+ Supported; Wear OS 3+ In progress; iOS 15+ In progress; Desktop Planned.

## Toolchain (this environment)
Node v22.15.0, npm 11.1.0, npx 11.1.0. npm registry reachable. The RN logic core is verified here with TypeScript 5.7 + Jest 29. The Flutter baseline (`flutter analyze` / `flutter test`) was **not executed** in this environment, so the Flutter baseline is unverified. Note: the committed CI (`.github/workflows/build-apk.yml`) runs analyze + test on PRs and pins Flutter 3.41.9; the local SDK is 3.47.7.

## Architecture
- Single global `ChangeNotifier` named `fit` (`lib/state/fit_state.dart`), `FitState extends FitCore` with 12 `part` mixins: Tools, Library, Settings, Notes, Places, Measures, Moments, Timeline, Stats, Awards, Routines, Workout.
- **Custom string router** in `FitCore` (`route` + `_routeStack`, `pushRoute/popRoute/resetRoute`), rendered by `lib/app/app_shell.dart` → `_screen()` switch. No Navigator routing except 3 `PageRouteBuilder` (moments viewer, sticker editor, note media) and all modal sheets via `showAppSheet`.
- **Persistence**: the whole state → one JSON string under SharedPreferences key `gymmane_v1`, 400 ms debounce (`FitCore._persist`/`persistNow`). Media + alarm files in the app documents directory (`exercise_media/`, `alarm/`).
- **No backend, no auth, no database server, no analytics, no ads, no network** (release manifest removes INTERNET; `ACCESS_NETWORK_STATE` is explicitly `tools:node="remove"`).

## Inventory (verified counts)
- `lib/`: 140 Dart files, ~59k lines (excl. generated l10n). Largest: `exercise_catalog.dart` (7,285 lines), `session_screen.dart` (2,428), `progress_screen.dart` (1,941), `settings_screen.dart` (1,667), `workout_state.dart` (1,540), `exercise_detail_screen.dart` (1,525), `wear_shell.dart` (1,267).
- 22 routed screens; ~30 modal sheets; 3 real routes. No drawers.
- 448 built-in exercises (`kExercises`), 10 calculators (`kToolMeta`), 14 muscles, 20 awards, 9 program templates, 5 widgets, 8 native MethodChannels.
- 17 locales × 1,011 ARB keys. Exercise name/step translations only for es/it/zh.
- 72 test files, ~656 `test(`/`testWidgets(`; 18 contain widget tests. `import_real_files_test.dart` needs `test/fixtures/import/` (absent → self-skips).
- Assets: `assets/art/` 387 `.txt` path-animation files (28 MB), `assets/badges/` 40 webp, `assets/shaders/` 2 `.frag`, Nunito font family (weights 400–900).

## Native surface (Android implemented; iOS template-only)
MethodChannels: `gymmane/haptics`, `gymmane/incoming`, `gymmane/gallery`, `gymmane/screen`, `gymmane/live` (+ iOS `gymmane/live_activity`), `gymmane/device`, `gymmane/rotary`. Android: `MainActivity.kt`, `LiveNotifier.kt` (Android-16 `ProgressStyle`, promoted ongoing), 5 `*WidgetProvider.kt`. iOS `AppDelegate.swift`/`SceneDelegate.swift` are templates with **no** channel handlers, **no** Live Activity / WidgetKit extension, **no** camera/photo usage strings; bundle id `com.gymmane.gymmane` (differs from Android `com.gymmane.app`).

## Known gaps found in source
- README says "500+ exercises" (code: 448) and "Six calculators" (code: 10); Fitbod import exists but isn't listed.
- `medalSpinAsset()` → `assets/badges/spin/` which does not exist (unused code path).
- iOS has never been a working target.

See `FEATURE_PARITY.md` for the full feature checklist and `MIGRATION_DECISIONS.md` for choices.
