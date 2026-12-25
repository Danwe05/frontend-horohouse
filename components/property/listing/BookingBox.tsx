'use client';

// The box beside a listing (computers) and the bar at the bottom (phones). Both lead to the
// reservation page, like the app.
import { useRouter } from 'next/navigation';
import { ChevronDown } from '@/components/icons';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { datesProblem, fitGuests, guestRules, guestsText, priceDrop, rangeText, reserveHref, shortDay, stayPrice, type StayDates, type StayGuests } from '@/lib/stay-booking';
import { cn } from '@/lib/utils';
import { primaryBtn } from '@/components/reserve/StayPickers';
import type { StayRoom } from '@/components/reserve/useStay';

export interface BoxProps {
  property: any; stay: boolean; dates: StayDates; guests: StayGuests; room: StayRoom | null; needsRoom: boolean; blocked: Set<string>;
  onDates: () => void; onGuests: () => void;
}

export default function BookingBox({ bar = false, ...b }: BoxProps & { bar?: boolean }) {
  const { property: p, stay, dates, room } = b;
  const { t, locale } = useAppText();
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth() as any;
  const { formatMoney } = useCurrency();
  const router = useRouter();
  const rules = guestRules(p, room);
  const guests = fitGuests(b.guests, rules);
  const price = stayPrice(p, dates, guests, { room });
  const problem = dates.end ? datesProblem(dates, p, b.blocked) : null;
  const ready = stay && price.nights > 0 && !problem;
  const drop = room ? null : priceDrop(p);
  const closed = p.availability && p.availability !== 'active';

  const go = () => {
    if (stay && !ready) { b.onDates(); return; }
    if (stay && b.needsRoom && !room) { document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' }); return; }
    const to = reserveHref(language, String(p._id), stay ? { dates, guests, roomId: room?._id } : {});
    router.push(isAuthenticated ? to : `/${language}/auth/login?redirect=${encodeURIComponent(to)}`);
  };
  const label = closed ? t('property_details.unavailable')
    : !stay ? (isAuthenticated ? t('property_details.apply_to_rent') : t('property_details.login_to_rent'))
      : !ready ? t('property_details.check_availability')
        : b.needsRoom && !room ? t('hotel.choose_room')
          : isAuthenticated ? t('property_details.reserve') : t('property_details.login_to_reserve');

  const unit = stay ? t('property_details.per_night') : t('property_details.per_month');
  const amount = (big: string) => (ready
    ? <p className="text-ink"><span className={cn('font-bold tracking-[-0.02em]', big)}>{formatMoney(price.total)}</span>{!bar && <span className="text-[14px] text-ink-muted"> {t('property_details.for_nights', { count: price.nights })}</span>}</p>
    : <p className="text-ink">{drop && <span className="mr-1.5 text-[15px] text-ink-muted line-through">{formatMoney(drop.was)}</span>}<span className={cn('font-bold tracking-[-0.02em]', big)}>{formatMoney(price.nightly)}</span><span className="text-[14px] text-ink-muted">{unit}</span></p>);

  if (bar) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-line bg-white px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3.5 lg:hidden">
        <div className="min-w-0">
          {amount('text-[18px]')}
          {stay && <button type="button" onClick={b.onDates} className="text-[13px] font-medium text-ink-muted underline underline-offset-2">{dates.end ? `${t('property_details.night', { count: price.nights })} · ${rangeText(dates, locale)}` : t('property_details.add_dates')}</button>}
        </div>
        <button type="button" onClick={go} disabled={closed} className={cn(primaryBtn, '!w-auto shrink-0 whitespace-nowrap')}>{label}</button>
      </div>
    );
  }

  const cell = 'px-4 py-3 text-left transition-colors hover:bg-surface-alt';
  const small = 'block text-[12px] font-semibold text-ink';
  const row = 'flex justify-between gap-4';
  return (
    <div className="rounded-[28px] border border-line bg-white p-6 shadow-[0_8px_28px_rgba(0,0,0,0.10)]">
      {amount('text-[24px]')}
      {stay && (
        <>
          <div className="mt-5 overflow-hidden rounded-2xl border border-field">
            <div className="grid grid-cols-2 divide-x divide-field border-b border-field">
              <button type="button" onClick={b.onDates} className={cell}><span className={small}>{t('property_details.check_in')}</span><span className="text-[15px] text-ink-muted">{dates.start ? shortDay(dates.start, locale) : t('reserve.add_date')}</span></button>
              <button type="button" onClick={b.onDates} className={cell}><span className={small}>{t('property_details.check_out')}</span><span className="text-[15px] text-ink-muted">{dates.end ? shortDay(dates.end, locale) : t('reserve.add_date')}</span></button>
            </div>
            <button type="button" onClick={b.onGuests} className={cn(cell, 'flex w-full items-center justify-between')}><span><span className={small}>{t('reserve.guests')}</span><span className="text-[15px] text-ink-muted">{guestsText(guests, t)}</span></span><ChevronDown className="h-5 w-5" /></button>
          </div>
          {room && <p className="mt-3 text-[14px] text-ink-muted">{t('reserve.room_label')}: <span className="font-semibold text-ink">{room.name}</span></p>}
          {problem && <p role="alert" className="mt-3 text-[14px] text-destructive">{problem === 'min' ? t('property_details.min_nights_hint', { count: Number(p.shortTermAmenities?.minNights || p.minNights || 1) }) : problem === 'blocked' ? t('property_details.dates_unavailable_msg') : t('reserve.dates_invalid')}</p>}
        </>
      )}
      <button type="button" onClick={go} disabled={closed} className={cn(primaryBtn, 'mt-5')}>{label}</button>
      {ready && (
        <div className="mt-5 space-y-2.5 text-[15px] text-ink">
          <p className={row}><span>{price.ratesVary ? t('reserve.avg_price_nights', { price: formatMoney(price.average), nights: t('reserve.night', { count: price.nights }) }) : `${formatMoney(price.nightly)} × ${t('reserve.night', { count: price.nights })}`}</span><span>{formatMoney(price.base)}</span></p>
          {price.extraTotal > 0 && <p className={row}><span>{t('property_details.extra_guests')}</span><span>{formatMoney(price.extraTotal)}</span></p>}
          {price.cleaning > 0 && <p className={row}><span>{t('reserve.cleaning_fee')}</span><span>{formatMoney(price.cleaning)}</span></p>}
          {price.discount > 0 && <p className={cn(row, 'text-[#008A05]')}><span>{t('property_details.stay_discount', { percent: price.discountPercent })}</span><span>−{formatMoney(price.discount)}</span></p>}
          <p className={cn(row, 'border-t border-line pt-3.5 text-[16px] font-bold')}><span>{t('reserve.total_price')}</span><span>{formatMoney(price.total)}</span></p>
        </div>
      )}
      <p className="mt-4 text-center text-[13px] leading-5 text-ink-muted">{stay ? (p.isInstantBookable ? t('property_details.instant_bookable_sub') : t('reserve.request_header_sub')) : t('reserve.tenancy_sub')}</p>
    </div>
  );
}
