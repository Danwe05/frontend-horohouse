'use client';

// /trips: the app's Trips tab. Stays, rental applications and event halls.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { blackBtn, Empty, LoginFirst, Page, Skeleton, useSignedIn } from '@/components/account/ui';
import CheckoutModal from '@/components/payment/CheckoutModal';
import StayReviewForm from '@/components/dashboard/StayReviewForm';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { eventName, hallDate, hallsApi, slotName, type HallBooking } from '@/lib/halls';
import { sized } from '@/lib/img';
import { capital } from '@/lib/listing-details';
import { canReview, deadlineText, groupStays, mustPay, stageOf, statusOf, stayRange, type StayTab } from '@/lib/trips';
import { listingHref, photoOf } from '@/lib/wishlists';
import { cn } from '@/lib/utils';

type Tab = 'stays' | 'applications' | 'halls';
const EMPTY_ART: Record<StayTab, ArtName> = { pending: 'clock', confirmed: 'calendar', cancelled: 'suitcase' };

export default function TripsPage() {
  const { t } = useAppText();
  const { language } = useLanguage();
  const { ready, user } = useSignedIn();
  const uid = user?.id ?? user?._id;
  const [tab, setTab] = useState<Tab>('stays');
  const [stays, setStays] = useState<any[] | null>(null);
  const [asks, setAsks] = useState<any[] | null>(null);
  const [halls, setHalls] = useState<HallBooking[]>([]);
  const [failed, setFailed] = useState({ stays: false, asks: false });
  const [picked, setPicked] = useState<StayTab | null>(null);
  const [paying, setPaying] = useState<any>(null);
  const [review, setReview] = useState<any>(null);
  // Every 30 s, so the time left to pay stays right
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(i); }, []);

  const load = useCallback(async () => {
    const [a, b, c] = await Promise.allSettled([apiClient.getMyBookings({ limit: 100 }) as Promise<any>, apiClient.getMyInquiries() as Promise<any>, hallsApi.mine()]);
    setNow(Date.now());
    const clean = (l: any) => (Array.isArray(l) ? l.filter((x) => x?._id) : []);
    if (a.status === 'fulfilled') setStays(clean(a.value?.bookings ?? a.value));
    if (b.status === 'fulfilled') setAsks(clean(b.value?.inquiries ?? b.value));
    if (c.status === 'fulfilled') setHalls(clean(c.value));
    setFailed({ stays: a.status === 'rejected', asks: b.status === 'rejected' });
  }, []);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  const groups = useMemo(() => groupStays(stays ?? [], now), [stays, now]);
  const sub: StayTab = picked ?? (groups.pending.length ? 'pending' : 'confirmed');
  const tabs: [Tab, string][] = [['stays', t('trips.tab_stays')], ['applications', t('trips.tab_applications')], ...(halls.length ? [['halls', t('trips.tab_halls')] as [Tab, string]] : [])];

  if (!ready) return <Page><Skeleton rows={3} height={180} /></Page>;
  if (!user) return <Page><LoginFirst art="suitcase" title={t('trips.guest_title')} sub={t('trips.guest_sub')} /></Page>;

  const retry = <Empty art="wifi" title={t('trips.error_title')} sub={t('trips.error_sub')} action={t('trips.retry')} onClick={() => void load()} />;
  const grid = (l: any[], past = false) => (
    <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {l.map((b) => <StayCard key={b._id} booking={b} now={now} past={past} onPay={() => setPaying(b)} onReview={() => setReview(b)} />)}
    </div>
  );

  return (
    <Page>
      <h1 className="text-[32px] font-bold tracking-[-0.03em] md:text-[38px]">{t('trips.title')}</h1>
      <div role="tablist" className="mb-8 mt-5 flex gap-7 border-b border-line">
        {tabs.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('-mb-px border-b-2 pb-3 text-[16px] font-semibold transition-colors', tab === k ? 'border-ink' : 'border-transparent text-ink-muted hover:text-ink')}>{label}</button>
        ))}
      </div>

      {tab === 'stays' && (!stays ? (failed.stays ? retry : <Skeleton rows={3} height={180} />)
        : stays.length === 0 ? <Empty art="palm" title={t('trips.empty_title')} sub={t('trips.empty_sub')} action={t('trips.start_searching')} href={`/${language}/properties?listingType=short_term`} />
          : (
            <>
              <div role="tablist" className="mb-7 flex gap-2 overflow-x-auto">
                {([['pending', t('trips.sub_pending')], ['confirmed', t('trips.sub_confirmed')], ['cancelled', t('trips.sub_cancelled')]] as [StayTab, string][]).map(([k, label]) => (
                  <button key={k} type="button" role="tab" aria-selected={sub === k} onClick={() => setPicked(k)} className={cn('h-10 shrink-0 rounded-full px-5 text-[14px] font-semibold transition-colors', sub === k ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>
                    {label}{groups[k].length > 0 && <span className="ml-2 opacity-60">{groups[k].length}</span>}
                  </button>
                ))}
              </div>
              {groups[sub].length ? grid(groups[sub]) : (
                <div className="flex items-center gap-4 rounded-[24px] bg-surface-alt px-6 py-5">
                  <Art name={EMPTY_ART[sub]} size={56} />
                  <p className="text-[15px] leading-6">{sub === 'pending' ? t('trips.sub_empty_pending') : sub === 'confirmed' ? t('trips.sub_empty_confirmed') : t('trips.sub_empty_cancelled')}</p>
                </div>
              )}
              {groups.done.length > 0 && <><h2 className="mb-5 mt-14 text-[24px] font-bold tracking-[-0.02em]">{t('trips.past')}</h2>{grid(groups.done, true)}</>}
            </>
          ))}

      {tab === 'applications' && (!asks ? (failed.asks ? retry : <Skeleton rows={3} height={140} />)
        : asks.length === 0 ? <Empty art="clipboard" title={t('trips.no_applications_title')} sub={t('trips.no_applications_sub')} action={t('trips.find_property')} href={`/${language}/properties?listingType=rent`} />
          : <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">{asks.map((a) => <AskCard key={a._id} ask={a} />)}</div>)}

      {tab === 'halls' && <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">{halls.map((h) => <HallCard key={h._id} hall={h} />)}</div>}

      <p className="mt-16 border-t border-line pt-6 text-[14px] text-ink-muted">{t('trips.help_prefix')} <Link href={`/${language}/support`} className="font-semibold text-ink underline underline-offset-2">{t('trips.help_link')}</Link></p>

      {paying && <CheckoutModal open onClose={() => { setPaying(null); void load(); }} onPaid={() => void load()} amount={Number(paying.priceBreakdown?.totalAmount ?? 0)} label={paying.propertyId?.title} target={{ bookingId: String(paying._id) }} />}
      {review && <StayReviewForm open onClose={() => setReview(null)} bookingId={review._id} propertyId={review.propertyId?._id ?? ''} propertyTitle={review.propertyId?.title ?? ''} onSuccess={() => { setReview(null); void load(); }} />}
    </Page>
  );
}

function StayCard({ booking: b, now, past, onPay, onReview }: { booking: any; now: number; past: boolean; onPay: () => void; onReview: () => void }) {
  const { t, locale } = useAppText();
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const p = b.propertyId ?? {};
  const photo = photoOf(p);
  const stage = stageOf(b, now);
  const status = statusOf(b, now, t);
  const total = Number(b.priceBreakdown?.totalAmount ?? 0);
  const host = b.hostId?.name ?? p.ownerId?.name;
  const mins = b.expiresAt ? Math.max(1, Math.ceil((Date.parse(b.expiresAt) - now) / 60_000)) : 0;
  const note = !stage || stage === 'expired' || !b.expiresAt ? null
    : stage === 'awaiting_host' ? t('trips.host_replies_by', { when: deadlineText(b.expiresAt, locale) })
      : mins < 60 ? t('trips.pay_within_min', { count: mins }) : t('trips.pay_by', { when: deadlineText(b.expiresAt, locale) });
  return (
    <article>
      <Link href={`/${language}/trips/${b._id}`} className="group block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-surface-alt">
          {photo ? <img src={sized(photo, 700)} alt="" loading="lazy" className={cn('h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]', past && 'opacity-80')} /> : <span className="flex h-full items-center justify-center"><ArtIcon name="house" size={110} className="text-ink-faint" /></span>}
          <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold shadow-soft"><span className="h-2 w-2 rounded-full" style={{ background: status.dot }} />{status.text}</span>
        </div>
        <h3 className="mt-3 truncate text-[17px] font-bold">{capital(p.city) || p.title || t('trips.city_unavailable')}</h3>
        <p className="mt-0.5 truncate text-[14px] text-ink-muted">{host ? t('trips.hosted_by', { name: host }) : p.title}</p>
        <p className="text-[14px] text-ink-muted">{stayRange(b.checkIn, b.checkOut, locale)}{b.nights > 0 && ` · ${t('trips.nights', { count: b.nights })}`}</p>
        {total > 0 && !past && <p className="mt-0.5 text-[14px]">{t('trips.total')} · <b className="font-semibold">{formatMoney(total)}</b></p>}
      </Link>
      {note && (
        <div className="mt-3 rounded-[20px] bg-surface-alt p-4">
          <p className="flex items-center gap-3 text-[14px] font-medium leading-5"><ArtIcon name="clock" size={34} />{note}</p>
          {mustPay(stage) && <button type="button" onClick={onPay} className={cn(blackBtn, 'mt-3 w-full')}>{total > 0 ? t('trips.pay_amount', { amount: formatMoney(total) }) : t('trips.pay_now')}</button>}
        </div>
      )}
      {canReview(b, now) && <button type="button" onClick={onReview} className="mt-3 flex w-full items-center gap-3 rounded-[20px] bg-surface-alt p-3 text-left text-[15px] font-semibold hover:bg-surface-hover"><ArtIcon name="star" size={38} />{t('booking.leave_review')}</button>}
    </article>
  );
}

function Thumb({ photo, art = 'house' }: { photo: string | null; art?: ArtName }) {
  return <span className="flex h-[96px] w-[96px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-surface-alt">{photo ? <img src={sized(photo, 240)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <ArtIcon name={art} size={58} className="text-ink-faint" />}</span>;
}
const chip = 'shrink-0 rounded-full bg-surface-hover px-3 py-1 text-[12px] font-semibold';

function AskCard({ ask: a }: { ask: any }) {
  const { t, locale } = useAppText();
  const { language } = useLanguage();
  const p = a.propertyId && typeof a.propertyId === 'object' ? a.propertyId : null;
  const kind = p?.listingType === 'rent' ? t('trips.kind_rent') : p?.listingType === 'sale' ? t('trips.kind_sale') : t('trips.kind_request');
  const status = a.status === 'responded' ? t('trips.inquiry_responded') : a.status === 'closed' ? t('trips.inquiry_closed') : t('trips.inquiry_pending');
  const inside = (
    <>
      <div className="flex gap-4">
        <Thumb photo={photoOf(p)} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3"><span className="text-[13px] text-ink-muted">{kind}</span><span className={chip}>{status}</span></div>
          <p className="mt-1 line-clamp-2 text-[16px] font-semibold leading-snug">{p?.title ?? t('trips.listing_unavailable')}</p>
          <p className="mt-0.5 truncate text-[14px] text-ink-muted">{[capital(p?.city), a.createdAt && new Date(a.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {a.message && <p className="mt-4 line-clamp-2 text-[14px] leading-5 text-ink-muted">“{a.message}”</p>}
      {a.response && <p className="mt-3 rounded-2xl bg-surface-alt px-4 py-3 text-[14px] leading-5">{a.response}</p>}
    </>
  );
  const cls = 'block rounded-[24px] border border-line p-4';
  return p?._id ? <Link href={listingHref(language, p)} className={cn(cls, 'transition-shadow hover:shadow-card')}>{inside}</Link> : <div className={cls}>{inside}</div>;
}

function HallCard({ hall: h }: { hall: HallBooking }) {
  const { t, lang, locale } = useAppText();
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const status = { requested: t('trips.stage_awaiting_host'), accepted: t('trips.status_confirmed'), declined: t('trips.status_rejected'), cancelled: t('trips.status_cancelled'), completed: t('trips.status_completed') }[h.status];
  return (
    <Link href={`/${language}/hall-bookings/${h._id}`} className="flex gap-4 rounded-[24px] border border-line p-4 transition-shadow hover:shadow-card">
      <Thumb photo={photoOf(h.propertyId)} art="balloons" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3"><p className="line-clamp-2 text-[16px] font-semibold leading-snug">{h.propertyId?.title}</p><span className={chip}>{status}</span></div>
        <p className="mt-1 text-[14px] text-ink-muted first-letter:uppercase">{hallDate(h.date, locale.slice(0, 2))} · {slotName(h.slot, lang)}</p>
        <p className="text-[14px] text-ink-muted">{[h.eventType && eventName(h.eventType, lang), h.price?.total ? formatMoney(h.price.total) : ''].filter(Boolean).join(' · ')}</p>
      </div>
    </Link>
  );
}
