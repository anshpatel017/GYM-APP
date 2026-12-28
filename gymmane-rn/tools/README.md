# tools/

Read-only, one-off scripts used during the migration. They do **not** run at app runtime.

## extract_catalog.py
Parses the Flutter catalog and emits the JSON the RN catalog loads. Read-only on
the Flutter source; writes into this repo.

```bash
python -I -X utf8 tools/extract_catalog.py \
  ../GymMane/lib/catalog/exercise_catalog.dart \
  ../GymMane/lib/catalog/opengym_ids.dart \
  src/catalog/data
```
Produces `src/catalog/data/catalog.json` (448 exercises + classification sets/maps
+ 10 tool metas) and `src/catalog/data/opengym.json` (372 id mappings). Re-run it
if the upstream Flutter catalog changes.

## extract_aliases.py
Parses `lib/catalog/exercise_aliases.dart` into `src/catalog/data/aliases.json`
(exercise display name → alias list), used by the fuzzy matcher.

```bash
python -I -X utf8 tools/extract_aliases.py \
  ../GymMane/lib/catalog/exercise_aliases.dart src/catalog/data/aliases.json
```

## make_fitnotes_fixture.js
Builds a real FitNotes-shaped SQLite file (via Node's built-in `node:sqlite`)
used as a cross-implementation fixture for the SQLite reader / FitNotes import tests.

```bash
node --experimental-sqlite tools/make_fitnotes_fixture.js tests/fixtures/fitnotes.db
```
