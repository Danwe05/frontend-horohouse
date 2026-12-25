'use client';

// "Confirm and pay" or "Request to book", the same steps as the app (app/reserve/[id].tsx).
import { CheckBox } from '@/components/ui/controls';
import { Loader } from '@/components/brand/Loader';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink } from '@/components/icons';
import { toast } from 'sonner';
import apiClient from '@/lib/api';
import { Sheet } from '@/components/brand/Sheet';
import { RoomCard } from '@/components/property/listing/StayRooms';
import { PlainLines } from '@/components/property/listing/parts';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { checkoutApi, checkoutError, checkoutReturnUrl, type CheckoutPayment } from '@/lib/checkout';
import { houseRules, ruleLines } from '@/lib/listing-details';
import { errorMessage } from '@/lib/stay';
import {
  NO_DATES, ONE_GUEST, cancelText, datesProblem, fitGuests, freeCancelUntil, guestRules, guestsText, hasBlockedNight, isHotel, keyDate, minNightsOf, nightsBetween, rangeText,
  reserveHref, stayFromQuery, stayOffer, stayPrice, type Promo, type StayDates, type StayGuests,
} from '@/lib/stay-booking';
import { DatesSheet, GuestsSheet, primaryBtn } from './StayPickers';
import { ArtRow, Banner, Block, Card, Notice, PlaceHead, PriceRow, ReserveFrame, Row, area, pill } from './parts';
import { PaymentRow, PaymentSheet, PaymentWait, payReady, usePayChoice } from './payment';
import { useStay } from './useStay';

type Open = 'dates' | 'guests' | 'room' | 'price' | 'pay' | 'policy' | 'terms' | null;

