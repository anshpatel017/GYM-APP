/**
 * Web blob storage. Prefers IndexedDB (async, large-capacity, reliable) and
 * falls back to localStorage when IndexedDB is unavailable (private mode, old
 * browsers). Existing localStorage data is migrated into IndexedDB on first load.
 * Not imported by Node tests.
 *
 * Uses one cached connection and resolves writes on the transaction's `complete`
 * event (not the request's `success`) so debounced saves commit reliably.
 */
import { BlobStorage, STORE_KEY } from './blob';
export * from './blob';

const DB_NAME = 'gymmane';
const STORE = 'kv';

// Minimal IndexedDB typings so we don't depend on the DOM lib.
interface IDBValReq {
  result: unknown;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
}
interface IDBStore {
  get(key: string): IDBValReq;
  put(value: unknown, key: string): IDBValReq;
}
interface IDBTx {
  objectStore(name: string): IDBStore;
  oncomplete: (() => void) | null;
  onerror: (() => void) | null;
  onabort: (() => void) | null;
}
interface IDBDb {
  transaction(store: string, mode: string): IDBTx;
  objectStoreNames: { contains(n: string): boolean };
  createObjectStore(n: string): void;
  close(): void;
  onclose: (() => void) | null;
  onversionchange: (() => void) | null;
}
interface IDBOpenReq {
  result: IDBDb;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
  onupgradeneeded: (() => void) | null;
}
interface IDBFactoryLike {
  open(name: string, version?: number): IDBOpenReq;
}

function factory(): IDBFactoryLike | null {
  try {
    return (globalThis as unknown as { indexedDB?: IDBFactoryLike }).indexedDB ?? null;
  } catch {
    return null;
  }
}

let dbPromise: Promise<IDBDb | null> | null = null;

function db(): Promise<IDBDb | null> {
  if (dbPromise != null) return dbPromise;
  dbPromise = new Promise<IDBDb | null>((resolve) => {
    const f = factory();
    if (f == null) {
      resolve(null);
      return;
    }
    try {
      const req = f.open(DB_NAME, 1);
      req.onupgradeneeded = (): void => {
        const d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      };
      req.onsuccess = (): void => {
        const d = req.result;
        // Drop the cached handle if the connection is force-closed, so the next
        // call re-opens instead of using a dead connection.
        d.onclose = (): void => {
          dbPromise = null;
        };
        d.onversionchange = (): void => {
          d.close();
          dbPromise = null;
        };
        resolve(d);
      };
      req.onerror = (): void => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

function idbGet(key: string): Promise<string | null> {
  return db().then(
    (d) =>
      new Promise<string | null>((resolve) => {
        if (d == null) {
          resolve(null);
          return;
        }
        try {
          const req = d.transaction(STORE, 'readonly').objectStore(STORE).get(key);
          req.onsuccess = (): void => resolve(typeof req.result === 'string' ? req.result : null);
          req.onerror = (): void => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

function idbPut(key: string, value: string): Promise<boolean> {
  return db().then(
    (d) =>
      new Promise<boolean>((resolve) => {
        if (d == null) {
          resolve(false);
          return;
        }
        try {
          const tx = d.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(value, key);
          tx.oncomplete = (): void => resolve(true);
          tx.onerror = (): void => resolve(false);
          tx.onabort = (): void => resolve(false);
        } catch {
          resolve(false);
        }
      }),
  );
}

function localGet(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function localSet(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    /* quota / private mode — ignore */
  }
}
function localRemove(key: string): void {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    /* ignore */
  }
}

export class WebBlobStorage implements BlobStorage {
  private idbOk = true;
  constructor(private readonly key: string = STORE_KEY) {}

  async load(): Promise<string | null> {
    const fromIdb = await idbGet(this.key);
    if (fromIdb != null) return fromIdb;
    // Migrate any pre-existing localStorage blob into IndexedDB, once.
    const legacy = localGet(this.key);
    if (legacy != null) {
      if (await idbPut(this.key, legacy)) localRemove(this.key);
      return legacy;
    }
    return null;
  }

  async save(value: string): Promise<void> {
    if (this.idbOk && (await idbPut(this.key, value))) {
      localSet(this.key, value); // keep a localStorage mirror as a safety net
      return;
    }
    this.idbOk = false; // IndexedDB failed — stick with localStorage for the session
    localSet(this.key, value);
  }
}
