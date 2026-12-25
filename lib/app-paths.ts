// The phone app's addresses, and the page that shows the same thing here. A link shared from the
// app, a notification or an email made for the app opens the right page instead of "not found".
// Read by the middleware. Addresses that are already the same on both sides are not listed.

const ID = '([a-fA-F0-9]{24})';
type To = string | ((m: RegExpExecArray, q: URLSearchParams) => string);
const tools = (tab: string) => `/dashboard/host-tools?tab=${tab}`;

/** First match wins. The rest of the address's "?…" is kept, except what `use` took. */
const PATHS: [string, To][] = [
  // Listings and people
  ['/property/(?:gallery/)?([^/]+)', (m) => `/properties/${m[1]}`],
  [`/review/agent/${ID}`, (m) => `/host/${m[1]}?review=1`],
  [`/(?:user|users|agents)/${ID}`, (m) => `/host/${m[1]}`],
  ['/(?:explore|modal)', '/properties'],
  ['/(?:home|index)', '/'],
  ['/campus|/student/explore', '/students'],
  ['/favorites', '/wishlists'],
  ['/recently-viewed', '/viewed-properties'],
  // Trips
  ['/bookings?|/payment/method', '/trips'],
  ['/reviews/[^/]+', '/trips'],
  ['/booking/review/([^/]+)|/bookings?/([^/]+)/review', (m, q) => (use(q, 'role') === 'host' ? `/dashboard/host/bookings/${m[1] ?? m[2]}` : `/trips/${m[1] ?? m[2]}`)],
  ['/booking/(?:guide|report)/([^/]+)', (m) => `/trips/${m[1]}`],
  ['/bookings?/([^/]+)', (m) => `/trips/${m[1]}`],
  ['/payment/(?:return|status|waiting)', (_, q) => (q.get('paymentId') ? '/payment/checkout' : '/payment/callback')],
  ['/hall-bookings/hosting', '/hall-bookings?tab=hosting'],
  // Hosting
  ['/host|/landlord', '/dashboard/propertyForm'],
  ['/hosting', '/dashboard'],
  ['/(?:host/(?:edit|rooms)|landlord/student)/([^/]+)', (m) => `/dashboard/property/edit/${m[1]}`],
  ['/host(?:ing)?/bookings?', '/dashboard/host/bookings'],
  ['/host(?:ing)?/bookings?/([^/]+)(?:/review)?', (m) => `/dashboard/host/bookings/${m[1]}`],
  ['/host(?:ing)?/properties|/dashboard/properties', '/dashboard/property'],
  ['/hosting/properties/([^/]+)', (m) => `/properties/${m[1]}`],
  ['/host(?:ing)?/reviews(?:/[^/]+)?', '/dashboard/reviews'],
  ['/host/boost', '/dashboard/boosts'],
  ['/(?:host/)?calendar', '/dashboard/host/calendar'],
  ['/host/check-in-guide/[^/]+', tools('guide')],
  ['/host/co-hosts', tools('cohosts')],
  ['/host/promo-codes', tools('promo')],
  ['/host/messages', tools('messages')],
  ['/host/insights', '/dashboard/analytics'],
  ['/host/subscription', '/dashboard/subscriptions'],
  ['/host/withdraw', '/dashboard/earnings'],
  ['/viewings', '/dashboard/appointments'],
  ['/leads', '/dashboard/leads'],
  ['/leases(/new|/[^/]+)?', (m) => `/dashboard/leases${m[1] ?? ''}`],
  ['/dashboard/inquiries', '/dashboard/inquiry'],
  ['/saved-searches(/[^/]+)?', (m) => `/dashboard/saved-searches${m[1] ?? ''}`],
  // Messages and notifications
  ['/messages|/inbox|/chat', '/dashboard/message'],
  ['/(?:messages|chat)/([^/]+)', (m) => `/dashboard/message?conversation=${encodeURIComponent(m[1])}`],
  ['/notifications', '/dashboard/notifications'],
  // Account
  ['/profile/verify-identity', '/account/identity'],
  ['/settings/(personal-info|security|notifications|payments)', (m) => `/account/${m[1]}`],
  ['/payments', '/account/payments'],
  ['/settings/blocked', '/account/privacy'],
  ['/settings/delete-account', '/account/close'],
  ['/student|/student/ambassador', '/account/student'],
  ['/(?:profile|settings|profile-menu)(?:/[^/]+)?', '/account'],
  ['/student/scholarships(/[^/]+)?', (m) => `/students/scholarships${m[1] ?? ''}`],
  // Help and rules
  ['/support/contact', '/support'],
  ['/support/[^/]+', '/support'],
  ['/legal/privacy', '/privacy'],
  ['/legal/(?:service-)?fees', '/fees'],
  ['/legal/[^/]+', '/terms'],
  // Essentials
  ['/essentials/checkout', '/essentials/cart'],
  ['/essentials/offers', (_, q) => { const kit = use(q, 'templateId'); return kit ? `/essentials/kits/${encodeURIComponent(kit)}` : '/essentials/items'; }],
  ['/essentials/partner/.+', '/essentials/partner'],
  // Languages
  ['/languages/(badges|friends)', (m) => `/languages/league?tab=${m[1]}`],
  ['/languages/(lesson|words|story)', (m, q) => {
    const course = use(q, 'courseId');
    if (!course) return '/languages';
    const at = `/languages/${encodeURIComponent(course)}`;
    if (m[1] !== 'story') return `${at}/${m[1] === 'lesson' ? 'play' : 'words'}`;
    const story = use(q, 'storyId');
    return story ? `${at}/story/${encodeURIComponent(story)}` : at;
  }],
  // Signing in, by the names used in emails and older links
  ['/(?:auth/)?(?:login|signin|sign-in)', '/auth/login'],
  ['/(?:auth/)?(?:register|signup|sign-up)', '/auth/register'],
  ['/(forgot-password|reset-password)', (m) => `/auth/${m[1]}`],
  // The team's pages
  ['/admin-home', '/dashboard'],
  ['/admin-(finances|users)', (m) => `/dashboard/admin/${m[1]}`],
  ['/admin-listings', '/dashboard/admin/properties'],
  ['/admin', '/dashboard'],
  ['/admin/identity', '/dashboard/admin/identities'],
  ['/admin/(support|reports|issues|withdrawals|finances|students)/[^/]+', (m) => `/dashboard/admin/${m[1]}`],
  ['/admin/(.+)', (m) => `/dashboard/admin/${m[1]}`],
];
const RULES = PATHS.map(([p, to]) => [new RegExp(`^(?:${p})$`), to] as const);

const use = (q: URLSearchParams, key: string) => { const v = q.get(key); q.delete(key); return v; };

/** `path` without its language: the page here, with its "?…", or null when the address is fine as it is */
export function fromAppPath(path: string, search = ''): string | null {
  // The app writes its tabs in brackets: /(tabs)/trips
  const p = path.replace(/^\/\((?:tabs|%74abs)\)/i, '').replace(/^\/%28tabs%29/i, '').replace(/\/+$/, '') || '/';
  const q = new URLSearchParams(search);
  for (const [re, to] of RULES) {
    const m = re.exec(p);
    if (!m) continue;
    const [at, own = ''] = (typeof to === 'string' ? to : to(m, q)).split('?');
    new URLSearchParams(own).forEach((v, k) => q.set(k, v));
    const s = q.toString();
    const out = at + (s ? `?${s}` : '');
    return at === path ? null : out;
  }
  return p !== (path.replace(/\/+$/, '') || '/') ? p + search : null;
}
