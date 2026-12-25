'use client';

// Student housing, like the app's Campus tab: choose a school or a city, then see the homes near it.
// The choice stays in the address (?campus=ub or ?city=Buea), so a search can be shared.
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ChevronRight, ExternalLink, MapPin, Search } from '@/components/icons';
import { blackBtn, Empty, quietBtn, smallBtn } from '@/components/account/ui';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import ListingRow, { toRowCard, type RowCard } from '@/components/home/ListingRow';
import PropertyCard, { PropertyCardSkeleton } from '@/components/property/PropertyCard';
import { Select } from '@/components/ui/controls';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentMode } from '@/contexts/StudentModeContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import CREDITS from '@/lib/campus-credits.json';
import { campusById } from '@/lib/campuses';
import { cn } from '@/lib/utils';
import { CITIES, SchoolPicker, type Place } from './SchoolPicker';

const KEY = 'horohouse_campus';
const BUDGETS = [25000, 50000, 75000];
const PAGE = 24;
const photoOf = (city: string) => {
  const file = `city-${city.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()}.jpg`;
  return CREDITS.some((c) => c.file === file) ? `/campus/${file}` : null;
};
const TEXT = {
  en: { mates: 'Roommates', women: 'Women only', men: 'Men only', sort: 'Sort by', failed: 'Check your connection and try again.', more: 'Show more', all: 'Back to student housing', asked: 'Thanks, we’ve noted that you want homes here.', askFail: 'Couldn’t send. Try again.' },
  fr: { mates: 'Colocataires', women: 'Femmes uniquement', men: 'Hommes uniquement', sort: 'Trier par', failed: 'Vérifiez votre connexion et réessayez.', more: 'Afficher plus', all: 'Retour aux logements étudiants', asked: 'Merci, nous avons noté que vous voulez des logements ici.', askFail: 'Envoi impossible. Réessayez.' },
};

export default function StudentsPage() {
  const { t, lang } = useAppText();
  const router = useRouter();
  const params = useSearchParams();
  const campus = campusById(params?.get('campus'));
  const city = campus?.city ?? CITIES.find((c) => c.toLowerCase() === params?.get('city')?.toLowerCase()) ?? null;
  const [picking, setPicking] = useState(false);

  const pick = (p: Place) => {
    setPicking(false);
    if (p.campus) try { localStorage.setItem(KEY, p.campus); } catch { /* private window */ }
    router.push(`/${lang}/students?${p.campus ? `campus=${p.campus}` : `city=${encodeURIComponent(p.city!)}`}`);
  };

  const pill = (
    <button type="button" onClick={() => setPicking(true)} className="flex h-16 w-full items-center gap-3 rounded-full border border-line bg-white pl-6 pr-2 text-left shadow-float transition-shadow">
      <MapPin className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{campus ? `${campus.short} · ${campus.city}` : city ?? t('campus.search_label')}</span>
        <span className="block truncate text-[14px] text-ink-muted">{t('campus.search_placeholder')}</span>
      </span>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-white"><Search className="h-5 w-5" /></span>
    </button>
  );

  return (
    <main className="min-h-screen bg-white pb-24 pt-[80px] text-ink">
      {city ? <Results key={campus?.id ?? city} campusId={campus?.id ?? null} city={city} pill={pill} /> : <Landing pill={pill} onPick={pick} onOpen={() => setPicking(true)} />}
      <SchoolPicker open={picking} onClose={() => setPicking(false)} now={{ campus: campus?.id, city: campus ? undefined : city ?? undefined }} onPick={pick} />
    </main>
  );
}

const wrap = 'mx-auto w-full max-w-[1440px] px-5 md:px-10';
const h2 = 'text-[20px] font-semibold tracking-[-0.01em] md:text-[22px]';

