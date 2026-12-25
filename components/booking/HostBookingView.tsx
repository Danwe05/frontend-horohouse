'use client';

// A reservation at your place: the app's screen (app/host/bookings/[id].tsx). Admins see the same page, without the answers.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, ChevronRight, Copy, Printer } from '@/components/icons';
import { blackBtn, Empty, LinkItem, List, LoginFirst, quietBtn, Skeleton, useSignedIn } from '@/components/account/ui';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import HostStayTools from '@/components/booking/HostStayTools';
import BookingReceiptView from '@/components/dashboard/BookingReceiptView';
import { DashPage } from '@/components/dashboard/DashPage';
import { Face, MessageButton, phoneOf } from '@/components/dashboard/home/parts';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed } from '@/components/feedback/notify';
import { PriceRow } from '@/components/reserve/parts';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { hostStage, todayKey, type HostStage } from '@/lib/host-stage';
import { sized } from '@/lib/img';
import { deadlineText, stayDay } from '@/lib/trips';
import { idOf } from '@/lib/viewings';
import { listingHref } from '@/lib/wishlists';
import { cn } from '@/lib/utils';

/** HoroHouse's share until the payout says the exact amount: the app uses the same */
const FEE = 0.1;

const TEXT = {
  en: {
    back: 'Reservations', stage: { needs_reply: 'Waiting for your answer', awaiting_payment: 'Waiting for payment', accepted_unpaid: 'Accepted, waiting for payment', expired: 'Expired', upcoming: 'Confirmed', in_stay: 'Staying now', checkout_due: 'To close' } as Record<HostStage, string>,
    status: { completed: 'Finished', cancelled: 'Cancelled', rejected: 'Declined', no_show: 'Didn’t show up' } as Record<string, string>,
    reply: 'Answer before {x}', replySub: 'After that, the request closes by itself.', paySub: 'The guest has until {x} to pay. The nights are held until then.', close: 'The stay is over', closeSub: 'Close it to ask for a review. It closes by itself after checkout day.', closeBtn: 'Close the stay',
    accept: 'Accept the request', acceptSub: '{x} will then have 24 hours to pay.', acceptNote: 'Welcome message (optional)', acceptPh: 'For example: happy to host you! Call me when you arrive.',
    decline: 'Decline the request', declineSub: 'The guest will be told, and the nights open up again.', declineNote: 'Reason (optional)', declinePh: 'For example: the place is not free on these dates.',
    cancel: 'Cancel this reservation', cancelAsk: 'Cancel this reservation?', cancelSub: '{x} gets all their money back and will be told. This can’t be undone, and guests count on you: do it only if you have no other choice.', cancelYes: 'Cancel the stay', keep: 'Keep it',
    from: 'Message from the guest', yours: 'Your message', print: 'Print', host: 'Host', helpSub: 'Our team answers you here', infants: 'Babies', estimate: 'Estimate: the exact amount shows once the guest has paid.', guestPays: 'Guest paid', issue: 'Date changes and problems', reason: 'Reason', off: 'Cancelled on {x}',
  },
  fr: {
    back: 'Réservations', stage: { needs_reply: 'Attend votre réponse', awaiting_payment: 'Attend le paiement', accepted_unpaid: 'Acceptée, attend le paiement', expired: 'Expirée', upcoming: 'Confirmée', in_stay: 'Sur place', checkout_due: 'À clôturer' } as Record<HostStage, string>,
    status: { completed: 'Terminée', cancelled: 'Annulée', rejected: 'Refusée', no_show: 'Absent' } as Record<string, string>,
    reply: 'Répondez avant {x}', replySub: 'Ensuite, la demande se ferme toute seule.', paySub: 'Le voyageur a jusqu’au {x} pour payer. Les nuits sont gardées jusque-là.', close: 'Le séjour est terminé', closeSub: 'Clôturez-le pour demander un avis. Il se clôture tout seul après le jour du départ.', closeBtn: 'Clôturer le séjour',
    accept: 'Accepter la demande', acceptSub: '{x} aura ensuite 24 heures pour payer.', acceptNote: 'Message de bienvenue (facultatif)', acceptPh: 'Par exemple : ravi de vous accueillir ! Appelez-moi à votre arrivée.',
    decline: 'Refuser la demande', declineSub: 'Le voyageur sera prévenu, et les nuits redeviennent libres.', declineNote: 'Raison (facultatif)', declinePh: 'Par exemple : le logement n’est pas libre à ces dates.',
    cancel: 'Annuler cette réservation', cancelAsk: 'Annuler cette réservation ?', cancelSub: '{x} récupère tout son argent et sera prévenu(e). C’est irréversible, et les voyageurs comptent sur vous : ne le faites que si vous n’avez pas le choix.', cancelYes: 'Annuler le séjour', keep: 'La garder',
    from: 'Message du voyageur', yours: 'Votre message', print: 'Imprimer', host: 'Hôte', helpSub: 'Notre équipe vous répond ici', infants: 'Bébés', estimate: 'Estimation : le montant exact s’affiche une fois le paiement reçu.', guestPays: 'Le voyageur a payé', issue: 'Changements de dates et problèmes', reason: 'Raison', off: 'Annulée le {x}',
  },
};

