/**
 * A ?redirect= value we can follow: a path on this site only. "https://evil.com",
 * "//evil.com", "/\evil.com" and "javascript:..." all fall back, so a link to our real
 * login page can't send people to another site once they've signed in.
 */
export function safeRedirect(raw: string | null | undefined, fallback: string): string {
  const v = String(raw ?? '').trim();
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || /[\u0000-\u001f]/.test(v)) return fallback;
  try {
    // Resolve against a dummy origin: anything that ends up elsewhere is refused
    const u = new URL(v, 'https://horohouse.invalid');
    if (u.origin !== 'https://horohouse.invalid') return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
