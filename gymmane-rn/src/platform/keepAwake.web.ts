/**
 * Web: a no-op, matching Dart — ScreenAwake.keepOn returns early on kIsWeb.
 * (The Screen Wake Lock API exists in some browsers, but Flutter does not use
 * it, so neither do we.)
 */
export async function setKeepAwake(_on: boolean, _tag: string): Promise<void> {
  // no-op
}
