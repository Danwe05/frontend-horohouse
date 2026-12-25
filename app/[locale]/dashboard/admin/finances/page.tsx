'use client';

// Money, as in the app's admin: payments that need a decision, hall cautions to give back,
// and the last 30 days at a glance.
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { AdminShell, Tabs, useTeamAccess } from '@/components/admin/AdminShell';
import { Body, Contact, Facts, Tag, askForm, black, card, soft, useLoad, useTx, type Tx } from '@/components/admin/kit';
import { Chips } from '@/components/dashboard/DashPage';
import { done } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import { adminExtra, type AdminCaution, type PaymentReviewItem } from '@/lib/adminExtra';
import { cn } from '@/lib/utils';

type Tab = 'review' | 'cautions' | 'overview';
const REASON: Record<string, [string, string]> = {
  amount_mismatch: ['The amount didn’t match', 'Montant différent du prix'], duplicate_payment: ['Paid twice', 'Payé deux fois'],
  paid_after_booking_closed: ['Paid after the booking closed', 'Payé après la clôture de la réservation'], paid_after_booking_cancelled: ['Paid after the booking was cancelled', 'Payé après l’annulation de la réservation'],
  paid_after_booking_rejected: ['Paid after the host declined', 'Payé après le refus de l’hôte'], hall_part_not_payable: ['This part of the hall wasn’t payable any more', 'Cette part de la salle n’était plus à payer'],
  order_not_payable: ['The order couldn’t be paid any more', 'La commande n’était plus à payer'], rent_share_not_payable: ['The rent was already paid', 'Le loyer était déjà payé'],
  store_purchase_not_activated: ['App store purchase not activated', 'Achat de l’App Store ou de Google Play non activé'], completed_at_provider_without_webhook: ['Paid, but the confirmation never came', 'Payé, mais la confirmation n’est jamais arrivée'],
  paid_after_booking_expired: ['Paid after the time to pay ran out', 'Payé après la fin du délai'], paid_after_booking_completed: ['Paid after the stay ended', 'Payé après la fin du séjour'],
};
const reason = (code: string, tx: Tx) => tx(...(REASON[code] ?? ['Needs a check', 'À vérifier']));
const METHOD: Record<string, string> = { mtn_momo: 'MTN MoMo', momo: 'MTN MoMo', orange_money: 'Orange Money', om: 'Orange Money' };

