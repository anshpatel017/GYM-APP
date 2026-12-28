import { type LoggedExercise, type LoggedSession, type LoggedSet } from '../models/workout';

/**
 * Garmin .FIT export, ported from lib/services/fit_export.dart.
 *
 * Strava reads .fit directly, which is how GymMane gets a strength session in
 * there. The byte layout matters: a wrong size, a wrong CRC or a field out of
 * order and the file is rejected whole, so this follows the Dart writer
 * exactly — same message definitions, same field order, same CRC table.
 */

/** Seconds between the Unix epoch and the FIT epoch (1989-12-31). */
const FIT_EPOCH = 631065600;
const UNKNOWN_CATEGORY = 65534;

/** Dart _categories: substring → FIT exercise category, first match wins. */
const CATEGORIES: ReadonlyArray<readonly [string, number]> = [
  ['bench press', 0],
  ['calf', 1],
  ['carry', 3],
  ['chop', 4],
  ['crunch', 6],
  ['leg curl', 15],
  ['curl', 7],
  ['deadlift', 8],
  ['fly', 9],
  ['hip thrust', 10],
  ['bridge', 10],
  ['swing', 12],
  ['hyperextension', 13],
  ['back extension', 13],
  ['lateral raise', 14],
  ['leg raise', 16],
  ['lunge', 17],
  ['split squat', 17],
  ['clean', 18],
  ['snatch', 18],
  ['plank', 19],
  ['burpee', 20],
  ['jump', 20],
  ['pull-up', 21],
  ['chin-up', 21],
  ['pulldown', 21],
  ['push-up', 22],
  ['row', 23],
  ['shoulder press', 24],
  ['overhead press', 24],
  ['military press', 24],
  ['shrug', 26],
  ['sit-up', 27],
  ['squat', 28],
  ['triceps', 30],
  ['pushdown', 30],
];

/** Dart fitCategory: the first category whose key appears in the name. */
export function fitCategory(name: string): number {
  const n = name.toLowerCase();
  for (const [key, id] of CATEGORIES) {
    if (n.includes(key)) return id;
  }
  return UNKNOWN_CATEGORY;
}

/** Dart _crcTable. */
const CRC_TABLE = [
  0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401,
  0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400,
];

/** Dart fitCrc: the FIT 16-bit CRC, nibble at a time. */
export function fitCrc(bytes: ArrayLike<number>): number {
  let crc = 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i] as number;
    let tmp = CRC_TABLE[crc & 0xf] as number;
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ tmp ^ (CRC_TABLE[b & 0xf] as number);
    tmp = CRC_TABLE[crc & 0xf] as number;
    crc = (crc >> 4) & 0x0fff;
    crc = crc ^ tmp ^ (CRC_TABLE[(b >> 4) & 0xf] as number);
  }
  return crc & 0xffff;
}

type FieldDef = readonly [number, number, number];
type FieldVal = readonly [number, number];

/** Port of Dart's _FitWriter. */
class FitWriter {
  private body: number[] = [];

  /** A definition record: 0x40 | localId, then the global message and fields. */
  define(local: number, global: number, fields: readonly FieldDef[]): void {
    this.body.push(0x40 | local, 0, 0);
    this.int(2, global);
    this.body.push(fields.length);
    for (const [number, size, type] of fields) this.body.push(number, size, type);
  }

  /** A data record for a previously defined local message. */
  data(local: number, values: readonly FieldVal[]): void {
    this.body.push(local);
    for (const [size, value] of values) this.int(size, value);
  }

  private int(size: number, value: number): void {
    for (let i = 0; i < size; i++) {
      // >>> keeps the shift unsigned for the 4-byte timestamps
      this.body.push(Math.floor(value / 2 ** (8 * i)) & 0xff);
    }
  }

  bytes(): Uint8Array {
    const body = this.body;
    const head = [14, 0x20, ...le(2, 2132), ...le(4, body.length), ...toBytes('.FIT')];
    const withHeaderCrc = [...head, ...le(2, fitCrc(head)), ...body];
    return Uint8Array.from([...withHeaderCrc, ...le(2, fitCrc(withHeaderCrc))]);
  }
}

function le(size: number, value: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < size; i++) out.push(Math.floor(value / 2 ** (8 * i)) & 0xff);
  return out;
}

