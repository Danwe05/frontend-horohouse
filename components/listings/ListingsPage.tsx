'use client';

// The listings: categories, search, filters, cards and map. The address is the search, so a menu
// click, the back button and a shared link all show the right places. One layout for every screen
// from the first paint; the bottom keeps its height, so nothing moves while more places load.
import { Select } from '@/components/ui/controls';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Bell, List, Map as MapIcon, Search, SlidersHorizontal } from '@/components/icons';
import { toast } from 'sonner';
import { blackBtn, quietBtn } from '@/components/account/ui';
import { Art } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import PropertyCard, { PropertyCardSkeleton } from '@/components/property/PropertyCard';
import SaveSearchModal from '@/components/saved-searches/SaveSearchModal';
import FilterSheet from '@/components/search/FilterSheet';
import SearchForm from '@/components/search/SearchForm';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { toCard } from '@/lib/listing-card';
import { filterCount, MODES, modeOf, openSearch, PAGE_SIZE, queryHref, queryKey, readQuery, searchTitle, type Query } from '@/lib/listing-search';
import { cn } from '@/lib/utils';
import type { Pin } from './ResultsMap';

const ResultsMap = dynamic(() => import('./ResultsMap'), { ssr: false, loading: () => <div className="flex h-full items-center justify-center bg-surface-hover"><Loader size="large" /></div> });

const TEXT = {
  en: {
    count: (n: string, one: boolean) => `${n} ${one ? 'place' : 'places'}`, inCity: (c: string) => ` in ${c}`, looking: 'Looking for places…', filters: 'Filters', sort: 'Sort by', save: 'Save this search', saved: 'Search saved', saveFail: 'The search wasn’t saved. Please try again.',
    sorts: ['Newest', 'Lowest price', 'Highest price', 'Most viewed'], map: 'Map', list: 'List', end: 'That’s everything for this search.', none: 'No place matches yet', noneSub: 'Try another city or fewer filters.', clear: 'Clear the filters', failed: 'The places didn’t load', failedSub: 'Check your connection and try again.', retry: 'Try again', more: 'The next places didn’t load.', search: 'Search', anywhere: 'Anywhere in Cameroon', cats: 'Categories',
  },
  fr: {
    count: (n: string, one: boolean) => `${n} ${one ? 'logement' : 'logements'}`, inCity: (c: string) => ` à ${c}`, looking: 'Recherche en cours…', filters: 'Filtres', sort: 'Trier par', save: 'Enregistrer cette recherche', saved: 'Recherche enregistrée', saveFail: 'La recherche n’a pas été enregistrée. Réessayez.',
    sorts: ['Plus récents', 'Prix croissant', 'Prix décroissant', 'Plus vus'], map: 'Carte', list: 'Liste', end: 'Vous avez tout vu pour cette recherche.', none: 'Aucun logement trouvé', noneSub: 'Essayez une autre ville ou moins de filtres.', clear: 'Effacer les filtres', failed: 'Les logements n’ont pas chargé', failedSub: 'Vérifiez votre connexion et réessayez.', retry: 'Réessayer', more: 'La suite n’a pas chargé.', search: 'Rechercher', anywhere: 'Partout au Cameroun', cats: 'Catégories',
  },
};
const SORTS = ['createdAt:desc', 'price:asc', 'price:desc', 'viewsCount:desc'];

type Data = { key: string; items: any[]; total: number; page: number; more: boolean; failed?: boolean };
const read = (key: string, page: number, r: any): Data => {
  const items = r?.properties ?? r?.data ?? [];
  return { key, items, total: r?.total ?? items.length, page, more: page < (r?.totalPages ?? 1) };
};
/**
 * On a weak connection one request often hangs while a fresh one goes through. So a second one
 * leaves after 6 seconds (or as soon as the first fails) and whichever answers first is used.
 */
const ask = (q: Query, page: number): Promise<any> => new Promise((yes, no) => {
  let sent = 0, failed = 0;
  const send = () => {
    if (sent >= 3) return;
    sent++;
    apiClient.searchProperties({ sortBy: 'createdAt', sortOrder: 'desc', ...q, page, limit: PAGE_SIZE }).then((r) => { stop(); yes(r); }, (e) => {
      failed++;
      if (sent < 3) setTimeout(send, 800); else if (failed === sent) { stop(); no(e); }
    });
  };
  const timers = [setTimeout(send, 6_000), setTimeout(send, 14_000), setTimeout(() => no(new Error('timeout')), 30_000)];
  const stop = () => { timers.forEach(clearTimeout); sent = 3; };
  send();
});