function Landing({ pill, onPick, onOpen }: { pill: ReactNode; onPick: (p: Place) => void; onOpen: () => void }) {
  const { t, lang } = useAppText();
  const T = TEXT[lang];
  const { isAuthenticated } = useAuth() as any;
  const { isStudent, verificationStatus, isLoadingProfile, studentProfile } = useStudentMode();
  const [saved, setSaved] = useState<ReturnType<typeof campusById>>(null);
  const [near, setNear] = useState<RowCard[]>([]);
  const [fresh, setFresh] = useState<RowCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [credits, setCredits] = useState(false);

  useEffect(() => {
    let on = true;
    let mine: ReturnType<typeof campusById> = null;
    try { mine = campusById(localStorage.getItem(KEY)); } catch { /* private window */ }
    setSaved(mine);
    const rows = (p: any) => apiClient.searchStudentProperties(p).then((r: any) => (r?.properties ?? []).map(toRowCard)).catch(() => []);
    void Promise.all([
      mine ? rows({ nearestCampus: mine.name, sortBy: 'campusProximityMeters', sortOrder: 'asc', limit: 14 }) : [],
      rows({ sortBy: 'createdAt', sortOrder: 'desc', limit: 14 }),
    ]).then(([a, b]) => { if (on) { setNear(a); setFresh(b); setLoading(false); } });
    return () => { on = false; };
  }, []);

  // What a student still has to do with their card
  const step = !isStudent || isLoadingProfile ? null
    : !studentProfile ? { title: t('campus.nudge_profile_title'), sub: t('campus.nudge_profile_sub') }
      : verificationStatus === 'pending' ? { title: t('campus.step_pending'), sub: t('campus.step_wait') }
        : verificationStatus === 'rejected' ? { title: t('campus.nudge_card_title'), sub: t('campus.nudge_card_rejected') }
          : verificationStatus === 'verified' ? null : { title: t('campus.nudge_card_title'), sub: t('campus.nudge_card_sub') };

  const trust: { art: ArtName; title: string; sub: string }[] = [
    { art: 'shield', title: t('campus.trust_approved'), sub: t('campus.trust_approved_sub') },
    { art: 'coins', title: t('campus.trust_price'), sub: t('campus.trust_price_sub') },
    { art: 'pin', title: t('campus.trust_distance'), sub: t('campus.trust_distance_sub') },
  ];
  const more: { art: ArtName; label: string; to: string }[] = [
    { art: 'people', label: T.mates, to: '/students/roommates' },
    { art: 'laurel', label: t('campus.more_scholarship'), to: '/students/scholarships' },
    { art: 'globe', label: t('campus.more_languages'), to: '/languages' },
    { art: 'box', label: t('campus.more_kit'), to: '/essentials' },
    { art: 'calendar', label: t('campus.more_viewings'), to: '/viewings' },
    { art: 'headset', label: t('campus.more_help'), to: '/support' },
  ];

  return (
    <>
      {/* The app's photo collage */}
      <section className="md:px-10 md:pt-6">
        <div className="relative mx-auto h-[270px] max-w-[1360px] overflow-hidden bg-surface-hover md:h-[400px] md:rounded-[32px]" aria-hidden>
          <img src="/campus/hero-main.jpg" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
          {([['a', 'bottom-5 -left-4 -rotate-6 md:bottom-16 md:left-[7%]'], ['c', 'bottom-9 -right-4 rotate-6 md:bottom-20 md:right-[7%]'], ['b', 'left-1/2 top-8 hidden -translate-x-1/2 rotate-1 md:block']] as const).map(([k, cls]) => (
            <img key={k} src={`/campus/hero-${k}.jpg`} alt="" className={cn('absolute h-[104px] w-[132px] rounded-[18px] border-4 border-white object-cover shadow-float md:h-[190px] md:w-[250px] md:rounded-[24px]', cls)} />
          ))}
        </div>
        <div className="relative mx-auto -mt-8 max-w-[640px] px-5 md:-mt-9">{pill}</div>
      </section>
      <div className={cn(wrap, 'pt-8 text-center')}>
        <h1 className="mx-auto max-w-[680px] text-[30px] font-bold leading-[1.12] tracking-[-0.03em] md:text-[42px]">{t('campus.hero_title')}</h1>
        <ul className="mx-auto mt-8 grid max-w-[980px] gap-5 text-left sm:grid-cols-3">
          {trust.map((x) => (
            <li key={x.title} className="flex items-center gap-3.5"><ArtIcon name={x.art} size={52} /><span><span className="block text-[15px] font-semibold">{x.title}</span><span className="block text-[14px] leading-5 text-ink-muted">{x.sub}</span></span></li>
          ))}
        </ul>
      </div>

      {step && (
        <div className={cn(wrap, 'pt-8')}>
          <Link href={`/${lang}/account/student`} className="mx-auto flex max-w-[980px] items-center gap-4 rounded-[24px] border border-line p-5 transition-shadow hover:shadow-card">
            <ArtIcon name="idcard" size={52} />
            <span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{step.title}</span><span className="block text-[14px] text-ink-muted">{step.sub}</span></span>
            <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
          </Link>
        </div>
      )}

      <div className="pt-4">
        <ListingRow
          title={saved ? t('campus.near_title', { campus: saved.short }) : t('campus.near_school_title')} items={near} loading={loading && !!saved}
          seeAllHref={saved ? `/students?campus=${saved.id}` : undefined}
          empty={(
            <button type="button" onClick={onOpen} className="flex w-full items-center gap-4 rounded-[24px] bg-surface-alt p-5 text-left transition-colors hover:bg-surface-hover">
              <ArtIcon name="cap" size={56} />
              <span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{saved ? t('campus.empty', { campus: saved.short }) : t('campus.pick_school_title')}</span><span className="block text-[14px] text-ink-muted">{saved ? t('campus.pick_other_sub') : t('campus.pick_school_sub')}</span></span>
              <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
            </button>
          )}
        />
        <ListingRow title={t('campus.new_title')} items={fresh} loading={loading} />
      </div>

      <section className={cn(wrap, 'py-6 md:py-8')}>
        <h2 className={cn(h2, 'mb-4')}>{t('campus.cities_title')}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4 lg:grid-cols-7">
          {CITIES.map((c) => {
            const photo = photoOf(c);
            return (
              <li key={c}>
                <button type="button" onClick={() => onPick({ city: c })} className="group relative block aspect-square w-full overflow-hidden rounded-[20px] bg-surface-hover">
                  {photo ? <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <span className="absolute inset-0 flex items-center justify-center pb-6"><ArtIcon name="school" size={76} /></span>}
                  <span className={cn('absolute inset-x-0 bottom-0 px-3 pb-3 pt-10 text-left text-[15px] font-semibold', photo && 'bg-gradient-to-t from-black/70 to-transparent text-white')}>{c}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={cn(wrap, 'py-6 md:py-8')}>
        <h2 className={cn(h2, 'mb-4')}>{t('campus.more_title')}</h2>
        <ul className="grid grid-cols-3 gap-3 md:gap-4 lg:grid-cols-6">
          {more.map((x) => (
            <li key={x.to}>
              <Link href={`/${lang}${x.to}`} className="flex h-full flex-col items-center gap-2 rounded-[24px] border border-line px-2 py-5 text-center text-[14px] font-semibold leading-5 transition-shadow hover:shadow-card"><ArtIcon name={x.art} size={64} />{x.label}</Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={cn(wrap, 'py-6 md:py-8')}>
        <div className="flex items-center gap-5 rounded-[28px] bg-surface-alt p-6 md:p-10">
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] md:text-[26px]">{studentProfile?.isAmbassador ? t('campus.amb_title') : t('campus.become_title')}</h2>
            <p className="mt-2 max-w-[560px] text-[15px] leading-6 text-ink-muted">{studentProfile?.isAmbassador ? t('campus.amb_sub') : t('campus.become_sub')}</p>
            <Link href={isAuthenticated ? `/${lang}/account/student` : `/${lang}/auth/login?redirect=${encodeURIComponent(`/${lang}/account/student`)}`} className={cn(blackBtn, 'mt-5')}>{studentProfile?.isAmbassador ? t('campus.amb_cta') : t('campus.become_cta')}</Link>
          </div>
          <Art name="gift" size={150} className="max-sm:!h-[92px] max-sm:!w-[92px]" />
        </div>
        <button type="button" onClick={() => setCredits(true)} className="mx-auto mt-8 block text-[14px] text-ink-muted underline underline-offset-4">{t('campus.photo_credits')}</button>
      </section>

      <Sheet open={credits} onClose={() => setCredits(false)} title={t('campus.photo_credits')}>
        <p className="mb-3 text-[14px] leading-5 text-ink-muted">{t('campus.photo_credits_sub')}</p>
        <ul className="divide-y divide-line">
          {CREDITS.map((c) => (
            <li key={c.file}><a href={c.source} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-3"><span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{c.author}</span><span className="block text-[14px] text-ink-muted">{c.license} · Wikimedia Commons</span></span><ExternalLink className="h-4 w-4 shrink-0 text-ink-faint" /></a></li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

type Sort = 'near' | 'cheap' | 'new';

function Results({ campusId, city, pill }: { campusId: string | null; city: string; pill: ReactNode }) {
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const router = useRouter();
  const campus = campusById(campusId);
  const [beds, setBeds] = useState(false);
  const [approved, setApproved] = useState(false);
  const [budget, setBudget] = useState(0);
  const [gender, setGender] = useState<'' | 'women_only' | 'men_only'>('');
  const [sort, setSort] = useState<Sort>(campus ? 'near' : 'new');
  const [items, setItems] = useState<RowCard[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [state, setState] = useState<'loading' | 'ok' | 'failed'>('loading');
  const [asked, setAsked] = useState<'' | 'sending' | 'sent'>('');
  const turn = useRef(0);

  const load = useCallback(async (next: number) => {
    const me = ++turn.current;
    setState('loading');
    if (next === 1) setItems(null);
    try {
      const r: any = await apiClient.searchStudentProperties({
        ...(campus ? { nearestCampus: campus.name } : { city }),
        ...(sort === 'cheap' ? { sortBy: 'pricePerPersonMonthly', sortOrder: 'asc' } : sort === 'near' ? { sortBy: 'campusProximityMeters', sortOrder: 'asc' } : { sortBy: 'createdAt', sortOrder: 'desc' }),
        page: next, limit: PAGE,
        ...(beds ? { hasAvailableBeds: true } : {}), ...(approved ? { studentApprovedOnly: true } : {}),
        ...(budget ? { maxPricePerPerson: budget } : {}), ...(gender ? { genderRestriction: gender } : {}),
      });
      if (me !== turn.current) return;
      const got = (r?.properties ?? []).map(toRowCard);
      setItems((was) => (next === 1 ? got : [...(was ?? []), ...got.filter((x: RowCard) => !was?.some((y) => y.id === x.id))]));
      setTotal(Number(r?.total ?? got.length)); setPage(next); setState('ok');
    } catch { if (me === turn.current) setState('failed'); }
  }, [campus, city, sort, beds, approved, budget, gender]);
  useEffect(() => { void load(1); }, [load]);

  const filtered = beds || approved || !!budget || !!gender;
  const clear = () => { setBeds(false); setApproved(false); setBudget(0); setGender(''); };
  const ask = async () => {
    setAsked('sending');
    try {
      await apiClient.request({ method: 'POST', url: '/feedback', data: { category: 'suggestion', message: `Student housing wanted in ${city}${campus ? ` (${campus.short})` : ''}`, device: 'web students' } });
      setAsked('sent'); toast.success(T.asked);
    } catch { setAsked(''); toast.error(T.askFail); }
  };
  const chip = (on: boolean, label: string, flip: () => void) => (
    <button key={label} type="button" aria-pressed={on} onClick={flip} className={cn('h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition-colors', on ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{label}</button>
  );

  return (
    <div className={cn(wrap, 'pt-6 md:pt-8')}>
      <div className="mx-auto max-w-[640px]">{pill}</div>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{campus ? t('campus.near_title', { campus: campus.short }) : t('student_explore.title', { city })}</h1>
          <p className="mt-1 text-[15px] text-ink-muted">{state === 'ok' ? t(`student_explore.count_${total === 1 ? 'one' : 'other'}`, { count: total }) : '\u00a0'}</p>
        </div>
        {campus && <Link href={`/${lang}/students?city=${encodeURIComponent(city)}`} className={smallBtn}>{t('student_explore.all_city', { city })}</Link>}
      </div>
      <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        {chip(beds, t('campus.f_beds'), () => setBeds(!beds))}
        {chip(approved, t('campus.f_approved'), () => setApproved(!approved))}
        {BUDGETS.map((b) => chip(budget === b, t('campus.f_budget', { amount: `${b.toLocaleString(locale)} FCFA` }), () => setBudget(budget === b ? 0 : b)))}
        {chip(gender === 'women_only', T.women, () => setGender(gender === 'women_only' ? '' : 'women_only'))}
        {chip(gender === 'men_only', T.men, () => setGender(gender === 'men_only' ? '' : 'men_only'))}
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={T.sort} className="h-10 shrink-0 rounded-full border border-line-strong px-4 text-[14px] font-semibold md:ml-auto">
          {campus && <option value="near">{t('student_explore.sort_near')}</option>}
          <option value="cheap">{t('student_explore.sort_cheap')}</option>
          <option value="new">{t('student_explore.sort_new')}</option>
        </Select>
      </div>

      <div className="mt-6">
        {state === 'failed' && !items?.length ? <Empty art="wifi" title={t('campus.load_failed')} sub={T.failed} action={t('campus.retry')} onClick={() => void load(1)} />
          : items && !items.length ? (
            filtered ? <Empty art="search" title={t('student_explore.empty_filtered')} action={t('student_explore.clear_filters')} onClick={clear} /> : (
              <div className="mx-auto flex max-w-[440px] flex-col items-center py-10 text-center">
                <Art name="school" size={140} />
                <h2 className="mt-5 text-[22px] font-bold leading-tight tracking-[-0.02em]">{campus ? t('campus.empty', { campus: campus.short }) : t('campus.empty_city', { city })}</h2>
                <p className="mt-2 text-[15px] leading-6 text-ink-muted">{t('campus.empty_city_sub')}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => void ask()} disabled={!!asked} className={blackBtn}>{asked === 'sending' && <Loader className="text-current" />}{asked === 'sent' ? t('campus.soon_thanks') : t('campus.ask_city')}</button>
                  <button type="button" onClick={() => router.push(`/${lang}/students`)} className={quietBtn}>{T.all}</button>
                </div>
              </div>
            )
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-4 xl:grid-cols-5">
                {items ? items.map((c) => <PropertyCard key={c.id} card={c} />) : Array.from({ length: 10 }, (_, i) => <PropertyCardSkeleton key={i} />)}
              </div>
              {items && items.length < total && (
                <div className="mt-10 flex justify-center"><button type="button" disabled={state === 'loading'} onClick={() => void load(page + 1)} className={quietBtn}>{state === 'loading' && <Loader className="text-current" />}{state === 'failed' ? t('campus.retry') : T.more}</button></div>
              )}
            </>
          )}
      </div>
    </div>
  );
}
