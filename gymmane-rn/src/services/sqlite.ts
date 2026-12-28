/**
 * Minimal read-only SQLite file reader, ported from lib/services/sqlite_reader.dart.
 *
 * IMPORTANT numeric note: the Dart original uses 64-bit int shifts. JavaScript
 * bitwise operators are 32-bit, so varints, big-endian 32-bit page pointers and
 * multi-byte integer columns are accumulated with multiplication here. Values
 * above 2^53 (rare in a FitNotes DB — reps/weights/dates are small or text)
 * would lose precision; 8-byte integer columns use BigInt to stay exact.
 */
const MAGIC = 'SQLite format 3\0';

export interface SqliteRow {
  [column: string]: unknown;
}

interface Column {
  name: string;
  isRowId: boolean;
}
interface Table {
  root: number;
  columns: Column[];
}
interface Varint {
  value: number;
  length: number;
}
interface Record_ {
  rowId: number;
  values: unknown[];
}

const textDecoder = new TextDecoder('utf-8', { fatal: false });

export function be16(b: Uint8Array, at: number): number {
  return ((b[at] as number) << 8) | (b[at + 1] as number);
}
export function be32(b: Uint8Array, at: number): number {
  return (
    (b[at] as number) * 0x1000000 +
    (b[at + 1] as number) * 0x10000 +
    (b[at + 2] as number) * 0x100 +
    (b[at + 3] as number)
  );
}
export function varint(b: Uint8Array, at: number): Varint {
  let value = 0;
  for (let i = 0; i < 8; i++) {
    const byte = b[at + i] as number;
    value = value * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) return { value, length: i + 1 };
  }
  return { value: value * 256 + (b[at + 8] as number), length: 9 };
}

export function looksLikeSqlite(bytes: ArrayLike<number>): boolean {
  if (bytes.length < 16) return false;
  for (let i = 0; i < MAGIC.length; i++) if (bytes[i] !== MAGIC.charCodeAt(i)) return false;
  return true;
}

export class SqliteDb {
  private constructor(
    private readonly bytes: Uint8Array,
    private readonly pageSize: number,
    private readonly usable: number,
    private readonly tablesMap: Map<string, Table>,
  ) {}

  get tables(): string[] {
    return [...this.tablesMap.keys()];
  }
  has(table: string): boolean {
    return this.tablesMap.has(table.toLowerCase());
  }

  static open(raw: ArrayLike<number>): SqliteDb | null {
    if (!looksLikeSqlite(raw)) return null;
    const bytes = raw instanceof Uint8Array ? raw : Uint8Array.from(raw as number[]);
    try {
      let pageSize = be16(bytes, 16);
      if (pageSize === 1) pageSize = 65536;
      if (pageSize < 512 || bytes.length < pageSize) return null;
      const usable = pageSize - (bytes[20] as number);
      const db = new SqliteDb(bytes, pageSize, usable, new Map());
      for (const rec of db.readTree(1)) {
        const v = rec.values;
        if (v.length < 5 || v[0] !== 'table') continue;
        const name = (v[1] as string | null) ?? '';
        const root = asInt(v[3]);
        const sql = v[4] as string | null;
        if (name.length === 0 || root == null || sql == null) continue;
        db.tablesMap.set(name.toLowerCase(), { root, columns: SqliteDb.columns(sql) });
      }
      return db;
    } catch {
      return null;
    }
  }

  rows(table: string): SqliteRow[] {
    const t = this.tablesMap.get(table.toLowerCase());
    if (t == null) return [];
    const out: SqliteRow[] = [];
    for (const rec of this.readTree(t.root)) {
      const row: SqliteRow = {};
      for (let i = 0; i < t.columns.length; i++) {
        const col = t.columns[i] as Column;
        const value = i < rec.values.length ? rec.values[i] : null;
        row[col.name] = value == null && col.isRowId ? rec.rowId : value;
      }
      out.push(row);
    }
    return out;
  }

  private readTree(page: number): Record_[] {
    const out: Record_[] = [];
    this.walk(page, out, 0);
    return out;
  }

  private walk(page: number, out: Record_[], depth: number): void {
    if (page < 1 || depth > 32) return;
    const start = (page - 1) * this.pageSize;
    if (start + this.pageSize > this.bytes.length) return;
    const h = page === 1 ? start + 100 : start;
    const type = this.bytes[h] as number;
    const cells = be16(this.bytes, h + 3);

    if (type === 0x05) {
      const ptrs = h + 12;
      for (let i = 0; i < cells; i++) {
        const cell = start + be16(this.bytes, ptrs + i * 2);
        this.walk(be32(this.bytes, cell), out, depth + 1);
      }
      this.walk(be32(this.bytes, h + 8), out, depth + 1);
      return;
    }
    if (type !== 0x0d) return;

    const ptrs = h + 8;
    for (let i = 0; i < cells; i++) {
      const cell = start + be16(this.bytes, ptrs + i * 2);
      let p = cell;
      const size = varint(this.bytes, p);
      p += size.length;
      const rowId = varint(this.bytes, p);
      p += rowId.length;
      const payload = this.payload(p, size.value);
      if (payload == null) continue;
      out.push({ rowId: rowId.value, values: this.decode(payload) });
    }
  }

