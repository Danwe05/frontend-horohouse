'use client';

// The host's real numbers (/host-plans/insights), like the app's Insights: everyone sees the last
// 30 days; Growth and up see 12 months and each listing; Elite can download it all.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Star } from '@/components/icons';
import { blackBtn, Empty, Skeleton, smallBtn } from '@/components/account/ui';
import { Art, type ArtName } from '@/components/brand/Art';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { failed as sayFailed } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';

type Metric = 'earnings' | 'bookings' | 'views';
interface Month { month: string; earnings: number; bookings: number; nights: number; views: number; cancelled: number }
interface Row { id: string; title: string; city?: string; image?: string | null; views30: number; bookings30: number; bookings12m: number; earnings30: number; earnings12m: number; conversion30: number; rating: number; reviews: number; online: boolean }
interface Insights {
  plan: string; level: 'basic' | 'full'; canExport: boolean;
  basic: { views30: number; viewsTotal: number; bookings30: number; earnings30: number; occupancy30: number; rating: number; reviews: number; upcoming: number; conversion30?: number };
  months?: Month[]; listings?: Row[]; earnings12m?: number;
}
const TEXT = {
  en: { asked: 'Questions received', askedSub: '{a} answered out of {n} in the last 30 days', askedNone: 'No question in the last 30 days', see: 'See inquiries', columns: ['Month', 'Earnings (XAF)', 'Bookings', 'Nights', 'Views', 'Cancelled'], listing: ['Listing', 'City', 'Views 30d', 'Bookings 30d', 'Earnings 30d (XAF)', 'Bookings 12m', 'Earnings 12m (XAF)', 'Booked %', 'Rating', 'Reviews'] },
  fr: { asked: 'Questions reçues', askedSub: '{a} avec réponse sur {n} ces 30 derniers jours', askedNone: 'Aucune question ces 30 derniers jours', see: 'Voir les demandes', columns: ['Mois', 'Revenus (XAF)', 'Réservations', 'Nuits', 'Vues', 'Annulées'], listing: ['Annonce', 'Ville', 'Vues 30 j', 'Réservations 30 j', 'Revenus 30 j (XAF)', 'Réservations 12 mois', 'Revenus 12 mois (XAF)', 'Réservé %', 'Note', 'Avis'] },
};
const PLAN: Record<string, string> = { host_starter: 'Starter', host_growth: 'Growth', host_pro: 'Pro', host_elite: 'Elite' };
const unwrap = (r: any) => (r?.data?.basic ? r.data : r);

