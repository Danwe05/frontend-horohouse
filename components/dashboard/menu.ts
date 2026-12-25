// What each role finds in the dashboard menu, in the order of the app's tabs: the day first,
// then listings, then money.
import {
  Activity, BarChart3, Bell, BookOpen, Building2, Calculator, CalendarCheck, CalendarDays, CalendarRange,
  CreditCard, FileText, Flag, Footprints, GraduationCap, Heart, Home, IdCard, Inbox,
  KeyRound, Languages, LayoutGrid, LifeBuoy, MessageCircle, MessageSquare, Newspaper, PartyPopper, PenLine, Plus, Search,
  Send, Settings2, ShieldCheck, ShoppingBag, Star, Tags, TrendingUp, Undo2,
  UserCheck, UserPlus, Users, UsersRound, Wallet, Wrench, Zap, type AppIcon,
} from '@/components/icons';
import { ruleFor, type MenuRole, type TeamArea } from '@/lib/access';

export type { MenuRole };
export interface MenuItem { key: string; icon: AppIcon; path: string }
export interface MenuGroup { key: string; items: MenuItem[] }

const i = (key: string, icon: AppIcon, path: string): MenuItem => ({ key, icon, path });

const home = i('home', LayoutGrid, '/dashboard');
const messages = i('messages', MessageCircle, '/dashboard/message');
const inquiries = i('inquiries', Inbox, '/dashboard/inquiry');
const notifications = i('notifications', Bell, '/dashboard/notifications');
const listings = i('listings', Building2, '/dashboard/property');
const addListing = i('addListing', Plus, '/dashboard/propertyForm');
const boosts = i('boosts', Zap, '/dashboard/boosts');
const earnings = i('earnings', Wallet, '/dashboard/earnings');
const plan = i('plan', Star, '/dashboard/subscriptions');
const billing = i('billing', CreditCard, '/account/payments');
const tools = i('hostTools', Wrench, '/dashboard/host-tools');
const analytics = i('analytics', BarChart3, '/dashboard/analytics');
const viewings = i('viewings', Footprints, '/dashboard/appointments');
const leases = i('leases', FileText, '/dashboard/leases');
const split = i('splitRent', Calculator, '/dashboard/split-rent');
const leads = i('leads', UserPlus, '/dashboard/leads');
const stays = i('reservations', CalendarCheck, '/dashboard/host/bookings');
const calendar = i('calendar', CalendarDays, '/dashboard/host/calendar');
const halls = i('halls', PartyPopper, '/hall-bookings');
const reviews = i('reviews', MessageSquare, '/dashboard/reviews');
const saved = i('wishlists', Heart, '/wishlists');
const searches = i('savedSearches', Search, '/dashboard/saved-searches');
const trips = i('trips', CalendarRange, '/trips');

const ADMIN: MenuGroup[] = [
  { key: 'g_manage', items: [
    i('aUsers', Users, '/dashboard/admin/users'), i('aIds', UserCheck, '/dashboard/admin/identities'), i('aListings', Building2, '/dashboard/admin/properties'), i('aStudents', IdCard, '/dashboard/admin/students'),
    i('aBookings', CalendarCheck, '/dashboard/admin/bookings'), i('aFinances', Wallet, '/dashboard/admin/finances'), i('aWithdrawals', Undo2, '/dashboard/admin/withdrawals'),
  ] },
  { key: 'g_cases', items: [
    i('aIssues', Flag, '/dashboard/admin/issues'), i('aReports', ShieldCheck, '/dashboard/admin/reports'), i('aSupport', LifeBuoy, '/dashboard/admin/support'),
  ] },
  { key: 'g_content', items: [
    i('aScholarships', GraduationCap, '/dashboard/admin/scholarships'), i('aLanguages', Languages, '/dashboard/admin/languages'),
    i('aEssentials', ShoppingBag, '/dashboard/admin/essentials'), i('aArticles', Newspaper, '/dashboard/insights'),
    i('aAuthors', PenLine, '/dashboard/insights/authors'), i('aCategories', Tags, '/dashboard/insights/categories'),
  ] },
  { key: 'g_tools', items: [
    i('aPublish', KeyRound, '/dashboard/admin/publish-for-host'), i('aNotify', Send, '/dashboard/admin/notifications'),
    i('aTeam', UsersRound, '/dashboard/admin/team'), analytics,
    i('aHealth', Activity, '/dashboard/admin/health'), i('aLogs', BookOpen, '/dashboard/admin/logs'),
  ] },
];