export default function HostBookingView({ id }: { id: string }) {
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const { formatMoney } = useCurrency();
  const router = useRouter();
  const { ready, user } = useSignedIn();
  const uid = String(user?.id ?? user?._id ?? '');
  const admin = user?.role === 'admin';
  const [b, setB] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'failed' | 'missing' | 'ok'>('loading');
  const [ask, setAsk] = useState<'accept' | 'decline' | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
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

  // My own stay: the guest's page has the payment, the refund and the ticket
  const mine = !!b && !!uid && idOf(b.guestId) === uid;
  useEffect(() => { if (mine) router.replace(`/${lang}/trips/${id}`); }, [mine, router, lang, id]);

  const list = admin ? '/dashboard/admin/bookings' : '/dashboard/host/bookings';
  if (ready && !user) return <DashPage><LoginFirst art="calendar" title={t('host_booking.reservation')} /></DashPage>;
  if (state === 'missing') return <DashPage><Empty art="search" title={t('host_booking.not_found')} action={T.back} href={list} /></DashPage>;
  if (state === 'failed') return <DashPage><Empty art="wifi" title={t('host_booking.load_error')} action={t('common.retry')} onClick={() => { setState('loading'); void load(); }} /></DashPage>;
  if (!b || mine) return <DashPage><Skeleton rows={4} height={150} /></DashPage>;

  const p = b.propertyId ?? {};
  const guest = b.guestId && typeof b.guestId === 'object' ? b.guestId : {};
  const host = b.hostId && typeof b.hostId === 'object' ? b.hostId : null;
  const name: string = guest.name || t('host_booking.guest');
  const first = name.trim().split(/\s+/)[0];
  const stage = hostStage(b, now, todayKey());
  const pb = b.priceBreakdown ?? {};
  const g = b.guests ?? {};
  const st = p.shortTermAmenities ?? {};
  const code = `HRHS-${String(b._id).slice(-8).toUpperCase()}`;
  const paid = b.paymentStatus === 'paid';
  const total = Number(pb.totalAmount ?? 0);
  const exact = b.payout?.amount != null;
  const fee = exact ? Math.max(0, total - Number(b.payout.amount)) : Math.round(total * FEE);
  const photo = typeof p.images?.[0] === 'string' ? p.images[0] : p.images?.[0]?.url;
  const phone = phoneOf(guest.phoneNumber);
  const until = b.expiresAt ? deadlineText(b.expiresAt, locale) : '';
  const tone = stage === 'upcoming' || stage === 'in_stay' ? '#008A05' : stage && stage !== 'expired' ? '#B25E02' : b.status === 'cancelled' || b.status === 'rejected' ? '#C13515' : '#929292';
  const canCancel = !admin && uid === idOf(b.hostId) && (stage === 'upcoming' || stage === 'accepted_unpaid');

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); done('Code copied', 'Code copié'); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  const act = async (key: string, run: () => Promise<unknown>, en: string, fr: string) => {
    setBusy(key);
    try { await run(); done(en, fr); setAsk(null); setNote(''); } catch (e) { failed(e); } finally { setBusy(''); await load(); }
  };
  const answer = () => {
    const text = note.trim() || undefined;
    return ask === 'accept'
      ? act('accept', () => apiClient.confirmBooking(b._id, { hostNote: text }), 'Request accepted', 'Demande acceptée')
      : act('decline', () => apiClient.rejectBooking(b._id, { reason: text }), 'Request declined', 'Demande refusée');
  };
  const close = () => act('close', () => apiClient.completeBooking(b._id), 'Stay closed', 'Séjour clôturé');
  const cancel = async () => {
    if (!(await confirmAction({ title: T.cancelAsk, body: T.cancelSub.replace('{x}', name), yes: T.cancelYes, no: T.keep, danger: true }))) return;
    await act('cancel', () => apiClient.cancelBooking(b._id, { reason: 'Cancelled by the host' }), 'Reservation cancelled', 'Réservation annulée');
  };

  const needsReply = stage === 'needs_reply' && !admin;
  const answers = needsReply && (
    <div className="flex gap-3">
      <button type="button" disabled={!!busy} onClick={() => { setNote(''); setAsk('decline'); }} className={cn(quietBtn, 'flex-1')}>{t('host_dashboard.decline')}</button>
      <button type="button" disabled={!!busy} onClick={() => { setNote(''); setAsk('accept'); }} className={cn(blackBtn, 'flex-1')}>{t('host_booking.accept')}</button>
    </div>
  );
  const people = [t('host_booking.adults', { count: g.adults ?? 1 }), g.children > 0 && t('host_booking.children', { count: g.children }), g.infants > 0 && `${T.infants} : ${g.infants}`].filter(Boolean).join(', ');

  return (
    <>
      <BookingReceiptView booking={b} />
      <div className="print:hidden">
        <DashPage>
          <Link href={list} className="mb-5 inline-flex items-center gap-2 text-[15px] font-semibold hover:underline"><ArrowLeft className="h-4 w-4" />{T.back}</Link>
          <p className="flex items-center gap-2 text-[14px] font-semibold"><span className="h-2 w-2 rounded-full" style={{ background: tone }} />{stage ? T.stage[stage] : T.status[b.status] ?? b.status}</p>
          <h1 className="mt-1.5 text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{stage === 'needs_reply' ? t('host_booking.title_request', { name: first }) : t('host_booking.title_stay', { name: first })}</h1>
          <p className="mt-1.5 text-[16px] text-ink-muted">{stayDay(b.checkIn, locale)} – {stayDay(b.checkOut, locale)}</p>

          <div className="mt-8 grid grid-cols-1 items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-8">
              {needsReply && <Note art="clock" title={until ? T.reply.replace('{x}', until) : T.stage.needs_reply} sub={T.replySub}>{answers}</Note>}
              {(stage === 'awaiting_payment' || stage === 'accepted_unpaid') && <Note art="coins" title={T.stage[stage]} sub={until ? T.paySub.replace('{x}', until) : undefined} />}
              {stage === 'checkout_due' && !admin && <Note art="key" title={T.close} sub={T.closeSub}><button type="button" disabled={!!busy} onClick={() => void close()} className={blackBtn}>{busy === 'close' && <Loader className="text-white" />}{T.closeBtn}</button></Note>}

              <div className="overflow-hidden rounded-[24px] border border-line">
                <div className="flex items-center gap-4 p-5">
                  <Face name={name} photo={guest.profilePicture} size={60} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-ink-muted">{t('host_booking.guest')}</p>
                    <p className="truncate text-[20px] font-bold tracking-[-0.02em]">{name}</p>
                    {guest.email && <a href={`mailto:${guest.email}`} className="block truncate text-[14px] text-ink-muted hover:underline">{guest.email}</a>}
                  </div>
                </div>
                {b.guestNote && <div className="border-t border-line p-5"><p className="text-[13px] text-ink-muted">{T.from}</p><p className="mt-1 whitespace-pre-line text-[15px] leading-6">{b.guestNote}</p></div>}
                {b.hostNote && <div className="border-t border-line p-5"><p className="text-[13px] text-ink-muted">{T.yours}</p><p className="mt-1 whitespace-pre-line text-[15px] leading-6">{b.hostNote}</p></div>}
                <div className="flex divide-x divide-line border-t border-line text-[15px] font-semibold">
                  {idOf(guest) && <MessageButton to={idOf(guest)} listing={idOf(p) || undefined} className="flex-1 py-3.5 hover:bg-surface-alt">{t('host_booking.message')}</MessageButton>}
                  {phone && <a href={`tel:${phone}`} className="flex-1 py-3.5 text-center hover:bg-surface-alt">{t('host_booking.call')}</a>}
                </div>
              </div>

              <section>
                <h2 className="mb-4 text-[20px] font-bold tracking-[-0.02em]">{t('host_booking.reservation')}</h2>
                <div className="rounded-[24px] border border-line">
                  <div className="grid grid-cols-2 divide-x divide-line border-b border-line">
                    <Day label={t('host_booking.check_in')} day={stayDay(b.checkIn, locale)} time={st.checkInTime && t('booking.from_time', { time: st.checkInTime })} />
                    <Day label={t('host_booking.checkout')} day={stayDay(b.checkOut, locale)} time={st.checkOutTime && t('booking.by_time', { time: st.checkOutTime })} />
                  </div>
                  <Row art="people" label={t('host_booking.guests')} value={people} />
                  {b.nights > 0 && <Row art="moon" label={t('host_booking.nights_label')} value={String(b.nights)} />}
                  <div className="flex items-center gap-4 px-5 py-4">
                    <ArtIcon name="tag" size={34} />
                    <div className="min-w-0 flex-1"><p className="text-[14px] text-ink-muted">{t('host_booking.code')}</p><p className="text-[17px] font-bold tracking-[0.04em]">{code}</p></div>
                    <button type="button" onClick={() => void copy()} aria-label={t('host_booking.copy')} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-hover hover:bg-line">{copied ? <Check className="h-[18px] w-[18px]" /> : <Copy className="h-[18px] w-[18px]" />}</button>
                  </div>
                </div>
              </section>

              {b.cancellation && b.status !== 'completed' && (
                <section className="rounded-[24px] bg-surface-alt p-5 text-[15px] leading-6">
                  {b.cancellation.cancelledAt && <p className="font-semibold">{T.off.replace('{x}', new Date(b.cancellation.cancelledAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
                  {/* Codes the server writes itself are not shown */}
                  {b.cancellation.reason && !/^[a-z]+(_[a-z]+)+$/.test(b.cancellation.reason) && <p className="text-ink-muted">{T.reason} : {b.cancellation.reason}</p>}
                </section>
              )}

              <HostStayTools bookingId={String(b._id)} locale={lang} onChanged={() => void load()} />

              <List><LinkItem art="headset" title={t('host_booking.support')} sub={T.helpSub} href="/support" /></List>
              {canCancel && <button type="button" disabled={!!busy} onClick={() => void cancel()} className="inline-flex items-center gap-2 text-[15px] font-semibold text-destructive underline underline-offset-4">{busy === 'cancel' && <Loader className="text-current" />}{T.cancel}</button>}
            </div>

            <aside className="space-y-5 lg:sticky lg:top-24">
              <Link href={idOf(p) ? listingHref(lang, p) : list} className="flex items-center gap-4 rounded-[24px] border border-line p-4 transition-colors hover:bg-surface-alt">
                <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-[16px] bg-surface-alt">{photo ? <img src={sized(photo, 200)} alt="" className="h-full w-full object-cover" /> : <ArtIcon name="house" size={48} className="text-ink-faint" />}</span>
                <span className="min-w-0 flex-1"><span className="line-clamp-2 text-[16px] font-bold leading-snug">{p.title || t('host_booking.listing')}</span><span className="mt-0.5 block truncate text-[14px] text-ink-muted">{[p.neighborhood, p.city].filter(Boolean).join(', ') || p.address}</span></span>
                <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
              </Link>

              {/* Co-hosts run the stay, not the money */}
              {total > 0 && !b.viewerIsCoHost && (
                <div className="rounded-[28px] bg-white p-6 shadow-card">
                  <div className="mb-5 flex items-center gap-4"><ArtIcon name="coins" size={54} /><div><p className="text-[14px] text-ink-muted">{t('host_booking.you_earn')}</p><p className="text-[26px] font-bold leading-tight tracking-[-0.02em]">{formatMoney(total - fee)}</p></div></div>
                  <div className="space-y-3.5">
                    {pb.nights > 0 && pb.pricePerNight > 0 && <PriceRow label={`${formatMoney(pb.pricePerNight)} × ${t('host_booking.nights', { count: pb.nights })}`} value={formatMoney(pb.subtotal ?? pb.pricePerNight * pb.nights)} />}
                    {pb.extraGuestFee > 0 && <PriceRow label={t('booking.extra_guest_fee', { count: pb.extraGuests ?? 1 })} value={formatMoney(pb.extraGuestFee)} />}
                    {pb.breakfastFee > 0 && <PriceRow label={t('booking.breakfast_fee')} value={formatMoney(pb.breakfastFee)} />}
                    {pb.cleaningFee > 0 && <PriceRow label={t('host_booking.cleaning')} value={formatMoney(pb.cleaningFee)} />}
                    {pb.serviceFee > 0 && <PriceRow label={t('booking.service_fee')} value={formatMoney(pb.serviceFee)} />}
                    {pb.taxAmount > 0 && <PriceRow label={t('booking.taxes')} value={formatMoney(pb.taxAmount)} />}
                    {pb.discountAmount > 0 && <PriceRow good label={t('booking.discount')} value={`-${formatMoney(pb.discountAmount)}`} />}
                    <PriceRow total label={paid ? T.guestPays : t('host_booking.guest_paid')} value={formatMoney(total)} />
                    {fee > 0 && <PriceRow label={t('host_booking.platform_fee')} value={`-${formatMoney(fee)}`} />}
                  </div>
                  <p className={cn('mt-5 rounded-2xl px-4 py-3 text-[14px] font-semibold', paid ? 'bg-[#EAF6EE] text-[#0B7A37]' : 'bg-[#FFF5E6] text-[#B25E02]')}>{paid ? t('host_booking.paid') : b.paymentStatus === 'refunded' ? t('booking.pay_status_refunded') : t('host_booking.awaiting')}{paid && b.paidAt && ` · ${new Date(b.paidAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}`}</p>
                  {b.payout ? <p className={cn('mt-3 text-[14px] leading-5', b.payout.status === 'frozen' ? 'text-destructive' : 'text-ink-muted')}>{t(`booking_issues.host_payout_${b.payout.status}`, { date: b.payout.releaseAt ? new Date(b.payout.releaseAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : '', amount: formatMoney(b.payout.amount) })}</p>
                    : <p className="mt-3 text-[13px] leading-5 text-ink-muted">{T.estimate}</p>}
                  {paid && <button type="button" onClick={() => window.print()} className={cn(quietBtn, 'mt-5 w-full')}><Printer className="h-4 w-4" />{T.print}</button>}
                </div>
              )}

              {admin && host && (
                <div className="flex items-center gap-4 rounded-[24px] border border-line p-5">
                  <Face name={host.name || T.host} photo={host.profilePicture} size={52} />
                  <div className="min-w-0 flex-1"><p className="text-[13px] text-ink-muted">{T.host}</p><p className="truncate text-[17px] font-bold">{host.name}</p>{host.email && <p className="truncate text-[14px] text-ink-muted">{host.email}</p>}</div>
                  {idOf(host) && <MessageButton to={idOf(host)} listing={idOf(p) || undefined} className="h-10 rounded-full bg-surface-hover px-4 text-[14px] font-semibold hover:bg-line">{t('host_booking.message')}</MessageButton>}
                </div>
              )}
            </aside>
          </div>
        </DashPage>
      </div>

      <Sheet open={!!ask} onClose={() => { if (!busy) setAsk(null); }} title={ask === 'decline' ? T.decline : T.accept} footer={(
        <div className="flex gap-3">
          <button type="button" disabled={!!busy} onClick={() => setAsk(null)} className={cn(quietBtn, 'flex-1')}>{t('common.cancel')}</button>
          <button type="button" disabled={!!busy} onClick={() => void answer()} className={cn(blackBtn, 'flex-1', ask === 'decline' && 'bg-destructive hover:bg-[#a32c11]')}>{busy && <Loader className="text-white" />}{ask === 'decline' ? t('host_dashboard.decline') : t('host_booking.accept')}</button>
        </div>
      )}>
        <p className="text-[15px] leading-6 text-ink-muted">{ask === 'decline' ? T.declineSub : T.acceptSub.replace('{x}', name)}</p>
        <label className="mt-5 block text-[14px] font-semibold">{ask === 'decline' ? T.declineNote : T.acceptNote}
          <textarea value={note} maxLength={500} rows={4} onChange={(e) => setNote(e.target.value)} placeholder={ask === 'decline' ? T.declinePh : T.acceptPh} className="mt-1.5 w-full rounded-2xl border border-field p-4 text-[16px] font-normal outline-none placeholder:text-ink-faint focus:border-ink focus:ring-1 focus:ring-ink" />
        </label>
      </Sheet>
    </>
  );
}

function Note({ art, title, sub, children }: { art: ArtName; title: string; sub?: string; children?: ReactNode }) {
  return <div className="rounded-[24px] bg-surface-alt p-5"><div className="flex items-center gap-4"><ArtIcon name={art} size={54} /><div><p className="text-[17px] font-bold">{title}</p>{sub && <p className="mt-0.5 text-[14px] leading-5 text-ink-muted">{sub}</p>}</div></div>{children && <div className="mt-4">{children}</div>}</div>;
}
function Day({ label, day, time }: { label: string; day: string; time?: string }) {
  return <div className="p-5"><p className="text-[13px] text-ink-muted">{label}</p><p className="mt-1 text-[17px] font-bold first-letter:uppercase">{day}</p>{time && <p className="mt-0.5 text-[14px] text-ink-muted">{time}</p>}</div>;
}
function Row({ art, label, value }: { art: ArtName; label: string; value: string }) {
  return <div className="flex items-center gap-4 border-b border-line px-5 py-4 text-[15px]"><ArtIcon name={art} size={34} /><span className="flex-1">{label}</span><span className="text-right font-semibold">{value}</span></div>;
}
