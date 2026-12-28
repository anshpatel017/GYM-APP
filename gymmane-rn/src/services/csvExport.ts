/** CSV export, ported from Store.exportCsv in lib/services/local_store.dart. */
import type { LoggedSession } from '../models/workout';
import { toDartIso } from '../utils/dates';

const HEADER = 'date,exercise,muscle,set,reps,weight_kg,volume_kg,est_1rm_kg,distance_km,duration_s,rpe\n';

function csvField(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Dart _num: toStringAsFixed(2) with trailing zeros (and a bare dot) stripped. */
function numField(v: number): string {
  return v.toFixed(2).replace(/\.?0+$/, '');
}

export function exportCsv(sessions: LoggedSession[]): string {
  let out = HEADER;
  const ordered = [...sessions].sort((a, b) => a.date.getTime() - b.date.getTime());
  for (const s of ordered) {
    const day = (toDartIso(s.date).split('T')[0] as string);
    for (const e of s.exercises) {
      for (let i = 0; i < e.sets.length; i++) {
        const st = e.sets[i];
        if (st == null) continue;
        out +=
          [
            day,
            csvField(e.name),
            e.primary,
            i + 1,
            st.reps,
            numField(st.weight),
            numField(st.volume),
            numField(st.oneRm),
            st.km == null ? '' : numField(st.km),
            st.sec ?? '',
            st.rpe == null ? '' : numField(st.rpe),
          ].join(',') + '\n';
      }
    }
  }
  return out;
}