const myLease: MenuGroup = { key: 'g_lease', items: [leases, split] };

export function menuFor(role: MenuRole, opts: { hasLease?: boolean; can: (a: TeamArea) => boolean; isOwner: boolean }): MenuGroup[] {
  const lease = opts.hasLease ? [myLease] : [];
  // Team members: only the admin pages of their areas (lib/access.ts), under their own menu
  const team = opts.isOwner ? [] : ADMIN.flatMap((g) => g.items).filter((x) => { const r = ruleFor(x.path); return r.kind === 'area' && opts.can(r.area); });
  const extra: MenuGroup[] = team.length ? [{ key: 'g_team', items: team }] : [];
  switch (role) {
    case 'admin': return [{ key: '', items: [home, messages, notifications] }, ...ADMIN];
    case 'host': return [
      { key: '', items: [home, calendar, stays, messages, inquiries] },
      { key: 'g_listings', items: [listings, addListing, halls, reviews, boosts] },
      { key: 'g_money', items: [earnings, plan, billing, analytics, tools] }, ...extra,
    ];
    case 'landlord': return [
      { key: '', items: [home, viewings, messages, inquiries] },
      { key: 'g_listings', items: [listings, addListing, halls, reviews, boosts] },
      { key: 'g_tenants', items: [i('tenants', Users, '/dashboard/tenants'), leases, split, leads] },
      { key: 'g_stays', items: [stays, calendar] },
      { key: 'g_money', items: [earnings, plan, billing, analytics, tools] }, ...extra,
    ];
    case 'agent': return [
      { key: '', items: [home, viewings, leads, leases, messages, inquiries] },
      { key: 'g_listings', items: [listings, addListing, halls, reviews, boosts] },
      { key: 'g_stays', items: [stays, calendar] },
      { key: 'g_money', items: [earnings, plan, billing, analytics, tools] }, ...extra,
    ];
    case 'student': return [
      { key: '', items: [home, trips, viewings, messages, inquiries, saved, searches] },
      { key: 'g_campus', items: [
        i('housing', Home, '/students'), i('roommates', UsersRound, '/students/roommates'), i('scholarships', GraduationCap, '/students/scholarships'),
        i('essentials', ShoppingBag, '/essentials'), i('languages', Languages, '/languages'), i('studentId', IdCard, '/account/student'),
      ] }, ...lease, ...extra,
    ];
    default: return [{ key: '', items: [home, trips, viewings, messages, inquiries, saved, searches] }, ...lease, ...extra];
  }
}

export const MENU_BOTTOM: MenuItem[] = [i('help', LifeBuoy, '/dashboard/support'), i('account', Settings2, '/account')];

