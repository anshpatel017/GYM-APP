/**
 * Platform-neutral contract for applying text direction.
 * direction.web.ts / direction.native.ts hold the real implementations; this
 * file is what callers import, so neither adapter self-imports through Metro.
 */
export function applyDirection(_rtl: boolean): void {
  /* no-op fallback */
}
