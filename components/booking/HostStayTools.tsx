'use client';

// The host's side of a booking, as in the app: answer a date change request and give their
// side of a problem the guest reported.
import { confirmAction } from '@/components/feedback/confirm';
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';

import { toast } from 'sonner';
import { useCurrency } from '@/hooks/useCurrency';
import { errorMessage, stayApi, type BookingIssue, type DateChange } from '@/lib/stay';

const EN = {
  changeTitle: 'Date change requested', current: 'Current', newer: 'New',
  more: (a: string) => `The guest pays ${a} more before the dates change.`,
  refund: (a: string) => `The guest gets ${a} back, and your payout goes down by your share of it.`,
  none: 'Your payout stays the same.', waitingPay: 'You accepted. Waiting for the guest to pay; the dates change once they do.',
  accept: 'Accept', decline: 'Decline', acceptConfirm: 'Accept the new dates? Your calendar and payout will follow them.',
  reason: 'If you decline, tell the guest why (optional)', reasonPh: 'For example, those dates are not free',
  confirmDecline: 'Decline the new dates', cancel: 'Cancel', failed: 'Something went wrong',
  issueTitle: 'Reported problem', yourSide: 'Your side', replyPh: 'Tell our team what happened', send: 'Send my side', update: 'Update my reply',
  replyFailed: 'Your reply was not sent', sent: 'Sent to our team',
  decidedRefund: (a: string) => `Decision: ${a} refunded to the guest.`, decidedNone: 'Decision: no refund.',
  frozen: 'Your payout for this booking is on hold while we review it.', note: 'Guest’s note',
  cats: {
    could_not_check_in: 'Couldn’t check in', not_as_described: 'Not as described', cleanliness: 'Not clean', safety: 'Safety concern',
    missing_amenities: 'Something missing or broken', host_unresponsive: 'Host not responding', other: 'Something else',
  } as Record<string, string>,
};
const FR: typeof EN = {
  changeTitle: 'Modification de dates demandée', current: 'Actuelles', newer: 'Nouvelles',
  more: (a) => `Le voyageur paie ${a} de plus avant le changement de dates.`,
  refund: (a) => `Le voyageur récupère ${a}, et votre paiement baisse de votre part de ce montant.`,
  none: 'Votre paiement reste le même.', waitingPay: 'Vous avez accepté. En attente du paiement du voyageur ; les dates changeront ensuite.',
  accept: 'Accepter', decline: 'Refuser', acceptConfirm: 'Accepter les nouvelles dates ? Votre calendrier et votre paiement les suivront.',
  reason: 'Si vous refusez, dites pourquoi au voyageur (facultatif)', reasonPh: 'Par exemple, ces dates ne sont pas libres',
  confirmDecline: 'Refuser les nouvelles dates', cancel: 'Annuler', failed: 'Une erreur est survenue',
  issueTitle: 'Problème signalé', yourSide: 'Votre version', replyPh: 'Expliquez à notre équipe ce qui s’est passé', send: 'Envoyer ma version', update: 'Modifier ma réponse',
  replyFailed: 'Votre réponse n’a pas été envoyée', sent: 'Envoyé à notre équipe',
  decidedRefund: (a) => `Décision : ${a} remboursé au voyageur.`, decidedNone: 'Décision : pas de remboursement.',
  frozen: 'Votre paiement pour cette réservation est en attente pendant notre examen.', note: 'Message du voyageur',
  cats: {
    could_not_check_in: 'Arrivée impossible', not_as_described: 'Différent de l’annonce', cleanliness: 'Pas propre', safety: 'Problème de sécurité',
    missing_amenities: 'Élément manquant ou cassé', host_unresponsive: 'Hôte injoignable', other: 'Autre chose',
  },
};

