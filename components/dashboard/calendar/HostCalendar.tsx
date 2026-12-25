'use client';

// The app's calendar: stays drawn across the nights, the price of each free one, and nights
// picked to close, open or reprice. One listing at a time (one room type for hotels).
import { Select } from '@/components/ui/controls';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Lock, Settings2, X } from '@/components/icons';
import { blackBtn, Empty, field, LoginFirst, quietBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { Face } from '@/components/dashboard/home/parts';
import { done, failed, warn } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { addDays, blockNights, byHand, byNight, calendarApi, isHotel, isWeekend, moveMonth, nightsFrom, stayNights, today as todayIs, utc, weeksOf, type CalendarData, type Stay } from '@/lib/host-calendar';
import { sized } from '@/lib/img';
import { stayRange } from '@/lib/trips';
import { cn } from '@/lib/utils';
import { CalendarSettings, MoneyField } from './CalendarSettings';

const TEXT = {
  en: { sub: 'Your stays, your prices and the nights you close.', how: 'Pick a night, then another, to close them or change their price.', thisMonth: 'This month', stays: 'Stays this month', noStay: 'No stay this month.', prev: 'Previous month', next: 'Next month', now: 'Today', pick: 'Listing', retry: 'Try again', failed: 'Your calendar could not be loaded', loadRooms: 'Room type', save: 'Save', openRooms: 'Manage the rooms' },
  fr: { sub: 'Vos séjours, vos prix et les nuits que vous fermez.', how: 'Choisissez une nuit, puis une autre, pour les fermer ou changer leur prix.', thisMonth: 'Ce mois-ci', stays: 'Séjours du mois', noStay: 'Aucun séjour ce mois-ci.', prev: 'Mois précédent', next: 'Mois suivant', now: 'Aujourd’hui', pick: 'Annonce', retry: 'Réessayer', failed: 'Votre calendrier n’a pas pu être chargé', loadRooms: 'Type de chambre', save: 'Enregistrer', openRooms: 'Gérer les chambres' },
};
const REASONS = ['reason_personal', 'reason_maintenance', 'reason_cleaning'];
const look = (s: Stay, today: string) => (s.checkOut <= today ? 'bg-[#E4E4E4] text-ink-muted' : s.status === 'pending' ? 'bg-[#FFE3AE] text-[#7A4A00]' : 'bg-ink text-white');

export default function HostCalendar() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const c = useCallback((k: string, v?: Record<string, string | number>) => t(`host_calendar.${k}`, v), [t]);
  const { formatMoney, convert } = useCurrency();
  const asked = useSearchParams().get('listing');
  const uid = String(user?.id ?? user?._id ?? '');
  const today = todayIs();

  const [listings, setListings] = useState<any[] | null>(null);
  const [listBad, setListBad] = useState(false);
  const [id, setId] = useState('');
  const [rooms, setRooms] = useState<{ of: string; list: any[] } | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [data, setData] = useState<{ key: string; d: CalendarData } | null>(null);
  const [bad, setBad] = useState(false);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [night, setNight] = useState<string | null>(null);
  const [setup, setSetup] = useState(false);
  const [form, setForm] = useState(false);
  const last = useRef(0);

  const loadListings = useCallback(async () => {
    setListBad(false);
    try {
      const l = await calendarApi.listings();
      setListings(l);
      setId((old) => { const want = old || asked || ''; return l.some((p) => String(p._id) === want) ? want : String((l.find(byNight) ?? l[0])?._id ?? ''); });
    } catch { setListBad(true); }
  }, [asked]);
  useEffect(() => { if (uid) void loadListings(); }, [uid, loadListings]);

  const nights = useMemo(() => (listings ?? []).filter(byNight), [listings]);
  const listing = useMemo(() => nights.find((p) => String(p._id) === id) ?? nights[0], [nights, id]);
  const lid = listing ? String(listing._id) : '';
  const hotel = isHotel(listing);

  // Hotels are booked per room type, and each type has its own calendar
  useEffect(() => {
    setRooms(null); setRoomId(null);
    if (!lid || !hotel) return;
    let on = true;
    calendarApi.rooms(lid).then((l) => { if (on) { setRoomId(l.length ? String(l[0]._id) : null); setRooms({ of: lid, list: l }); } }).catch(() => { if (on) setBad(true); });
    return () => { on = false; };
  }, [lid, hotel]);

  const waiting = !lid || (hotel && rooms?.of !== lid);
  const key = `${lid}:${roomId ?? ''}`;
  const load = useCallback(async () => {
    if (waiting) return;
    const mine = ++last.current;
    setBad(false);
    // Nights are never drawn as free because they couldn't be loaded
    try { const d = await calendarApi.load(lid, roomId, listing); if (mine === last.current) setData({ key, d }); } catch { if (mine === last.current) setBad(true); }
  }, [waiting, lid, roomId, key, listing]);
  useEffect(() => { void load(); }, [load]);
  const clear = () => { setFrom(null); setTo(null); setForm(false); };
  useEffect(() => { setFrom(null); setTo(null); setForm(false); setNight(null); }, [key]);

  const d = data?.key === key ? data.d : null;
  const room = rooms?.list.find((r) => String(r._id) === roomId) ?? null;
  const many = (d?.capacity ?? 1) > 1;
  const taken = useMemo(() => { const m = new Map<string, Stay[]>(); (d?.stays ?? []).forEach((s) => stayNights(s).forEach((n) => m.set(n, [...(m.get(n) ?? []), s]))); return m; }, [d]);
  const closed = useMemo(() => { const m = new Map<string, boolean>(); (d?.blocks ?? []).forEach((b) => blockNights(b).forEach((n) => m.set(n, (m.get(n) ?? false) || !byHand(b)))); return m; }, [d]);
  const priceOf = useCallback((n: string): number => {
    if (room) return Number(room.price ?? d?.settings.basePrice) || 0;
    const s = d?.settings;
    return s ? s.priceOverrides[n] || (s.weekendPrice && isWeekend(n) ? s.weekendPrice : s.basePrice) : 0;
  }, [room, d]);

  const picked = useMemo(() => (from ? nightsFrom(from, to ?? from) : []), [from, to]);
  const press = (n: string) => {
    const here = taken.get(n) ?? [];
    if (here.length && (!many || !from)) { setNight(n); return; }
    if (n < today) return;
    if (n === from && !to) { clear(); return; }
    if (!from || to || n < from) { setFrom(n); setTo(null); return; }
    if (!many && nightsFrom(from, n).some((x) => taken.has(x))) { warn('Some of these nights are already booked.', 'Certaines de ces nuits sont déjà réservées.'); setFrom(n); return; }
    setTo(n);
  };

  const days = weeksOf(month);
  const inMonth = days.flat().filter(Boolean) as string[];
  const cap = d?.capacity ?? 1;
  const bookedCount = inMonth.reduce((s, n) => s + Math.min(cap, taken.get(n)?.length ?? 0), 0);
  const openCount = inMonth.reduce((s, n) => s + (n < today || closed.has(n) ? 0 : Math.max(0, cap - (taken.get(n)?.length ?? 0))), 0);
  const monthStays = (d?.stays ?? []).filter((s) => s.checkIn <= inMonth[inMonth.length - 1] && s.checkOut > inMonth[0]).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  const short = (n: number) => { const v = convert(n); return v >= 1_000_000 ? `${+(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(0)}`; };
  const nice = (n: string) => utc(n).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const weekdays = Array.from({ length: 7 }, (_, i) => utc(addDays('2024-01-01', i)).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' }));
  const title = utc(`${month}-01`).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const firstMonth = moveMonth(today.slice(0, 7), -12); const lastMonth = moveMonth(today.slice(0, 7), 12);
  const editor = from && d && <Editor key={`${from}${to}`} listingId={lid} room={room} data={d} picked={picked} closed={closed} priceOf={priceOf} onClose={clear} onSaved={async () => { clear(); await load(); }} />;
  const round = 'flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover transition-colors hover:bg-line disabled:opacity-30';

  const body = () => {
    if (ready && !user) return <LoginFirst art="calendar" title={c('title')} sub={T.sub} />;
    if (listBad && !listings) return <Empty art="wifi" title={T.failed} action={T.retry} onClick={() => void loadListings()} />;
    if (!listings) return <Skeleton rows={2} height={220} />;
    if (!listing) return <Empty art="calendar" title={c('no_properties_title')} sub={c('no_properties_sub')} action={c('create_listing')} href="/dashboard/propertyForm" />;
    const photo = typeof listing.images?.[0] === 'string' ? listing.images[0] : listing.images?.[0]?.url;
    return (
      <>
        <div className="mb-6 flex items-center gap-3">
          <label className="relative flex h-16 min-w-0 flex-1 items-center gap-3 rounded-[20px] border border-line-strong pl-2 pr-4 focus-within:border-ink sm:max-w-[420px]">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-surface-alt">{photo ? <img src={sized(photo, 120)} alt="" className="h-full w-full object-cover" /> : <ArtIcon name="house" size={34} className="text-ink-faint" />}</span>
            <Select value={lid} onChange={(e) => setId(e.target.value)} aria-label={T.pick} className="h-full min-w-0 flex-1 rounded-none border-0 px-0 text-[16px] font-semibold focus-visible:ring-0">
              {nights.map((p) => <option key={p._id} value={String(p._id)}>{p.title}{p.city ? ` · ${p.city}` : ''}</option>)}
            </Select>
          </label>
          <button type="button" disabled={!d?.settingsKnown} onClick={() => setSetup(true)} className={cn(smallBtn, 'h-12 max-sm:w-12 max-sm:px-0')} aria-label={c('settings')}><Settings2 className="h-[18px] w-[18px]" /><span className="max-sm:hidden">{c('settings')}</span></button>
        </div>
        {hotel && rooms && rooms.list.length > 1 && <div className="mb-6" aria-label={T.loadRooms}><Chips value={roomId ?? ''} onChange={setRoomId} items={rooms.list.map((r) => ({ key: String(r._id), label: r.name }))} /></div>}
        {hotel && rooms && !rooms.list.length ? <Empty art="hotel" title={T.loadRooms} sub={c('no_rooms')} action={T.openRooms} href={`/dashboard/property/edit/${lid}`} />
          : bad && !d ? <Empty art="wifi" title={T.failed} action={T.retry} onClick={() => void load()} /> : (
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
              <section aria-label={title}>
                <div className="mb-4 flex items-center gap-2">
                  <h2 className="flex-1 text-[22px] font-bold tracking-[-0.02em] first-letter:uppercase">{title}</h2>
                  {month !== today.slice(0, 7) && <button type="button" onClick={() => setMonth(today.slice(0, 7))} className={smallBtn}>{T.now}</button>}
                  <button type="button" aria-label={T.prev} disabled={month <= firstMonth} onClick={() => setMonth(moveMonth(month, -1))} className={round}><ChevronLeft className="h-5 w-5" /></button>
                  <button type="button" aria-label={T.next} disabled={month >= lastMonth} onClick={() => setMonth(moveMonth(month, 1))} className={round}><ChevronRight className="h-5 w-5" /></button>
                </div>
                <div className="grid grid-cols-7 pb-2 text-center text-[13px] font-semibold text-ink-muted">{weekdays.map((w) => <span key={w}>{w}</span>)}</div>
                <div className={cn('space-y-1.5', !d && 'pointer-events-none')} aria-busy={!d}>
                  {days.map((week, wi) => {
                    // One bar per stay in this week; with several identical rooms, a count instead
                    const bars: { s: Stay; a: number; b: number }[] = [];
                    if (!many) week.forEach((n, i) => { const s = n ? taken.get(n)?.[0] : undefined; if (!s) return; const p = bars[bars.length - 1]; if (p?.s === s && p.b === i - 1) p.b = i; else bars.push({ s, a: i, b: i }); });
                    return (
                      <div key={wi} className="relative grid grid-cols-7 gap-1.5">
                        {week.map((n, i) => {
                          if (!n) return <span key={i} />;
                          const here = taken.get(n)?.length ?? 0;
                          const past = n < today;
                          const shut = closed.has(n);
                          const full = here >= cap;
                          const edge = n === from || n === to;
                          const on = picked.includes(n);
                          const price = priceOf(n);
                          const custom = !room && !!d?.settings.priceOverrides[n];
                          return (
                            <button key={n} type="button" disabled={past && !here} aria-pressed={on} onClick={() => press(n)}
                              aria-label={`${nice(n)}, ${here ? c('booked') : shut ? c('blocked') : past ? '' : `${c('available')}, ${formatMoney(price)}`}`}
                              className={cn('flex h-[68px] min-w-0 flex-col items-center rounded-[14px] pt-1.5 text-[15px] font-semibold transition-colors sm:h-[92px] sm:items-start sm:rounded-[18px] sm:p-2.5',
                                !d ? 'animate-pulse bg-surface-alt text-transparent' : edge ? 'bg-ink text-white' : on ? 'bg-line' : shut && !here ? 'bg-surface-hover text-ink-faint' : past ? 'text-ink-faint' : 'border border-line hover:border-ink')}>
                              <span className={cn('flex h-6 min-w-6 items-center justify-center rounded-full', n === today && !edge && 'bg-ink px-1 text-white', shut && !here && 'line-through')}>{Number(n.slice(8))}</span>
                              {d && !past && !here && !shut && price > 0 && <span className={cn('mt-auto max-w-full truncate pb-1 text-[12px] font-medium sm:pb-0 sm:text-[13px]', edge ? 'text-white' : custom ? 'text-ink underline underline-offset-2' : 'text-ink-muted')}>{short(price)}</span>}
                              {d && shut && !here && !past && <Lock className="mb-2 mt-auto h-3.5 w-3.5 sm:mb-0" />}
                              {many && here > 0 && <span className={cn('mt-auto pb-1 text-[12px] font-bold sm:pb-0', full && !edge && 'text-[#0B7A37]')}>{here}/{cap}</span>}
                            </button>
                          );
                        })}
                        {bars.map(({ s, a, b }) => (
                          <button key={`${s.bookingId}${a}`} type="button" onClick={() => setNight(week[a]!)} aria-label={`${s.guest ?? c('guest')}, ${stayRange(s.checkIn, s.checkOut, locale)}`}
                            style={{ left: `calc(${(a / 7) * 100}% + 3px)`, width: `calc(${((b - a + 1) / 7) * 100}% - 6px)` }}
                            className={cn('absolute bottom-1.5 flex h-7 items-center gap-1.5 overflow-hidden px-1 text-[13px] font-semibold sm:bottom-2 sm:h-8 sm:px-1.5', look(s, today), week[a] === s.checkIn && 'rounded-l-full', addDays(week[b]!, 1) === s.checkOut && 'rounded-r-full')}>
                            <Face name={s.guest || c('guest')} photo={s.photo} size={20} />{b > a && <span className="truncate">{(s.guest ?? '').trim().split(' ')[0]}</span>}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-muted">
                  {[['bg-ink', c('booked')], ['bg-[#FFE3AE]', c('legend_pending')], ['bg-line-strong', c('blocked')]].map(([k, w]) => <span key={w} className="flex items-center gap-2"><span className={cn('h-2.5 w-2.5 rounded-full', k)} />{w}</span>)}
                </div>
              </section>

              <aside className="space-y-6 lg:sticky lg:top-24">
                {editor ? <div className="rounded-[24px] border border-line p-6 max-lg:hidden">{editor}</div> : (
                  <div className="flex items-center gap-4 rounded-[24px] bg-surface-alt p-5">
                    <ArtIcon name="calendar" size={58} />
                    <div><p className="text-[17px] font-bold">{d ? c('hero_booked', { n: bookedCount, total: inMonth.length * cap }) : '…'}</p><p className="mt-0.5 text-[14px] text-ink-muted">{d && inMonth[inMonth.length - 1] >= today && (openCount ? openCount === 1 ? c('hero_open_1') : c('hero_open_n', { n: openCount }) : c('hero_full'))}</p></div>
                  </div>
                )}
                {!editor && <p className="text-[14px] leading-5 text-ink-muted">{T.how}</p>}
                <div className={cn(editor && 'max-lg:pb-20')}>
                  <h2 className="mb-3 text-[18px] font-bold tracking-[-0.01em]">{T.stays}</h2>
                  {!d ? <Skeleton rows={2} height={68} /> : !monthStays.length ? <p className="text-[15px] text-ink-muted">{T.noStay}</p> : <Stays list={monthStays} />}
                </div>
              </aside>
            </div>
          )}
        {editor && (
          <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            <button type="button" onClick={clear} aria-label={c('clear')} className={round}><X className="h-5 w-5" /></button>
            <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{stayRange(from!, to ?? from!, locale).replace(/^(\S+) – (?=\1 )/, '')}</p>
            <button type="button" onClick={() => setForm(true)} className={blackBtn}>{c('edit_dates')}</button>
          </div>
        )}
        <Sheet open={form && !!editor} onClose={() => setForm(false)} title={c('edit_dates')}>{editor}</Sheet>
        <Sheet open={!!night} onClose={() => setNight(null)} title={night ? nice(night).replace(/^./, (x) => x.toUpperCase()) : ''}
          footer={many && night && night >= today ? <button type="button" onClick={() => { setFrom(night); setTo(null); setNight(null); }} className={cn(quietBtn, 'w-full')}>{c('select_night')}</button> : undefined}>
          {many && night && <p className="mb-4 text-[15px] text-ink-muted">{c('rooms_booked', { taken: taken.get(night)?.length ?? 0, total: cap })}</p>}
          <Stays list={night ? taken.get(night) ?? [] : []} />
        </Sheet>
        {d && <CalendarSettings open={setup} onClose={() => setSetup(false)} listingId={lid} settings={d.settings} onChanged={load} />}
      </>
    );
  };
  return <DashPage title={c('title')} sub={T.sub}>{body()}</DashPage>;
}

function Stays({ list }: { list: Stay[] }) {
  const { t, locale } = useAppText();
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line">
      {list.map((s, i) => {
        const inside = <><Face name={s.guest || t('host_calendar.guest')} photo={s.photo} size={40} /><span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{s.guest || t('host_calendar.guest')}</span><span className="block text-[13px] text-ink-muted">{stayRange(s.checkIn, s.checkOut, locale)}</span>{s.status === 'pending' && <span className="block text-[13px] font-semibold text-[#B25E02]">{t('host_calendar.legend_pending')}</span>}</span></>;
        return <li key={s.bookingId ?? i}>{s.bookingId ? <Link href={`/dashboard/host/bookings/${s.bookingId}`} className="flex items-center gap-3 p-4 hover:bg-surface-alt">{inside}<ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" /></Link> : <span className="flex items-center gap-3 p-4">{inside}</span>}</li>;
      })}
    </ul>
  );
}

/** Close, open or reprice the nights picked */
function Editor({ listingId, room, data, picked, closed, priceOf, onClose, onSaved }: {
  listingId: string; room: any; data: CalendarData; picked: string[]; closed: Map<string, boolean>; priceOf: (n: string) => number; onClose: () => void; onSaved: () => Promise<unknown>;
}) {
  const { t, lang, locale } = useAppText();
  const c = (k: string, v?: Record<string, string | number>) => t(`host_calendar.${k}`, v);
  const { formatMoney } = useCurrency();
  const allClosed = picked.every((n) => closed.has(n));
  const prices = new Set(picked.map(priceOf));
  const same = prices.size === 1 && [...prices][0] > 0 ? String([...prices][0]) : '';
  const imported = picked.some((n) => closed.get(n));
  const [shut, setShut] = useState(allClosed);
  const [price, setPrice] = useState(same);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const a = picked[0]; const z = picked[picked.length - 1];
  const day = (n: string) => utc(n).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const touched = price !== same;

  const save = async () => {
    setBusy(true);
    const rid = room ? String(room._id) : null;
    try {
      if (shut) {
        // The end is the morning after the last closed night
        if (!allClosed) await calendarApi.block(listingId, rid, [{ from: a, to: addDays(z, 1), reason: reason.trim() || undefined }]);
        done('Nights closed', 'Nuits fermées');
      } else {
        await calendarApi.open(listingId, rid, data.blocks, picked);
        // Room types carry one price, set on the room itself
        if (!room && touched) await calendarApi.prices(listingId, a, z, Number(price) || null);
        done('Calendar updated', 'Calendrier mis à jour');
      }
      await onSaved();
    } catch (e) {
      // Part of it may be saved: show what is really there
      failed(e); await onSaved();
    } finally { setBusy(false); }
  };

  return (
    <div>
      <p className="text-[19px] font-bold tracking-[-0.01em]">{a === z ? day(a) : `${day(a)} – ${day(z)}`}</p>
      <p className="mt-0.5 text-[14px] text-ink-muted">{c('nights_count', { count: picked.length })}</p>
      <div className="mt-5 space-y-2.5" role="radiogroup">
        {[false, true].map((v) => (
          <button key={String(v)} type="button" role="radio" aria-checked={shut === v} onClick={() => setShut(v)} className={cn('flex w-full items-center gap-3 rounded-[18px] border p-4 text-left', shut === v ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink')}>
            <span className="flex-1"><span className="block text-[15px] font-semibold">{v ? c('blocked') : c('available')}</span><span className="block text-[13px] leading-5 text-ink-muted">{v ? c('blocked_sub') : c('available_sub')}</span></span>
            <span className={cn('h-5 w-5 rounded-full border', shut === v ? 'border-[6px] border-ink' : 'border-field')} />
          </button>
        ))}
      </div>
      {imported && <p className="mt-3 text-[13px] leading-5 text-[#B25E02]">{c('imported_hint')}</p>}
      {shut ? (
        <div className="mt-5">
          {room && <p className="mb-3 text-[13px] leading-5 text-ink-muted">{data.capacity > 1 ? c('room_block_all', { count: data.capacity }) : c('room_block_one')}</p>}
          {!allClosed && (
            <>
              <div className="mb-3 flex flex-wrap gap-2">{REASONS.map((r) => <button key={r} type="button" aria-pressed={reason === c(r)} onClick={() => setReason(reason === c(r) ? '' : c(r))} className={cn('h-9 rounded-full px-3.5 text-[13px] font-semibold', reason === c(r) ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{c(r)}</button>)}</div>
              <input value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} placeholder={c('reason_placeholder')} aria-label={c('reason_placeholder')} className={field} />
            </>
          )}
        </div>
      ) : (
        <div className="mt-5">{room ? <p className="text-[14px] leading-5 text-ink-muted">{c('room_price_hint', { price: formatMoney(Number(room.price) || 0) })}</p> : <><MoneyField label={c('price_per_night')} value={price} onChange={setPrice} placeholder={prices.size > 1 ? c('mixed_prices') : c('default_price')} /><p className="mt-2 text-[13px] leading-5 text-ink-muted">{c('price_reset_hint')}</p></>}</div>
      )}
      <div className="mt-5 flex gap-3">
        <button type="button" disabled={busy} onClick={onClose} className={cn(quietBtn, 'flex-1 px-4')}>{t('common.cancel')}</button>
        <button type="button" disabled={busy || (shut ? allClosed : !allClosed && !picked.some((n) => closed.has(n)) && !touched)} onClick={() => void save()} className={cn(blackBtn, 'flex-1 px-4')}>{busy && <Loader className="text-white" />}{TEXT[lang].save}</button>
      </div>
    </div>
  );
}