export const MENU_TEXT = {
  en: {
    home: 'Dashboard', messages: 'Messages', inquiries: 'Inquiries', notifications: 'Notifications', listings: 'Your listings', addListing: 'Add a listing', boosts: 'Boost a listing',
    earnings: 'Earnings', plan: 'Your plan', billing: 'Payments', hostTools: 'Host tools', analytics: 'Analytics', viewings: 'Viewings', leases: 'Leases', splitRent: 'Split the rent', leads: 'Leads',
    reservations: 'Reservations', calendar: 'Calendar', halls: 'Hall bookings', wishlists: 'Wishlists', savedSearches: 'Saved searches', trips: 'Trips',
    reviews: 'Reviews', tenants: 'Tenants', promotions: 'Promotions', pricing: 'Price advice', referrals: 'Referrals', housing: 'Student homes', roommates: 'Roommates', scholarships: 'Scholarships',
    essentials: 'Essential kits', languages: 'Languages', studentId: 'Student card', help: 'Help', account: 'Account settings',
    aUsers: 'Users', aListings: 'Listings', aStudents: 'Students', aBookings: 'Bookings', aFinances: 'Finances', aWithdrawals: 'Withdrawals', aIssues: 'Stay problems', aReports: 'Reports', aSupport: 'Support inbox',
    aScholarships: 'Scholarships', aLanguages: 'Language courses', aEssentials: 'Essential kits', aArticles: 'Articles', aAuthors: 'Authors', aCategories: 'Categories',
    aPublish: 'Publish for a host', aNotify: 'Send a notification', aTeam: 'Team', aHealth: 'System health', aLogs: 'Activity log', aIds: 'Identity checks',
    g_manage: 'Manage', g_cases: 'Reports and problems', g_content: 'Content', g_tools: 'Tools', g_team: 'HoroHouse team', g_listings: 'Listings', g_money: 'Money', g_tenants: 'Tenants',
    g_stays: 'Short stays', g_campus: 'Campus', g_lease: 'Your lease',
    search: 'Search your dashboard', add: 'Create listing', toSite: 'Go to HoroHouse', profile: 'Profile', logout: 'Log out', switchRole: 'Change how you use HoroHouse', menu: 'Menu',
    language: 'Language and currency', roleTitle: 'How do you use HoroHouse?', roleSub: 'Your listings, bookings and messages stay. Only your menu and tools change.', switch: 'Switch', switchFailed: 'Couldn’t switch. Try again.', switched: 'Done',
    r_registered_user: 'Traveller', r_registered_user_sub: 'Find a home, a stay or a hall', r_host: 'Host', r_host_sub: 'Rent by the night or rent out a hall',
    r_landlord: 'Landlord', r_landlord_sub: 'Rent by the month and follow your tenants', r_agent: 'Agent', r_agent_sub: 'Rent out homes for others and follow your clients',
    r_student: 'Student', r_student_sub: 'Rooms near campus, roommates and scholarships', r_admin: 'Administrator', r_guest: 'Traveller',
  },
  fr: {
    home: 'Tableau de bord', messages: 'Messages', inquiries: 'Demandes', notifications: 'Notifications', listings: 'Vos annonces', addListing: 'Ajouter une annonce', boosts: 'Booster une annonce',
    earnings: 'Revenus', plan: 'Votre formule', billing: 'Facturation', hostTools: 'Outils hôte', analytics: 'Statistiques', viewings: 'Visites', leases: 'Baux', splitRent: 'Partager le loyer', leads: 'Prospects',
    reservations: 'Réservations', calendar: 'Calendrier', halls: 'Réservations de salles', wishlists: 'Favoris', savedSearches: 'Recherches enregistrées', trips: 'Voyages',
    reviews: 'Commentaires', tenants: 'Locataires', promotions: 'Promotions', pricing: 'Conseil de prix', referrals: 'Parrainages', housing: 'Logements étudiants', roommates: 'Colocataires', scholarships: 'Bourses',
    essentials: 'Kits essentiels', languages: 'Langues', studentId: 'Carte étudiante', help: 'Aide', account: 'Paramètres du compte',
    aUsers: 'Utilisateurs', aListings: 'Annonces', aStudents: 'Étudiants', aBookings: 'Réservations', aFinances: 'Finances', aWithdrawals: 'Retraits', aIssues: 'Problèmes de séjour', aReports: 'Signalements', aSupport: 'Messagerie support',
    aScholarships: 'Bourses', aLanguages: 'Cours de langues', aEssentials: 'Kits essentiels', aArticles: 'Articles', aAuthors: 'Auteurs', aCategories: 'Catégories',
    aPublish: 'Publier pour un hôte', aNotify: 'Envoyer une notification', aTeam: 'Équipe', aHealth: 'État du système', aLogs: 'Journal d’activité', aIds: 'Identités à vérifier',
    g_manage: 'Gérer', g_cases: 'Signalements et problèmes', g_content: 'Contenu', g_tools: 'Outils', g_team: 'Équipe HoroHouse', g_listings: 'Annonces', g_money: 'Argent', g_tenants: 'Locataires',
    g_stays: 'Courts séjours', g_campus: 'Campus', g_lease: 'Votre bail',
    search: 'Chercher dans le tableau de bord', add: 'Créer une annonce', toSite: 'Aller sur HoroHouse', profile: 'Profil', logout: 'Se déconnecter', switchRole: 'Changer d’usage de HoroHouse', menu: 'Menu',
    language: 'Langue et devise', roleTitle: 'Comment utilisez-vous HoroHouse ?', roleSub: 'Vos annonces, réservations et messages restent. Seuls votre menu et vos outils changent.', switch: 'Changer', switchFailed: 'Le changement a échoué. Réessayez.', switched: 'C’est fait',
    r_registered_user: 'Voyageur', r_registered_user_sub: 'Trouver un logement, un séjour ou une salle', r_host: 'Hôte', r_host_sub: 'Louer à la nuit ou louer une salle',
    r_landlord: 'Propriétaire', r_landlord_sub: 'Louer au mois et suivre vos locataires', r_agent: 'Agent', r_agent_sub: 'Louer pour d’autres et suivre vos clients',
    r_student: 'Étudiant', r_student_sub: 'Chambres près du campus, colocataires et bourses', r_admin: 'Administrateur', r_guest: 'Voyageur',
  },
} as const;
export type MenuWord = keyof typeof MENU_TEXT.en;

