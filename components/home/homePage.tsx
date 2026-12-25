'use client';

// The home page. The category on top (stays, hotels, rent, halls, students) decides every row, like
// the app's home. It stays in the address (?tab=rent), so Back and shared links find it again.
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { quietBtn } from '@/components/account/ui';
import { useLanguage } from '@/contexts/LanguageContext';
import { MODES, type Mode } from '@/lib/listing-search';
import { cn } from '@/lib/utils';
import BecomeHostCTA from './becomeHostCTA';
import CustomersSay from './customersSay';
import HeroSection from './heroSection';
import { homeRows, readyRows, type Row } from './home-rows';
import ListingRow from './ListingRow';
import { ByType, Destinations, StudentLinks } from './more';
import RecentlyViewedProperties from './recentlyViewedProperties';
import { isOurTown, visitorCity } from './visitor-city';
import WhyHoroHouse from './whyHoroHouse';

/** The first rows, already in the page when it arrives: shown at once, and readable by search engines */
export interface FirstRows { mode: Mode; rows: Row[] }

const near = (m: Mode) => { homeRows(m).catch(() => undefined); };

function Rows({ mode, first }: { mode: Mode; first?: FirstRows | null }) {
  const { language } = useLanguage();
  const fr = language === 'fr';
  const given = first?.mode === mode && first.rows.length ? first.rows : null;
  const [rows, setRows] = useState<Row[] | null>(() => given ?? readyRows(mode));
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    const load = () => homeRows(mode).then((r) => { if (live) setRows(r); });
    if (!given) load().catch(() => { if (live) setFailed(true); });
    // The rows that came with the page start with Yaoundé: asked again only for someone in another town
    else void visitorCity().then((c) => { if (live && isOurTown(c) && !given.some((r) => r.key === `in-${c}`)) return load(); }).catch(() => undefined);
    return () => { live = false; };
  }, [mode, again, given]);

  if (failed) {
    return (
      <div className="px-5 py-16 text-center">
        <p className="text-[16px] font-semibold text-ink">{fr ? 'Les logements ne se sont pas chargés.' : 'The homes did not load.'}</p>
        <p className="mt-1 text-[14px] text-ink-muted">{fr ? 'Vérifiez votre connexion et réessayez.' : 'Check your connection and try again.'}</p>
        <button type="button" onClick={() => setAgain((n) => n + 1)} className={cn(quietBtn, 'mt-5')}>{fr ? 'Réessayer' : 'Try again'}</button>
      </div>
    );
  }
  const row = (r: Row) => { const [title, sub] = fr ? r.fr : r.en; return <ListingRow key={r.key} title={title} subtitle={sub} seeAllHref={r.href} items={r.items} loading={false} large={r.large} />; };
  // What sits between the rows, so the page isn't one long list of the same thing
  const middle = mode === 'student' ? <StudentLinks key="links" /> : mode === 'short_term' || mode === 'hotel' ? <Destinations key="towns" /> : null;
  return (
    <>
      <RecentlyViewedProperties mode={mode} />
      {rows ? rows.slice(0, 2).map(row) : [0, 1, 2].map((i) => <ListingRow key={i} title={fr ? 'Chargement…' : 'Loading…'} items={[]} loading large={i === 1} />)}
      {rows && middle}
      {rows?.slice(2, 5).map(row)}
      {rows && (mode === 'short_term' || mode === 'rent') && <ByType mode={mode} />}
      {rows?.slice(5).map(row)}
    </>
  );
}

export default function HomePage({ first }: { first?: FirstRows | null }) {
  const { language } = useLanguage();
  const fr = language === 'fr';
  const asked = useSearchParams()?.get('tab');
  const mode: Mode = MODES.find((m) => m.key === asked)?.key ?? 'short_term';
  const [tabsSeen, setTabsSeen] = useState(true);
  const top = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // The chosen category is never left cut off at the edge of the bar
  useEffect(() => {
    const el = bar.current; const on = el?.querySelector<HTMLElement>('[aria-selected=true]');
    if (el && on) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [mode, tabsSeen]);

  const choose = useCallback((m: Mode) => {
    const to = new URL(window.location.href);
    if (m === 'short_term') to.searchParams.delete('tab'); else to.searchParams.set('tab', m);
    window.history.replaceState(null, '', to.pathname + to.search);
  }, []);
  const chooseBelow = (m: Mode) => {
    choose(m);
    const el = top.current;
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 132 });
  };

  return (
    <>
      <HeroSection mode={mode} onMode={choose} onNear={near} onTabsSeen={setTabsSeen} />
      {/* On phones and tablets the categories follow the page down (computers have them in the menu) */}
      <div className={cn('fixed inset-x-0 top-[79px] z-30 border-b border-line bg-white transition-[transform,visibility] duration-200 lg:hidden', tabsSeen ? 'invisible -translate-y-full' : 'visible translate-y-0')}>
        <div ref={bar} role="tablist" aria-label={fr ? 'Que cherchez-vous ?' : 'What are you looking for?'} className="relative flex gap-6 overflow-x-auto px-5 [scrollbar-width:none] sm:justify-center [&::-webkit-scrollbar]:hidden">
          {MODES.map((m) => (
            <button key={m.key} type="button" role="tab" aria-selected={m.key === mode} aria-controls="home-rows" onClick={() => chooseBelow(m.key)} onPointerEnter={() => near(m.key)}
              className={cn('relative h-[50px] shrink-0 text-[14px]', m.key === mode ? 'font-bold text-ink' : 'font-medium text-ink-muted')}>
              {fr ? m.fr : m.en}{m.key === mode && <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink" />}
            </button>
          ))}
        </div>
      </div>
      <div ref={top} id="home-rows" role="tabpanel" className="min-h-[70vh]">
        <div key={mode} className="duration-300 animate-in fade-in-0 motion-reduce:animate-none"><Rows mode={mode} first={first} /></div>
      </div>
      <WhyHoroHouse />
      <CustomersSay />
      <BecomeHostCTA mode={mode} />
    </>
  );
}