export default function ListingsPage({ first }: { first: { key: string; result: any } }) {
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const base = lang;
  const router = useRouter();
  const params = useSearchParams();
  const { isAuthenticated } = useAuth();
  const query = useMemo(() => readQuery(Object.fromEntries(params?.entries() ?? [])), [params]);
  const key = queryKey(query);
  const mode = modeOf(query);

  const [data, setData] = useState<Data>(() => (first.result ? read(first.key, 1, first.result) : { key: '', items: [], total: 0, page: 1, more: false }));
  // The tab's name follows the search, as the address does
  useEffect(() => { document.title = `${searchTitle(lang, query)} | HoroHouse`; }, [lang, query]);
  const [again, setAgain] = useState(0);
  const loading = data.key !== key;
  const [nextFailed, setNextFailed] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(true); // computers
  const [phoneMap, setPhoneMap] = useState(false);
  const [wide, setWide] = useState(false);
  const [filters, setFilters] = useState(false);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const m = window.matchMedia('(min-width: 1024px)');
    const on = () => { setWide(m.matches); if (m.matches) setPhoneMap(false); };
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);

  // A new search
  const have = useRef(data.key);
  useEffect(() => {
    if (have.current === key && !again) return;
    let off = false;
    setNextFailed(false); setHovered(null);
    ask(query, 1).then((r) => read(key, 1, r), (): Data => ({ key, items: [], total: 0, page: 1, more: false, failed: true })).then((d) => { if (!off) { have.current = key; setData(d); } });
    return () => { off = true; have.current = ''; };
  }, [key, query, again]);

  // The next page, asked for before its place is reached
  const asked = useRef(''); // the page being asked for: another search is never held up by it
  const next = useCallback(async () => {
    const id = `${key}#${data.page + 1}`;
    if (asked.current === id || !data.more || data.key !== key) return;
    asked.current = id; setNextFailed(false);
    try {
      const d = read(key, data.page + 1, await ask(query, data.page + 1));
      setData((p) => { const seen = new Set(p.items.map((x) => x._id)); return p.key === key && p.page + 1 === d.page ? { ...d, items: [...p.items, ...d.items.filter((x) => !seen.has(x._id))] } : p; });
    } catch { if (asked.current === id) setNextFailed(true); } finally { if (asked.current === id) asked.current = ''; }
  }, [data.more, data.key, data.page, key, query]);
  // The first loading card, right after the last place: watching the page's end instead meant
  // scrolling past every loading card before anything was asked for. Asked for well ahead (an answer
  // can take 10 seconds), and also when someone is already past it, down at the footer
  const mark = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = mark.current;
    if (!el || !data.more || loading || nextFailed) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) void next(); }, { rootMargin: '100000px 0px 3000px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [next, data.more, loading, nextFailed]);
  // New places take the loading cards' room. Left alone, the browser holds on to a loading card or
  // the footer and slides the page down past the places that just came in
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('overflow-anchor', 'none');
    return () => { root.style.removeProperty('overflow-anchor'); };
  }, []);
  // Try again without being asked: a few seconds later (three times), back online, or back on this tab
  const tries = useRef(0);
  useEffect(() => { tries.current = 0; }, [key, data.page]);
  useEffect(() => {
    if (!nextFailed) return;
    const on = () => { if (document.visibilityState === 'visible') setNextFailed(false); };
    const later = tries.current < 3 ? setTimeout(() => { tries.current++; on(); }, 4_000) : undefined;
    window.addEventListener('online', on);
    document.addEventListener('visibilitychange', on);
    return () => { clearTimeout(later); window.removeEventListener('online', on); document.removeEventListener('visibilitychange', on); };
  }, [nextFailed]);

  const cards = useMemo(() => data.items.map(toCard), [data.items]);
  const pins = useMemo<Pin[]>(() => data.items.flatMap((p, i) => {
    const [lng, lat] = p.location?.coordinates ?? [p.longitude, p.latitude];
    return Number(lng) && Number(lat) ? [{ card: cards[i], lng: Number(lng), lat: Number(lat) }] : [];
  }), [data.items, cards]);

  const go = (q: Query) => openSearch(router, queryHref(base, q));
  const sort = `${query.sortBy ?? 'createdAt'}:${query.sortOrder ?? 'desc'}`;
  const chosen = filterCount(query);
  const cleared = () => { const { listingType, isStudentFriendly, propertyType } = query; go({ ...(listingType && { listingType }), ...(isStudentFriendly && { isStudentFriendly }), ...(propertyType === 'hotel' && { propertyType }) }); };
  const mapOn = (wide && showMap) || (!wide && phoneMap);
  const save = async (d: any) => {
    try { await apiClient.createSavedSearch(d); toast.success(T.saved); setSaving(false); } catch (e) { toast.error(T.saveFail); throw e; }
  };
  const dates = query.checkIn && query.checkOut ? [query.checkIn, query.checkOut].map((d) => new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })).join(' – ') : '';
  const pill = 'flex h-11 shrink-0 items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-[14px] font-semibold transition-colors hover:border-ink';
  const cols = showMap ? 'lg:grid-cols-2 xl:grid-cols-3' : 'lg:grid-cols-4 xl:grid-cols-5';

  return (
    <div className="min-h-screen bg-white pt-[80px] text-ink">
      <div className="sticky top-[80px] z-30 border-b border-line bg-white">
        <div className="mx-auto max-w-[1680px] px-4 pb-3 md:px-10">
          {/* Categories: in the top menu on large screens */}
          <nav aria-label={T.cats} className="-mx-4 flex gap-1 overflow-x-auto overscroll-x-contain px-1 [scrollbar-width:none] justify-center-safe lg:hidden [&::-webkit-scrollbar]:hidden">
            {MODES.map((m) => (
              <Link key={m.key} href={`/${base}${m.href}`} aria-current={mode === m.key ? 'page' : undefined}
                // The chosen one may be off the edge of a phone
                ref={(el) => { if (el && mode === m.key && el.parentElement) el.parentElement.scrollLeft = el.offsetLeft - (el.parentElement.clientWidth - el.offsetWidth) / 2; }}
                onClick={(e) => { if (m.key !== 'student' && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); openSearch(router, `/${base}${m.href}`); } }}
                className={cn('relative flex h-12 shrink-0 items-center gap-2 whitespace-nowrap px-3.5 text-[14px] transition-colors', mode === m.key ? 'font-bold' : 'font-medium text-ink-muted hover:text-ink')}>
                <ArtIcon name={m.art} size={30} />{lang === 'fr' ? m.fr : m.en}
                {mode === m.key && <span className="absolute inset-x-3.5 bottom-0 h-[2px] rounded-full bg-ink" />}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2.5 pt-2.5 lg:pt-0">
            <button type="button" onClick={() => setSearching(true)} className="flex h-[52px] min-w-0 flex-1 items-center gap-3 rounded-full border border-line px-4 text-left shadow-soft md:hidden">
              <Search className="h-5 w-5 shrink-0" strokeWidth={2.25} />
              <span className="min-w-0"><span className="block truncate text-[14px] font-semibold">{query.city || T.anywhere}</span>{dates && <span className="block truncate text-[12px] text-ink-muted">{dates}</span>}</span>
            </button>
            <div className="hidden min-w-0 max-w-[820px] flex-1 md:block"><SearchForm key={key} compact mode={mode ?? 'rent'} start={query} /></div>
            <button type="button" onClick={() => setFilters(true)} aria-label={T.filters} className={cn(pill, 'max-md:h-[52px] max-md:w-[52px] max-md:justify-center max-md:px-0')}>
              <SlidersHorizontal className="h-4 w-4" /><span className="max-md:hidden">{T.filters}</span>
              {chosen > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-[11px] font-bold text-white max-md:absolute max-md:-mt-9 max-md:ml-9">{chosen}</span>}
            </button>
            {isAuthenticated && <button type="button" onClick={() => setSaving(true)} title={T.save} aria-label={T.save} className={cn(pill, 'w-11 justify-center px-0 max-md:hidden')}><Bell className="h-4 w-4" /></button>}
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1680px] gap-6 px-4 md:px-10">
        <main className="min-w-0 flex-1 pb-16">
          <div className="flex h-[60px] items-center justify-between gap-3">
            <h1 className="truncate text-[15px] font-semibold" aria-live="polite">{loading ? T.looking : `${T.count(data.total.toLocaleString(locale), lang === 'fr' ? data.total < 2 : data.total === 1)}${query.city ? T.inCity(query.city) : ''}`}</h1>
            <Select aria-label={T.sort} value={sort} onChange={(e) => { const [sortBy, sortOrder] = e.target.value.split(':'); go({ ...query, sortBy, sortOrder }); }} className="h-9 shrink-0 cursor-pointer rounded-full border border-line bg-white px-3 text-[13px] font-medium outline-none hover:border-ink">
              {!SORTS.includes(sort) && <option value={sort}>{T.sort}</option>}
              {SORTS.map((s, i) => <option key={s} value={s}>{T.sorts[i]}</option>)}
            </Select>
          </div>

          {!loading && !cards.length ? (
            <div className="flex flex-col items-center rounded-3xl bg-surface-alt px-6 py-16 text-center">
              <Art name={data.failed ? 'wifi' : 'search'} size={96} />
              <p className="mt-4 text-[19px] font-bold">{data.failed ? T.failed : T.none}</p>
              <p className="mb-6 mt-1 text-[15px] text-ink-muted">{data.failed ? T.failedSub : T.noneSub}</p>
              {data.failed ? <button type="button" onClick={() => { setData((d) => ({ ...d, key: '' })); setAgain((n) => n + 1); }} className={blackBtn}>{T.retry}</button> : <button type="button" onClick={cleared} className={quietBtn}>{T.clear}</button>}
            </div>
          ) : (
            <div className={cn('grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8', cols)}>
              {!loading && cards.map((c) => <PropertyCard key={c.id} card={c} onHover={setHovered} />)}
              {/* The loading cards hold the place of what comes next */}
              {(loading || (data.more && !nextFailed)) && Array.from({ length: loading ? PAGE_SIZE : Math.max(1, Math.min(PAGE_SIZE, data.total - cards.length)) }, (_, i) => <div key={`s${cards.length + i}`} ref={i === 0 && !loading ? mark : undefined} className="min-w-0"><PropertyCardSkeleton /></div>)}
            </div>
          )}
          <div className="flex h-20 items-center justify-center gap-3 text-[14px] text-ink-muted">
            {nextFailed ? <>{T.more}<button type="button" onClick={() => void next()} className="font-semibold text-ink underline underline-offset-4">{T.retry}</button></> : !loading && !data.more && cards.length > 0 ? T.end : null}
          </div>
        </main>

        {showMap && <aside className="hidden w-[38%] shrink-0 lg:block"><div className="sticky top-[168px] my-4 h-[calc(100dvh-184px)] overflow-hidden rounded-3xl">{wide && mapOn && <ResultsMap pins={pins} search={data.key || 'all'} active={hovered} />}</div></aside>}
      </div>

      {!wide && phoneMap && <div className="fixed inset-x-0 bottom-0 top-[80px] z-[35] lg:hidden"><ResultsMap pins={pins} search={data.key || 'all'} active={null} /></div>}
      <button type="button" onClick={() => (wide ? setShowMap((v) => !v) : setPhoneMap((v) => !v))} className="fixed bottom-[calc(20px+env(safe-area-inset-bottom))] left-1/2 z-40 flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-white shadow-float transition-colors hover:bg-black md:bottom-7">
        {mapOn ? <List className="h-4 w-4" /> : <MapIcon className="h-4 w-4" />}{mapOn ? T.list : T.map}
      </button>

      {filters && <FilterSheet query={query} onClose={() => setFilters(false)} onApply={(q) => { setFilters(false); go(q); }} />}
      <Sheet open={searching} onClose={() => setSearching(false)} title={T.search}><SearchForm key={key} mode={mode ?? 'rent'} start={query} compact onDone={() => setSearching(false)} /></Sheet>
      {saving && <SaveSearchModal onClose={() => setSaving(false)} onSave={save} query={query} />}
    </div>
  );
}
