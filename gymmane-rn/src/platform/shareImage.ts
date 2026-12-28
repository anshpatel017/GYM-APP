/**
 * Platform-neutral contract for handing a rendered share card to the OS,
 * standing in for share_sheet.dart's `_share()`.
 *
 * The pieces every platform needs live in `shareImageShared.ts`, which has no
 * platform variants — see the note there about the self-import cycle this
 * file used to cause.
 *
 * shareImage.native.ts captures the view with our own Kotlin module and opens
 * the chooser; the web seam downloads the PNG instead.
 */
export {
  shareFileName,
  SHARE_PIXEL_RATIO,
  captureScale,
  type ShareTarget,
} from './shareImageShared';

import type { ShareTarget } from './shareImageShared';

/** True when the card was handed over; false when it could not be. */
export async function shareCardImage(_t: ShareTarget): Promise<boolean> {
  return false;
}
