# Migration Decisions (Phase 2 feasibility + choices)

Reversible technical choices are documented here, not asked. Decisions that touch
data safety, app identity, signing, licensing or privacy are flagged ⚠️ for the owner.

## Location & repo
- New project lives at `E:\gym\gymmane-rn` — a **sibling** of the Flutter repo, so the Flutter `.git` and working tree are never touched. The downside (the desktop file pane only opens files inside the originally-opened folder) is accepted in exchange for repo safety.
- No git repo initialised and nothing committed/pushed (per the brief). ⚠️ Initialising git + choosing a license header is the owner's call.

## Why runtime deps are deferred
`package.json` installs only the **toolchain** (TypeScript, Jest, ts-jest, types). The Expo/React Native runtime stack is declared in `package.json`'s `comment_runtime_deps` but **not installed**, because:
1. The core we can verify today is pure logic (tsc + Jest). Nothing in `src/` imports RN/Expo.
2. The full native stack can't be device-verified in this environment (no emulator/simulator), so installing it would add hundreds of MB and unverifiable surface without payoff yet.
3. It keeps `npm install` fast and the typecheck meaningful.
When the UI layer begins, run `npx create-expo-app`-style init or `npx expo install` to pin RN-compatible versions, then extend `tsconfig.json` from `expo/tsconfig.base`.

