'use client';

// /trips/<id>: the app's reservation screen (app/booking/[id].tsx).
import { Loader } from '@/components/brand/Loader';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Copy, Printer } from '@/components/icons';
import { toast } from 'sonner';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { blackBtn, Confirm, Empty, LinkItem, List, LoginFirst, Page, quietBtn, Skeleton, useSignedIn } from '@/components/account/ui';
import GuestStayTools from '@/components/booking/GuestStayTools';
import BookingReceiptView from '@/components/dashboard/BookingReceiptView';
import StayReviewForm from '@/components/dashboard/StayReviewForm';
import CheckoutModal from '@/components/payment/CheckoutModal';
import { Person, PlainLines } from '@/components/property/listing/parts';
import { PriceRow } from '@/components/reserve/parts';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { placeLine, ruleLines, taskLines } from '@/lib/listing-details';
import { errorMessage } from '@/lib/stay';
import { canReview, closedItself, deadlineText, mustPay, stageOf, statusOf, stayDay } from '@/lib/trips';
import { listingHref } from '@/lib/wishlists';
import { cn } from '@/lib/utils';

const PRINT = { en: 'Print the receipt', fr: 'Imprimer le reçu' };

export default function TripView({ id }: { id: string }) {
  const { t, lang, locale } = useAppText();
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const router = useRouter();
  const { ready, user } = useSignedIn();
  const uid = String(user?.id ?? user?._id ?? '');
  const [b, setB] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'failed' | 'missing' | 'ok'>('loading');
  const [messages, setMessages] = useState<any[]>([]);
  const [paying, setPaying] = useState(false);
  const [review, setReview] = useState(false);
  const [refund, setRefund] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [chatting, setChatting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(i); }, []);

  const load = useCallback(async () => {
    try {
      const r: any = await apiClient.getBookingById(id);
      setB(r?.booking ?? r); setState('ok'); setNow(Date.now());
    } catch (e: any) { setState((s) => (s === 'ok' ? s : [400, 403, 404].includes(e?.response?.status) ? 'missing' : 'failed')); }
  }, [id]);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  const paidAndConfirmed = b?.status === 'confirmed' && b?.paymentStatus === 'paid';
  useEffect(() => {
    if (!paidAndConfirmed) return;
    apiClient.request({ method: 'GET', url: `/host-messages/booking/${id}/messages` }).then((r: any) => { const l = r?.data ?? r; if (Array.isArray(l)) setMessages(l); }).catch(() => undefined);
  }, [paidAndConfirmed, id]);

  // Someone's booking at a place of mine: the host's own page has the tools for it
  const guestId = b ? String(b.guestId?._id ?? b.guestId?.id ?? b.guestId ?? '') : '';
  const notMine = !!b && !!uid && guestId !== uid;
  useEffect(() => { if (notMine) router.replace(`/${language}/dashboard/bookings/${id}`); }, [notMine, router, language, id]);

  if (!ready) return <Page><Skeleton rows={3} height={200} /></Page>;
  if (!user) return <Page><LoginFirst art="suitcase" title={t('trips.guest_title')} sub={t('trips.guest_sub')} /></Page>;
  if (state === 'missing') return <Page><Empty art="search" title={t('booking.not_found')} action={t('trips.title')} href={`/${language}/trips`} /></Page>;
  if (state === 'failed') return <Page><Empty art="wifi" title={t('booking.load_failed')} action={t('trips.retry')} onClick={() => void load()} /></Page>;
  if (!b || notMine) return <Page><Skeleton rows={3} height={200} /></Page>;

  const p = b.propertyId ?? {};
  const host = b.hostId && typeof b.hostId === 'object' ? b.hostId : null;
  const photos: string[] = (p.images ?? []).map((i: any) => (typeof i === 'string' ? i : i?.url)).filter(Boolean);
  const stage = stageOf(b, now);
  const status = statusOf(b, now, t);
  const st = p.shortTermAmenities ?? {};
  const pb = b.priceBreakdown ?? {};
  const g = b.guests ?? {};
  const code = `HRHS-${String(b._id).slice(-8).toUpperCase()}`;
  const when = b.expiresAt ? deadlineText(b.expiresAt, locale) : '';
  const open = ['pending', 'confirmed'].includes(b.status) && stage !== 'expired';
  const pay = mustPay(stage);
  const wasPaid = !!b.paidAt || ['paid', 'refunded', 'partial'].includes(b.paymentStatus);
  const guests = [t('booking.adult', { count: g.adults ?? 1 }), g.children > 0 && t('booking.child', { count: g.children }), g.infants > 0 && t('booking.infant', { count: g.infants })].filter(Boolean).join(', ');

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); toast.success(t('booking.code_copied')); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  const chat = async () => {
    if (!host) return;
    setChatting(true);
    try {
      const c: any = await apiClient.createConversation({ participantId: String(host._id ?? host.id), propertyId: String(p._id) });
      const cid = c?._id ?? c?.conversation?._id;
      router.push(`/${language}/dashboard/message${cid ? `?conversation=${cid}` : ''}`);
    } catch (e) { toast.error(errorMessage(e, t('booking.chat_unavailable'))); setChatting(false); }
  };
  // The server says what would come back before anything is cancelled
  const askCancel = async () => {
    setAsking(true);
    let text = t('booking.cancel_alert_msg');
    try {
      const raw: any = await apiClient.request({ method: 'GET', url: `/bookings/${b._id}/cancellation-preview` });
      const r = raw?.data ?? raw;
      const paid = formatMoney(r.paidAmount);
      text = !(r.paidAmount > 0) ? t('booking.cancel_nothing_paid') : r.refundAmount >= r.paidAmount ? t('booking.cancel_full_refund', { amount: formatMoney(r.refundAmount) })
        : r.refundAmount > 0 ? t('booking.cancel_partial_refund', { amount: formatMoney(r.refundAmount), paid }) : t('booking.cancel_no_refund', { paid });
    } catch { /* keep the general sentence */ }
    setRefund(text); setAsking(false);
  };
  const cancel = async () => {
    try { await apiClient.cancelBooking(b._id, { reason: 'Guest cancelled' }); toast.success(t('booking.cancelled_toast')); setRefund(null); await load(); }
    catch (e) { toast.error(errorMessage(e, t('booking.could_not_cancel'))); }
  };

  const total = Number(pb.totalAmount ?? 0);
  const payButton = pay && <button type="button" onClick={() => setPaying(true)} className={cn(blackBtn, 'w-full')}>{total > 0 ? t('trips.pay_amount', { amount: formatMoney(total) }) : t('booking.finish_payment')}</button>;
  const extraRules = p.houseRules?.additionalRules;
  const tasks = taskLines(p, t);

  return (
    <>
      <BookingReceiptView booking={b} />
      <Page className="print:hidden">
        <Link href={`/${language}/trips`} className="mb-5 inline-flex items-center gap-2 text-[15px] font-semibold hover:underline"><ArrowLeft className="h-4 w-4" />{t('trips.title')}</Link>

        <div className="relative h-[240px] overflow-hidden rounded-[28px] bg-surface-alt md:h-[380px]">
          {photos.length ? (
            <div className={cn('grid h-full gap-2', photos.length > 2 && 'md:grid-cols-[2fr_1fr]')}>
              <img src={sized(photos[0], 1200)} alt={p.title ?? ''} className="h-full min-h-0 w-full object-cover" />
              {photos.length > 2 && <div className="hidden min-h-0 grid-rows-2 gap-2 md:grid">{photos.slice(1, 3).map((x) => <img key={x} src={sized(x, 600)} alt="" className="h-full min-h-0 w-full object-cover" />)}</div>}
            </div>
          ) : <span className="flex h-full items-center justify-center"><ArtIcon name="house" size={150} className="text-ink-faint" /></span>}
          <span className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[14px] font-semibold shadow-soft"><span className="h-2 w-2 rounded-full" style={{ background: status.dot }} />{status.text}</span>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-x-16 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0">
            <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{p.title}</h1>
            <p className="mt-1.5 text-[16px] text-ink-muted">{placeLine(p)}</p>

            {stage === 'awaiting_host' && <Stage art="clock" title={t('booking.awaiting_host_title')}>{when ? t('booking.host_replies_by', { when }) : t('booking.awaiting_host_sub')}</Stage>}
            {pay && <Stage art="coins" title={stage === 'pay_now' ? t('booking.pay_to_confirm_title') : t('booking.accepted_pay_title')} action={<div className="mt-4 lg:hidden">{payButton}</div>}>{when && t('booking.pay_by', { when })}</Stage>}
            {stage === 'expired' && <Stage art="calendar" title={t('booking.expired_title')}>{t('booking.expired_sub')}</Stage>}

            <Part title={t('booking.your_reservation')}>
              <div className="grid grid-cols-2 divide-x divide-line rounded-[24px] border border-line">
                <Day label={t('booking.check_in')} day={stayDay(b.checkIn, locale)} time={st.checkInTime && t('booking.from_time', { time: st.checkInTime })} />
                <Day label={t('booking.checkout')} day={stayDay(b.checkOut, locale)} time={st.checkOutTime && t('booking.by_time', { time: st.checkOutTime })} />
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <span className="flex items-center gap-2 rounded-full bg-surface-alt py-2 pl-3 pr-4 text-[14px] font-medium"><ArtIcon name="people" size={26} />{guests}</span>
                {b.nights > 0 && <span className="flex items-center gap-2 rounded-full bg-surface-alt py-2 pl-3 pr-4 text-[14px] font-medium"><ArtIcon name="moon" size={26} />{t('booking.night', { count: b.nights })}</span>}
              </div>
              <div className="relative mt-5 rounded-[24px] border border-line p-5">
                <span className="absolute -left-[11px] top-[66px] h-5 w-5 rounded-full border border-line bg-white [clip-path:inset(0_0_0_50%)]" aria-hidden /><span className="absolute -right-[11px] top-[66px] h-5 w-5 rounded-full border border-line bg-white [clip-path:inset(0_50%_0_0)]" aria-hidden />
                <div className="flex items-center justify-between gap-4 pb-4">
                  <div><p className="text-[13px] text-ink-muted">{t('booking.confirmation_code')}</p><p className="mt-0.5 text-[20px] font-bold tracking-[0.04em]">{code}</p></div>
                  <button type="button" onClick={() => void copy()} aria-label={t('booking.copy_code')} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-hover hover:bg-line">{copied ? <Check className="h-[18px] w-[18px]" /> : <Copy className="h-[18px] w-[18px]" />}</button>
                </div>
                <p className="border-t border-dashed border-line-strong pt-4 text-[14px] text-ink-muted">{t('booking.code_hint')}</p>
              </div>
            </Part>

            {(b.status === 'cancelled' || b.status === 'rejected' || b.cancellation || b.paymentStatus === 'refunded') && stage !== 'expired' && <Cancelled b={b} wasPaid={wasPaid} />}

            {messages.length > 0 && (
              <Part art="chat" title={t('booking.host_messages')}>
                <div className="divide-y divide-line">{messages.map((m) => <div key={m._id} className="py-4 first:pt-0"><p className="text-[13px] text-ink-muted">{deadlineText(m.sentAt, locale)}</p><p className="mt-1 whitespace-pre-line text-[15px] leading-6">{m.body}</p></div>)}</div>
              </Part>
            )}

            {open && p._id && (
              <Part art="clipboard" title={t('booking.stay_info')}>
                <PlainLines lines={ruleLines(p, t, formatMoney).slice(2)} />
                {tasks.length > 0 && <><h3 className="mb-1 mt-6 text-[17px] font-semibold">{t('things_to_know.before_leave')}</h3><PlainLines lines={tasks} /></>}
                {extraRules && <><h3 className="mb-2 mt-6 text-[17px] font-semibold">{t('things_to_know.additional')}</h3><p className="whitespace-pre-line text-[15px] leading-6">{extraRules}</p></>}
              </Part>
            )}

            <Part title={t('booking.manage_reservation')}>
              <GuestStayTools booking={b} locale={language} onChanged={() => void load()} />
              <List className="mt-4">
                {host && <LinkItem art="chat" title={t('booking.message_host')} sub={t('booking.message_host_sub')} onClick={() => { if (!chatting) void chat(); }} />}
                {p._id && <LinkItem art="house" title={t('booking.view_listing')} sub={t('booking.view_listing_sub')} href={listingHref(language, p)} />}
                {canReview(b, now) && <LinkItem art="star" title={t('booking.leave_review')} sub={t('booking.leave_review_sub')} onClick={() => setReview(true)} />}
              </List>
              {open && <button type="button" disabled={asking} onClick={() => void askCancel()} className="mt-5 inline-flex items-center gap-2 text-[15px] font-semibold text-destructive underline underline-offset-4">{asking && <Loader className="text-current" />}{t('booking.cancel_reservation')}</button>}
            </Part>
            <p className="pt-8 text-[14px] text-ink-muted">{t('booking.help_question')} <Link href={`/${language}/support`} className="font-semibold text-ink underline underline-offset-2">{t('booking.help_centre')}</Link></p>
          </div>

          <aside className="mt-10 space-y-5 lg:sticky lg:top-[108px] lg:mt-0">
            <div className="rounded-[28px] bg-white p-6 shadow-card">
              <h2 className="mb-5 text-[20px] font-bold tracking-[-0.02em]">{t('booking.price_details')}</h2>
              <div className="space-y-3.5">
                {pb.nights > 0 && pb.pricePerNight > 0 && <PriceRow label={`${formatMoney(pb.pricePerNight)} × ${t('booking.night', { count: pb.nights })}`} value={formatMoney(pb.subtotal ?? pb.pricePerNight * pb.nights)} />}
                {pb.extraGuestFee > 0 && <PriceRow label={t('booking.extra_guest_fee', { count: pb.extraGuests ?? 1 })} value={formatMoney(pb.extraGuestFee)} />}
                {pb.breakfastFee > 0 && <PriceRow label={t('booking.breakfast_fee')} value={formatMoney(pb.breakfastFee)} />}
                {pb.cleaningFee > 0 && <PriceRow label={t('booking.cleaning_fee')} value={formatMoney(pb.cleaningFee)} />}
                {pb.serviceFee > 0 && <PriceRow label={t('booking.service_fee')} value={formatMoney(pb.serviceFee)} />}
                {pb.taxAmount > 0 && <PriceRow label={t('booking.taxes')} value={formatMoney(pb.taxAmount)} />}
                {pb.discountAmount > 0 && <PriceRow good label={t('booking.discount')} value={`-${formatMoney(pb.discountAmount)}`} />}
                <PriceRow total label={t('trips.total')} value={formatMoney(total)} />
              </div>
              <p className="mt-4 text-[14px] text-ink-muted">{t('booking.payment_status_label', { status: ({ paid: t('booking.pay_status_paid'), partial: t('booking.pay_status_partial'), refunded: t('booking.pay_status_refunded') } as Record<string, string>)[b.paymentStatus] ?? t('booking.pay_status_unpaid') })}</p>
              {pay && <div className="mt-5 max-lg:hidden">{payButton}</div>}
              {wasPaid && <button type="button" onClick={() => window.print()} className={cn(quietBtn, 'mt-5 w-full')}><Printer className="h-4 w-4" />{PRINT[lang]}</button>}
            </div>
            {host && (
              <div className="flex items-center gap-4 rounded-[28px] bg-white p-5 shadow-card">
                <Person name={host.name} photo={host.profilePicture} size={60} />
                <div className="min-w-0 flex-1"><p className="text-[13px] text-ink-muted">{t('booking.hosted_by')}</p><p className="truncate text-[17px] font-bold">{host.name}</p></div>
                <button type="button" onClick={() => void chat()} disabled={chatting} aria-label={t('booking.message_host')} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-hover hover:bg-line">{chatting ? <Loader className="text-current" /> : <ArtIcon name="chat" size={30} />}</button>
              </div>
            )}
          </aside>
        </div>

        <Confirm open={!!refund} onClose={() => setRefund(null)} title={t('booking.cancel_alert_title')} body={refund} yes={t('booking.cancel_reservation')} no={t('booking.keep_reservation')} danger onYes={cancel} />
        {paying && <CheckoutModal open onClose={() => { setPaying(false); void load(); }} onPaid={() => void load()} amount={total} label={p.title} target={{ bookingId: String(b._id) }} />}
        <StayReviewForm open={review} onClose={() => setReview(false)} bookingId={b._id} propertyId={p._id ?? ''} propertyTitle={p.title ?? ''} onSuccess={() => { setReview(false); void load(); }} />
      </Page>
    </>
  );
}

