# Architecture (target)

The project is layered so business logic is framework-agnostic and verifiable
without a device, mirroring the Flutter app's separation of state/services/models.

```
gymmane-rn/
  App.tsx, index.ts    # ✅ Expo entry: loads the blob, renders ThemeProvider + AppShell
  src/
    models/            # ✅ typed domain models + compact-key (de)serialization
    utils/             # ✅ num (Dart-faithful rounding), dates, units, calculators
    catalog/           # ✅ full 448-exercise catalog, aliases, templates, progressions, awards
    stats/             # ✅ level, streak, heatmap, PRs, recovery
    persistence/       # ✅ collections + settings → full gymmane_v1 load/save (gymData)
    services/          # ✅ import/export (CSV/openGym/FitNotes/.fit/CSV export), matcher, plan-share
    state/             # ✅ vanilla Zustand store (router + data + persistence), selectors, useStore hook
    platform/          # ✅ BlobStorage interface + memory/web/native adapters + pickStorage
    theme/             # ✅ GymColors tokens (dark/amoled/light) + ThemeProvider; Nunito pending font files
    components/        # 🟡 AppShell, NavBar (structural)
    features/          # 🟡 Home (wired to selectors), Onboarding gate, placeholder screens
    i18n/              # (planned) 17 locales from the ARB files
  modules/             # (planned) custom Expo/native modules (alarm, live notification, widgets)
  tests/               # ✅ Jest unit/parity tests (99) for the logic core
  docs/                # ✅ this set
```

## Principles
- **`src/` imports nothing from React Native or Expo.** It is plain TypeScript, so `tsc` + Jest fully exercise it. UI and platform code sit above it.
- **One source of truth for rules.** Conversions, calculators, stats, serialization and business rules live once in `src/` and are reused by every platform. No duplicated math in components.
- **Storage is an interface.** Domain state ↔ the `gymmane_v1` JSON document is handled by `persistence/`; the engine (MMKV/SQLite/IndexedDB) is swappable without changing the document format.
- **State mirrors the Flutter mixins.** Planned Zustand slices: tools, library, settings, notes, places, measures, moments, timeline, stats, awards, routines, workout — same boundaries as `FitState`.
- **Navigation mirrors `FitCore`.** A string `route` + a stack, so the back-button semantics and custom blur/slide transitions can be reproduced exactly.

## Theme tokens (to port from `lib/theme/app_colors.dart`)
`GymColors` is a 24-token palette with dark / AMOLED / light variants (accent `#D9A184`, brass `#B98F72`, sage `#8FA377`, heat tones ember/green/blue/mono). Nunito 400–900; uppercase letter-spaced section labels; text scale clamped to 1.15.
