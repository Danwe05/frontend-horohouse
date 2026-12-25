'use client';

// One event hall booking, for the guest or the owner, like the app: where it stands, the
// payments (deposit 30 %, balance, caution) and the actions for each side.
import { confirmAction } from '@/components/feedback/confirm';
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, ChevronLeft, MessageSquare } from '@/components/icons';
import { toast } from 'sonner';
import apiClient from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/hooks/useCurrency';
import CheckoutModal from '@/components/payment/CheckoutModal';
import { eventName, hallDate, hallsApi, slotName, type HallBooking, type HallPayPart } from '@/lib/halls';
import { errorMessage } from '@/lib/stay';
import { photoOf } from '@/lib/wishlists';
import { sized } from '@/lib/img';

const EN = {
  back: 'Event halls', failed: 'Couldn’t load this booking', retry: 'Retry',
  status: { requested: 'Waiting', accepted: 'Accepted', declined: 'Declined', cancelled: 'Cancelled', completed: 'Done' } as Record<string, string>,
  explain: {
    requested_guest: 'Your request was sent. The owner will accept or decline it.',
    requested_host: 'A guest asks for this date. Accept to hold it for them, or decline.',
    accepted_guest: (d: string) => `The owner accepted: the date is yours. Next step: the deposit of ${d}.`,
    accepted_host: 'You accepted: this date and slot are held for this guest.',
    declined_guest: 'The owner declined this request.', declined_host: 'You declined this request.',
    cancelled: 'This booking was cancelled.', completed_guest: 'The event took place. Thank you!', completed_host: 'The event took place.',
  },
  date: 'Date', slot: 'Slot', guests: 'Guests', event: 'Event', options: 'Options', message: 'Message',
  payments: 'Payments', deposit: 'Deposit (30 %)', balance: 'Balance', caution: 'Caution (refundable)', paidOn: (d: string) => `Paid on ${d}`,
  afterDeposit: 'After the deposit', cautionHint: 'Kept by HoroHouse, given back after the event', toPay: 'To pay', total: 'Total',
  pay: (a: string) => `Pay ${a}`, hostPayout: 'Your share (after HoroHouse’s 10 % commission) is held in your wallet and can be withdrawn the day after the event.',
  paidCancel: 'A payment was made: to cancel, contact HoroHouse support.',
  accept: 'Accept', acceptConfirm: (d: string) => `Accept this request? ${d} will be held for this guest. Other requests for this slot will be declined.`,
  decline: 'Decline', declineConfirm: 'Decline this request? The guest will be told.',
  cancel: 'Cancel the booking', cancelGuest: 'Cancel? The owner will be told.', cancelHost: 'Cancel? The guest will be told. Cancelling often hurts your hall’s trust.',
  chat: 'Send a message', error: 'Something went wrong',
  label: { deposit: 'Event hall · deposit', balance: 'Event hall · balance', caution: 'Event hall · caution' } as Record<HallPayPart, string>,
};
const FR: typeof EN = {
  back: 'Salles de fête', failed: 'Impossible de charger cette réservation', retry: 'Réessayer',
  status: { requested: 'En attente', accepted: 'Acceptée', declined: 'Refusée', cancelled: 'Annulée', completed: 'Terminée' },
  explain: {
    requested_guest: 'Votre demande est envoyée. Le propriétaire va l’accepter ou la refuser.',
    requested_host: 'Un client demande cette date. Acceptez pour la lui réserver, ou refusez.',
    accepted_guest: (d) => `Le propriétaire a accepté : la date est à vous. Prochaine étape : l’acompte de ${d}.`,
    accepted_host: 'Vous avez accepté : cette date et ce créneau sont réservés pour ce client.',
    declined_guest: 'Le propriétaire a refusé cette demande.', declined_host: 'Vous avez refusé cette demande.',
    cancelled: 'Cette réservation est annulée.', completed_guest: 'L’événement a eu lieu. Merci !', completed_host: 'L’événement a eu lieu.',
  },
  date: 'Date', slot: 'Créneau', guests: 'Invités', event: 'Événement', options: 'Options', message: 'Message',
  payments: 'Paiements', deposit: 'Acompte (30 %)', balance: 'Solde', caution: 'Caution (remboursable)', paidOn: (d) => `Payé le ${d}`,
  afterDeposit: 'Après l’acompte', cautionHint: 'Gardée par HoroHouse, rendue après l’événement', toPay: 'À payer', total: 'Total',
  pay: (a) => `Payer ${a}`, hostPayout: 'Votre part (après la commission HoroHouse de 10 %) est bloquée dans votre portefeuille et retirable le lendemain de l’événement.',
  paidCancel: 'Un paiement a été fait : pour annuler, contactez le support HoroHouse.',
  accept: 'Accepter', acceptConfirm: (d) => `Accepter cette demande ? Le ${d} sera réservé pour ce client. Les autres demandes pour ce créneau seront refusées.`,
  decline: 'Refuser', declineConfirm: 'Refuser cette demande ? Le client sera prévenu.',
  cancel: 'Annuler la réservation', cancelGuest: 'Annuler ? Le propriétaire sera prévenu.', cancelHost: 'Annuler ? Le client sera prévenu. Annuler nuit souvent à la confiance envers votre salle.',
  chat: 'Envoyer un message', error: 'Une erreur est survenue',
  label: { deposit: 'Salle de fête · acompte', balance: 'Salle de fête · solde', caution: 'Salle de fête · caution' },
};

