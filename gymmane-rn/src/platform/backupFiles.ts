/**
 * Web file download / pick for backups. Uses the DOM only on web (guarded, with
 * casts so no DOM lib is required). backupFiles.native.ts holds the device
 * implementation: a cache file handed to the system share sheet, and the
 * document picker for reading one back.
 *
 * downloadBytes is async because sharing on device is; on web it still resolves
 * immediately.
 */
import { Platform } from 'react-native';

interface AnyEl {
  href?: string;
  download?: string;
  type?: string;
  accept?: string;
  files?: ArrayLike<{ arrayBuffer(): Promise<ArrayBuffer> }>;
  onchange?: () => void;
  click(): void;
}
interface DomGlobal {
  document?: { createElement(tag: string): AnyEl; body: { appendChild(n: AnyEl): void; removeChild(n: AnyEl): void } };
  Blob?: new (parts: Array<ArrayBufferView | ArrayBuffer>, opts?: { type?: string }) => object;
  URL?: { createObjectURL(b: object): string; revokeObjectURL(u: string): void };
}
const g = globalThis as unknown as DomGlobal;

export function canUseFiles(): boolean {
  return Platform.OS === 'web' && typeof g.document !== 'undefined' && g.Blob != null && g.URL != null;
}

export async function downloadBytes(
  name: string,
  bytes: Uint8Array,
  mime = 'application/zip',
): Promise<boolean> {
  if (!canUseFiles() || g.document == null || g.Blob == null || g.URL == null) return false;
  try {
    const blob = new g.Blob([bytes], { type: mime });
    const url = g.URL.createObjectURL(blob);
    const a = g.document.createElement('a');
    a.href = url;
    a.download = name;
    g.document.body.appendChild(a);
    a.click();
    g.document.body.removeChild(a);
    setTimeout(() => g.URL?.revokeObjectURL(url), 2000);
    return true;
  } catch {
    return false;
  }
}

export function pickFileBytes(accept: string): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    if (!canUseFiles() || g.document == null) {
      resolve(null);
      return;
    }
    const input = g.document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = (): void => {
      const file = input.files != null && input.files.length > 0 ? input.files[0] : null;
      if (file == null) {
        resolve(null);
        return;
      }
      void file.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)));
    };
    input.click();
  });
}