function toBytes(s: string): number[] {
  return [...s].map((ch) => ch.charCodeAt(0) & 0xff);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export interface FitOptions {
  /** Dart `pounds`: tags the set weights as lb rather than kg. */
  pounds?: boolean;
  /**
   * The zone offset to stamp into the activity record, in seconds east of UTC.
   * Defaults to the session date's own offset, as Dart's timeZoneOffset does;
   * tests pin it so the bytes are reproducible anywhere.
   */
  tzOffsetSec?: number;
}

/**
 * Dart workoutFit: one logged session as a .fit file.
 *
 * Sets are spread evenly across the session's duration, because GymMane does
 * not record a timestamp per set — the same approximation Flutter makes.
 */
export function workoutFit(session: LoggedSession, opts: FitOptions = {}): Uint8Array {
  const pounds = opts.pounds ?? false;
  const end = Math.floor(session.date.getTime() / 1000) - FIT_EPOCH;
  const duration = session.durationSec < 1 ? 1 : session.durationSec;
  const start = end - duration;
  // Dart reads the session's own zone offset; JS reports it inverted.
  const offset = opts.tzOffsetSec ?? -session.date.getTimezoneOffset() * 60;

  const sets: Array<[LoggedExercise, LoggedSet]> = [];
  for (const e of session.exercises) {
    for (const st of e.workingSets) sets.push([e, st]);
  }
  const slot = sets.length === 0 ? duration : Math.trunc(duration / sets.length);

  const w = new FitWriter();

  // file_id
  w.define(0, 0, [[0, 1, 0x00], [1, 2, 0x84], [2, 2, 0x84], [4, 4, 0x86]]);
  w.data(0, [[1, 4], [2, 255], [2, 0], [4, start]]);

  // event: start
  w.define(1, 21, [[253, 4, 0x86], [0, 1, 0x00], [1, 1, 0x00]]);
  w.data(1, [[4, start], [1, 0], [1, 0]]);

  // set
  w.define(2, 225, [
    [254, 4, 0x86],
    [6, 4, 0x86],
    [0, 4, 0x86],
    [3, 2, 0x84],
    [4, 2, 0x84],
    [5, 1, 0x02],
    [7, 2, 0x84],
    [9, 2, 0x84],
    [10, 2, 0x84],
  ]);
  for (let i = 0; i < sets.length; i++) {
    const [e, st] = sets[i]!;
    const at = start + i * slot;
    const seconds = st.sec ?? (slot < 60 ? slot : 60);
    w.data(2, [
      [4, at + seconds],
      [4, at],
      [4, seconds * 1000],
      [2, clamp(st.reps, 0, 65534)],
      [2, clamp(Math.round(st.weight * 16), 0, 65534)],
      [1, 1],
      [2, fitCategory(e.name)],
      [2, pounds ? 2 : 1],
      [2, i],
    ]);
  }

  // event: stop_all
  w.data(1, [[4, end], [1, 0], [1, 4]]);

  // lap
  w.define(3, 19, [[253, 4, 0x86], [2, 4, 0x86], [7, 4, 0x86], [8, 4, 0x86], [0, 1, 0x00], [1, 1, 0x00]]);
  w.data(3, [[4, end], [4, start], [4, duration * 1000], [4, duration * 1000], [1, 9], [1, 1]]);

  // session
  w.define(4, 18, [
    [253, 4, 0x86],
    [2, 4, 0x86],
    [7, 4, 0x86],
    [8, 4, 0x86],
    [5, 1, 0x00],
    [6, 1, 0x00],
    [25, 2, 0x84],
    [26, 2, 0x84],
    [0, 1, 0x00],
    [1, 1, 0x00],
  ]);
  w.data(4, [
    [4, end],
    [4, start],
    [4, duration * 1000],
    [4, duration * 1000],
    [1, 10],
    [1, 20],
    [2, 0],
    [2, 1],
    [1, 8],
    [1, 1],
  ]);

  // activity
  w.define(5, 34, [[253, 4, 0x86], [0, 4, 0x86], [1, 2, 0x84], [2, 1, 0x00], [3, 1, 0x00], [4, 1, 0x00], [5, 4, 0x86]]);
  w.data(5, [[4, end], [4, duration * 1000], [2, 1], [1, 0], [1, 26], [1, 1], [4, end + offset]]);

  return w.bytes();
}

/** Dart shareWorkoutFit's file name: "GymMane 2026-11-13.fit". */
export function fitFileName(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `GymMane ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.fit`;
}