/** "/fr/dashboard/leads" → "/dashboard/leads" */
export const plainPath = (p: string | null) => (p ?? '/').replace(/^\/(en|fr|ar)(?=\/|$)/, '') || '/';

/** The entry the page belongs to: the longest path that matches */
export function activePath(path: string, groups: MenuGroup[]): string | null {
  const all = [...groups.flatMap((g) => g.items), ...MENU_BOTTOM].map((x) => x.path);
  const hits = all.filter((p) => path === p || (p !== '/dashboard' && path.startsWith(`${p}/`)));
  return hits.sort((a, b) => b.length - a.length)[0] ?? null;
}

// Pages reached from another page, with no line of their own in the menu
const MORE_TITLES: [string, string, string][] = [
  ['/dashboard/bookings', 'Reservation', 'Réservation'], ['/dashboard/hall-form', 'Event hall', 'Salle de fête'], ['/dashboard/reviews', 'Reviews', 'Commentaires'],
  ['/dashboard/property/edit', 'Edit a listing', 'Modifier une annonce'], ['/dashboard/insights/new', 'Write an article', 'Écrire un article'],
  ['/dashboard/search', 'Search', 'Recherche'], ['/dashboard/tenants', 'Tenants', 'Locataires'], ['/dashboard/support', 'Help', 'Aide'],
];

/** The name of a dashboard page for the browser tab: the menu line it belongs to */
export function dashboardTitle(path: string, lang: 'en' | 'fr'): string {
  const p = plainPath(path);
  const known: [string, string][] = [
    ...[...ADMIN.flatMap((g) => g.items), home, messages, inquiries, notifications, listings, addListing, boosts, earnings, plan, tools, analytics, viewings, leases, split, leads, stays, calendar, searches]
      .map((x): [string, string] => [x.path, MENU_TEXT[lang][x.key as MenuWord]]),
    ...MORE_TITLES.map(([at, en, fr]): [string, string] => [at, lang === 'fr' ? fr : en]),
  ];
  return known.filter(([at]) => p === at || (at !== '/dashboard' && p.startsWith(`${at}/`))).sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? MENU_TEXT[lang].home;
}
