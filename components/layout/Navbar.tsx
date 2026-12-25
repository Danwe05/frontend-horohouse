'use client';

// Top bar for visitor pages, in the app's black-and-grey look: logo, category tabs with the 3D
// illustrations, and the account menu. On phones a bottom tab bar mirrors the app's tabs.
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Globe, Heart, Luggage, Menu, MessageSquare, Search, UserCircle2 } from '@/components/icons';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useStudentMode } from '@/contexts/StudentModeContext';
import { getLocalizedHref } from '@/lib/i18n';
import LanguageCurrencyModal from '@/components/layout/LanguageCurrencyModal';
import NotificationDropdown from '@/components/notifications/NotificationDropdown';
import { Art } from '@/components/brand/Art';
import { MODES, modeOf, openSearch, readQuery, type Mode, type Query } from '@/lib/listing-search';
import { cn } from '@/lib/utils';

const TEXT = {
  en: {
    listYourPlace: 'List your place',
    logIn: 'Log in', signUp: 'Sign up', help: 'Help centre', messages: 'Messages', trips: 'Trips', wishlists: 'Wishlists',
    dashboard: 'Dashboard', account: 'Account', hallBookings: 'Hall bookings', essentials: 'Essentials', languages: 'Languages',
    campusOn: 'Campus mode: on', campusOff: 'Campus mode: off', logOut: 'Log out', explore: 'Explore', profile: 'Profile',
    language: 'Language and currency', menu: 'Open the menu',
  },
  fr: {
    listYourPlace: 'Publier un logement',
    logIn: 'Connexion', signUp: 'Inscription', help: 'Centre d’aide', messages: 'Messages', trips: 'Voyages', wishlists: 'Favoris',
    dashboard: 'Tableau de bord', account: 'Compte', hallBookings: 'Réservations de salles', essentials: 'Essentiels', languages: 'Langues',
    campusOn: 'Mode campus : activé', campusOff: 'Mode campus : désactivé', logOut: 'Déconnexion', explore: 'Explorer', profile: 'Profil',
    language: 'Langue et devise', menu: 'Ouvrir le menu',
  },
};
type T = typeof TEXT.en;

const stripLocale = (p: string | null) => (p ?? '/').replace(/^\/(en|fr|ar)(?=\/|$)/, '') || '/';

// Pages with their own bar at the bottom of the screen: no tab bar there
const NO_TAB_BAR = [/^\/properties\/.+/, /^\/reserve\/.+/, /^\/payment/, /^\/essentials\/cart/, /^\/languages\/[^/]+\/(play|story)/, /^\/students\/scholarships\/.+/];

/** The app's categories. The one clicked lights up at once, before its page is there. */
function Categories({ path, query }: { path: string; query: Query }) {
  const { language } = useLanguage();
  const router = useRouter();
  const here: Mode | null = path === '/properties' ? modeOf(query) : path.startsWith('/students') ? 'student' : path.startsWith('/hall-bookings') ? 'event_hall' : null;
  const [clicked, setClicked] = useState<Mode | null>(null);
  useEffect(() => { setClicked(null); }, [here, path]);
  const active = clicked ?? here;
  return MODES.map((m) => {
    const on = active === m.key;
    const to = getLocalizedHref(m.href, language);
    return (
      <Link
        key={m.key}
        href={to}
        aria-current={on ? 'page' : undefined}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          if (m.key !== here) setClicked(m.key);
          if (path === '/properties' && m.key !== 'student') { e.preventDefault(); openSearch(router, to); }
        }}
        className={cn(
          'group relative flex h-[64px] items-center gap-1.5 whitespace-nowrap rounded-2xl px-2.5 text-[14px] transition-colors xl:gap-2 xl:px-3.5 xl:text-[15px]',
          on ? 'font-semibold text-ink' : 'font-medium text-ink-muted hover:bg-surface-alt hover:text-ink',
        )}
      >
        <Art name={m.art} size={34} priority className="transition-transform duration-200 group-hover:scale-110" />
        {language === 'fr' ? m.fr : m.en}
        <span className={cn('absolute inset-x-3.5 bottom-1 h-[2px] rounded-full bg-ink transition-opacity', on ? 'opacity-100' : 'opacity-0')} />
      </Link>
    );
  });
}
function LiveCategories({ path }: { path: string }) {
  const params = useSearchParams();
  return <Categories path={path} query={readQuery(Object.fromEntries(params?.entries() ?? []))} />;
}

