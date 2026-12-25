'use client';

// Listings and people that were reported: warn, hide or suspend, or close the report. Oldest
// first while they wait for a decision. Everything is on the card, like in the app.
import Link from 'next/link';
import { useState } from 'react';
import { AdminShell, Tabs, useTeamAccess } from '@/components/admin/AdminShell';
import { Body, Contact, Facts, More, Tag, askForm, black, card, red, soft, usePages, useTx, type Tone } from '@/components/admin/kit';
import { reasonName, roleName } from '@/components/admin/words';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Face } from '@/components/dashboard/home/parts';
import { done } from '@/components/feedback/notify';
import { apiClient } from '@/lib/api';
import { sized } from '@/lib/img';
import { toCard } from '@/lib/listing-card';

const post = (id: string, what: string, data: any) => apiClient.request({ method: 'POST', url: `/reports/${id}/${what}`, data });

export default function AdminReportsPage() {
  const { tx, day, lang } = useTx();
  const { can } = useTeamAccess();
  const [state, setState] = useState<'open' | 'closed'>('open');
  const [waiting, setWaiting] = useState<number>();
  const list = usePages<any>(async (page) => {
    const r: any = await apiClient.getAdminReports({ page, limit: 20, state });
    setWaiting(r?.openCount);
    return { items: r?.data ?? [], total: r?.total, pages: Math.ceil((r?.total ?? 0) / 20) };
  }, state);

  const warn = (r: any) => askForm({
    title: r.reportedUser ? tx('Warn this person', 'Avertir cette personne') : tx('Warn the owner', 'Avertir le propriétaire'),
    body: r.reportedUser ? tx('They get this as a notification. The report stays open.', 'La personne le reçoit en notification. Le signalement reste ouvert.') : tx('They get this by notification and email. The report stays open.', 'Le propriétaire le reçoit par notification et e-mail. Le signalement reste ouvert.'),
    yes: tx('Send', 'Envoyer'),
    fields: [
      { key: 'severity', label: tx('How serious?', 'Quelle gravité ?'), kind: 'choice', options: [{ value: 'warning', label: tx('Warning', 'Avertissement') }, { value: 'final_warning', label: tx('Last warning', 'Dernier avertissement') }] },
      { key: 'message', label: tx('Your message', 'Votre message'), kind: 'area', required: true, min: 3, max: 2000 },
    ],
    run: async (v) => { await apiClient.warnPropertyOwner(r._id, { message: v.message, severity: v.severity as 'warning' }); done('Warning sent', 'Avertissement envoyé'); list.reload(); },
  });
  const hide = (r: any) => askForm({
    title: tx('Hide this listing', 'Masquer cette annonce'), yes: tx('Hide', 'Masquer'), danger: true,
    body: tx('Guests can no longer find or book it, and the owner can’t turn it back on. Existing bookings stay as they are. You can bring it back from Listings.', 'Les voyageurs ne peuvent plus la trouver ni la réserver, et le propriétaire ne peut pas la réactiver. Les réservations existantes ne changent pas. Vous pouvez la rétablir depuis Annonces.'),
    fields: [{ key: 'reason', label: tx('Reason (the owner will see this)', 'Motif (le propriétaire le verra)'), kind: 'area', required: true, min: 3, max: 500 }],
    run: async (v) => { await post(r._id, 'hide-listing', { reason: v.reason }); done('Listing hidden. The owner was told.', 'Annonce masquée. Le propriétaire est prévenu.'); list.reload(); },
  });
  const suspend = (r: any) => askForm({
    title: tx('Suspend this account', 'Suspendre ce compte'), yes: tx('Suspend', 'Suspendre'), danger: true,
    body: tx('They are signed out, can’t sign in again and their listings are hidden. Existing bookings stay as they are. You can open the account again from Users.', 'La personne est déconnectée, ne peut plus se connecter et ses annonces sont masquées. Les réservations existantes ne changent pas. Vous pouvez rouvrir le compte depuis Utilisateurs.'),
    fields: [{ key: 'reason', label: tx('Reason (for the team)', 'Motif (pour l’équipe)'), kind: 'area', required: true, min: 3, max: 500 }],
    run: async (v) => { await post(r._id, 'suspend-user', { reason: v.reason }); done('Account suspended', 'Compte suspendu'); list.reload(); },
  });
  const close = (r: any) => askForm({
    title: tx('Close this report', 'Clore ce signalement'), yes: tx('Close', 'Clore'),
    fields: [
      { key: 'status', label: tx('What came out of it?', 'Quel est le résultat ?'), kind: 'choice', value: r.status === 'reviewed' ? 'resolved' : 'dismissed', options: [{ value: 'dismissed', label: tx('Nothing wrong', 'Rien à signaler') }, { value: 'resolved', label: tx('Dealt with', 'Réglé') }] },
      { key: 'note', label: tx('Note for the team (optional)', 'Note pour l’équipe (facultatif)'), kind: 'area', max: 500 },
    ],
    run: async (v) => { await apiClient.updateReportStatus(r._id, { status: v.status, adminNotes: v.note || undefined }); done('Report closed', 'Signalement clos'); list.reload(); },
  });
  const word: Record<string, [string, Tone]> = { pending: [tx('New', 'Nouveau'), 'wait'], reviewed: [tx('Warned', 'Averti'), 'plain'], resolved: [tx('Dealt with', 'Réglé'), 'good'], dismissed: [tx('Nothing wrong', 'Rien à signaler'), 'plain'] };

  return (
    <AdminShell title={tx('Reports', 'Signalements')} sub={tx('Listings and people reported by others.', 'Annonces et personnes signalées par d’autres.')} area="reports">
      <Tabs value={state} onChange={setState} items={[{ key: 'open', label: tx('To review', 'À examiner'), count: waiting }, { key: 'closed', label: tx('Closed', 'Clos') }]} />
      <Body of={list} none={!list.items?.length} art="target" empty={state === 'open' ? tx('No report to review', 'Aucun signalement à examiner') : tx('No closed report yet', 'Aucun signalement clos')} height={220}>
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {list.items?.map((r) => {
            const home = r.property; const person = r.reportedUser; const isOpen = r.status === 'pending' || r.status === 'reviewed';
            const hidden = home?.approvalStatus === 'rejected'; const photo = home && toCard(home).images[0]; const others = (r.openOnListing ?? 1) - 1;
            const about = (
              <>
                {person ? <Face name={person.name ?? '?'} photo={person.profilePicture} size={56} />
                  : photo ? <img src={sized(photo, 160)} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white"><ArtIcon name="house" size={40} className="text-ink-faint" /></span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{person ? person.name ?? person.email ?? '–' : home ? home.title : tx('This listing no longer exists', 'Cette annonce n’existe plus')}</span>
                  <span className="block truncate text-[14px] text-ink-muted">{person ? roleName(person.role, tx) : [home?.city, hidden && tx('hidden', 'masquée')].filter(Boolean).join(' · ')}{person?.isActive === false && ` · ${tx('suspended', 'suspendu')}`}</span>
                </span>
              </>
            );
            const href = person ? (can('users') ? `/${lang}/dashboard/admin/users/${person._id}` : null) : home && !hidden ? `/${lang}/properties/${home._id}` : null;
            const box = 'mt-4 flex items-center gap-4 rounded-[20px] bg-surface-alt p-3';
            return (
              <article key={r._id} className={card}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-[17px] font-bold leading-snug">{reasonName(r.reason, tx)}</h2>
                  {word[r.status] && <Tag tone={word[r.status][1]}>{word[r.status][0]}</Tag>}
                </div>
                {href ? <Link href={href} className={`${box} transition-colors hover:bg-surface-hover`}>{about}</Link> : <div className={box}>{about}</div>}
                {isOpen && others > 0 && <p className="mt-3 text-[14px] font-semibold text-[#B25E02]">{tx(`${others} other open report${others > 1 ? 's' : ''} on this listing`, `${others} autre${others > 1 ? 's' : ''} signalement${others > 1 ? 's' : ''} ouvert${others > 1 ? 's' : ''} sur cette annonce`)}</p>}
                {r.details && <p className="mt-4 whitespace-pre-line break-words text-[15px] leading-6">{r.details}</p>}
                {!!r.evidence?.length && (
                  <div className="mt-4 rounded-[20px] border border-line p-4">
                    <p className="mb-2 text-[13px] text-ink-muted">{tx('Last messages', 'Derniers messages')}</p>
                    <ul className="max-h-[240px] space-y-1.5 overflow-y-auto text-[14px] leading-5">
                      {r.evidence.map((m: any, i: number) => <li key={i} className={m.reported ? 'text-destructive' : undefined}><b>{(m.byReported ? person?.name : r.reporter?.name) ?? '–'}:</b> <span className="break-words">{m.text}</span></li>)}
                    </ul>
                  </div>
                )}
                <Facts className="mt-4" items={[
                  [tx('Owner', 'Propriétaire'), home && <Contact key="o" of={home.ownerId} />], [tx('Contact', 'Contact'), person && <Contact key="p" of={person} />],
                  [tx('Reported by', 'Signalé par'), <Contact key="r" of={r.reporter} />], [tx('Date', 'Date'), day(r.createdAt)], [tx('Team’s note', 'Note de l’équipe'), r.adminNotes],
                ]} />
                {isOpen && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                    {(person || home) && <button type="button" onClick={() => warn(r)} className={black}>{person ? tx('Warn', 'Avertir') : tx('Warn the owner', 'Avertir le propriétaire')}</button>}
                    {home && !hidden && <button type="button" onClick={() => hide(r)} className={red}>{tx('Hide the listing', 'Masquer l’annonce')}</button>}
                    {person && person.isActive !== false && person.role !== 'admin' && <button type="button" onClick={() => suspend(r)} className={red}>{tx('Suspend', 'Suspendre')}</button>}
                    <button type="button" onClick={() => close(r)} className={soft}>{tx('Close the report', 'Clore')}</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        <More list={list} />
      </Body>
    </AdminShell>
  );
}
