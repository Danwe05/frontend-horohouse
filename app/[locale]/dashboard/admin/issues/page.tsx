'use client';

// Problems guests reported during a stay: read both sides, then refund (part of) the stay or not.
import Link from 'next/link';
import { useState } from 'react';
import { AdminShell, Tabs, useTeamAccess } from '@/components/admin/AdminShell';
import { Body, Contact, Facts, Tag, askForm, black, card, useLoad, useTx } from '@/components/admin/kit';
import { done } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import { adminExtra, type AdminIssue } from '@/lib/adminExtra';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { stayRange } from '@/lib/trips';

export default function AdminIssuesPage() {
  const { tx, day, lang, locale } = useTx();
  const { t } = useAppText();
  const { formatMoney } = useCurrency();
  const { isOwner } = useTeamAccess();
  const [state, setState] = useState<'open' | 'resolved'>('open');
  const list = useLoad(() => adminExtra.issues(state), state);
  const [waiting, setWaiting] = useState<number>();
  if (list.data && list.data.openCount !== waiting) setWaiting(list.data.openCount);
  const about = (c: string) => t(`booking_issues.cat_${['could_not_check_in', 'not_as_described', 'cleanliness', 'safety', 'missing_amenities', 'host_unresponsive'].includes(c) ? c : 'other'}`);
  const payout: Record<string, string> = {
    held: tx('Waiting', 'En attente'), frozen: tx('On hold until you decide', 'Bloqué jusqu’à votre décision'), released: tx('Already paid to the host', 'Déjà versé à l’hôte'), reversed: tx('Given back to the guest', 'Rendu au voyageur'),
  };

  const decide = (i: AdminIssue) => {
    const total = i.bookingId?.priceBreakdown?.totalAmount ?? 0;
    askForm({
      title: tx('Decide', 'Décider'), yes: tx('Confirm', 'Confirmer'),
      body: tx(`The stay cost ${formatMoney(total)}. Both sides are told what you decide, and it’s final.`, `Le séjour a coûté ${formatMoney(total)}. Les deux parties sont prévenues de votre décision, qui est définitive.`),
      fields: [
        { key: 'outcome', label: tx('Your decision', 'Votre décision'), kind: 'choice', options: [{ value: 'all', label: tx('Refund it all', 'Tout rembourser') }, { value: 'part', label: tx('Refund a part', 'Rembourser une partie') }, { value: 'none', label: tx('No refund', 'Pas de remboursement') }] },
        { key: 'amount', label: tx('Amount to refund (FCFA)', 'Montant à rembourser (FCFA)'), kind: 'amount', required: true, min: 1, max: total || undefined, show: (v) => v.outcome === 'part' },
        { key: 'note', label: tx('Note to the guest and the host', 'Note au voyageur et à l’hôte'), kind: 'area', required: true, min: 3, max: 500 },
      ],
      run: async (v) => {
        await adminExtra.resolveIssue(i._id, { outcome: v.outcome === 'none' ? 'no_refund' : 'refund', amount: v.outcome === 'part' ? Number(v.amount) : undefined, note: v.note });
        done('Decision sent', 'Décision envoyée'); list.reload();
      },
    });
  };

  return (
    <AdminShell title={tx('Stay problems', 'Problèmes de séjour')} sub={tx('What guests reported during their stay.', 'Ce que les voyageurs ont signalé pendant leur séjour.')} area="issues">
      <Tabs value={state} onChange={setState} items={[{ key: 'open', label: tx('To decide', 'À décider'), count: waiting }, { key: 'resolved', label: tx('Decided', 'Décidés') }]} />
      <Body of={list} none={!list.data?.items.length} art="clipboard" empty={state === 'open' ? tx('No problem waiting', 'Aucun problème en attente') : tx('Nothing decided yet', 'Rien de décidé pour l’instant')} height={240}>
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {list.data?.items.map((i) => {
            const b = i.bookingId; const closed = i.status === 'resolved' || !!i.outcome;
            const dates = b && stayRange(b.checkIn, b.checkOut, locale);
            return (
              <article key={i._id} className={card}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h2 className="text-[17px] font-bold leading-snug">{about(i.category)}</h2><p className="mt-0.5 truncate text-[14px] text-ink-muted">{i.propertyId?.title ?? '–'}</p></div>
                  {closed && <Tag tone={i.outcome === 'refund' ? 'good' : 'plain'}>{i.outcome === 'refund' ? `${tx('Refunded', 'Remboursé')} ${formatMoney(i.refundAmount ?? 0)}` : tx('No refund', 'Sans remboursement')}</Tag>}
                </div>
                <p className="mt-4 whitespace-pre-line break-words text-[15px] leading-6">{i.description}</p>
                {!!i.photos?.length && <div className="mt-3 flex flex-wrap gap-2">{i.photos.map((p) => <a key={p} href={p} target="_blank" rel="noopener noreferrer"><img src={sized(p, 240)} alt="" className="h-24 w-24 rounded-2xl bg-surface-alt object-cover" /></a>)}</div>}
                <div className="mt-4 rounded-[20px] bg-surface-alt p-4">
                  <p className="text-[13px] text-ink-muted">{tx('The host’s answer', 'Réponse de l’hôte')}</p>
                  <p className="mt-0.5 whitespace-pre-line break-words text-[15px] leading-6">{i.hostResponse || tx('No answer yet', 'Pas encore de réponse')}</p>
                </div>
                <Facts className="mt-4" items={[
                  [tx('Stay', 'Séjour'), b && (isOwner ? <Link href={`/${lang}/dashboard/bookings/${b._id}`} className="underline underline-offset-2">{dates}</Link> : dates)], [tx('Price', 'Prix'), b && formatMoney(b.priceBreakdown?.totalAmount ?? 0)],
                  [tx('Guest', 'Voyageur'), <Contact key="g" of={i.guestId} />], [tx('Host', 'Hôte'), <Contact key="h" of={i.hostId} />],
                  [tx('Host’s money', 'Argent de l’hôte'), b?.payout && payout[b.payout.status]], [tx('Reported on', 'Signalé le'), day(i.createdAt)], [tx('Your note', 'Votre note'), i.resolutionNote],
                ]} />
                {!closed && <div className="mt-5 border-t border-line pt-4"><button type="button" onClick={() => decide(i)} className={black}>{tx('Decide', 'Décider')}</button></div>}
              </article>
            );
          })}
        </div>
      </Body>
    </AdminShell>
  );
}
