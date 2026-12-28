/**
 * Platform-neutral contract for reading the clipboard and picking a text file.
 * clipboard.web.ts / clipboard.native.ts hold the implementations.
 */
export async function readClipboardText(): Promise<string | null> {
  return null;
}

/**
 * Dart `Clipboard.setData`. The AI-plan screen is built around copying the
 * request out, so this failing is the screen failing.
 */
export async function writeClipboardText(_text: string): Promise<boolean> {
  return false;
}

export async function pickTextFile(): Promise<string | null> {
  return null;
}

/** A picked audio file: its uri and the name the picker reported. */
export type PickedAudio = { uri: string; name: string };

export async function pickAudioFile(): Promise<PickedAudio | null> {
  return null;
}
