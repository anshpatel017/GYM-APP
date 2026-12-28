/** Web: an asset require resolves to a served URL, so fetch it. */
export type ArtModule = number;

function urlFor(mod: ArtModule): string | null {
  const m = mod as unknown as string | { uri?: string; default?: string | { uri?: string } };
  if (typeof m === 'string') return m;
  if (m != null && typeof m === 'object') {
    if (typeof m.uri === 'string') return m.uri;
    if (typeof m.default === 'string') return m.default;
    if (m.default != null && typeof m.default === 'object' && typeof m.default.uri === 'string') {
      return m.default.uri;
    }
  }
  return null;
}

export async function loadArtText(mod: ArtModule): Promise<string | null> {
  const url = urlFor(mod);
  if (url == null) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}
