// The files phones read to open HoroHouse links in the app instead of the browser
// (iPhone universal links, Android app links). Served at /.well-known/… by the routes in
// app/.well-known. Must answer directly: no redirect (iPhones don't follow one).
//
// Two settings on the hosting (nothing secret in either):
//   APPLE_TEAM_ID        Apple Developer → Membership → Team ID, e.g. AB12CD34EF
//   ANDROID_CERT_SHA256  Play Console → Setup → App signing → "App signing key certificate"
//                        SHA-256 fingerprint (AA:BB:…). Several, comma-separated, are fine
//                        (e.g. also the upload key, for test builds installed by hand).
// Until a setting is there, its file answers 404: a file with a wrong value would make the
// phone stop checking for a while.

export const APP_ID = 'com.horohouse.app';

/** The website paths the app opens, with or without a language in front */
const PATHS = ['/property/*', '/host/*', '/properties/*', '/agents/*'];

export function appleAppSiteAssociation(): object | null {
  const team = (process.env.APPLE_TEAM_ID ?? '').trim();
  if (!/^[A-Z0-9]{10}$/.test(team)) return null;
  return {
    applinks: {
      details: [
        {
          appIDs: [`${team}.${APP_ID}`],
          components: [
            ...PATHS.map((p) => ({ '/': p })),
            ...PATHS.map((p) => ({ '/': `/*${p}`, comment: 'with the language, e.g. /en/properties/…' })),
          ],
        },
      ],
    },
  };
}

export function assetLinks(): object[] | null {
  const prints = (process.env.ANDROID_CERT_SHA256 ?? '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  if (!prints.length) return null;
  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: APP_ID, sha256_cert_fingerprints: prints },
    },
  ];
}
