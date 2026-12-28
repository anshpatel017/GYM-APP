interface ClipboardLike {
  readText?: () => Promise<string>;
  writeText?: (text: string) => Promise<void>;
}

/** Web: the async clipboard API, which needs the user's permission. */
export async function readClipboardText(): Promise<string | null> {
  try {
    const nav = (globalThis as { navigator?: { clipboard?: ClipboardLike } }).navigator;
    const clip = nav?.clipboard;
    if (clip?.readText == null) return null;
    return await clip.readText.call(clip);
  } catch {
    // denied, or no permission prompt in this context
    return null;
  }
}

/** Web: the async clipboard API again, which needs a user gesture. */
export async function writeClipboardText(text: string): Promise<boolean> {
  try {
    const nav = (globalThis as { navigator?: { clipboard?: ClipboardLike } }).navigator;
    const clip = nav?.clipboard;
    if (clip?.writeText == null) return false;
    await clip.writeText.call(clip, text);
    return true;
  } catch {
    return false;
  }
}

/** Web: a hidden <input type="file"> reading the chosen file as text. */
export async function pickTextFile(): Promise<string | null> {
  try {
    const doc = (globalThis as unknown as { document?: Document }).document;
    if (doc == null) return null;
    return await new Promise<string | null>((resolve) => {
      const input = doc.createElement('input');
      input.type = 'file';
      input.accept = '.json,.txt,.csv,text/plain,application/json';
      input.onchange = () => {
        const file = input.files?.[0];
        if (file == null) {
          resolve(null);
          return;
        }
        void file.text().then(resolve, () => resolve(null));
      };
      input.oncancel = () => resolve(null);
      input.click();
    });
  } catch {
    return null;
  }
}

export type { PickedAudio } from './clipboard';

export async function pickAudioFile(): Promise<null> {
  return null;
}