const idOf = (x: any) => String(x?._id ?? x?.id ?? x ?? '');

export default function HallBookingPage() {
  const { locale, id } = useParams<{ locale: string; id: string }>();
  const T = locale === 'fr' ? FR : EN;
  const router = useRouter();
  const { user } = useAuth() as any;
  const { formatMoney } = useCurrency();
  const [b, setB] = useState<HallBooking | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState<HallPayPart | null>(null);

  const load = useCallback(() => {
    hallsApi.get(id).then((x) => { setB(x); setFailed(false); }).catch(() => setFailed(true));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (!b) {
    return (
      <main className="min-h-screen pt-[120px] flex flex-col items-center">
        {failed ? (<><p className="text-[18px] font-semibold">{T.failed}</p><button onClick={load} className="mt-4 h-11 px-6 rounded-full border border-ink font-semibold">{T.retry}</button></>)
          : <Loader size="large" />}
      </main>
    );
  }

  const me = idOf(user?._id ?? user?.id);
  const isHost = idOf(b.hostId) === me;
  const p: any = b.propertyId ?? {};
  const img = photoOf(p);
  const paid = b.payments ?? {};
  const anyPaid = Object.keys(paid).length > 0;
  const accepted = b.status === 'accepted';
  const open = b.status === 'requested' || accepted;
  const parts = ([
    { part: 'deposit', amount: b.price.deposit, label: T.deposit },
    { part: 'balance', amount: b.price.balance, label: T.balance },
    ...(b.price.caution > 0 ? [{ part: 'caution', amount: b.price.caution, label: T.caution }] : []),
  ] as { part: HallPayPart; amount: number; label: string }[]).filter((x) => x.amount > 0);
  const canPay = (part: HallPayPart) => !isHost && accepted && !paid[part] && (part !== 'balance' || !!paid.deposit);
  const dateLabel = hallDate(b.date, locale);
  const shortDate = (d: string) => new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });

  const side = isHost ? 'host' : 'guest';
  const explain = b.status === 'accepted' && !isHost ? T.explain.accepted_guest(formatMoney(b.price.deposit))
    : b.status === 'cancelled' ? T.explain.cancelled
      : (T.explain as any)[`${b.status}_${side}`] ?? '';
  const reason = b.declineReason || b.cancelReason;

  const run = async (confirmText: string, fn: () => Promise<any>) => {
    if (!(await confirmAction({ title: confirmText }))) return;
    setBusy(true);
    try { await fn(); load(); } catch (e) { toast.error(errorMessage(e, T.error)); } finally { setBusy(false); }
  };

  const chat = async () => {
    try {
      await apiClient.createConversation({ participantId: idOf(isHost ? b.guestId : b.hostId), propertyId: idOf(p) });
      router.push(`/${locale}/dashboard/message`);
    } catch (e) {
      toast.error(errorMessage(e, T.error));
    }
  };

  const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
    <div className="flex justify-between gap-6 py-3 border-b border-line text-[15px]"><span className="text-ink-muted">{k}</span><span className="text-right text-ink">{v}</span></div>
  );

  return (
    <main className="min-h-screen bg-white pt-[90px] pb-20">
      <div className="max-w-[720px] mx-auto px-6">
        <Link href={`/${locale}/hall-bookings${isHost ? '?tab=hosting' : ''}`} className="inline-flex items-center gap-1 text-[15px] font-semibold hover:underline mb-6">
          <ChevronLeft className="w-5 h-5" />{T.back}
        </Link>

        <Link href={`/${locale}/properties/${idOf(p)}`} className="flex gap-4 items-center group">
          {img ? <img src={sized(img, 200)} alt="" className="w-20 h-20 rounded-2xl object-cover" /> : <div className="w-20 h-20 rounded-2xl bg-surface-alt" />}
          <div>
            <p className="text-[18px] font-semibold text-ink group-hover:underline">{p.title}</p>
            <p className="text-[14px] text-ink-muted">{[p.neighborhood, p.city].filter(Boolean).join(', ')}</p>
          </div>
        </Link>

        <div className="mt-6 rounded-2xl bg-surface-alt p-4">
          <p className="text-[15px] font-semibold text-ink">{T.status[b.status]}</p>
          <p className="text-[15px] text-ink mt-1">{explain}{reason ? ` “${reason}”` : ''}</p>
        </div>

        <div className="mt-6">
          <Row k={T.date} v={<span className="first-letter:uppercase inline-block">{dateLabel}</span>} />
          <Row k={T.slot} v={slotName(b.slot, locale)} />
          <Row k={T.guests} v={b.guests} />
          {b.eventType && <Row k={T.event} v={eventName(b.eventType, locale)} />}
          {!!b.extras?.length && <Row k={T.options} v={b.extras.map((x) => x.name).join(', ')} />}
          {b.message && <Row k={T.message} v={<span className="whitespace-pre-line">{b.message}</span>} />}
          <Row k={T.total} v={<span className="font-semibold">{formatMoney(b.price.total)}</span>} />
        </div>

        {(accepted || anyPaid || b.status === 'completed') && (
          <section className="mt-8">
            <h2 className="text-[20px] font-semibold text-ink mb-3">{T.payments}</h2>
            <ul className="divide-y divide-line border-y border-line">
              {parts.map((x) => {
                const done = paid[x.part];
                return (
                  <li key={x.part} className="flex items-center justify-between gap-4 py-4">
                    <div>
                      <p className="text-[15px] font-medium text-ink">{x.label} · {formatMoney(x.amount)}</p>
                      <p className="text-[13px] text-ink-muted">
                        {done ? T.paidOn(shortDate(done.paidAt)) : x.part === 'balance' && !paid.deposit ? T.afterDeposit : x.part === 'caution' ? T.cautionHint : T.toPay}
                      </p>
                    </div>
                    {done ? <CheckCircle2 className="w-6 h-6 text-[#0B8A3E]" /> : canPay(x.part) && (
                      <button onClick={() => setPaying(x.part)} className="h-10 px-4 rounded-full bg-ink hover:bg-black text-white font-semibold text-[14px]">{T.pay(formatMoney(x.amount))}</button>
                    )}
                  </li>
                );
              })}
            </ul>
            {isHost && <p className="text-[13px] text-ink-muted mt-3">{T.hostPayout}</p>}
          </section>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          {isHost && b.status === 'requested' && (
            <>
              <button disabled={busy} onClick={() => run(T.acceptConfirm(dateLabel), () => hallsApi.accept(b._id))} className="h-12 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40">{T.accept}</button>
              <button disabled={busy} onClick={() => run(T.declineConfirm, () => hallsApi.decline(b._id))} className="h-12 px-6 rounded-full border border-ink font-semibold">{T.decline}</button>
            </>
          )}
          <button onClick={chat} className="h-12 px-5 rounded-full border border-line font-semibold flex items-center gap-2 hover:border-ink"><MessageSquare className="w-4 h-4" />{T.chat}</button>
          {open && !anyPaid && !(isHost && b.status === 'requested') && (
            <button disabled={busy} onClick={() => run(isHost ? T.cancelHost : T.cancelGuest, () => hallsApi.cancel(b._id))} className="h-12 px-3 font-semibold underline text-destructive">{T.cancel}</button>
          )}
        </div>
        {open && anyPaid && <p className="text-[13px] text-ink-muted mt-3">{T.paidCancel}</p>}
      </div>

      {paying && (
        <CheckoutModal
          open={!!paying}
          onClose={() => { setPaying(null); load(); }}
          onPaid={() => load()}
          amount={parts.find((x) => x.part === paying)?.amount ?? 0}
          label={T.label[paying]}
          target={{ purpose: 'hall', hallBookingId: b._id, hallPart: paying }}
        />
      )}
    </main>
  );
}