// showOnlyWhenAuthenticated is kept for the Messages page, which draws the bar itself
export default function Navbar(_props: { showOnlyWhenAuthenticated?: boolean } = {}) {
  const { user, isAuthenticated, logout } = useAuth();
  const { language } = useLanguage();
  const t = language === 'fr' ? TEXT.fr : TEXT.en;
  const { isStudentMode, toggleStudentMode } = useStudentMode();
  const router = useRouter();
  const pathname = usePathname();
  const path = stripLocale(pathname);

  const [scrolled, setScrolled] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  // A listing and its reservation fill the phone screen, with their own back button (like the app)
  const phoneFullScreen = /^\/(properties|reserve)\/.+/.test(path);
  const showTabBar = !NO_TAB_BAR.some((r) => r.test(path));
  useEffect(() => {
    document.body.classList.toggle('has-tab-bar', showTabBar);
    return () => document.body.classList.remove('has-tab-bar');
  }, [showTabBar]);

  const href = (h: string) => getLocalizedHref(h, language);
  const go = (h: string) => router.push(href(h));
  const authed = mounted && isAuthenticated;
  const canList = !authed || ['agent', 'host', 'landlord', 'admin'].includes(user?.role ?? '');
  const displayName = user?.name || '';
  const initial = (displayName || user?.email || '?').charAt(0).toUpperCase();

  const handleLogout = async () => {
    try { await logout(); } finally { go('/auth/login'); }
  };
  const listYourPlace = () => go(authed ? '/dashboard/propertyForm' : '/auth/login');

  const item = 'cursor-pointer rounded-xl px-4 py-3 text-[15px] text-ink focus:bg-surface-hover';

  return (
    <>
      <header
        className={cn(
          phoneFullScreen && 'max-md:hidden',
          'fixed inset-x-0 top-0 z-50 h-[80px] bg-white/95 backdrop-blur-md transition-[border-color,box-shadow] duration-200',
          scrolled ? 'border-b border-line shadow-[0_1px_0_rgba(0,0,0,0.02)]' : 'border-b border-transparent',
        )}
      >
        <div className="mx-auto flex h-full max-w-[1440px] items-center gap-4 px-5 md:px-10">
          {/* Logo */}
          <Link href={href('/')} className="flex shrink-0 items-center" aria-label="HoroHouse">
            <img src="/logoHoroHouseBleueOrdinateur.png" alt="HoroHouse" className="h-9 w-auto md:h-10" />
          </Link>

          {/* Categories with the app's 3D illustrations */}
          <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex xl:gap-2" aria-label="Categories">
            <Suspense fallback={<Categories path={path} query={{}} />}><LiveCategories path={path} /></Suspense>
          </nav>

          {/* Actions */}
          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            {canList && (
              <button onClick={listYourPlace} className="hidden h-10 items-center whitespace-nowrap rounded-full px-4 text-[15px] font-semibold text-ink transition-colors hover:bg-surface-hover md:flex lg:hidden xl:flex">
                {t.listYourPlace}
              </button>
            )}
            <button onClick={() => setLangOpen(true)} aria-label={t.language} className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-hover">
              <Globe className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
            {authed && (
              <div className="relative hidden md:block">
                <NotificationDropdown />
              </div>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={t.menu}
                className="ml-1 flex items-center gap-3 rounded-full border border-line-strong bg-white py-1.5 pl-3.5 pr-1.5 transition-shadow duration-200 hover:shadow-soft focus:outline-none data-[state=open]:shadow-soft"
              >
                <Menu className="h-4 w-4 text-ink" strokeWidth={2.25} />
                {authed ? (
                  <Avatar className="h-8 w-8 bg-ink">
                    {user?.profilePicture && <AvatarImage src={user.profilePicture} alt="" />}
                    <AvatarFallback className="bg-ink text-[13px] font-semibold text-white">{initial}</AvatarFallback>
                  </Avatar>
                ) : (
                  <UserCircle2 className="h-8 w-8 text-ink-muted" strokeWidth={1.25} />
                )}
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" sideOffset={10} className="w-[260px] rounded-2xl border-line p-2">
                {authed ? (
                  <>
                    <div className="px-4 py-3">
                      <p className="truncate text-[15px] font-semibold text-ink">{displayName}</p>
                      <p className="truncate text-[13px] text-ink-muted">{user?.email || user?.phoneNumber}</p>
                    </div>
                    <DropdownMenuSeparator className="mx-2 bg-line" />
                    <DropdownMenuItem onClick={() => go('/dashboard/message')} className={cn(item, 'font-semibold')}>{t.messages}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go('/trips')} className={cn(item, 'font-semibold')}>{t.trips}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go('/wishlists')} className={cn(item, 'font-semibold')}>{t.wishlists}</DropdownMenuItem>
                    <DropdownMenuSeparator className="mx-2 bg-line" />
                    <DropdownMenuItem onClick={() => go('/dashboard')} className={item}>{t.dashboard}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go('/hall-bookings')} className={item}>{t.hallBookings}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go('/essentials')} className={item}>{t.essentials}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go('/languages')} className={item}>{t.languages}</DropdownMenuItem>
                    {user?.role === 'student' && (
                      <DropdownMenuItem onClick={toggleStudentMode} className={item}>{isStudentMode ? t.campusOn : t.campusOff}</DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => go('/account')} className={item}>{t.account}</DropdownMenuItem>
                    <DropdownMenuSeparator className="mx-2 bg-line" />
                    {canList && <DropdownMenuItem onClick={listYourPlace} className={cn(item, 'md:hidden lg:flex xl:hidden')}>{t.listYourPlace}</DropdownMenuItem>}
                    <DropdownMenuItem onClick={() => go('/support')} className={item}>{t.help}</DropdownMenuItem>
                    <DropdownMenuItem onClick={handleLogout} className={item}>{t.logOut}</DropdownMenuItem>
                  </>
                ) : (
                  <>
                    <DropdownMenuItem onClick={() => go('/auth/login')} className={cn(item, 'font-semibold')}>{t.logIn}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go('/auth/register')} className={item}>{t.signUp}</DropdownMenuItem>
                    <DropdownMenuSeparator className="mx-2 bg-line" />
                    <DropdownMenuItem onClick={listYourPlace} className={item}>{t.listYourPlace}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go('/support')} className={item}>{t.help}</DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

      </header>

      {showTabBar && <MobileTabBar t={t} path={path} authed={authed} href={href} />}

      <LanguageCurrencyModal isOpen={langOpen} onClose={() => setLangOpen(false)} />
    </>
  );
}

function MobileTabBar({ t, path, authed, href }: { t: T; path: string; authed: boolean; href: (h: string) => string }) {
  const tabs = [
    { key: 'explore', label: t.explore, to: '/', icon: Search, active: path === '/' || path.startsWith('/properties') || path.startsWith('/students') },
    { key: 'wishlists', label: t.wishlists, to: '/wishlists', icon: Heart, active: path.startsWith('/wishlists') },
    { key: 'trips', label: t.trips, to: '/trips', icon: Luggage, active: path.startsWith('/trips') },
    { key: 'messages', label: t.messages, to: authed ? '/dashboard/message' : '/auth/login', icon: MessageSquare, active: path.startsWith('/dashboard/message') },
    { key: 'profile', label: authed ? t.profile : t.logIn, to: authed ? '/account' : '/auth/login', icon: UserCircle2, active: path.startsWith('/account') || path.startsWith('/auth') },
  ];
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-md items-stretch justify-around">
        {tabs.map(({ key, label, to, icon: Icon, active }) => (
          <li key={key} className="flex-1">
            <Link
              href={href(to)}
              aria-current={active ? 'page' : undefined}
              className={cn('flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors', active ? 'text-ink' : 'text-ink-faint')}
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.25 : 1.75} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
