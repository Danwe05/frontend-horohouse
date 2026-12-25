'use client';

// Boost a listing, the same as the app (Host → Boost): pick a listing, a boost and how long,
// then pay through /checkout (or use a free boost from the plan).
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check } from '@/components/icons';
import { blackBtn, Empty, Skeleton } from '@/components/account/ui';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { DashPage } from '@/components/dashboard/DashPage';
import CheckoutModal from '@/components/payment/CheckoutModal';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';

type Pricing = { duration: number; price: number };
type BoostOption = { type: string; description?: string; pricing?: Pricing[] };
type Prop = { _id?: string; id?: string; title?: string; city?: string; images?: any[]; isActive?: boolean };

const DEFAULT_DURATIONS = [24, 168, 720];
const TYPE_ART: Record<string, ArtName> = { standard: 'chart', featured: 'star', homepage: 'house', social_media: 'people' };

const TEXT = {
  en: {
    title: 'Boost a listing', sub: 'Show your place higher in search results for the time you choose.',
    stepListing: 'Choose a listing', noListings: 'You don’t have any active listings yet. Publish one to boost it.',
    untitled: 'Untitled listing', until: (d: string) => `Boosted until ${d}`,
    stepType: 'Choose a boost', from: (p: string) => `From ${p}`, stepDuration: 'Choose how long',
    oneDay: '24 hours', days: (n: number) => `${n} days`, perDay: (a: string) => `${a}/day`,
    total: 'Total', continue: 'Continue', loadFailed: 'Couldn’t load boosts', retry: 'Retry',
    freeUnl: 'Boosts are included in your plan.', freeOne: 'You have 1 free boost left with your plan.',
    freeMany: (n: number) => `You have ${n} free boosts left with your plan.`,
    types: { standard: 'Standard', featured: 'Featured', homepage: 'Homepage', social_media: 'Social media' } as Record<string, string>,
    descs: { standard: 'Shows higher in search results', featured: 'Featured in category listings', homepage: 'Premium spot on the home page', social_media: 'Promoted on our social media' } as Record<string, string>,
    addHome: 'Add a listing', active: 'Running boosts', ends: (d: string) => `Ends ${d}`,
  },
  fr: {
    title: 'Booster une annonce', sub: 'Faites apparaître votre logement plus haut dans les résultats pendant la durée choisie.',
    stepListing: 'Choisissez une annonce', noListings: 'Vous n’avez pas encore d’annonce active. Publiez-en une pour la booster.',
    untitled: 'Annonce sans titre', until: (d: string) => `Boostée jusqu’au ${d}`,
    stepType: 'Choisissez un boost', from: (p: string) => `À partir de ${p}`, stepDuration: 'Choisissez la durée',
    oneDay: '24 heures', days: (n: number) => `${n} jours`, perDay: (a: string) => `${a}/jour`,
    total: 'Total', continue: 'Continuer', loadFailed: 'Impossible de charger les boosts', retry: 'Réessayer',
    freeUnl: 'Les boosts sont inclus dans votre formule.', freeOne: 'Il vous reste 1 boost gratuit avec votre formule.',
    freeMany: (n: number) => `Il vous reste ${n} boosts gratuits avec votre formule.`,
    types: { standard: 'Standard', featured: 'À la une', homepage: 'Page d’accueil', social_media: 'Réseaux sociaux' } as Record<string, string>,
    descs: { standard: 'Plus haut dans les résultats de recherche', featured: 'Mis en avant dans les catégories', homepage: 'Emplacement premium sur l’accueil', social_media: 'Promu sur nos réseaux sociaux' } as Record<string, string>,
    addHome: 'Ajouter une annonce', active: 'Boosts en cours', ends: (d: string) => `Se termine le ${d}`,
  },
};

const getId = (p: Prop) => String(p._id || p.id);
const thumbOf = (p: Prop): string | null => {
  const f = p.images?.[0];
  return (typeof f === 'string' ? f : f?.url || f?.uri) || null;
};
const unwrap = (r: any) => r?.data ?? r;

