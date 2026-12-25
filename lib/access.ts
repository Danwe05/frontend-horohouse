// Who may open which page. One table, read by the site's server (middleware and layouts), by the
// dashboard's gate and by the menu. The API checks every request again on its own.
export type MenuRole = 'regular' | 'student' | 'host' | 'landlord' | 'agent' | 'admin';
export type TeamArea = 'listings' | 'users' | 'verification' | 'issues' | 'reports' | 'support' | 'finance_view'
  | 'finance_refunds' | 'students' | 'content' | 'essentials' | 'notifications' | 'publish_for_host';
export const TEAM_AREAS: TeamArea[] = ['listings', 'users', 'verification', 'issues', 'reports', 'support', 'finance_view',
  'finance_refunds', 'students', 'content', 'essentials', 'notifications', 'publish_for_host'];

/** The person, as the server knows them */
export interface Who { role: string; staffPermissions: string[] }

/** 'owner': admins only. area: admins, and team members given that area. roles: these, and admins. */
export type Rule = { kind: 'owner' } | { kind: 'area'; area: TeamArea } | { kind: 'roles'; roles: MenuRole[] } | { kind: 'signedIn' } | { kind: 'open' };

const owner: Rule = { kind: 'owner' };
const area = (a: TeamArea): Rule => ({ kind: 'area', area: a });
const only = (...roles: MenuRole[]): Rule => ({ kind: 'roles', roles });

const ADMIN_PAGES: Record<string, Rule> = {
  // Anything under these two that isn't named below is for admins only
  '/dashboard/admin': owner,
  '/admin': owner,
  '/dashboard/admin/users': area('users'),
  '/dashboard/admin/identities': area('verification'),
  '/dashboard/admin/properties': area('listings'),
  '/dashboard/admin/students': area('students'),
  '/dashboard/admin/finances': area('finance_view'),
  '/dashboard/admin/bookings': area('finance_view'),
  '/dashboard/admin/withdrawals': area('finance_view'),
  '/dashboard/admin/issues': area('issues'),
  '/dashboard/admin/reports': area('reports'),
  '/dashboard/admin/support': area('support'),
  '/dashboard/admin/scholarships': area('content'),
  '/dashboard/admin/languages': area('content'),
  '/dashboard/admin/essentials': area('essentials'),
  '/dashboard/admin/publish-for-host': area('publish_for_host'),
  '/dashboard/admin/notifications': area('notifications'),
  '/dashboard/insights': area('content'),
};

const OTHER_PAGES: Record<string, Rule> = {
  '/dashboard': { kind: 'signedIn' },
  '/dashboard/host': only('host', 'landlord', 'agent'),
  // Students too: a campus ambassador is paid there (the link is on their student page)
  '/dashboard/earnings': only('host', 'landlord', 'agent', 'student'),
  '/dashboard/boosts': only('host', 'landlord', 'agent'),
  '/dashboard/subscriptions': only('host', 'landlord', 'agent'),
  '/dashboard/host-tools': only('host', 'landlord', 'agent'),
  '/dashboard/analytics': only('host', 'landlord', 'agent'),
  '/dashboard/property': only('host', 'landlord', 'agent'),
  '/dashboard/hall-form': only('host', 'landlord', 'agent'),
  '/dashboard/leads': only('landlord', 'agent'),
  '/dashboard/tenants': only('landlord'),
  '/dashboard/leases/new': only('landlord', 'agent'),
};

const RULES = { ...ADMIN_PAGES, ...OTHER_PAGES };

/** "/fr/dashboard//leads/" → "/dashboard/leads", percent-signs decoded so no spelling gets around a rule */
export function barePath(raw: string): string {
  let p = raw;
  try { p = decodeURIComponent(raw); } catch { /* keep as is */ }
  p = p.replace(/\\/g, '/').replace(/\/{2,}/g, '/').replace(/^\/(en|fr|ar)(?=\/|$)/, '');
  return p.replace(/\/+$/, '') || '/';
}

/** The rule of a page: the longest address it starts with */
function match(path: string): [string, Rule] | null {
  const p = barePath(path);
  const key = Object.keys(RULES).filter((k) => p === k || p.startsWith(`${k}/`)).sort((a, b) => b.length - a.length)[0];
  return key ? [key, RULES[key]] : null;
}

export function ruleFor(path: string): Rule {
  // Coming back from paying, sometimes in another browser
  if (/^\/dashboard\/bookings\/[^/]+\/payment-callback$/.test(barePath(path))) return { kind: 'open' };
  // One viewing is the host's side of it; the list also serves clients, with the visits they asked for
  if (/^\/dashboard\/appointments\/[^/]+$/.test(barePath(path))) return only('host', 'landlord', 'agent');
  return match(path)?.[1] ?? { kind: 'open' };
}

/** Admin side: others get "page not found", not "not for you" */
export const isAdminPage = (path: string) => { const m = match(path); return !!m && m[0] in ADMIN_PAGES; };

export function canOpen(path: string, who: Who | null | undefined): boolean {
  const rule = ruleFor(path);
  if (rule.kind === 'open') return true;
  if (!who) return false;
  if (who.role === 'admin' || rule.kind === 'signedIn') return true;
  if (rule.kind === 'owner') return false;
  if (rule.kind === 'area') return who.staffPermissions.includes(rule.area);
  return (rule.roles as string[]).includes(who.role);
}