export default function AdminFinancesPage() {
  const { tx, day, time, lang } = useTx();
  const { formatMoney } = useCurrency();
  const { can } = useTeamAccess();
  const canDecide = can('finance_refunds');
  const [tab, setTab] = useState<Tab>('review');
  const [state, setState] = useState<'open' | 'resolved'>('open');
  const [held, setHeld] = useState<'open' | 'done'>('open');
  const summary = useLoad(() => adminExtra.reviewSummary(30));
  const review = useLoad(() => adminExtra.paymentsToReview(state), state);
  const cautions = useLoad(() => adminExtra.cautions(held), held);
  const again = () => { review.reload(); summary.reload(); };

  const refund = (it: PaymentReviewItem) => askForm({
    title: tx(`Refund ${formatMoney(it.amount)}`, `Rembourser ${formatMoney(it.amount)}`), yes: tx('Refund', 'Rembourser'), fields: [],
    body: tx('The money goes back through CamerPay to the number that paid. This can’t be undone.', 'L’argent repart par CamerPay vers le numéro qui a payé. C’est définitif.'),
    run: async () => { await adminExtra.refundPayment(it.source, it.id); done('Refund sent', 'Remboursement envoyé'); again(); },
  });
  const resolve = (it: PaymentReviewItem, byHand: boolean) => askForm({
    title: byHand ? tx('Refunded by hand', 'Remboursé à la main') : tx('No refund needed', 'Pas de remboursement'), yes: tx('Close', 'Clore'),
    body: byHand ? tx('Use this once you have sent the money yourself. Nothing is sent from here.', 'À utiliser une fois l’argent envoyé par vous-même. Rien ne part d’ici.') : tx('The payment stays as it is and leaves this list.', 'Le paiement reste tel quel et quitte cette liste.'),
    fields: [
      ...(byHand ? [{ key: 'amount', label: tx('Amount sent back (FCFA)', 'Montant rendu (FCFA)'), kind: 'amount' as const, value: String(it.amount), required: true, min: 1, max: it.amount }] : []),
      { key: 'note', label: tx('Note for the team (optional)', 'Note pour l’équipe (facultatif)'), kind: 'area', max: 500 },
    ],
    run: async (v) => {
      await adminExtra.resolvePayment(it.source, it.id, { resolution: byHand ? 'refunded_manually' : 'no_refund_needed', amount: byHand ? Number(v.amount) : undefined, note: v.note || undefined });
      done('Payment closed', 'Paiement clos'); again();
    },
  });
  const settle = (c: AdminCaution) => askForm({
    title: tx('Settle the caution', 'Régler la caution'), yes: tx('Settle', 'Régler'),
    body: tx(`${formatMoney(c.cautionAmount)} was held. What isn’t kept goes back to the guest.`, `${formatMoney(c.cautionAmount)} ont été retenus. Ce qui n’est pas gardé revient au client.`),
    fields: [
      { key: 'how', label: tx('After the event', 'Après l’événement'), kind: 'choice', options: [{ value: 'all', label: tx('Give it all back', 'Tout rendre') }, { value: 'keep', label: tx('Keep some for damage', 'Garder pour des dégâts') }] },
      { key: 'keep', label: tx('Amount to keep (FCFA)', 'Montant à garder (FCFA)'), kind: 'amount', required: true, min: 1, max: c.cautionAmount, show: (v) => v.how === 'keep' },
      { key: 'reason', label: tx('What was damaged? (both sides see this)', 'Qu’est-ce qui a été abîmé ? (visible des deux côtés)'), kind: 'area', required: true, min: 3, max: 500, show: (v) => v.how === 'keep' },
    ],
    run: async (v) => { await adminExtra.settleCaution(c._id, v.how === 'keep' ? { keep: Number(v.keep), reason: v.reason } : { keep: 0 }); done('Caution settled', 'Caution réglée'); cautions.reload(); },
  });
  const outcome = (it: PaymentReviewItem) => (it.resolution === 'no_refund_needed' ? tx('No refund', 'Sans remboursement')
    : `${it.resolution === 'refunded_manually' ? tx('Refunded by hand', 'Remboursé à la main') : tx('Refunded', 'Remboursé')}${it.refundAmount ? ` · ${formatMoney(it.refundAmount)}` : ''}`);

  const s = summary.data;
  const tiles: [string, ReactNode, string?][] = s ? [
    [tx('HoroHouse’s commission', 'Commission de HoroHouse'), formatMoney(s.platformCommission)], [tx('Paid to hosts', 'Versé aux hôtes'), formatMoney(s.hostPayouts)],
    [tx('Paid bookings', 'Réservations payées'), s.paidBookings], [tx('Refunded', 'Remboursé'), `${formatMoney(s.refundedTotal)} (${s.refundCount})`],
    [tx('Payments to review', 'Paiements à examiner'), s.paymentsToReview], ...(can('verification') ? [[tx('IDs to check', 'Identités à vérifier'), s.pendingIdentities, `/${lang}/dashboard/admin/identities`] as [string, ReactNode, string]] : []),
  ] : [];

  return (
    <AdminShell title={tx('Finances', 'Finances')} sub={canDecide ? undefined : tx('You can look here; decisions about money need the refunds access.', 'Vous pouvez consulter ; décider sur l’argent demande l’accès aux remboursements.')} area="finance_view">
      <Tabs value={tab} onChange={setTab} items={[
        { key: 'review', label: tx('To review', 'À examiner'), count: s?.paymentsToReview ?? review.data?.openCount },
        { key: 'cautions', label: tx('Hall cautions', 'Cautions des salles') }, { key: 'overview', label: tx('Last 30 days', '30 derniers jours') },
      ]} />

      {tab === 'review' && (
        <>
          <div className="mb-5"><Chips value={state} onChange={setState} items={[{ key: 'open', label: tx('Open', 'Ouverts') }, { key: 'resolved', label: tx('Closed', 'Clos') }]} /></div>
          <Body of={review} none={!review.data?.items.length} art="coins" empty={state === 'open' ? tx('No payment needs a decision', 'Aucun paiement à examiner') : tx('No closed payment yet', 'Aucun paiement clos')} height={180}>
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
              {review.data?.items.map((it) => (
                <article key={`${it.source}-${it.id}`} className={card}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="text-[20px] font-bold tracking-[-0.02em]">{formatMoney(it.amount)}</p><h2 className="text-[15px] font-semibold">{reason(it.reasonCode, tx)}</h2></div>
                    {it.state !== 'open' && <Tag tone={it.state === 'refunding' ? 'wait' : 'plain'}>{it.state === 'refunding' ? tx('Refund on its way', 'Remboursement en cours') : outcome(it)}</Tag>}
                  </div>
                  {it.error && <p className="mt-2 text-[14px] text-destructive">{it.error}</p>}
                  <Facts className="mt-4" items={[
                    [tx('For', 'Pour'), it.booking?.propertyTitle ?? it.purchase?.label ?? undefined], [tx('Paid by', 'Payé par'), it.guest && <Contact key="g" of={{ name: it.guest.name, phoneNumber: it.guest.phone, email: it.guest.email }} />],
                    [tx('Method', 'Moyen'), it.method ? METHOD[it.method] ?? it.method : undefined], [tx('Date', 'Date'), time(it.paidAt ?? it.createdAt)],
                    [tx('Reference', 'Référence'), it.reference], [tx('Details', 'Détails'), it.reasonDetail], [tx('Decided by', 'Décidé par'), it.reviewedByName], [tx('Note', 'Note'), it.note],
                  ]} />
                  {it.state === 'open' && canDecide && (
                    <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                      {it.canRefundOnline && <button type="button" onClick={() => refund(it)} className={black}>{tx('Refund with CamerPay', 'Rembourser par CamerPay')}</button>}
                      <button type="button" onClick={() => resolve(it, true)} className={soft}>{tx('Refunded by hand', 'Remboursé à la main')}</button>
                      <button type="button" onClick={() => resolve(it, false)} className={soft}>{tx('No refund needed', 'Pas de remboursement')}</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </Body>
        </>
      )}

      {tab === 'cautions' && (
        <>
          <div className="mb-5"><Chips value={held} onChange={setHeld} items={[{ key: 'open', label: tx('To give back', 'À rendre') }, { key: 'done', label: tx('Settled', 'Réglées') }]} /></div>
          <Body of={cautions} none={!cautions.data?.length} art="balloons" empty={tx('No caution here', 'Aucune caution ici')} height={160}>
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
              {cautions.data?.map((c) => (
                <article key={c._id} className={card}>
                  <p className="text-[20px] font-bold tracking-[-0.02em]">{formatMoney(c.cautionAmount)}</p>
                  <h2 className="text-[15px] font-semibold">{c.propertyId?.title ?? '–'}</h2>
                  <Facts className="mt-4" items={[
                    [tx('Event', 'Événement'), day(c.date)], [tx('Guest', 'Client'), <Contact key="g" of={c.guestId} />], [tx('Host', 'Hôte'), <Contact key="h" of={c.hostId} />],
                    [tx('Kept', 'Gardé'), c.cautionSettlement && formatMoney(c.cautionSettlement.kept ?? 0)], [tx('Reason', 'Motif'), c.cautionSettlement?.reason],
                  ]} />
                  {held === 'open' && canDecide && (
                    <div className="mt-5 border-t border-line pt-4">
                      {c.eventPassed ? <button type="button" onClick={() => settle(c)} className={black}>{tx('Settle the caution', 'Régler la caution')}</button> : <p className="text-[14px] text-ink-muted">{tx('You can settle it after the event.', 'À régler après l’événement.')}</p>}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </Body>
        </>
      )}

      {tab === 'overview' && (
        <Body of={summary} rows={2}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tiles.map(([k, v, href]) => {
              const inside = <><p className="text-[14px] text-ink-muted">{k}</p><p className="mt-1 text-[24px] font-bold tracking-[-0.02em]">{v}</p></>;
              return href ? <Link key={k} href={href} className={cn(card, 'transition-colors hover:bg-surface-alt')}>{inside}</Link> : <div key={k} className={card}>{inside}</div>;
            })}
          </div>
        </Body>
      )}
    </AdminShell>
  );
}
