'use client';

// The platform's own numbers for a period, laid out like the host's Statistics.
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Body, useLoad, useTx } from '@/components/admin/kit';
import { Art, type ArtName } from '@/components/brand/Art';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { useCurrency } from '@/hooks/useCurrency';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

type Span = '30' | '90' | '365';
type Metric = 'grossRevenue' | 'platformFees' | 'bookingCount';
interface Bar { period: string; grossRevenue: number; platformFees: number; bookingCount: number }
const STEP = { 30: 'day', 90: 'week', 365: 'month' } as const;
const list = (r: any, key: string): any[] => (Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : Array.isArray(r?.[key]) ? r[key] : []);

/** The server's name for the day, ISO week or month of a date (UTC, as there) */
function keyOf(d: Date, step: 'day' | 'week' | 'month') {
  const iso = d.toISOString();
  if (step !== 'week') return iso.slice(0, step === 'day' ? 10 : 7);
  const th = new Date(d); th.setUTCDate(th.getUTCDate() + 4 - (th.getUTCDay() || 7));
  const week = Math.ceil(((+th - Date.UTC(th.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${th.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function AdminStats() {
  const { tx, locale } = useTx();
  const { formatMoney } = useCurrency();
  const [span, setSpan] = useState<Span>('30');
  const [metric, setMetric] = useState<Metric>('grossRevenue');
  const [picked, setPicked] = useState<string | null>(null);
  const step = STEP[span];
  const load = useLoad(async () => {
    const now = new Date();
    const from = new Date(now.getTime() - Number(span) * 86_400_000);
    const range = { startDate: from.toISOString(), endDate: now.toISOString() };
    const [kpis, revenue, homes, cities, hosts] = await Promise.all([
      apiClient.getAdminKPIs(range), apiClient.getAdminRevenue({ ...range, granularity: step }), apiClient.getAdminTopProperties({ ...range, limit: 6 }),
      apiClient.getAdminCityPerformance({ ...range, limit: 8 }), apiClient.getAdminHostLeaderboard({ ...range, limit: 6 }),
    ]);
    return { from, now, k: kpis?.data ?? kpis, revenue: list(revenue, 'data') as Bar[], homes: list(homes, 'properties'), cities: list(cities, 'cities'), hosts: list(hosts, 'hosts') };
  }, span);
  const d = load.data;
  // Periods without a booking are missing from the server's list
  const bars = useMemo(() => {
    if (!d) return [];
    const have = new Map(d.revenue.map((r) => [r.period, r]));
    const out = new Map<string, Bar & { at: Date }>();
    for (let x = new Date(d.from); x <= d.now; x = new Date(x.getTime() + 86_400_000)) {
      const period = keyOf(x, step);
      if (!out.has(period)) out.set(period, { period, at: x, grossRevenue: have.get(period)?.grossRevenue ?? 0, platformFees: have.get(period)?.platformFees ?? 0, bookingCount: have.get(period)?.bookingCount ?? 0 });
    }
    return [...out.values()];
  }, [d, step]);
  const top = Math.max(1, ...bars.map((b) => b[metric]));
  const found = bars.findIndex((b) => b.period === picked);
  const at = found >= 0 ? found : bars.length - 1;
  const num = (n?: number) => Math.round(n || 0).toLocaleString(locale);
  const pct = (n?: number) => `${num(n)} %`;
  const show = (n: number) => (metric === 'bookingCount' ? num(n) : formatMoney(n));
  const name = (b: Bar & { at: Date }) => (step === 'month' ? b.at.toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    : `${step === 'week' ? tx('Week of ', 'Semaine du ') : ''}${b.at.toLocaleDateString(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })}`);
  const short = (b: Bar & { at: Date }) => b.at.toLocaleDateString(locale, step === 'month' ? { month: 'narrow', timeZone: 'UTC' } : { day: 'numeric', timeZone: 'UTC' });
  const k = d?.k;
  const rate = (n?: number) => (n ? n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '–');
  const tiles: [ArtName, string, string, string][] = k ? [
    ['calendar', tx('Bookings', 'Réservations'), num(k.totalBookings), tx(`${num(k.confirmedBookings)} confirmed · ${num(k.completedBookings)} finished`, `${num(k.confirmedBookings)} confirmées · ${num(k.completedBookings)} terminées`)],
    ['clipboard', tx('Cancelled', 'Annulées'), pct(k.cancellationRate), tx(`${num(k.cancelledBookings)} bookings`, `${num(k.cancelledBookings)} réservations`)],
    ['bed', tx('Nights booked', 'Nuits réservées'), pct(k.averageOccupancyRate), tx(`${rate(k.averageNightsBooked)} nights a stay`, `${rate(k.averageNightsBooked)} nuits par séjour`)],
    ['coins', tx('Average booking', 'Réservation moyenne'), formatMoney(k.averageBookingValue ?? 0), tx(`booked ${num(k.averageLeadTime)} days ahead`, `réservée ${num(k.averageLeadTime)} jours avant`)],
    ['people', tx('Guests', 'Voyageurs'), num(k.totalGuests), tx(`${num(k.newGuestsThisPeriod)} new`, `${num(k.newGuestsThisPeriod)} nouveaux`)],
    ['star', tx('Rating', 'Note'), rate(k.averageRating), tx(`${num(k.totalReviews)} reviews`, `${num(k.totalReviews)} avis`)],
  ] : [];
  const h2 = 'mb-4 mt-12 text-[21px] font-bold tracking-[-0.02em]';
  const none = <p className="rounded-[24px] bg-surface-alt p-6 text-[15px] text-ink-muted">{tx('No booking in this period.', 'Aucune réservation sur cette période.')}</p>;

  return (
    <DashPage title={tx('Statistics', 'Statistiques')} sub={tx('Stays booked on HoroHouse.', 'Les séjours réservés sur HoroHouse.')}>
      <div className="mb-6"><Chips<Span> value={span} onChange={(v) => { setSpan(v); setPicked(null); }} items={[{ key: '30', label: tx('30 days', '30 jours') }, { key: '90', label: tx('3 months', '3 mois') }, { key: '365', label: tx('12 months', '12 mois') }]} /></div>
      <Body of={load} rows={3} height={170}>
        {k && (
          <>
            <section className="flex items-center justify-between gap-4 overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#2B2B2E,#1C1C1E)] py-7 pl-6 pr-4 text-white md:px-10">
              <div className="min-w-0">
                <p className="text-[15px] text-white/75">{tx('Paid by guests', 'Payé par les voyageurs')}</p>
                <p className="mt-1 whitespace-nowrap text-[clamp(22px,7vw,32px)] font-bold leading-tight tracking-[-0.03em] md:text-[44px]">{formatMoney(k.grossRevenue ?? 0)}</p>
                <p className="mt-1.5 text-[14px] text-white/75">{tx('HoroHouse’s share: ', 'Part de HoroHouse : ')}{formatMoney(k.platformFeeRevenue ?? 0)}</p>
              </div>
              <Art name="chart" size={120} priority className="h-[64px] w-[64px] shrink-0 sm:h-[84px] sm:w-[84px] md:h-[120px] md:w-[120px]" />
            </section>
            <div className="mt-4 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-3">
              {tiles.map(([art, label, value, sub]) => (
                <div key={label} className="min-w-0 rounded-[22px] bg-surface-alt p-4 md:p-5">
                  <div className="flex items-start justify-between gap-2"><span className="text-[15px] font-semibold">{label}</span><Art name={art} size={44} className="max-sm:h-8 max-sm:w-8" /></div>
                  <p className="mt-3 break-words text-[clamp(19px,5.4vw,26px)] font-bold leading-tight tracking-[-0.02em]">{value}</p><p className="mt-0.5 text-[14px] text-ink-muted">{sub}</p>
                </div>
              ))}
            </div>

            <h2 className={h2}>{tx('Over time', 'Dans le temps')}</h2>
            <div className="mb-4"><Chips<Metric> value={metric} onChange={setMetric} items={[{ key: 'grossRevenue', label: tx('Paid by guests', 'Payé par les voyageurs') }, { key: 'platformFees', label: tx('HoroHouse’s share', 'Part de HoroHouse') }, { key: 'bookingCount', label: tx('Bookings', 'Réservations') }]} /></div>
            {bars[at] && (
              <div className="rounded-[24px] border border-line p-5 md:p-7">
                <div aria-live="polite"><p className="text-[15px] text-ink-muted first-letter:uppercase">{name(bars[at])}</p><p className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{show(bars[at][metric])}</p></div>
                <div className={cn('mt-6 flex h-[210px] items-stretch', step === 'day' ? 'gap-[3px] md:gap-1.5' : 'gap-1.5 md:gap-3')}>
                  {bars.map((b, i) => (
                    <button key={b.period} type="button" aria-pressed={i === at} aria-label={`${name(b)}: ${show(b[metric])}`} title={`${name(b)} · ${show(b[metric])}`} onClick={() => setPicked(b.period)} className="group flex min-w-0 flex-1 flex-col items-center gap-2">
                      <span className="flex w-full flex-1 items-end justify-center"><span className={cn('w-full max-w-[44px] rounded-t-[6px] rounded-b-[3px] transition-[height,background-color] duration-300', i === at ? 'bg-ink' : 'bg-line-strong group-hover:bg-ink-faint')} style={{ height: b[metric] > 0 ? `${Math.max(4, (b[metric] / top) * 100)}%` : 4 }} /></span>
                      <span className={cn('h-5 whitespace-nowrap text-[13px] uppercase', i === at ? 'font-bold' : 'text-ink-muted', step === 'day' && i !== at && i % 5 !== 0 && 'invisible')}>{short(b)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <h2 className={h2}>{tx('Most booked homes', 'Logements les plus réservés')}</h2>
            {!d?.homes.length ? none : <ol className="grid grid-cols-1 gap-3 lg:grid-cols-2">{d.homes.map((x) => (
              <li key={x.propertyId}><Link href={`/properties/${x.propertyId}`} className="flex h-full items-center justify-between gap-4 rounded-[24px] border border-line p-5 transition-shadow hover:shadow-card">
                <span className="min-w-0"><span className="block truncate text-[16px] font-bold">{x.title}</span><span className="block truncate text-[14px] text-ink-muted">{[x.city, x.hostName].filter(Boolean).join(' · ')}</span></span>
                <span className="shrink-0 text-right"><span className="block text-[16px] font-bold">{formatMoney(x.revenue)}</span><span className="block text-[14px] text-ink-muted">{num(x.bookingCount)} {tx(x.bookingCount === 1 ? 'booking' : 'bookings', x.bookingCount > 1 ? 'réservations' : 'réservation')}</span></span>
              </Link></li>
            ))}</ol>}

            <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
              {([[tx('By city', 'Par ville'), d?.cities ?? [], (x: any) => [x.city, tx(`${num(x.propertyCount)} homes`, `${num(x.propertyCount)} logements`)]], [tx('Top hosts', 'Meilleurs hôtes'), d?.hosts ?? [], (x: any) => [x.hostName, tx(`${num(x.propertyCount)} homes · ${pct(x.cancellationRate)} cancelled`, `${num(x.propertyCount)} logements · ${pct(x.cancellationRate)} annulées`)]]] as [string, any[], (x: any) => [string, string]][]).map(([title, rows, words]) => {
                const best = Math.max(1, ...rows.map((x) => x.revenue ?? 0));
                return (
                  <section key={title}><h2 className={h2}>{title}</h2>
                    {!rows.length ? none : <ul className="space-y-5 rounded-[24px] border border-line p-5">{rows.map((x, i) => { const [a, b] = words(x); return (
                      <li key={i}><span className="flex items-baseline justify-between gap-3"><span className="truncate text-[15px] font-semibold">{a || '–'}</span><span className="shrink-0 text-[15px] font-bold">{formatMoney(x.revenue ?? 0)}</span></span>
                        <span className="my-1.5 block h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-ink" style={{ width: `${x.revenue > 0 ? Math.max(3, (x.revenue / best) * 100) : 0}%` }} /></span>
                        <span className="block text-[14px] text-ink-muted">{num(x.bookingCount)} {tx(x.bookingCount === 1 ? 'booking' : 'bookings', x.bookingCount > 1 ? 'réservations' : 'réservation')} · {b}</span></li>
                    ); })}</ul>}
                  </section>
                );
              })}
            </div>
          </>
        )}
      </Body>
    </DashPage>
  );
}