  private payload(at: number, total: number): Uint8Array | null {
    const maxLocal = this.usable - 35;
    if (total <= maxLocal) {
      if (at + total > this.bytes.length) return null;
      return this.bytes.subarray(at, at + total);
    }
    const minLocal = Math.trunc(((this.usable - 12) * 32) / 255) - 23;
    let local = minLocal + ((total - minLocal) % (this.usable - 4));
    if (local > maxLocal) local = minLocal;
    if (at + local + 4 > this.bytes.length) return null;

    const parts: Uint8Array[] = [this.bytes.subarray(at, at + local)];
    let next = be32(this.bytes, at + local);
    let left = total - local;
    let guard = 0;
    while (next > 0 && left > 0 && guard++ < 4096) {
      const page = (next - 1) * this.pageSize;
      if (page + this.usable > this.bytes.length) break;
      const take = left < this.usable - 4 ? left : this.usable - 4;
      parts.push(this.bytes.subarray(page + 4, page + 4 + take));
      left -= take;
      next = be32(this.bytes, page);
    }
    const totalLen = parts.reduce((a, p) => a + p.length, 0);
    const merged = new Uint8Array(totalLen);
    let off = 0;
    for (const p of parts) {
      merged.set(p, off);
      off += p.length;
    }
    return merged;
  }

  private decode(rec: Uint8Array): unknown[] {
    const headerSize = varint(rec, 0);
    let p = headerSize.length;
    const types: number[] = [];
    while (p < headerSize.value) {
      const t = varint(rec, p);
      types.push(t.value);
      p += t.length;
    }
    let body = headerSize.value;
    const values: unknown[] = [];
    for (const t of types) {
      const size = SqliteDb.sizeOf(t);
      if (body + size > rec.length) {
        values.push(null);
        continue;
      }
      values.push(SqliteDb.value(t, rec, body, size));
      body += size;
    }
    return values;
  }

  private static sizeOf(type: number): number {
    switch (type) {
      case 0:
      case 8:
      case 9:
        return 0;
      case 1:
        return 1;
      case 2:
        return 2;
      case 3:
        return 3;
      case 4:
        return 4;
      case 5:
        return 6;
      case 6:
      case 7:
        return 8;
      default:
        return type >= 12 ? Math.trunc((type - 12) / 2) : 0;
    }
  }

  private static value(type: number, b: Uint8Array, at: number, size: number): unknown {
    switch (type) {
      case 0:
        return null;
      case 8:
        return 0;
      case 9:
        return 1;
      case 7:
        return new DataView(b.buffer, b.byteOffset + at, 8).getFloat64(0, false);
      case 1:
      case 2:
      case 3:
      case 4:
      case 5:
      case 6: {
        if (size === 8) {
          const big = new DataView(b.buffer, b.byteOffset + at, 8).getBigInt64(0, false);
          return Number(big);
        }
        let v = 0;
        for (let i = 0; i < size; i++) v = v * 256 + (b[at + i] as number);
        const bits = size * 8;
        const half = Math.pow(2, bits - 1);
        return v >= half ? v - Math.pow(2, bits) : v;
      }
      default: {
        const data = b.subarray(at, at + size);
        if (type % 2 === 1) return textDecoder.decode(data);
        return data;
      }
    }
  }

  private static columns(sql: string): Column[] {
    const open = sql.indexOf('(');
    const close = sql.lastIndexOf(')');
    if (open < 0 || close <= open) return [];
    const body = sql.substring(open + 1, close);

    const parts: string[] = [];
    let depth = 0;
    let buf = '';
    for (const ch of body) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        parts.push(buf);
        buf = '';
      } else buf += ch;
    }
    parts.push(buf);

    const skip = new Set(['primary', 'foreign', 'unique', 'check', 'constraint']);
    const out: Column[] = [];
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.length === 0) continue;
      const words = trimmed.split(/\s+/);
      const first = (words[0] as string).toLowerCase();
      if (skip.has(first)) continue;
      const name = (words[0] as string).replace(/^["`[]|["`\]]$/g, '');
      const rest = trimmed.toLowerCase();
      out.push({ name, isRowId: rest.includes('integer') && rest.includes('primary key') });
    }
    return out;
  }
}

function asInt(v: unknown): number | null {
  return typeof v === 'number' ? Math.trunc(v) : null;
}
