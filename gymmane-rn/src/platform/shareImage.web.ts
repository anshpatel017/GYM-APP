/**
 * Web half: there is no share sheet to hand a file to, so the card downloads.
 * react-native-svg's web build implements `toDataURL` over a canvas, so the
 * same call works here.
 */
// Imported from the variant-free file; `./shareImage` resolves back to this
// module on web (see shareImageShared.ts).
import { SHARE_PIXEL_RATIO, shareFileName, type ShareTarget } from './shareImageShared';

export {
  shareFileName,
  SHARE_PIXEL_RATIO,
  captureScale,
  type ShareTarget,
} from './shareImageShared';

export async function shareCardImage(t: ShareTarget): Promise<boolean> {
  try {
    const svg = t.svg as {
      toDataURL?: (cb: (b64: string) => void, opts?: { width: number; height: number }) => void;
    } | null;
    if (svg == null || typeof svg.toDataURL !== 'function') return false;
    const toDataURL = svg.toDataURL.bind(svg);

    const base64 = await new Promise<string | null>((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, 8000);
      toDataURL(
        (b64: string) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(b64 == null || b64.length === 0 ? null : b64);
        },
        {
          width: Math.round(t.width * SHARE_PIXEL_RATIO),
          height: Math.round(t.height * SHARE_PIXEL_RATIO),
        },
      );
    });
    if (base64 == null) return false;

    const a = document.createElement('a');
    a.href = `data:image/png;base64,${base64}`;
    a.download = shareFileName(t.kind);
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}
