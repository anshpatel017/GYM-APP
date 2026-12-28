# GymMane — React Native (Expo + TypeScript) migration

A work-in-progress migration of **GymMane** (an offline, ad-free gym log) from
Flutter to React Native + Expo + TypeScript, targeting Android, iOS and Web.
The original Flutter app in `../GymMane` is **not** modified by this project.

GPL-3.0-only, and a derivative of GymMane by InlitX — the attribution in
`../GymMane/ADDITIONAL_TERMS.md` ("Based on GymMane by InlitX") must stay visible
in the About screen. Exercise art is CC BY-SA 4.0 (see `../GymMane/CREDITS.md`).

## Status (honest)
This is an early milestone, **not** a finished migration.

**Done and verified (logic only):**
- Framework-agnostic logic core in `src/` — domain models with exact compact-key
  JSON serialization, Dart-faithful number/date/unit helpers, all 10 calculators,
  stats (level/streak/heatmap/PRs/recovery), awards, progressions, and a
  collections round-trip that preserves backup compatibility.
- The full **448-exercise catalog** (extracted verbatim, IDs preserved) plus its
  classification sets/maps, 10 tool metas, and the openGym id map.
- **Import/export parsers**: CSV import (Hevy/Strong/Lyfta/Fitbod/generic/weights),
  openGym JSON, FitNotes `.fitnotes` via a pure SQLite byte reader, CSV export, and
  the Garmin `.fit` writer + CRC — the SQLite reader verified against a real fixture.
- The **9 program templates**, the **fuzzy exercise matcher** + 195 aliases, the
  **plan-share** routine import/export (`parsePlan`/`encodePlan`), and a fully typed
  **settings** load/save — so the whole `gymmane_v1` document now round-trips typed.
- An **Expo SDK 52 + React Native runtime foundation**: a vanilla Zustand store
  (FitCore-mirroring route stack + data slice wired to the ported logic, with a
  debounced `BlobStorage` persistence adapter), theme tokens for all three
  palettes + `ThemeProvider`, and the UI (app shell, floating nav bar, a
  selector-driven Home dashboard, an onboarding gate, and an **Exercise Library**
  screen with live search via the ported matcher and muscle/equipment/difficulty
  filters, an **Exercise Detail** screen with muscles, how-to steps, and the
  personal record + history from the ported stats, and the **core workout flow**:
  Train (pick exercises) → live Session (reps/weight steppers, done sets, rest
  timer) → Finish, which logs a session into history, a **Progress** screen with
  an SVG volume chart + activity heatmap, stat tiles and personal records, a
  **Routines** feature (create/edit/schedule routines → start one as a session),
  a **Measurements** feature (log/track the 10 body measurements), and the full
  **secondary-screen set**: a **Profile** hub + **Preferences** (units/theme/week/
  rest/toggles, live theme-switching), **Medals** (20 awards with live progress),
  **Journal** (notes CRUD), **Gym places**, **Tools** (all 10 calculators),
  **Timeline + Compare** (bodyweight/measurement trends), **Progress photos**
  (metadata; capture is native-only), an offline **Routine with AI** (prompt →
  paste → import via the ported plan parser), and **About** (with the required
  GPL-3.0 + InlitX attribution)). The **Nunito** font is bundled and applied on web.
- **Data durability + portability**: web storage is now **IndexedDB-first** (with a
  localStorage mirror + migration), and a **GymMane-compatible `.zip` backup**
  (export + restore) is wired into Preferences — its STORE-method zip codec is
  cross-verified with Python's `zipfile`.
- **i18n**: all **17 locales × 1011 strings** extracted from the Flutter ARB and
  bundled offline, with an ICU-aware runtime (`translate`/`useT`, placeholders +
  plurals), a 17-language picker, and the **main + detail screens wired** (nav,
  Preferences, Home, Library, Progress, Routines, Train, Session, Measures, Profile,
  Awards, Notes, Exercise Detail, Routine/Note editors, Places, Tool detail, Timeline,
  Compare, Moments, AI-plan, About, Onboarding) — each mapped only to an exact
  English-matching key so **English output is unchanged** (guarded by an 80-case
  regression test; browser-verified identical in English, translating in Español).
  Section headers / a few toggle labels with no exact ARB match stay inline.
- **Translated exercise catalog (es/it/zh)**: the Flutter human translations of the
  448 exercises' **names + how-to steps** are extracted and surfaced across Library,
  Exercise Detail, Session, Train, editors and the PR list, with per-id/per-locale
  **fallback to English** (the other 14 locales are unchanged). **Exercise search** also
  matches the translated names (additive, accent-insensitive), and the **muscle /
  equipment / difficulty labels** translate too. Browser-verified (Spanish names,
  steps, chips and "banca" search all work; English identical).
  It typechecks against the real Expo/RN types, **bundles for web**, and **renders
  in a browser** (onboarding → Home → Library/Detail → workout → Progress →
  Routines → Measurements → Profile/Preferences/Tools/Journal/AI-plan/Medals →
  backup export + IndexedDB reload + language switch, all verified).
- Strict TypeScript typecheck clean; **275 Jest tests pass** across 27 suites. See `docs/TEST_REPORT.md`.

**Not started / not working yet:** route transitions, glass/liquid-nav visuals and
the medal-spin/share-card/sticker/Strava sheets; **native modules** (rest alarms,
live notification, home-screen widgets, share intents, gallery save/capture for
progress photos, keep-awake/haptics — these need device builds and can't be done
or verified in this environment); **i18n** (runtime + all 17 locales + the main
and detail screens are wired, the es/it/zh exercise catalog is translated, and search +
muscle/equipment labels are localized; a few inline leftovers — section headers and
unmatched toggle labels — plus per-locale number/date formatting and RTL mirroring remain);
Android in-place data migration; native per-weight Nunito mapping; a native
document picker for backups; and any Android/iOS device build. See
`docs/FEATURE_PARITY.md`.

## Run it
```bash
npm install          # installs the Expo SDK 52 runtime + toolchain
npm run typecheck    # full app typecheck against Expo/RN types
npm test             # 275 Jest tests (logic core + store + screens + backup + i18n)
npm run web          # expo start --web  (or: npx expo export --platform web)
npm run android      # requires an Android emulator/device
npm run ios          # requires macOS + a simulator
```

## Docs
- `docs/MIGRATION_AUDIT.md` — Phase 1 baseline audit of the Flutter app
- `docs/FEATURE_PARITY.md` — full feature checklist with statuses
- `docs/MIGRATION_DECISIONS.md` — stack, storage, deferral and licensing decisions
- `docs/ARCHITECTURE.md` — target layering
- `docs/DATA_MIGRATION.md` — JSON format preservation + Android in-place upgrade plan
- `docs/PRIVACY_AND_PERMISSIONS.md` — no-internet / no-tracking guarantees to keep
- `docs/PLATFORM_LIMITATIONS.md` — per-platform equivalents and what web/iOS/Android can't do
- `docs/TEST_REPORT.md` — real run results

## Repo safety
Nothing here is committed, pushed, published or released. The Flutter source and
its Wear OS app are left intact.
