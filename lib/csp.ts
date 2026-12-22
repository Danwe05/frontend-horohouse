/**
 * Content-Security-Policy for every page. Scripts only run if they carry this request's nonce
 * (Next adds it to its own scripts) or were loaded by such a script ('strict-dynamic', for
 * Google Analytics and Google Maps). A script injected into a page has no nonce and is blocked.
 * 'unsafe-inline' and https: after the nonce are ignored by current browsers; they only keep
 * very old browsers working.
 */
export function buildCsp(nonce: string): string {
  const dev = process.env.NODE_ENV !== 'production';
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  let apiOrigin = '';
  let apiWs = '';
  try {
    const u = new URL(api);
    apiOrigin = u.origin;
    apiWs = `${u.protocol === 'https:' ? 'wss:' : 'ws:'}//${u.host}`;
  } catch { /* keep empty */ }

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", "'unsafe-inline'", 'https:', ...(dev ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    // Listing photos, avatars and map tiles come from many hosts; images can't run code
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    'connect-src': [
      "'self'", apiOrigin, apiWs,
      // The API's future same-site address (cookie sessions)
      'https://api.horohouse.com', 'wss://api.horohouse.com',
      'https://api.maptiler.com', 'https://*.maptiler.com',
      'https://nominatim.openstreetmap.org', 'https://ipapi.co', 'https://api.bigdatacloud.net',
      'https://maps.googleapis.com', 'https://*.googleapis.com',
      // Google Analytics sends its hits to all of these
      'https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://analytics.google.com',
      'https://*.analytics.google.com', 'https://www.google.com', 'https://stats.g.doubleclick.net',
      'https://vitals.vercel-insights.com',
      ...(dev ? ['ws:', 'http://localhost:*'] : []),
    ].filter(Boolean),
    // Embeds: Google Maps (contact page), YouTube and Kuula tours. A host can't frame another site.
    'frame-src': ['https://www.google.com', 'https://www.youtube-nocookie.com', 'https://www.youtube.com', 'https://kuula.co'],
    'worker-src': ["'self'", 'blob:'],
    'child-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  const policy = Object.entries(directives).map(([k, v]) => `${k} ${v.join(' ')}`).join('; ');
  return dev ? policy : `${policy}; upgrade-insecure-requests`;
}