function BoostPage() {
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;
  const presetId = useSearchParams().get('propertyId');
  const fmtDate = (d: string) => new Date(d).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short' });

  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [properties, setProperties] = useState<Prop[]>([]);
  const [options, setOptions] = useState<BoostOption[]>([]);
  const [boostedUntil, setBoostedUntil] = useState<Record<string, string>>({});
  const [freeBoosts, setFreeBoosts] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(168);
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const get = (url: string) => apiClient.request({ method: 'GET', url });
      const [propsRes, optRes, activeRes, subRes] = await Promise.allSettled([
        get('/properties/my/properties'), get('/boosts/options'), get('/boosts/user?status=active'), get('/subscriptions/my-subscription'),
      ]);
      if (propsRes.status !== 'fulfilled' || optRes.status !== 'fulfilled') throw new Error('load');
      const pd = unwrap(propsRes.value);
      // A hidden listing can't show up in search, so boosting it would waste money
      const list: Prop[] = (Array.isArray(pd) ? pd : pd?.properties || []).filter((p: Prop) => p.isActive !== false);
      setProperties(list);

      const until: Record<string, string> = {};
      const active = activeRes.status === 'fulfilled' ? unwrap(activeRes.value) : [];
      if (Array.isArray(active)) {
        for (const b of active) {
          const pid = String(b?.propertyId?._id ?? b?.propertyId ?? '');
          if (pid && b?.endDate && new Date(b.endDate).getTime() > Date.now()) until[pid] = b.endDate;
        }
      }
      setBoostedUntil(until);

      const sub = subRes.status === 'fulfilled' ? (subRes.value as any)?.subscription ?? unwrap(subRes.value)?.subscription : null;
      const limit = sub?.features?.boostsPerMonth ?? 0;
      setFreeBoosts(limit === -1 ? -1 : Math.max(0, limit - (sub?.boostsUsed ?? 0)));

      const opts = unwrap(optRes.value);
      const arr: BoostOption[] = Array.isArray(opts) ? opts : [];
      setOptions(arr);
      setType((cur) => cur ?? arr[0]?.type ?? null);
      setSelectedId((cur) => {
        if (cur && list.some((p) => getId(p) === cur) && !until[cur]) return cur;
        if (presetId && list.some((p) => getId(p) === presetId) && !until[presetId]) return presetId;
        const free = list.filter((p) => !until[getId(p)]);
        return free.length === 1 ? getId(free[0]) : null;
      });
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [presetId]);

  useEffect(() => { void load(); }, [load]);

  const option = useMemo(() => options.find((o) => o.type === type) ?? null, [options, type]);
  const durations = useMemo(() => {
    const d = option?.pricing?.map((p) => p.duration);
    return d?.length ? d : DEFAULT_DURATIONS;
  }, [option]);
  const priceFor = useCallback((d: number) => option?.pricing?.find((p) => p.duration === d)?.price ?? null, [option]);
  useEffect(() => {
    if (duration != null && !durations.includes(duration)) setDuration(null);
  }, [durations, duration]);

  const selected = properties.find((p) => getId(p) === selectedId) ?? null;
  const total = duration != null ? priceFor(duration) : null;
  const canContinue = !!selected && !!type && duration != null && total != null;
  const durLabel = (h: number) => (h === 24 ? T.oneDay : T.days(Math.round(h / 24)));
  const typeName = (k: string) => T.types[k] ?? k.replace(/_/g, ' ');

  const runningBoosts = properties.filter((p) => boostedUntil[getId(p)]);

  const h2 = 'mb-4 mt-10 text-[20px] font-bold tracking-[-0.02em]';
  const card = (on: boolean) => cn('rounded-[22px] border text-left transition-colors', on ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink');
  const noListing = !loading && !failed && !properties.length;

  return (
    <DashPage title={T.title} sub={T.sub} narrow>
      {loading ? <Skeleton rows={4} height={110} />
        : failed ? <Empty art="wifi" title={T.loadFailed} action={T.retry} onClick={() => { setLoading(true); void load(); }} />
          : noListing ? <Empty art="house" title={T.noListings} action={T.addHome} href="/dashboard/propertyForm" /> : (
            <>
              {freeBoosts !== 0 && <div className="flex items-center gap-4 rounded-[24px] bg-surface-alt p-5"><ArtIcon name="gift" size={48} /><p className="text-[16px] font-semibold">{freeBoosts === -1 ? T.freeUnl : freeBoosts === 1 ? T.freeOne : T.freeMany(freeBoosts)}</p></div>}

              <h2 className={h2}>{T.stepListing}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label={T.stepListing}>
                {properties.map((p) => {
                  const id = getId(p);
                  const until = boostedUntil[id];
                  const on = selectedId === id;
                  const img = thumbOf(p);
                  return (
                    <button key={id} type="button" role="radio" aria-checked={on} disabled={!!until} onClick={() => setSelectedId(id)} className={cn(card(on), 'flex items-center gap-3 p-3', until && 'cursor-not-allowed opacity-60 hover:border-line-strong')}>
                      {img ? <img src={sized(img, 160)} alt="" className="h-[72px] w-[72px] shrink-0 rounded-[16px] object-cover" /> : <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-[16px] bg-surface-alt"><ArtIcon name="house" size={42} className="text-ink-faint" /></span>}
                      <span className="min-w-0 flex-1"><span className="block truncate text-[16px] font-semibold">{p.title || T.untitled}</span><span className={cn('block truncate text-[14px]', until ? 'font-medium text-[#B25E02]' : 'text-ink-muted')}>{until ? T.until(fmtDate(until)) : p.city}</span></span>
                      {on && <Check className="mr-1 h-5 w-5 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <h2 className={h2}>{T.stepType}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label={T.stepType}>
                {options.map((o) => {
                  const min = o.pricing?.length ? Math.min(...o.pricing.map((x) => x.price)) : null;
                  return (
                    <button key={o.type} type="button" role="radio" aria-checked={type === o.type} onClick={() => setType(o.type)} className={cn(card(type === o.type), 'flex items-center gap-4 p-4')}>
                      <ArtIcon name={TYPE_ART[o.type] ?? 'bolt'} size={52} />
                      <span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{typeName(o.type)}</span><span className="block text-[14px] leading-5 text-ink-muted">{T.descs[o.type] ?? o.description ?? ''}</span>{min != null && <span className="mt-1 block text-[14px] font-semibold">{T.from(formatMoney(min))}</span>}</span>
                    </button>
                  );
                })}
              </div>

              <h2 className={h2}>{T.stepDuration}</h2>
              <div className="grid grid-cols-3 gap-2 sm:gap-3" role="radiogroup" aria-label={T.stepDuration}>
                {durations.map((d) => {
                  const price = priceFor(d);
                  return (
                    <button key={d} type="button" role="radio" aria-checked={duration === d} disabled={price == null} onClick={() => setDuration(d)} className={cn(card(duration === d), 'px-2 py-4 text-center disabled:opacity-40')}>
                      <span className="block text-[16px] font-semibold">{durLabel(d)}</span>
                      {price != null && <span className="mt-1 block text-[14px]">{formatMoney(price)}</span>}
                      {price != null && d > 24 && <span className="block text-[13px] text-ink-muted">{T.perDay(formatMoney(Math.round(price / (d / 24))))}</span>}
                    </button>
                  );
                })}
              </div>

              {runningBoosts.length > 0 && (
                <>
                  <h2 className={h2}>{T.active}</h2>
                  <ul className="divide-y divide-line rounded-[24px] border border-line">{runningBoosts.map((p) => <li key={getId(p)} className="flex justify-between gap-4 px-5 py-4 text-[15px]"><span className="truncate font-semibold">{p.title || T.untitled}</span><span className="whitespace-nowrap text-ink-muted">{T.ends(fmtDate(boostedUntil[getId(p)]))}</span></li>)}</ul>
                </>
              )}

              <div className="sticky bottom-4 z-10 mt-10 flex items-center justify-between gap-4 rounded-[26px] border border-line bg-white py-3 pl-5 pr-3 shadow-float">
                <div className="min-w-0">
                  <p className="truncate text-[13px] text-ink-muted">{[type ? typeName(type) : '', duration != null ? durLabel(duration) : '', selected ? selected.title || T.untitled : ''].filter(Boolean).join(' · ')}</p>
                  <p className="text-[18px] font-bold">{T.total} {total != null ? formatMoney(total) : '–'}</p>
                </div>
                <button type="button" disabled={!canContinue} onClick={() => setPaying(true)} className={blackBtn}>{T.continue}</button>
              </div>

              {canContinue && selected && type && duration != null && (
                <CheckoutModal open={paying} onClose={() => { setPaying(false); void load(); }} onPaid={() => { void load(); }} amount={total ?? 0} label={`${typeName(type)} · ${durLabel(duration)}`} target={{ purpose: 'boost', propertyId: getId(selected), boostType: type, duration }} />
              )}
            </>
          )}
    </DashPage>
  );
}

export default function BoostsPage() {
  return <Suspense fallback={null}><BoostPage /></Suspense>;
}
