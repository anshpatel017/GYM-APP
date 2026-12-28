/** Web: the document's dir attribute drives CSS logical properties and layout. */
export function applyDirection(rtl: boolean): void {
  try {
    const doc = (globalThis as { document?: { documentElement?: { dir: string; lang: string } } }).document;
    if (doc?.documentElement == null) return;
    doc.documentElement.dir = rtl ? 'rtl' : 'ltr';
  } catch {
    /* no document (SSR / tests) */
  }
}