export default function StayFlow({ property: p }: { property: any }) {
  const { t, locale } = useAppText();
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const { user, isAuthenticated } = useAuth() as any;
  const router = useRouter();
  const id = String(p._id);

  // ── The trip ──
  const [dates, setDates] = useState<StayDates>(NO_DATES);
  const [wanted, setGuests] = useState<StayGuests>(ONE_GUEST);
  const [roomId, setRoomId] = useState<string | undefined>();
  const [wantsBreakfast, setBreakfast] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const q = stayFromQuery(new URLSearchParams(window.location.search));
    setDates(q.dates); setGuests(q.guests); setRoomId(q.roomId); setBreakfast(q.breakfast); setLoaded(true);
  }, []);
  const { rooms, roomsReady, ready, room, blockedFor } = useStay(p, roomId);
  const byRoom = rooms.length > 0 && (isHotel(p) || !!roomId);
  useEffect(() => { if (loaded && roomsReady && rooms.length && isHotel(p) && !room) setRoomId(String(rooms[0]._id)); }, [loaded, roomsReady, rooms, room, p]);
  const rules = guestRules(p, room);
  const guests = fitGuests(wanted, rules);
  const blocked = blockedFor(room ? String(room._id) : undefined);
  const breakfast = wantsBreakfast && !!room?.breakfastPrice;
  const problem = dates.end ? datesProblem(dates, p, blocked) : null;
  const roomSold = byRoom && problem === 'blocked';

  // ── Pay now, or ask the host first ──
  const verifiedOnly = !!p.isInstantBookable && !!p.instantBookRequiresVerifiedGuest;
  const [idOk, setIdOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (!verifiedOnly || !isAuthenticated) return;
    let on = true;
    apiClient.request({ method: 'GET', url: '/trust/me/identity' }).then((r: any) => { if (on) setIdOk(r?.status === 'verified'); }).catch(() => { if (on) setIdOk(false); });
    return () => { on = false; };
  }, [verifiedOnly, isAuthenticated]);
  const payNow = !!p.isInstantBookable && (!verifiedOnly || idOk === true);
  const { choice, setChoice, saved } = usePayChoice(payNow);

  const [open, setOpen] = useState<Open>(null);
  const [message, setMessage] = useState('');
  const [promo, setPromo] = useState<Promo | null>(null);
  const [code, setCode] = useState('');
  const [promoBad, setPromoBad] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  // A booking whose payment didn't go through: paying again reuses it instead of making another
  const [pending, setPending] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [payment, setPayment] = useState<CheckoutPayment | null>(null);
  const trip = [dates.start, dates.end, guests.adults, guests.children, guests.infants, guests.pets, roomId, breakfast, promo?.code].join('|');
  const tripRef = useRef(trip);
  useEffect(() => { if (tripRef.current !== trip) { tripRef.current = trip; setPending(null); setPayError(null); } }, [trip]);

  const price = stayPrice(p, dates, guests, { room, breakfast, promo });
  const offer = stayOffer(p);
  const self = !!user && [p.ownerId, p.agentId].some((x) => x && String(x._id ?? x) === String(user.id ?? user._id));
  const missing = !dates.end ? t('reserve.hint_add_dates')
    : problem === 'min' ? t('reserve.min_stay', { count: minNightsOf(p) }) : roomSold ? t('reserve.hint_pick_room') : problem === 'blocked' ? t('reserve.dates_taken') : problem ? t('reserve.dates_invalid')
      : byRoom && !room ? t('reserve.hint_pick_room')
        : payNow && !payReady(choice) ? t('reserve.hint_momo_number')
          : !payNow && !message.trim() ? t('reserve.hint_write_message') : null;
  const canSubmit = !missing && ready && !self && (!verifiedOnly || idOk !== null);

  const checkPromo = async () => {
    if (!code.trim()) return;
    setChecking(true); setPromoBad(null);
    try {
      const r: any = await apiClient.request({ method: 'POST', url: '/promo-codes/check', data: { code: code.trim(), propertyId: id, nights: Math.max(1, price.nights) } });
      setPromo({ code: r.code ?? code.trim(), percentOff: Number(r.percentOff) || 0, minNights: Number(r.minNights) || 1 });
      setCode('');
    } catch (e) { setPromoBad(errorMessage(e, t('reserve.promo_bad'))); } finally { setChecking(false); }
  };

  const toBooking = (b: string) => router.push(`/${language}/trips/${b}`);

  const submit = async () => {
    if (!isAuthenticated) {
      router.push(`/${language}/auth/login?redirect=${encodeURIComponent(reserveHref(language, id, { dates, guests, roomId, breakfast }))}`);
      return;
    }
    if (!canSubmit || busy) return;
    setBusy(true); setPayError(null);
    let bookingId = pending;
    let instant = payNow;
    if (!bookingId) {
      const note = message.trim();
      try {
        const b: any = await apiClient.createBooking({
          propertyId: id, checkIn: dates.start, checkOut: dates.end,
          guests: { adults: guests.adults, children: guests.children, infants: guests.infants, ...(guests.pets ? { pets: guests.pets } : {}) },
          ...(byRoom && room ? { roomId: String(room._id) } : {}), ...(breakfast ? { withBreakfast: true } : {}), ...(note ? { guestNote: note } : {}), ...(price.promoOk && promo ? { promoCode: promo.code } : {}),
        });
        bookingId = String(b?._id ?? b?.id ?? '') || null;
        // The server has the last word on instant booking
        if (typeof b?.isInstantBook === 'boolean') instant = b.isInstantBook;
        if (!bookingId) throw new Error('no booking id');
      } catch (e) { toast.error(t('reserve.booking_error'), { description: errorMessage(e, t('reserve.booking_error_msg')) }); setBusy(false); return; }
      setPending(bookingId);
      const hostId = [p.ownerId, p.agentId].map((x) => x && (x._id ?? x)).find(Boolean);
      if (note && hostId) {
        const header = t(`reserve.host_message_header_${instant ? 'booking' : 'request'}`, { dates: rangeText(dates, locale), guests: guestsText(guests, t) });
        // The booking already holds the note: a chat problem never blocks it
        await apiClient.createConversation({ participantId: String(hostId), propertyId: id, initialMessage: `${header}\n\n${note}` }).catch(() => undefined);
      }
    }
    if (!instant) {
      toast.success(t('reserve.request_sent_title'), { description: t('reserve.request_sent_msg') });
      toBooking(bookingId);
      return;
    }
    try {
      const pay = await checkoutApi.create({ bookingId, method: choice.method, ...(choice.method === 'mobile_money' ? { operator: choice.operator!, phone: choice.phone } : {}), returnUrl: checkoutReturnUrl(language) });
      if (pay.status === 'pending' && pay.payUrl) { window.location.href = pay.payUrl; return; }
      setPayment(pay);
    } catch (e) { setPayError(checkoutError(e, t('reserve.payment_start_failed'))); }
    setBusy(false);
  };

  const askInstead = async () => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      await apiClient.request({ method: 'POST', url: `/bookings/${pending}/request-instead`, data: message.trim() ? { note: message.trim() } : {} });
      toast.success(t('reserve.request_sent_title'), { description: t('reserve.request_sent_msg') });
      toBooking(pending);
    } catch (e) { toast.error(errorMessage(e, t('reserve.request_failed'))); setBusy(false); }
  };

  const freeUntil = freeCancelUntil(p, dates.start);
  const dayMonth = (k: string) => keyDate(k).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
  const cancel = cancelText(p, dates.start, locale, t);
  const hr = houseRules(p);
  const nightsLabel = (n: number) => t('reserve.night', { count: n });
  const act = (label: string, to: Open) => <button type="button" onClick={() => setOpen(to)} className={pill}>{label}</button>;
  const more = offer && price.nights ? offer.nights - price.nights : 0;

  const lines = (
    <div className="space-y-3.5">
      <PriceRow label={price.ratesVary ? t('reserve.avg_price_nights', { price: formatMoney(price.average), nights: nightsLabel(price.nights) }) : `${formatMoney(price.nightly)} × ${nightsLabel(price.nights)}`} value={formatMoney(price.base)} />
      {price.extraTotal > 0 && <PriceRow label={t('reserve.extra_guest_fee', { count: price.extraGuests, price: formatMoney(price.extraGuestFee), nights: nightsLabel(price.nights) })} value={formatMoney(price.extraTotal)} />}
      {price.cleaning > 0 && <PriceRow label={t('reserve.cleaning_fee')} value={formatMoney(price.cleaning)} />}
      {price.breakfast > 0 && <PriceRow label={t('reserve.breakfast_line', { guests: price.breakfastGuests, nights: price.nights })} value={formatMoney(price.breakfast)} />}
      {price.discount > 0 && <PriceRow good label={t(`reserve.${price.discountKind}_discount`, { percent: price.discountPercent, nights: offer?.nights ?? 0 })} value={`−${formatMoney(price.discount)}`} />}
      {price.promoOff > 0 && promo && <PriceRow good label={t('reserve.promo_line', { code: promo.code, percent: promo.percentOff })} value={`−${formatMoney(price.promoOff)}`} />}
      <PriceRow total label={t('reserve.total_price')} value={formatMoney(price.total)} />
    </div>
  );

  return (
    <>
      <ReserveFrame
        property={p}
        title={payNow ? t('reserve.confirm_and_pay') : t('reserve.request_to_book')}
        sub={payNow ? undefined : t('reserve.request_header_sub')}
        aside={(
          <>
            <Card>
              <PlaceHead property={p} />
              {byRoom && <Row label={t('reserve.room_label')} bad={roomSold ? t('reserve.sold_out_dates') : null} action={act(t('reserve.change'), 'room')}>{room?.name ?? t('reserve.choose_room')}</Row>}
              <Row label={t('reserve.dates')} action={act(dates.end ? t('reserve.change') : t('reserve.select'), 'dates')} bad={dates.end && problem && !roomSold ? missing : null}>{dates.end ? `${rangeText(dates, locale)} · ${nightsLabel(price.nights)}` : t('reserve.select_dates')}</Row>
              <Row label={t('reserve.guests')} action={act(t('reserve.change'), 'guests')}>{guestsText(guests, t)}</Row>
              {price.nights > 0 && <Row label={t('reserve.total_price')} action={act(t('reserve.details'), 'price')}><span className="font-semibold text-ink">{formatMoney(price.total)}</span></Row>}
              {cancel && <Row label={freeUntil ? t('reserve.free_cancellation') : t('reserve.gtk_cancel_title')}>{freeUntil ? t('reserve.cancel_before_full', { date: dayMonth(freeUntil) }) : cancel} <button type="button" onClick={() => setOpen('policy')} className="font-semibold text-ink underline underline-offset-4">{t('reserve.full_policy')}</button></Row>}
            </Card>
            {offer && (price.discountKind === 'custom' || !price.nights || more > 0) && <Banner art="tag"><b className="font-semibold">{price.discountKind === 'custom' ? t('reserve.discount_applied', offer) : price.nights ? t('reserve.discount_add_nights', { count: more, percent: offer.percent }) : t('reserve.discount_teaser', offer)}</b></Banner>}
          </>
        )}
        footer={(
          <>
            {freeUntil && payNow && <p className="mb-3 text-center text-[14px] font-semibold text-[#008A05]">{t('reserve.free_cancel_before', { date: dayMonth(freeUntil) })}</p>}
            {isAuthenticated && missing && dates.end && <p className="mb-3 text-center text-[14px] text-destructive" aria-live="polite">{missing}</p>}
            <button type="button" onClick={() => (!dates.end ? setOpen('dates') : void submit())} disabled={busy || (!!dates.end && isAuthenticated && !canSubmit)} className={primaryBtn}>
              {busy && <Loader className="text-current" />}{!dates.end ? t('reserve.select_dates') : !isAuthenticated ? t('property_details.login_to_reserve') : payNow ? t('reserve.confirm_and_pay') : t('reserve.request_to_book')}
            </button>
            <p className="mt-3 text-center text-[13px] leading-5 text-ink-muted">{t('reserve.agree_before')}<button type="button" onClick={() => setOpen('terms')} className="font-semibold text-ink underline underline-offset-2">{t('reserve.booking_terms')}</button>.</p>
          </>
        )}
      >
        {verifiedOnly && idOk === false && <Block><Banner art="shield" action={<Link href={`/${language}/account/identity`} aria-label="ID" className={pill}><ExternalLink className="h-4 w-4" /></Link>}>{t('reserve.verify_for_instant')}</Banner></Block>}
        {payNow && (
          <Block title={t('reserve.payment_method')}>
            <PaymentRow choice={choice} onOpen={() => setOpen('pay')} />
            {payError && (
              <Notice className="mt-4">
                <b className="block">{t('reserve.payment_start_failed')}</b>{payError} {t('reserve.payment_try_again_or_request')}
                {pending && <button type="button" onClick={() => void askInstead()} disabled={busy} className="mt-2 block font-semibold underline underline-offset-4">{t('reserve.send_request_instead')}</button>}
              </Notice>
            )}
          </Block>
        )}
        <Block title={payNow ? t('reserve.message_host_optional') : t('reserve.message_host')} sub={payNow ? t('reserve.message_host_optional_sub') : t('reserve.message_host_sub')}>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={4} aria-label={t('reserve.message_host')} placeholder={t('reserve.message_host_placeholder')} className={area} />
        </Block>
        <Block title={t('reserve.good_to_know')}>
          <div className="mt-3">
            <ArtRow art={payNow ? 'bolt' : 'clock'} title={t(payNow ? 'reserve.gtk_instant_title' : 'reserve.gtk_request_title')} body={t(payNow ? 'reserve.gtk_instant_body' : 'reserve.gtk_request_body')} />
            <ArtRow art="shield" title={t('reserve.gtk_pay_title')} body={t('reserve.gtk_pay_body')} />
            <ArtRow art="idcard" title={t('reserve.gtk_id_title')} body={t(hr.idRequired ? 'reserve.gtk_id_required' : 'reserve.gtk_id_body')} />
            {hr.deposit > 0 && <ArtRow art="lock" title={t('reserve.gtk_deposit_title')} body={t('reserve.gtk_deposit_body', { amount: formatMoney(hr.deposit) })} />}
          </div>
        </Block>
      </ReserveFrame>

      <DatesSheet open={open === 'dates'} onClose={() => setOpen(null)} property={p} blocked={blocked} value={dates} onSave={setDates} />
      <GuestsSheet open={open === 'guests'} onClose={() => setOpen(null)} value={guests} onSave={setGuests} rules={rules} />
      <PaymentSheet open={open === 'pay'} onClose={() => setOpen(null)} choice={choice} onSave={setChoice} saved={saved} />
      <Sheet wide open={open === 'room'} onClose={() => setOpen(null)} title={t('hotel.choose_your_room')}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {rooms.map((r) => <RoomCard key={r._id} room={r} property={p} dates={dates} selected={r._id === roomId} sold={nightsBetween(dates.start, dates.end) > 0 && hasBlockedNight(dates, blockedFor(String(r._id)))} onChoose={() => { setRoomId(String(r._id)); setOpen(null); }} />)}
        </div>
        {!!room?.breakfastPrice && <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-[20px] bg-surface-alt px-5 py-4 text-[15px] text-ink">{t('hotel.breakfast_option', { price: formatMoney(room.breakfastPrice) })}<CheckBox checked={wantsBreakfast} onChange={(e) => setBreakfast(e.target.checked)} /></label>}
      </Sheet>
      <Sheet open={open === 'price'} onClose={() => setOpen(null)} title={t('reserve.price_details')}>
        <div className="pt-2 text-ink">{lines}</div>
        <div className="mt-6 border-t border-line pt-5">
          {promo ? (
            <p className="flex items-center justify-between gap-3 text-[15px] text-ink"><span className={price.promoOk ? 'font-semibold text-[#008A05]' : 'text-ink-muted'}>{price.promoOk ? t('reserve.promo_ok', { code: promo.code }) : t('reserve.promo_min', { code: promo.code, n: promo.minNights })}</span><button type="button" onClick={() => setPromo(null)} className={pill}>{t('reserve.promo_remove')}</button></p>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); void checkPromo(); }}>
              <label htmlFor="promo" className="text-[15px] font-semibold text-ink">{t('reserve.promo_add')}</label>
              <div className="mt-2 flex gap-2"><input id="promo" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase().slice(0, 30)); setPromoBad(null); }} placeholder={t('reserve.promo_ph')} disabled={!isAuthenticated} className="h-12 min-w-0 flex-1 rounded-2xl border border-field px-4 text-[16px] text-ink outline-none focus:border-ink focus:ring-1 focus:ring-ink disabled:bg-surface-alt" /><button type="submit" disabled={checking || !code.trim()} className={`${pill} !rounded-2xl !px-5 disabled:opacity-40`}>{checking ? <Loader className="text-current" /> : t('reserve.promo_apply')}</button></div>
              {promoBad && <p role="alert" className="mt-2 text-[14px] text-destructive">{promoBad}</p>}
            </form>
          )}
        </div>
      </Sheet>
      <Sheet open={open === 'policy'} onClose={() => setOpen(null)} title={t('reserve.gtk_cancel_title')}>
        <div className="divide-y divide-line text-[16px] leading-6 text-ink"><p className="pb-4 font-semibold">{cancel}</p><p className="py-4">{t('things_to_know.cancel_host')}</p>{p.cancellationPolicy !== 'no_refund' && <p className="py-4">{t('things_to_know.cancel_fee')}</p>}</div>
      </Sheet>
      <Sheet open={open === 'terms'} onClose={() => setOpen(null)} title={t('reserve.booking_terms_title')}>
        <p className="text-[15px] leading-6 text-ink-muted">{t('reserve.agreement')} {!payNow && t('reserve.agreement_request')}</p>
        <h3 className="pt-6 text-[18px] font-bold text-ink">{t('things_to_know.house_rules')}</h3><PlainLines lines={ruleLines(p, t, formatMoney)} />
        <Link href={`/${language}/terms`} target="_blank" className="mt-4 block text-[15px] font-semibold text-ink underline underline-offset-4">{t('reserve.read_terms')}</Link>
      </Sheet>
      <PaymentWait payment={payment} phone={choice.phone} onDone={() => pending && toBooking(pending)} onFailed={(why) => { setPayment(null); if (why) setPayError(why); }} />
    </>
  );
}