export function HostInsights({ role }: { role: string }) {
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const { formatMoney, currency } = useCurrency();
  const [data, setData] = useState<Insights | null>(null);
  const [asked, setAsked] = useState<{ total: number; answered: number } | null>(null);
  const [bad, setBad] = useState(false);
  const [metric, setMetric] = useState<Metric>('earnings');
  const [picked, setPicked] = useState<string | null>(null);
  const rents = role === 'agent' || role === 'landlord';

  const load = useCallback(async () => {
    setBad(false);
    try { setData(unwrap(await apiClient.request({ method: 'GET', url: '/host-plans/insights' }))); } catch { setBad(true); }
    if (!rents) return;
    // Monthly rentals bring questions, not bookings
    try {
      const r: any = await apiClient.request({ method: 'GET', url: '/analytics/dashboard' });
      const c = (r?.data ?? r)?.conversionRate;
      if (c) setAsked({ total: Number(c.totalInquiries) || 0, answered: (Number(c.responded) || 0) + (Number(c.closed) || 0) });
    } catch { /* the rest still shows */ }
  }, [rents]);
  useEffect(() => { void load(); }, [load]);

  const num = (n: number) => Math.round(n || 0).toLocaleString(locale);
  const months = useMemo(() => data?.months ?? [], [data]);
  const top = Math.max(1, ...months.map((m) => m[metric]));
  const nameOf = (m: string, how: 'long' | 'narrow' | 'full') => new Date(`${m}-01T12:00:00`).toLocaleDateString(locale, how === 'full' ? { month: 'long', year: 'numeric' } : { month: how });
  const show = (m: Metric, n: number) => (m === 'earnings' ? formatMoney(n) : num(n));

  const download = () => {
    if (!data?.months || !data.listings) return;
    try {
      const line = (r: unknown[]) => r.map((v) => { const s = String(v ?? ''); return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; }).join(',');
      const text = [line(T.columns), ...data.months.map((m) => line([m.month, m.earnings, m.bookings, m.nights, m.views, m.cancelled])), '', line(T.listing), ...data.listings.map((l) => line([l.title, l.city, l.views30, l.bookings30, l.earnings30, l.bookings12m, l.earnings12m, l.conversion30, l.rating, l.reviews]))].join('\r\n');
      const url = URL.createObjectURL(new Blob([`\ufeff${text}`], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = `horohouse-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { sayFailed(e, t('insights.export_failed'), t('insights.export_failed')); }
  };

  const frame = (inside: React.ReactNode) => <DashPage title={t('insights.title')} sub={t('insights.subtitle_short')} actions={data?.canExport ? <button type="button" onClick={download} className={smallBtn}><Download className="h-4 w-4" />{t('insights.export')}</button> : undefined}>{inside}</DashPage>;
  if (!data) return frame(bad ? <Empty art="chart" title={t('insights.load_failed')} action={t('common.retry')} onClick={() => void load()} /> : <Skeleton rows={3} height={170} />);

  const b = data.basic;
  const tiles: { key: string; art: ArtName; label: string; value: string; sub: string; bar?: number }[] = [
    { key: 'bookings', art: 'calendar', label: t('insights.bookings'), value: num(b.bookings30), sub: t('insights.upcoming_n', { n: b.upcoming }) },
    { key: 'views', art: 'phone', label: t('insights.views'), value: num(b.views30), sub: t('insights.total_n', { n: num(b.viewsTotal) }) },
    { key: 'occupancy', art: 'bed', label: t('insights.occupancy'), value: `${b.occupancy30}%`, sub: t('insights.nights_booked'), bar: b.occupancy30 },
    { key: 'rating', art: 'star', label: t('insights.rating'), value: b.rating ? b.rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : '–', sub: b.reviews === 0 ? t('insights.reviews_0') : b.reviews === 1 ? t('insights.reviews_1') : t('insights.reviews_n', { n: b.reviews }) },
  ];
  const at = Math.max(0, picked ? months.findIndex((m) => m.month === picked) : months.length - 1);
  const month = months[at];
  const before = at > 0 ? months[at - 1] : undefined;
  const trend = (() => {
    // This month isn't over: next to a whole one it would always look bad
    if (at === months.length - 1) return { text: t('insights.so_far'), color: 'text-ink-muted' };
    if (!before || before[metric] <= 0) return null;
    const p = Math.round(((month[metric] - before[metric]) / before[metric]) * 100);
    const name = nameOf(before.month, 'long');
    if (!p) return { text: t('insights.same_as', { month: name }), color: 'text-ink-muted' };
    return p > 0 ? { text: t('insights.more_than', { n: p, month: name }), color: 'text-[#0B7A37]' } : { text: t('insights.less_than', { n: -p, month: name }), color: 'text-destructive' };
  })();
  const empty = months.every((m) => !m.earnings && !m.bookings && !m.views);
  const listings = data.listings ?? [];
  const best = Math.max(1, ...listings.map((l) => l.earnings12m));
  const h2 = 'mb-4 mt-12 text-[21px] font-bold tracking-[-0.02em]';

  return frame(
    <>
      <section className="flex items-center justify-between gap-4 overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#2B2B2E,#1C1C1E)] py-7 pl-6 pr-4 text-white md:px-10">
        <div className="min-w-0">
          <p className="text-[15px] text-white/75">{t('insights.earned_30')}</p>
          <p className="mt-1 whitespace-nowrap text-[clamp(22px,7vw,32px)] font-bold leading-tight tracking-[-0.03em] md:text-[44px]">{formatMoney(b.earnings30)}</p>
          <p className="mt-1.5 text-[14px] leading-5 text-white/75">{t('insights.after_fee')}{currency !== 'XAF' ? ` ${t('today.paid_in_xaf')}` : ''}</p>
        </div>
        <Art name="coins" size={120} priority className="h-[64px] w-[64px] shrink-0 sm:h-[84px] sm:w-[84px] md:h-[120px] md:w-[120px]" />
      </section>

      <div className="mt-4 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.key} className="min-w-0 rounded-[22px] bg-surface-alt p-4 md:p-5">
            <div className="flex items-start justify-between gap-2"><span className="text-[15px] font-semibold">{x.label}</span><Art name={x.art} size={44} /></div>
            <p className="mt-3 text-[26px] font-bold leading-tight tracking-[-0.02em]">{x.value}</p>
            {x.bar !== undefined && <div className="my-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-ink" style={{ width: `${Math.min(100, Math.max(0, x.bar))}%` }} /></div>}
            <p className="mt-0.5 text-[14px] text-ink-muted">{x.sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 empty:hidden md:grid-cols-2">
        {typeof b.conversion30 === 'number' && b.views30 > 0 && <div className="flex items-center gap-4 rounded-[24px] border border-line p-5"><Art name="target" size={52} /><div><p className="text-[16px] font-semibold">{t('insights.conversion_line', { n: b.conversion30.toLocaleString(locale) })}</p><p className="mt-0.5 text-[14px] text-ink-muted">{t('insights.conversion_sub', { b: num(b.bookings30), v: num(b.views30) })}</p></div></div>}
        {asked && <div className="flex items-center gap-4 rounded-[24px] border border-line p-5"><Art name="mail" size={52} /><div className="min-w-0 flex-1"><p className="text-[16px] font-semibold">{T.asked}</p><p className="mt-0.5 text-[14px] text-ink-muted">{asked.total ? T.askedSub.replace('{a}', num(asked.answered)).replace('{n}', num(asked.total)) : T.askedNone}</p><Link href="/dashboard/inquiry" className="mt-1.5 inline-block text-[14px] font-semibold underline underline-offset-4">{T.see}</Link></div></div>}
      </div>

      {data.level !== 'full' ? (
        <section className="mt-10 flex flex-col items-center rounded-[28px] bg-surface-alt px-6 py-10 text-center">
          <Art name="chart" size={104} />
          <h2 className="mt-4 text-[21px] font-bold tracking-[-0.02em]">{t('insights.locked_title')}</h2>
          <p className="mt-2 max-w-[460px] text-[15px] leading-6 text-ink-muted">{t('insights.locked_body', { plan: PLAN[data.plan] ?? t('plans.name_free') })}</p>
          <Link href="/dashboard/subscriptions" className={cn(blackBtn, 'mt-6')}>{t('plans.see_plans')}</Link>
        </section>
      ) : (
        <>
          <h2 className={h2}>{t('insights.year')}</h2>
          {empty || !month ? <div className="flex flex-col items-center rounded-[24px] border border-line px-6 py-9 text-center"><Art name="chart" size={84} /><p className="mt-3 max-w-[360px] text-[15px] leading-6 text-ink-muted">{t('insights.year_empty')}</p></div> : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
                <p className="text-[16px] font-semibold">{t('insights.year_total', { amount: formatMoney(data.earnings12m ?? 0) })}</p>
                <Chips<Metric> value={metric} onChange={setMetric} items={(['earnings', 'bookings', 'views'] as Metric[]).map((m) => ({ key: m, label: { earnings: t('insights.earnings'), bookings: t('insights.bookings'), views: t('insights.views') }[m] }))} />
              </div>
              <div className="rounded-[24px] border border-line p-5 md:p-7">
                <div aria-live="polite">
                  <p className="text-[15px] text-ink-muted first-letter:uppercase">{nameOf(month.month, 'full')}</p>
                  <p className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{show(metric, month[metric])}</p>
                  <p className={cn('h-5 text-[14px] font-medium', trend?.color)}>{trend?.text}</p>
                </div>
                <div className="mt-6 flex h-[210px] items-stretch gap-1.5 md:gap-3">
                  {months.map((m, i) => (
                    <button key={m.month} type="button" aria-pressed={i === at} aria-label={`${nameOf(m.month, 'full')}: ${show(metric, m[metric])}`} title={`${nameOf(m.month, 'full')} · ${show(metric, m[metric])}`} onClick={() => setPicked(m.month)} className="group flex min-w-0 flex-1 flex-col items-center gap-2">
                      <span className="flex w-full flex-1 items-end justify-center"><span className={cn('w-full max-w-[44px] rounded-t-[8px] rounded-b-[3px] transition-[height,background-color] duration-300', i === at ? 'bg-ink' : 'bg-line-strong group-hover:bg-ink-faint')} style={{ height: m[metric] > 0 ? `${Math.max(4, (m[metric] / top) * 100)}%` : 4 }} /></span>
                      <span className={cn('text-[13px] uppercase', i === at ? 'font-bold' : 'text-ink-muted')}>{nameOf(m.month, 'narrow')}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {listings.length > 0 && <h2 className={h2}>{t('insights.per_listing')}</h2>}
          <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {listings.map((l, i) => (
              <li key={l.id}>
                <Link href={`/properties/${l.id}`} className="block h-full rounded-[24px] border border-line p-5 transition-shadow hover:shadow-card">
                  <span className="flex items-center gap-4">
                    {l.image ? <img src={sized(l.image, 160)} alt="" className="h-16 w-16 shrink-0 rounded-[16px] object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[16px] bg-surface-alt"><Art name="house" size={40} /></span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-bold">{l.title}</span>
                      <span className="flex items-center gap-2 text-[14px] text-ink-muted"><span className="truncate">{l.city}</span>{l.rating > 0 && <span className="flex shrink-0 items-center gap-1 text-ink"><Star className="h-3.5 w-3.5 fill-current" />{l.rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>}{!l.online && <span className="shrink-0 rounded-full bg-surface-hover px-2 py-0.5 text-[12px] font-semibold text-ink">{t('insights.offline_tag')}</span>}</span>
                    </span>
                    {i === 0 && listings.length > 1 && l.earnings12m > 0 && <span title={t('insights.best')}><Art name="trophy" size={44} /></span>}
                  </span>
                  <span className="mt-4 flex items-baseline justify-between gap-3"><span className="text-[18px] font-bold">{formatMoney(l.earnings12m)}</span><span className="text-right text-[14px] text-ink-muted">{l.bookings12m === 1 ? t('insights.in12_1') : t('insights.in12_n', { n: l.bookings12m })}</span></span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-ink" style={{ width: `${Math.max(l.earnings12m > 0 ? 3 : 0, (l.earnings12m / best) * 100)}%` }} /></span>
                  <span className="mt-4 block text-[13px] text-ink-muted">{t('insights.last_30')}</span>
                  <span className="mt-1 grid grid-cols-3 divide-x divide-line">
                    {([[num(l.views30), t('insights.views')], [num(l.bookings30), t('insights.bookings')], [`${l.conversion30.toLocaleString(locale)}%`, t('insights.booked_rate')]] as const).map(([v, k], j) => <span key={k} className={cn('min-w-0', j && 'pl-4')}><span className="block text-[17px] font-bold">{v}</span><span className="block truncate text-[13px] text-ink-muted">{k}</span></span>)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>,
  );
}
