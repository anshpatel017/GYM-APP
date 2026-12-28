# Data Compatibility & Android In-Place Migration

## The format (preserve exactly)
State is one JSON document under SharedPreferences key `gymmane_v1`. Compact
keys are load-bearing for backups and must not change. Examples (ported verbatim):

- `LoggedSet` → `{r, w, k?, e?, t?, km?}` (`k`=SetKind index, omitted when normal; `e`=RPE; `t`=seconds; `km`)
- `LoggedExercise` → `{id, n, p, s[]}` · `LoggedSession` → `{d, dur, ex[], r?, n?}`
- `Routine` → `{id, n, ex[], s{}, r{}, c[], g?, k?, p{}}` · `PlannedSet` → `{r?, w?, k?, t?, km?}`
- `BodyweightEntry` → `{d, kg}` · `BodyMeasure` → `{d, k, v}` · `ProgressEntry` → `{id, d, s{}, w?, n?}`
- `GymNote` → `{id, x, d, k, t, m?, c}` · `GymPlace` → `{id, n, e[], p{"20":1,...}, b?}`
- `Profile` → `{name, sex, age, h, w, act, goal, photo?, handle?, badge, banner?, since?}`
- `Exercise` (custom) → `{id, n, p, e, d, s?, st?, k?, a?, ty?}`
- live session under `live` (+ `liveStart/liveElapsed/livePaused` siblings)

Dates are **local-naive** ISO (`2026-10-25T14:30:00.000`, no `Z`). `src/utils/dates.ts` matches this; using JS `Date.toISOString()` would wrong-shift by the local offset.

`src/persistence/collections.ts` loads/saves these and **passes through unknown keys untouched**, so a round-trip never drops the ~45 scalar settings not yet typed. Tests in `tests/serialization.test.ts` prove exact round-trips.

Media/alarm files live in the app documents dir (`exercise_media/`, `alarm/`); the JSON references them by basename.

## Where Flutter actually stores it on Android (must verify on a real install)
⚠️ Assumption to confirm with a device/backup before building the migrator:
- SharedPreferences legacy backend → `/data/data/com.gymmane.app/shared_prefs/FlutterSharedPreferences.xml`, keys prefixed `flutter.` → so the value is likely under `flutter.gymmane_v1` as a `<string>`.
- Documents dir → `/data/data/com.gymmane.app/app_flutter/` (path_provider `getApplicationDocumentsDirectory()` on Android).
Confirm the exact XML filename, key prefix, encoding and the `app_flutter` path on a real install; do not rely on this assumption in code.

## One-time native migration (design — not yet implemented)
A native Expo module run once on first launch of the RN build:
1. Detect existing GymMane data at the paths above.
2. Read + validate without modifying the originals.
3. Preserve media files in place (reference, or copy into the RN media dir).
4. Create a recoverable backup (a ZIP in the new format) before converting.
5. Convert into the RN storage engine with **no change of meaning** (same keys/units/rounding).
6. Verify by parsing back and comparing counts + spot fields.
7. Mark migration complete only after verification.
8. Never overwrite a populated RN store with stale Flutter data (guard on a completion flag + emptiness check).
9. Idempotent and safe to retry.
10. On error, report and keep the originals.

## Signing reality ⚠️
Reusing `com.gymmane.app` is necessary but **not sufficient** for an in-place update: Android also requires the new build to be signed with the same key (or a key in the rotation lineage). Do **not** claim existing installs can upgrade until signing compatibility is confirmed with the owner's keystore. Independent of that, the ZIP backup/import path (already specified) always works as a manual upgrade route and must remain compatible with files exported by the Flutter app.
