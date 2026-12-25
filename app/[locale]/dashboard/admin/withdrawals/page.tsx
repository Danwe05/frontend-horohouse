'use client';

// Host withdrawals that need a hand: mark as sent (with the provider's reference) or give the
// money back to the host's balance.
import { useState } from 'react';
import { AdminShell, Tabs, useTeamAccess } from '@/components/admin/AdminShell';
import { Body, Contact, Facts, Tag, askForm, black, card, soft, useLoad, useTx } from '@/components/admin/kit';
import { done } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import { adminExtra, type AdminWithdrawal } from '@/lib/adminExtra';

type S = 'pending' | 'success' | 'failed';

export default function AdminWithdrawalsPage() {
  const { tx, time } = useTx();
  const { formatMoney } = useCurrency();
  const { can } = useTeamAccess();
  const [status, setStatus] = useState<S>('pending');
  const list = useLoad(() => adminExtra.withdrawals(status), status);
  const method = (m?: string) => (m === 'mtn_momo' ? 'MTN MoMo' : m === 'orange_money' ? 'Orange Money' : m === 'bank_transfer' ? tx('Bank transfer', 'Virement bancaire') : m ?? '–');

  const sent = (w: AdminWithdrawal) => askForm({
    title: tx(`${formatMoney(w.amount)} sent`, `${formatMoney(w.amount)} envoyés`), yes: tx('Mark as sent', 'Marquer envoyé'),
    body: tx('Use this once you have sent the money yourself. The host is told it’s on its way.', 'À utiliser une fois l’argent envoyé par vous-même. L’hôte est prévenu.'),
    fields: [
      { key: 'ref', label: tx('Reference from the operator or bank (optional)', 'Référence de l’opérateur ou de la banque (facultatif)'), max: 100 },
      { key: 'note', label: tx('Note for the team (optional)', 'Note pour l’équipe (facultatif)'), kind: 'area', max: 500 },
    ],
    run: async (v) => { await adminExtra.markSent(w.id, v.ref || undefined, v.note || undefined); done('Marked as sent', 'Marqué comme envoyé'); list.reload(); },
  });
  const back = (w: AdminWithdrawal) => askForm({
    title: tx('Give it back to the balance', 'Rendre au solde'), yes: tx('Give back', 'Rendre'),
    body: tx(`${formatMoney(w.amount)} returns to the host’s HoroHouse balance. They can ask again.`, `${formatMoney(w.amount)} reviennent sur le solde HoroHouse de l’hôte, qui pourra refaire la demande.`),
    fields: [{ key: 'reason', label: tx('Reason (the host will see this)', 'Motif (l’hôte le verra)'), kind: 'area', max: 500 }],
    run: async (v) => { await adminExtra.giveBack(w.id, v.reason || undefined); done('Given back to the balance', 'Rendu au solde'); list.reload(); },
  });

  return (
    <AdminShell title={tx('Withdrawals', 'Retraits')} sub={tx('Money hosts asked to receive.', 'Argent que les hôtes ont demandé à recevoir.')} area="finance_view">
      <Tabs value={status} onChange={setStatus} items={[{ key: 'pending', label: tx('Waiting', 'En attente') }, { key: 'failed', label: tx('Failed', 'Échoués') }, { key: 'success', label: tx('Sent', 'Envoyés') }]} />
      <Body of={list} none={!list.data?.length} art="coins" empty={tx('No withdrawal here', 'Aucun retrait ici')} height={180}>
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {list.data?.map((w) => (
            <article key={w.id} className={card}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="text-[20px] font-bold tracking-[-0.02em]">{formatMoney(w.amount)}</p><h2 className="truncate text-[15px] font-semibold">{w.host.name ?? (w.host.missing ? tx('Deleted account', 'Compte supprimé') : '–')}</h2></div>
                {w.manual ? <Tag>{w.manual.action === 'sent' ? tx('Sent by hand', 'Envoyé à la main') : tx('Given back', 'Rendu')}</Tag> : w.auto && <Tag>{tx('Automatic', 'Automatique')}</Tag>}
              </div>
              <Facts className="mt-4" items={[
                [tx('Send to', 'À envoyer sur'), <span key="d">{method(w.destination.method)}<br />{w.destination.phoneNumber ?? w.destination.accountNumber ?? '–'}</span>],
                [tx('Account name', 'Nom du compte'), [w.destination.accountName, w.destination.bankName].filter(Boolean).join(' · ')],
                [tx('Contact', 'Contact'), <Contact key="c" of={{ phoneNumber: w.host.phoneNumber, email: w.host.email }} />], [tx('Asked on', 'Demandé le'), time(w.createdAt)],
                [tx('Reference', 'Référence'), w.manual?.providerReference ?? w.reference], [tx('Handled on', 'Traité le'), w.manual && time(w.manual.at)], [tx('Note', 'Note'), w.manual?.note],
              ]} />
              {status !== 'success' && !w.manual && can('finance_refunds') && (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                  <button type="button" onClick={() => sent(w)} className={black}>{tx('Mark as sent', 'Marquer envoyé')}</button>
                  <button type="button" onClick={() => back(w)} className={soft}>{tx('Give back to the balance', 'Rendre au solde')}</button>
                </div>
              )}
            </article>
          ))}
        </div>
      </Body>
    </AdminShell>
  );
}