## Target stack (planned)
- **Expo** with **development builds** (`expo-dev-client`) + config plugins / Expo Modules. Expo Go is insufficient (exact alarms, ongoing notification, widgets, Skia).
- Expo SDK / RN: pick the current stable pair at UI-start time via `npx expo install` (do not hand-pin here; it drifts). ⚠️ Verify Android minSdk 24 and iOS 15 against the chosen SDK.
- **State**: Zustand with feature slices mirroring the 12 Flutter mixins. Keep the logical separation; no heavier architecture.
- **Navigation**: a small custom route stack that mirrors `FitCore` (string route + stack), to reproduce the exact back-button rules and custom transitions. Expo Router is the fallback if custom proves costly.
- **Storage**: a `Storage` interface with a native adapter (MMKV preferred for the single-blob pattern; SQLite if the blob grows) and a web adapter (IndexedDB via `idb`). The logical state and backup formats stay identical regardless of engine.
- **Graphics**: `@shopify/react-native-skia` for painters, the two GLSL shaders (ported to SkSL), blur and image snapshots; `react-native-svg` for icons + body map; `react-native-reanimated` + `react-native-gesture-handler` for the liquid nav and transitions.
- **Notifications/alarms**: `@notifee/react-native` (NOT `expo-notifications`) to avoid pulling Firebase Messaging and to get exact alarms + full-screen intent + custom ongoing notification. ⚠️ Verify no network permission is introduced (see PRIVACY_AND_PERMISSIONS.md).
- **Media/files**: `expo-file-system`, `expo-image-picker`, `expo-document-picker`, `expo-sharing`, `expo-video`, `expo-audio`, `expo-keep-awake`, `expo-media-library` (gallery save).
- **Widgets**: `react-native-android-widget` (Android) + a native WidgetKit extension (iOS). Flutter's "render a widget tree to PNG" approach does not carry over; widgets are rebuilt natively.
- **i18n**: `i18next` + `react-i18next` with an ICU plugin; convert the 17 ARB files to i18n resources (keep translations, don't regenerate).
- **Zip**: `fflate`.

## Numeric fidelity
Dart `num.round()` rounds half **away from zero**; JS `Math.round` rounds half toward +∞. `src/utils/num.ts#dartRound` reproduces Dart. Dates: Flutter stores **local-naive** ISO (no `Z`); `src/utils/dates.ts` matches it and parses both forms. These prevent silent drift in weights, volumes and timestamps.

## Catalog port — DONE
The 448-exercise catalog was extracted verbatim by `tools/extract_catalog.py` (a read-only parser of the Dart single/double-quoted literals) into `src/catalog/data/catalog.json`, loaded by `src/catalog/exercises.ts`. It also carries the classification sets/maps (`kExerciseModes`, stretch/warm-up/needs-kit/cardio-extras, filter lists) and the 10 `kToolMeta`. The 372-entry openGym id map went to `src/catalog/data/opengym.json`. Exercise **IDs are preserved verbatim** (they key media, routines, notes, overrides and backups). Still a separate data task: the es/it/zh **name/step translations** (they live in `lib/l10n/catalog_*.dart`) — deferred to the i18n phase.

## Import/export parsers — DONE (as pure logic)
Ported and tested: CSV import for Hevy/Strong/Lyfta/Fitbod/generic/weights (`detectFormat`, `needsUnitChoice`, `parseImport`, `parseWeights`), openGym JSON, FitNotes `.fitnotes` via a pure SQLite byte reader, CSV export, and the Garmin `.fit` writer + CRC. Two integration constraints are documented, not hidden:
- **Zip I/O** (reading a Strong/Fitbod zip, and the full backup build/restore) binds to a zip lib (fflate) + file bytes + state application; the pure helpers (format-defining: slug/naming/layout, `weightCsvFromZip` over decoded entries) are ported now, byte I/O lands with the storage layer.
- **SQLite numerics**: Dart used 64-bit int shifts; JS bitwise ops are 32-bit, so the reader uses multiplication and BigInt for 8-byte ints. Values above 2^53 would lose precision (not a concern for FitNotes data). Verified cross-implementation against a real SQLite file produced by `node:sqlite`.

## Program templates, plan-share, settings — DONE (as pure logic)
- **Program templates**: all 9 templates ported as data (`src/catalog/programTemplates.ts`); `resolveTemplate` is the pure name-matching + dedup half of Flutter's `applyTemplate`. Creating routines and assigning the weekly plan is a store mutation, left to the state layer.
- **Exercise matching**: the fuzzy matcher (`src/services/exerciseMatch.ts`) and the 195-entry alias table (`tools/extract_aliases.py` → `src/catalog/data/aliases.json`) are ported — needed by templates and plan resolution. The localized-name hook defaults to the exercise's own name until i18n lands.
- **Plan-share**: `parsePlan`/`encodePlan` plus `plannedSetsFromItem`, `resolvePlanItemExercise`, `previewPlan` (`src/services/planShare.ts`). The `!isCustom(byId)` clause in `_planExercise` is preserved via an injectable `isCustom` predicate (defaults to false, since the built-in catalog has none).
- **Settings**: `src/persistence/settings.ts` types every scalar preference key and override map/set with the exact Flutter defaults and clamps (theme precedence, week-start/step allow-lists, per-exercise rest clamp 0 or 15–600, mode-override filtering, planExtras day-main-routine drop). `src/persistence/gymData.ts` combines it with collections so the whole `gymmane_v1` blob now round-trips typed (moments still pass through — that model is deferred). The computed `dark` key takes an injectable `systemDark` (platform brightness is runtime).

## Licensing ⚠️
A port is a derivative work: stays **GPL-3.0-only**, must keep the `ADDITIONAL_TERMS.md` attribution ("Based on GymMane by InlitX") visible in an About screen, and keep exercise art under **CC BY-SA 4.0** with `CREDITS.md`. GPL + app-store distribution may warrant legal review. Nothing here relicenses anything.

## iOS identity ⚠️
The Flutter template used `com.gymmane.gymmane`; `app.json` currently has `com.gymmane.app.PLACEHOLDER`. The production bundle id, Apple Team, and `group.com.gymmane.app` app-group entitlement must be chosen before any iOS build. No Team ID / certificate is invented.

## Runtime & UI foundation — DONE
- **Installed** Expo SDK 52: expo 52, react/react-dom 18.3.1, react-native 0.76.5, react-native-web 0.19, @react-native-async-storage/async-storage, react-native-safe-area-context, expo-status-bar; configs `babel.config.js` (babel-preset-expo), `metro.config.js`, entry `index.ts` (`registerRootComponent`). Web output is `single` (SPA) — no expo-router/static rendering.
- **State**: a **vanilla** Zustand store (`src/state/store.ts`, `createStore` from `zustand/vanilla`) so the store logic is Node-testable without React; the React binding is a thin `useStore(selector)` hook (`src/state/useStore.ts`). The router slice mirrors `FitCore` (string `route` + stack, push/pop/reset, `showNav`, `handleBack`). A representative set of data mutations (units, theme, rest, onboarding, favourite, bodyweight) establishes the pattern; the rest follow the same shape.
- **Persistence**: the store loads/saves the whole blob via `loadGymData`/`saveGymData` through a `BlobStorage` adapter, debounced 400 ms, preserving unknown keys (e.g. moments). Adapters: in-memory (tests), web (localStorage), native (AsyncStorage); `pickStorage()` selects by `Platform.OS`.
- **Theme**: `src/theme/tokens.ts` ports all three GymColors palettes (ARGB → RN color strings) + `themeFor(pref, systemDark)`; `ThemeProvider`/`useTheme` drive colors from the store's `themePref` and the OS color scheme.
- **Two tsconfigs**: `tsconfig.json` extends `expo/tsconfig.base` + strict flags for the full app typecheck (RN/web/React); `tsconfig.jest.json` is a Node/CommonJS config used only by ts-jest, so the logic tests don't depend on the Expo/bundler config.
- **Verification**: `npm run typecheck` (app, against real Expo/RN types) passes; `npm test` (99 tests) passes; `npx expo export --platform web` bundles the app through Metro. The UI itself is **not** visually or device verified (no emulator here). **Nunito font files are not yet added** — text falls back to the system font until `assets/fonts/*.ttf` are copied and loaded with expo-font.
