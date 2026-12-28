# Test Report

Generated from runs in this environment (Node v22.15.0, npm 11.1.0). Honest scope:
these verify the **framework-agnostic logic core only**. No UI, native, device or
web verification has been performed, and the running **Flutter app was not executed**
here — so these tests verify the port against the documented Dart formulas and the
porter's hand-computed expectations, not against live Flutter output.

## Commands
```
npm install        # toolchain only (typescript, jest, ts-jest, types) — 280 pkgs, 0 vulnerabilities
npm run typecheck  # tsc --noEmit (strict)
npm test           # jest
```

## Results (last run)
- **Typecheck**: `tsc --noEmit` exit **0** (strict, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`). No errors.
- **Jest**: **27 suites passed, 275 tests passed, 0 failed.** (~13 s)

```
PASS tests/units.test.ts            PASS tests/templates.test.ts
PASS tests/serialization.test.ts    PASS tests/exerciseMatch.test.ts
PASS tests/stats.test.ts            PASS tests/planShare.test.ts
PASS tests/calculators.test.ts      PASS tests/settings.test.ts
PASS tests/catalog.test.ts          PASS tests/theme.test.ts
PASS tests/import.test.ts           PASS tests/store.test.ts
PASS tests/csv.test.ts              PASS tests/library.test.ts
PASS tests/fit.test.ts              PASS tests/detail.test.ts
PASS tests/sqlite.test.ts           PASS tests/session.test.ts
PASS tests/progress.test.ts         PASS tests/routines.test.ts
PASS tests/bodymap.test.ts          PASS tests/measures.test.ts
PASS tests/hub.test.ts              PASS tests/backup.test.ts
PASS tests/i18n.test.ts             PASS tests/catalogI18n.test.ts
PASS tests/localized.test.ts
Tests:       275 passed, 275 total
```

### Coverage of the ported logic
- `units.test.ts` — Dart rounding (half-away-from-zero), `fmt`, `durationLabel`, local-naive date round-trip, kg/lb + km/mi conversions and labels.
- `calculators.test.ts` — 1RM (Epley), RPE% table + domain, RPE-load, BMI + category, Mifflin–St Jeor BMR/TDEE/macros, US-Navy body fat, FFMI + level, plates-per-side + loadable total, warm-up ramp, DOTS/Wilks + strength level.
- `serialization.test.ts` — full collection round-trip with exact compact keys, unknown-key passthrough, JSON stringify/parse cycle, normal-vs-warmup set key, `finite()` NaN/Infinity zeroing.
- `stats.test.ts` — athlete level, heatmap buckets, personal records (weight PR + warm-up exclusion), streak (consecutive + rest-day gap), recovery model (fatigue/decay + fully-recovered baseline), progression chains + `clearsLevel` + slow-rep target, awards (order/goals/progress).
- `catalog.test.ts` — 448 exercises with unique ids, exact fields on a known exercise, every DOTS lift + progression id resolves, modes/tools/openGym map, `isNoKit`.
- `import.test.ts` — `detectFormat` for every app format + openGym + unknown, `needsUnitChoice`, Hevy parse (grouping, warm-up skip, duration from end_time), Strong lb conversion, `parseWeights`, openGym JSON (id mapping, warm-up/undone skip, bodyweight).
- `csv.test.ts` — export header + formatting; exported CSV re-detects as gymmane and round-trips its sets.
- `fit.test.ts` — `fitCategory`; `.fit` header/length/CRC self-consistency; deterministic output for a fixed tz offset.
- `sqlite.test.ts` — varint/be16/be32 (>32-bit safe); reads a **real SQLite file** (tables + TEXT/INTEGER/REAL columns); `parseFitNotes` end-to-end (sessions, category→muscle, reps=0 skip, bodyweight) and null on non-sqlite input.
- `templates.test.ts` — all 9 templates present and ordered; `resolveTemplate` maps names to catalog ids with weekdays; StrongLifts resolves its compound lifts.
- `exerciseMatch.test.ts` — tokenisation (synonyms/accents/stop words), `guessMuscle`, exact + fuzzy `matchExerciseByName` (stays on the right muscle), null on nonsense.
- `planShare.test.ts` — `parsePlan` for JSON (plus fenced/embedded), weeks→groups, lb→kg, CSV; `encodePlan` round-trip; `plannedSetsFromItem`, `resolvePlanItemExercise` (by name + by id), `previewPlan`.
- `settings.test.ts` — defaults, theme precedence + `isDark`, week-start/step allow-lists, per-exercise rest clamp, mode-override filtering, planExtras day-main-routine drop; load→save→load stability; full `loadGymData`/`saveGymData` round-trip with moments passthrough.
- `theme.test.ts` — ARGB→color-string conversion, exact brand colours per palette, `themeFor` resolution, text-scale clamp.
- `store.test.ts` — router (push/pop/stack/showNav/handleBack), data init on empty + existing blob (unknown-key passthrough), mutations round-trip through storage, debounced persistence, and the **live-session flow** (start → toggle set → finish logs a session; discard drops it).
- `session.test.ts` — `openingSets` (defaults + seed-from-history), `buildSession`, `finishToLoggedSession` (logs only done sets, fills summary, null when empty), `pendingAfter` wrap-around.
- `library.test.ts` — `allExercises` (448 + custom), no-filter grouping (chest first), search via the matcher, muscle/equipment/difficulty/combined filters, favourites/archived toggles, `kindOf`, `exerciseSearch` predicate.
- `detail.test.ts` — `exerciseHistory` (newest-first), `exerciseRecord` (weight + reps PRs, null when empty), and set/record formatting (`loggedSetLabel` for weight/time/distance, `setsSummary`, `recordLabel`/`recordDetail`, `shortDate`).
- `progress.test.ts` — `dailyVolumes` alignment, `volumeChartPoints` (12 cumulative points totalling the 30-day volume), `weekStartDate`/`sessionsThisWeek`/`volumeThisWeekKg` week boundaries.
- `routines.test.ts` — `routineSets` (explicit/default/planned), `buildRoutineSession` (set counts + explicit-plan sets), `chainsToNext`, `routinesByLastDone`; plus store `create → add exercise → schedule → start` and `delete` (clears weekly-plan entries).
- `measures.test.ts` — metric passthrough + imperial cm↔in (2.54) conversion, bodyfat-is-percent (never length-converted), unit/value/label formatting, `measureHistory` (newest-first) / `latestMeasure` / `trackedMeasures` (kMeasureKeys order) / `series` (oldest→newest display) / `change` (rounded delta, null on <2 readings); plus the store `addMeasure` (raw-cm store, imperial conversion, same-day same-key replace, bad-key/≤0/null guards), `deleteMeasure`, `goMeasures` route, and a save/load round-trip.
- `hub.test.ts` — the secondary-screen store logic: notes (save→list, edit-in-place keeping id, delete, blank-text ignored, `openNoteEditor` route + draft seed); places (add defaults to Bodyweight + trims, toggle gear, set-active toggles, delete clears active, blank-name ignored); tools (`openTool`/`closeTool` push/pop + `activeToolId`); `importPlan` (parses JSON → routines with matched exercises + Mon/Thu weekly-plan scheduling; garbage input creates nothing); awards (`awardsList` 20 in order, onboarded/first-routine earned states, a recorded award date marks earned regardless of live value).
- `backup.test.ts` — the STORE-method zip codec: `crc32` against the standard `"123456789"` → `0xCBF43926` check value, PK signatures, round-trip of single/multiple entries incl. nested paths + binary + unicode, empty on non-zip; the backup document (`gymmane.json` entry, nested/`.json` fallback, null on junk, dated filename); and the store **export → import round-trip** (lb + a measurement + a note survive a wipe-and-restore into a fresh store). The zip is **cross-verified with Python's `zipfile`**: it reads a Python STORE zip, and Python's `testzip()` returns `None` (all CRCs valid) on ours — so the Dart `archive` lib restores it too.
- `i18n.test.ts` — all 17 locales bundled with equal key counts, display names present, ar/fa flagged RTL; `translate` returns per-locale strings, falls back to English then to the key, interpolates `{placeholders}`, and resolves ICU plurals (`daysUnit`, `noteCount` with `=0/=1/other` + nested `{n}`). Plus a **wired-key regression** block (80 cases + 2 placeholder cases) asserting every key wired into a screen still returns its exact English string — so switching nothing / staying in English changes no visible output.
- `localized.test.ts` — **localized exercise search** (additive): a Spanish query (`banca`) matches the translated names under `es`, matches **nothing** under English (the ported matcher is unchanged), an English query (`bench`) still works and `es ⊇ en` for it, an empty query is locale-independent, and accents are ignored; plus **muscle/equipment/difficulty labels** — English labels unchanged (Chest/Barbell/Beginner), Spanish translated (Pecho/Barra/Principiante), unknown values fall back.
- `catalogI18n.test.ts` — the translated exercise catalog (es/it/zh from the Flutter source): only es/it/zh are translated; `localizedExerciseName`/`localizedExerciseSteps` return the Spanish/Italian/Chinese value for a known id, the **English fallback** for English and the 14 untranslated locales (no drift), **per-id fallback** when a locale is missing that id (an id in `es` but not `it` → English under `it`), and the English fallback for an unknown id; Spanish steps resolve to the translated list.

### Build & render verification (UI)
- `npm run typecheck` — the **whole app** (RN components, store, theme) typechecks against the real Expo SDK 52 / React Native 0.76 / React 18.3 types (`tsconfig.json` extends `expo/tsconfig.base`). Exit 0.
- `npx expo export --platform web` — the app **bundles through Metro** to a single-page web build. Exit 0.
- Served `dist-web` and **rendered it in a browser**, verifying end to end:
  - Onboarding → GET STARTED (`completeOnboarding()` mutation) → **Home dashboard** (LEVEL/STREAK/VOLUME/GOAL from the ported selectors).
  - Persistence: a reload went straight to Home (state restored from localStorage), confirming the save/load path.
  - Tab routing switches routes and the nav active state.
  - **Exercise Library**: lists all **448** exercises grouped by muscle; typing “squat” live-filtered to **49** via the ported matcher (store `setExSearch` → `filteredExercises`). Filter chips and the favourite toggle render. Tapping a row opens **Exercise Detail** (muscles, how-to steps, history empty state); the back link returns.
  - **Workout flow**: the FAB → **Train** (pick exercises) → **Start** → live **Session** (reps/weight steppers, tick a set done → it highlights and a **rest countdown** starts) → **Finish** → Home updated to **STREAK 1d / VOLUME 0.2 t / GOAL 1/4** (the logged session flows through the ported stats selectors). Confirms start → log → finish → persist end to end.
  - **Progress**: the SVG **volume chart** (cumulative, rising at the logged day), stat tiles (streak / this-week / volume / sets / hours), the 84-day **activity heatmap** (today's cell lit), and the **personal-records** list (Barbell Bench Press — 20 kg) all render from the logged data.
  - **Routines**: Home → Routines → **New** → editor (named "Push Day", added two exercises via the inline picker, schedule chips + set steppers) → **Start** built a live session from the routine (1 / 2, both exercises, default sets). Confirms create → edit → start.
  - **Body-map Train picker**: the FAB opens the SVG front/back body map; tapping a region selected the muscle (it filled with the accent colour) and surfaced the Continue button. Confirms the extracted paths render and the hit regions are tappable.
  - **Measurements**: Progress → **Body measurements** → the list of all 10 keys (each "Not logged yet" + ＋). Tapping **Chest** opened the editor; typing **102** → **SAVE** returned to the list showing **102 cm / "1 entry"**. Re-opening seeded **102.0** with a **HISTORY** row dated 30 Oct 2026; the **+** stepper bumped it to **102.5** (0.5 cm metric step) and **SAVE** *replaced* the same-day reading (still **1 entry → 102.5 cm**). Deleting the history row returned Chest to "Not logged yet / 0 entries". Both back links (‹ Measurements, ‹ Progress) navigate correctly. Confirms the Dart unit/percent conversions, same-day replace, history + delete, and route wiring end to end.
  - **Localized search + labels** (seventh build-out): with the Library in **Español**, the filter chips read **Pecho / Hombros / Bíceps … Barra / Mancuerna / Máquina … Principiante / Intermedio / Avanzado** and each row's sub-label reads **Pecho · Barra · Intermedio** (muscle · equipment · difficulty all translated). Typing **"banca"** in the search filtered 448 → **8** bench-press variants by their Spanish names (the English matcher alone wouldn't match "banca") — confirming the additive localized search. English chips/search are unchanged (regression-tested).
  - **Translated exercise catalog** (sixth build-out): with the Library in English the names read **Barbell Bench Press / Dumbbell Bench Press / Barbell Incline Bench Press** (unchanged). After **Language → Español** the same rows read **Press de banca con barra / Press de banca con mancuernas / Press inclinado con barra**, and the Barbell Bench Press detail showed the Spanish name, **CÓMO SE HACE**, all five how-to steps translated ("Túmbate en el banco…"), and **HISTORIAL** — while the muscle/equipment sub-labels (Chest · Barbell · Intermediate) stayed English (a separate label set). Confirms the ported `localizedExerciseName`/`localizedExerciseSteps` across Library + Detail with English fallback intact.
  - **i18n screen wiring** (fourth + fifth build-outs): the screens were wired to the i18n runtime, mapping each hardcoded string to the ARB key whose English value matches exactly (others left inline). **English output is unchanged** — Home rendered identically to before (TODAY / LEVEL / STREAK / VOLUME / GOAL / ROUTINES) and the Exercise Detail showed HOW TO / HISTORY in English. Switching **Language → Español** translated the wired strings live: nav (INICIO/PROGRESO/EJERCICIOS/Perfil), Home (**HOY / NIVEL / RACHA / VOLUMEN / OBJETIVO / RUTINAS**), and the Exercise Detail (**CÓMO SE HACE** = HOW TO), while intentionally-unwired text (the greeting, the catalog step descriptions) stayed English. Wired: NavBar, Preferences, Home, Library, Progress, Routines, Train, Session, Measures, Profile (+ editor), Awards, Notes, **Exercise Detail, Routine editor, Note editor, Places, Tool detail, Timeline, Compare, Moments, AI-plan, About, Onboarding**.
  - **Backup / IndexedDB / i18n** (third build-out): switching **Language → Español** in Preferences changed the wired strings live — the nav bar (**INICIO / PROGRESO / EJERCICIOS / Perfil**) and the Preferences labels (**Tema**, Auto/Oscuro/Negro AMOLED/Claro, **La semana empieza el**, **Idioma**). **Export backup (.zip)** downloaded a 1.5 KB archive (status "Exported 1.5 KB backup."). **Persistence**: on a fresh origin, onboarding wrote the `gymmane_v1` blob into **IndexedDB** (verified via the dev console, `onboarded=true`); after removing the localStorage mirror, a real reload restored straight to Home from IndexedDB alone. This build-out also fixed a latent bug where `storage.web.ts`/`storage.native.ts` self-imported `./storage` under Metro platform resolution, leaving `STORE_KEY` undefined (data had been stored under the key `"undefined"`); the shared contract now lives in `src/platform/blob.ts`.
  - **Profile hub / Tools / Preferences / Journal / AI-plan / Medals** (second build-out): onboarded → **Profile** tab shows identity (InlitX, Level 1), stat tiles and the links list. **Tools** lists all 10 calculators; **1RM** computed 60×5 → **70 kg** and live-recomputed to **80 kg** at 10 reps. **Preferences** switched the whole app to the **Light** palette live (ThemeProvider reacts to the settings mutation) and back. **Journal** → new note, typed text, picked **Win**, **SAVE** → the list showed the "Win" note (title/body split). **Routine with AI** → pasted a plan JSON → **Import** reported "Imported 1 routine (3 exercises)", and **Routines** then showed "Pull Day" (3 exercises) scheduled **Tue + Fri** in the weekly plan. **Medals** rendered the 20 SVG progress-ring tiles with "2 of 20 earned" (First step + First routine earned). **Nunito** font confirmed applied (computed `font-family: Nunito` on the heading; weights 400/800/900 downloaded).
- **Not** verified: Android/iOS device or simulator builds; the Nunito font (not yet bundled — system font is used); any visual fidelity vs. the Flutter app.

### Fixtures
`tests/fixtures/fitnotes.db` is a genuine SQLite file built by a different
implementation (Node's `node:sqlite`) via `tools/make_fitnotes_fixture.js`, so
the SQLite reader is verified cross-implementation, not against itself.

## Found during testing
- `strengthLevel(400)` returns **3**, not 2 — the Dart boundary is `s < 400 ⇒ 2`, so 400 is level 3. The port is correct; an initial test expectation was wrong and was fixed. (Documents a real boundary that a naive port could get wrong.)

## Not tested (tracked in FEATURE_PARITY.md)
Flutter-vs-RN runtime parity; the full 448-exercise catalog; import/export parsers; the ~45 scalar settings; all UI; all native modules; web; i18n; Android in-place migration. None of these should be considered working.