function Stage({ art, title, children, action }: { art: ArtName; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="mt-6 rounded-[24px] bg-surface-alt p-5"><div className="flex items-center gap-4"><ArtIcon name={art} size={54} /><div><p className="text-[17px] font-bold">{title}</p>{children && <p className="mt-0.5 text-[14px] leading-5 text-ink-muted">{children}</p>}</div></div>{action}</div>;
}
function Part({ art, title, children }: { art?: ArtName; title: string; children: ReactNode }) {
  return <section className="border-b border-line py-8"><h2 className="mb-5 flex items-center gap-3 text-[21px] font-bold tracking-[-0.02em]">{art && <ArtIcon name={art} size={38} />}{title}</h2>{children}</section>;
}
function Day({ label, day, time }: { label: string; day: string; time?: string }) {
  return <div className="p-5"><p className="text-[12px] font-semibold text-ink-muted">{label}</p><p className="mt-1 text-[18px] font-bold first-letter:uppercase">{day}</p>{time && <p className="mt-0.5 text-[14px] text-ink-muted">{time}</p>}</div>;
}

// The reasons the server writes itself; anything else is what a person typed
const SERVER_REASONS = ['payment_timeout', 'payment_not_received_after_acceptance', 'host_did_not_respond', 'replaced_by_new_attempt'];

function Cancelled({ b, wasPaid }: { b: any; wasPaid: boolean }) {
  const { t, locale } = useAppText();
  const { formatMoney } = useCurrency();
  const c = b.cancellation;
  const declined = b.status === 'rejected';
  const alone = closedItself(b);
  const typed = c?.reason?.trim();
  const reason = !typed || ['Guest cancelled', 'Cancelled by guest'].includes(typed) ? null : SERVER_REASONS.includes(typed) ? t(`booking.reason_${typed}`) : typed;
  const refunded = c?.refundStatus === 'processed' || b.paymentStatus === 'refunded';
  const amount = Number(c?.refundAmount ?? (b.paymentStatus === 'refunded' ? b.priceBreakdown?.totalAmount : 0) ?? 0);
  return (
    <Part art="calendar" title={declined ? t('booking.declined_title') : alone ? t('booking.expired_title') : t('booking.cancellation_title')}>
      <div className="space-y-3.5">
        {c?.cancelledAt && <PriceRow label={declined ? t('booking.declined_on') : alone ? t('booking.expired_on') : t('booking.cancelled_on')} value={new Date(c.cancelledAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })} />}
        {c?.cancelledBy && !alone && <PriceRow label={declined ? t('booking.declined_by') : t('booking.cancelled_by')} value={c.cancelledBy === 'guest' ? t('booking.cancelled_by_guest') : c.cancelledBy === 'host' ? t('booking.cancelled_by_host') : t('booking.cancelled_by_admin')} />}
        {reason && <div className="flex justify-between gap-6 text-[15px]"><span>{t('booking.reason')}</span><span className="text-right">{reason}</span></div>}
        {wasPaid && <PriceRow total label={t('booking.refund_amount')} value={formatMoney(amount)} />}
      </div>
      <p className="mt-4 rounded-2xl bg-surface-alt px-4 py-3 text-[14px]">{!wasPaid ? t('booking.nothing_charged') : amount <= 0 && !refunded ? t('booking.refund_none') : refunded ? t('booking.refund_processed') : c?.refundStatus === 'failed' ? t('booking.refund_failed') : t('booking.refund_processing')}</p>
    </Part>
  );
}