const day = (d: string, locale: string) =>
  new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function HostStayTools({ bookingId, locale, onChanged }: { bookingId: string; locale: string; onChanged?: () => void }) {
  const T = locale === 'fr' ? FR : EN;
  const { formatMoney } = useCurrency();
  const [change, setChange] = useState<DateChange | null>(null);
  const [issue, setIssue] = useState<BookingIssue | null>(null);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    stayApi.dateChange(bookingId).then((r) => setChange(r?.change?.active ? r.change : null)).catch(() => setChange(null));
    stayApi.issue(bookingId).then((r) => { setIssue(r?.issue ?? null); setReply(r?.issue?.hostResponse ?? ''); }).catch(() => setIssue(null));
  }, [bookingId]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<any>, ok?: string, fail = T.failed) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast.success(ok);
      load();
      onChanged?.();
    } catch (e) {
      toast.error(errorMessage(e, fail));
    } finally {
      setBusy(false);
    }
  };

  if (!change && !issue) return null;
  const diff = change ? change.priceBreakdown.totalAmount - change.previousTotal : 0;

  return (
    <div className="space-y-4">
      {change && (
        <div className="rounded-2xl border border-line-strong p-5 text-[15px]">
          <p className="text-[17px] font-semibold text-ink">{T.changeTitle}</p>
          <div className="grid grid-cols-2 gap-4 mt-3">
            <div><p className="text-[13px] text-ink-muted">{T.current}</p><p className="line-through text-ink-muted">{day(change.previousCheckIn, locale)} – {day(change.previousCheckOut, locale)}</p></div>
            <div><p className="text-[13px] text-ink-muted">{T.newer}</p><p className="font-semibold">{day(change.checkIn, locale)} – {day(change.checkOut, locale)}</p></div>
          </div>
          {change.guestNote && <p className="mt-3 text-ink"><span className="text-ink-muted">{T.note}: </span>“{change.guestNote}”</p>}
          <p className="mt-3 text-ink-muted">
            {change.status === 'awaiting_payment' ? T.waitingPay
              : diff > 0 ? T.more(formatMoney(change.amountDue || diff))
                : change.refundAmount > 0 ? T.refund(formatMoney(change.refundAmount)) : T.none}
          </p>
          {change.status === 'pending' && !declining && (
            <div className="flex gap-3 mt-4">
              <button
                disabled={busy}
                onClick={async () => { if (await confirmAction({ title: T.acceptConfirm })) void run(() => stayApi.acceptChange(change._id)); }}
                className="h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40"
              >{T.accept}</button>
              <button disabled={busy} onClick={() => setDeclining(true)} className="h-11 px-6 rounded-full border border-ink font-semibold">{T.decline}</button>
            </div>
          )}
          {change.status === 'pending' && declining && (
            <div className="mt-4">
              <label className="text-[14px] font-medium" htmlFor="dc-reason">{T.reason}</label>
              <textarea id="dc-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder={T.reasonPh} rows={2}
                className="mt-1 w-full rounded-2xl border border-field p-3 focus:outline-none focus:ring-2 focus:ring-ink" />
              <div className="flex gap-3 mt-2">
                <button disabled={busy} onClick={() => run(async () => { await stayApi.declineChange(change._id, reason.trim() || undefined); setDeclining(false); })}
                  className="h-11 px-5 rounded-full bg-destructive text-white font-semibold disabled:opacity-40">{T.confirmDecline}</button>
                <button onClick={() => setDeclining(false)} className="h-11 px-3 font-semibold underline">{T.cancel}</button>
              </div>
            </div>
          )}
        </div>
      )}

      {issue && (
        <div className="rounded-2xl border border-[#F5C2B8] bg-[#FDF0EE] p-5 text-[15px]">
          <p className="text-[17px] font-semibold text-ink">{T.issueTitle} · {T.cats[issue.category] ?? issue.category}</p>
          <p className="mt-2 text-ink whitespace-pre-line">{issue.description}</p>
          {!!issue.photos?.length && (
            <div className="flex gap-2 mt-3 flex-wrap">
              {issue.photos.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="" className="w-20 h-20 rounded-2xl object-cover" /></a>)}
            </div>
          )}
          {issue.status === 'resolved' ? (
            <p className="mt-3 font-medium">{issue.outcome === 'refund' ? T.decidedRefund(formatMoney(issue.refundAmount ?? 0)) : T.decidedNone}</p>
          ) : (
            <>
              <p className="mt-3 text-[14px] text-[#B25E02]">{T.frozen}</p>
              <label className="block text-[14px] font-medium mt-3" htmlFor="is-reply">{T.yourSide}</label>
              <textarea id="is-reply" value={reply} maxLength={2000} onChange={(e) => setReply(e.target.value)} placeholder={T.replyPh} rows={3}
                className="mt-1 w-full rounded-2xl border border-field p-3 bg-white focus:outline-none focus:ring-2 focus:ring-ink" />
              <button
                disabled={busy || reply.trim().length < 3 || reply.trim() === (issue.hostResponse ?? '')}
                onClick={() => run(() => stayApi.respond(issue._id, reply.trim()), T.sent, T.replyFailed)}
                className="mt-2 h-11 px-5 rounded-full bg-ink text-white font-semibold disabled:opacity-40 flex items-center gap-2"
              >
                {busy && <Loader className="text-current" />}{issue.hostResponse ? T.update : T.send}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
