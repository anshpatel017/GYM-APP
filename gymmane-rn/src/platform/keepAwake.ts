/**
 * Platform-neutral contract for holding the screen awake.
 * keepAwake.native.ts / keepAwake.web.ts hold the implementations.
 */
export async function setKeepAwake(_on: boolean, _tag: string): Promise<void> {
  // no-op: Node/tests
}
