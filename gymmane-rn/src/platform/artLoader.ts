/**
 * Platform-neutral contract for reading an art asset's text. The real
 * implementations live in artLoader.web.ts / artLoader.native.ts; this file is
 * what every other module imports, so neither adapter can import itself
 * through Metro's platform resolution.
 */
export type ArtModule = number;

export async function loadArtText(_mod: ArtModule): Promise<string | null> {
  return null;
}
