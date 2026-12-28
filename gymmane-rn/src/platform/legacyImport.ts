/**
 * Platform-neutral contract for adopting the Flutter build's saved data.
 * Only Android can do this (same package id, same data directory), so the
 * web and fallback implementations return null.
 */
export async function readLegacyFlutterDoc(): Promise<Record<string, unknown> | null> {
  return null;
}
