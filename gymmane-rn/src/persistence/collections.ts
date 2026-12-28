/**
 * Reads/writes the model collections inside GymMane's single persisted JSON
 * document (SharedPreferences key `gymmane_v1`). This guarantees backup and
 * in-place-upgrade compatibility for the data this migration has ported.
 *
 * SCOPE: the collections below plus the live session. The ~45 scalar settings
 * keys (theme, units, toggles, overrides, …) are a separate, mechanical port
 * tracked in docs/FEATURE_PARITY.md; this module passes any key it does not
 * own through untouched so round-trips never drop unknown data.
 */
import {
  BodyMeasure,
  BodyweightEntry,
  Exercise,
  GymNote,
  GymPlace,
  Json,
  LoggedSession,
  Moment,
  Profile,
  ProgressEntry,
  Routine,
  WorkoutSession,
} from '../models';

export interface Collections {
  profile: Profile;
  sessions: LoggedSession[];
  bodyweight: BodyweightEntry[];
  routines: Routine[];
  notes: GymNote[];
  places: GymPlace[];
  measures: BodyMeasure[];
  shots: ProgressEntry[];
  moments: Moment[];
  custom: Exercise[];
  live: WorkoutSession | null;
}

const asArray = (v: Json[string] | undefined): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

export function loadCollections(doc: Json): Collections {
  return {
    profile: Profile.fromJson((doc['profile'] as Json) ?? {}),
    sessions: asArray(doc['sessions']).map((e) => LoggedSession.fromJson(e)),
    bodyweight: asArray(doc['bodyweight']).map((e) => BodyweightEntry.fromJson(e)),
    routines: asArray(doc['routines']).map((e) => Routine.fromJson(e)),
    notes: asArray(doc['notes']).map((e) => GymNote.fromJson(e)),
    places: asArray(doc['places']).map((e) => GymPlace.fromJson(e)),
    measures: asArray(doc['measures']).map((e) => BodyMeasure.fromJson(e)),
    shots: asArray(doc['shots']).map((e) => ProgressEntry.fromJson(e)),
    moments: asArray(doc['moments']).map((e) => Moment.fromJson(e)),
    custom: asArray(doc['custom']).map((e) => Exercise.fromJson(e)),
    live: doc['live'] == null ? null : WorkoutSession.fromJson(doc['live'] as Json),
  };
}

/** Writes the ported collections back onto `doc`, preserving all other keys. */
export function saveCollections(doc: Json, c: Collections): Json {
  const out: Json = { ...doc };
  out['profile'] = c.profile.toJson();
  out['sessions'] = c.sessions.map((s) => s.toJson());
  out['bodyweight'] = c.bodyweight.map((b) => b.toJson());
  out['routines'] = c.routines.map((r) => r.toJson());
  out['notes'] = c.notes.map((n) => n.toJson());
  out['places'] = c.places.map((p) => p.toJson());
  out['measures'] = c.measures.map((m) => m.toJson());
  out['shots'] = c.shots.map((s) => s.toJson());
  out['moments'] = c.moments.map((m) => m.toJson());
  out['custom'] = c.custom.map((e) => e.toJson());
  if (c.live != null && !c.live.complete) out['live'] = c.live.toJson();
  else delete out['live'];
  return out;
}

/** Non-finite doubles become 0 on save, matching Store.finite() in Dart. */
export function finite<T extends Json[string]>(v: T): T {
  if (typeof v === 'number') return (Number.isFinite(v) ? v : 0) as T;
  if (Array.isArray(v)) return v.map((x) => finite(x)) as T;
  if (v && typeof v === 'object') {
    const out: Json = {};
    for (const [k, x] of Object.entries(v)) out[k] = finite(x as Json[string]);
    return out as T;
  }
  return v;
}
