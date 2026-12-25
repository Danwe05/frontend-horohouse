'use client';

// Student cards to check, campus ambassadors, and the "approved for students" badge of homes.
// Same tabs as the app.
import Link from 'next/link';
import { useState } from 'react';
import { AdminShell, Tabs } from '@/components/admin/AdminShell';
import { Act, Body, Contact, More, SearchBox, Tag, askForm, black, card, red, soft, useLoad, usePages, useSlow, useTx, type Tone } from '@/components/admin/kit';
import { Face, Tile } from '@/components/dashboard/home/parts';
import { done } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import { apiClient } from '@/lib/api';

type T = 'pending' | 'verified' | 'rejected' | 'ambassadors' | 'homes';

export default function AdminStudentsPage() {
  const { tx, time, lang, locale } = useTx();
  const { formatMoney } = useCurrency();
  const [tab, setTab] = useState<T>('pending');
  const [q, setQ] = useState('');
  const city = useSlow(q.trim());
  const stats = useLoad<any>(async () => { const r: any = await apiClient.adminGetStudentProfileStats(); return r?.data ?? r; });
  const list = usePages<any>(async (page) => {
    if (tab === 'homes') {
      const r: any = await apiClient.request({ method: 'GET', url: '/student-properties/search', params: { sortBy: 'createdAt', sortOrder: 'desc', limit: 50, page, ...(city ? { city } : {}) } });
      const b = r?.data?.properties ? r.data : r;
      return { items: b?.properties ?? [], total: b?.total, pages: b?.totalPages };
    }
    const r: any = await apiClient.adminGetStudentProfiles({ page, limit: 30, campusCity: city || undefined, ...(tab === 'ambassadors' ? { isAmbassador: true } : { verificationStatus: tab }) });
    return { items: r?.profiles ?? [], total: r?.total, pages: r?.totalPages };
  }, `${tab}|${city}`);
  const num = (n?: number) => (n == null ? '–' : n.toLocaleString(locale));
  const s = stats.data;
  const out = (id: string) => { list.setItems((l) => l && l.filter((x) => x._id !== id)); stats.reload(); };

  const approve = async (p: any) => { await apiClient.adminReviewStudentId(p._id, { decision: 'verified' }); done('Student confirmed', 'Étudiant confirmé'); out(p._id); };
  const refuse = (p: any) => askForm({
    title: tx('Refuse this student card', 'Refuser cette carte d’étudiant'), yes: tx('Refuse', 'Refuser'), danger: true,
    fields: [{ key: 'reason', label: tx('Reason (the student will see it)', 'Motif (l’étudiant le verra)'), kind: 'area', required: true, min: 5, max: 500, placeholder: tx('For example: the photo is blurry', 'Par exemple : la photo est floue') }],
    run: async (v) => { await apiClient.adminReviewStudentId(p._id, { decision: 'rejected', rejectionReason: v.reason }); done('Card refused', 'Carte refusée'); out(p._id); },
  });
  const appoint = (p: any) => askForm({
    title: tx('Make campus ambassador', 'Nommer ambassadeur du campus'), yes: tx('Appoint', 'Nommer'),
    fields: [{ key: 'code', label: tx('The code they’ll share', 'Le code à partager'), required: true, min: 4, max: 30, placeholder: 'PAUL-UY1', hint: tx('Letters, numbers and dashes, for example their name and campus.', 'Lettres, chiffres et tirets, par exemple son nom et son campus.') }],
    run: async (v) => { await apiClient.adminGrantAmbassador(p._id, v.code.toUpperCase()); done('Ambassador appointed', 'Ambassadeur nommé'); list.reload(); stats.reload(); },
  });
  const badge = async (h: any, on: boolean) => {
    await (on ? apiClient.adminGrantStudentApproved(h._id) : apiClient.adminRevokeStudentApproved(h._id));
    if (on) done('Home approved for students', 'Logement approuvé pour les étudiants'); else done('Badge removed', 'Badge retiré');
    list.setItems((l) => l && l.map((x) => (x._id === h._id ? { ...x, studentDetails: { ...x.studentDetails, isStudentApproved: on } } : x)));
  };
  const word: Record<string, [string, Tone]> = { pending: [tx('To check', 'À vérifier'), 'wait'], verified: [tx('Confirmed', 'Confirmé'), 'good'], rejected: [tx('Refused', 'Refusé'), 'bad'], unverified: [tx('No card yet', 'Pas encore de carte'), 'plain'] };
  const none: Record<T, string> = {
    pending: tx('No student card to check', 'Aucune carte à vérifier'), verified: tx('No confirmed student yet', 'Aucun étudiant confirmé'), rejected: tx('No refused card', 'Aucune carte refusée'),
    ambassadors: tx('No campus ambassador yet', 'Aucun ambassadeur pour le moment'), homes: tx('No home in the student programme yet', 'Aucun logement dans le programme étudiant'),
  };

  return (
    <AdminShell title={tx('Students', 'Étudiants')} sub={tx('Check student cards, appoint campus ambassadors and approve homes.', 'Vérifiez les cartes, nommez des ambassadeurs et approuvez des logements.')} area="students">
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Tile art="cap" label={tx('Student profiles', 'Profils étudiants')} value={num(s?.total)} />
        <Tile art="idcard" label={tx('Cards to check', 'Cartes à vérifier')} value={num(s && (s.byVerificationStatus?.pending ?? 0))} alert={!!s?.byVerificationStatus?.pending} />
        <Tile art="trophy" label={tx('Ambassadors', 'Ambassadeurs')} value={num(s?.ambassadors)} />
        <Tile art="people" label={tx('Looking for a roommate', 'Cherchent un colocataire')} value={num(s?.seekingRoommate)} />
      </div>
      <Tabs<T> value={tab} onChange={setTab} items={[
        { key: 'pending', label: tx('To check', 'À vérifier'), count: s?.byVerificationStatus?.pending }, { key: 'verified', label: tx('Confirmed', 'Confirmés') }, { key: 'rejected', label: tx('Refused', 'Refusés') },
        { key: 'ambassadors', label: tx('Ambassadors', 'Ambassadeurs') }, { key: 'homes', label: tx('Homes', 'Logements') },
      ]} />
      <SearchBox value={q} onChange={setQ} placeholder={tx('Campus town, e.g. Yaoundé', 'Ville du campus, ex. Yaoundé')} className="mb-6" />
      <Body of={list} none={!list.items?.length} art={tab === 'homes' ? 'house' : tab === 'ambassadors' ? 'trophy' : 'cap'} empty={none[tab]}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {list.items?.map((p) => {
            if (tab === 'homes') {
              const d = p.studentDetails ?? {}; const ok = !!d.isStudentApproved;
              return (
                <article key={p._id} className={card}>
                  <div className="flex items-start justify-between gap-3"><Link href={`/${lang}/properties/${p._id}`} className="min-w-0 text-[17px] font-semibold hover:underline">{p.title}</Link>{ok && <Tag tone="good">{tx('Approved', 'Approuvé')}</Tag>}</div>
                  <p className="mt-1 text-[14px] text-ink-muted">{[d.nearestCampus, p.city].filter(Boolean).join(' · ')}</p>
                  <p className="text-[14px]">{[d.pricePerPersonMonthly && `${formatMoney(d.pricePerPersonMonthly)} / ${tx('person', 'personne')}`, d.totalBeds && tx(`${d.availableBeds ?? 0} of ${d.totalBeds} beds free`, `${d.availableBeds ?? 0} lits libres sur ${d.totalBeds}`)].filter(Boolean).join(' · ')}</p>
                  <div className="mt-4">{ok ? <Act run={() => badge(p, false)}>{tx('Remove the badge', 'Retirer le badge')}</Act> : <Act run={() => badge(p, true)} className={black}>{tx('Approve for students', 'Approuver pour les étudiants')}</Act>}</div>
                </article>
              );
            }
            const u = typeof p.userId === 'object' ? p.userId : null; const w = word[p.verificationStatus];
            return (
              <article key={p._id} className={card}>
                <div className="flex items-start gap-4">
                  <Face name={u?.name ?? '?'} photo={u?.profilePicture} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[17px] font-semibold">{u?.name ?? '–'}</p>
                    <p className="text-[14px] text-ink-muted">{u && <Contact of={{ phoneNumber: u.phoneNumber, email: u.email }} />}</p>
                    <p className="mt-1 text-[14px]">{[p.universityName, p.faculty, p.studyLevel, p.campusCity].filter(Boolean).join(' · ')}</p>
                  </div>
                  {w && <Tag tone={w[1]}>{w[0]}</Tag>}
                </div>
                {tab === 'pending' && (
                  <>
                    {p.studentIdUrl
                      ? <a href={p.studentIdUrl} target="_blank" rel="noopener noreferrer" className="mt-4 block overflow-hidden rounded-[20px] bg-surface-alt"><img src={p.studentIdUrl} alt={tx('Student card photo', 'Photo de la carte d’étudiant')} loading="lazy" className="h-[240px] w-full object-contain" /></a>
                      : <p className="mt-4 rounded-[20px] bg-surface-alt p-5 text-[14px] text-ink-muted">{tx('No photo was sent.', 'Aucune photo envoyée.')}</p>}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Act run={() => approve(p)} className={black}>{tx('Confirm', 'Confirmer')}</Act>
                      <button type="button" onClick={() => refuse(p)} className={red}>{tx('Refuse', 'Refuser')}</button>
                      {p.verificationSubmittedAt && <span className="ml-auto text-[13px] text-ink-muted">{time(p.verificationSubmittedAt)}</span>}
                    </div>
                  </>
                )}
                {tab !== 'pending' && (p.isAmbassador
                  ? <p className="mt-4 text-[14px] font-semibold text-[#0B7A37]">{tx(`Ambassador · ${p.ambassadorCode} · ${p.referralCount ?? 0} rewarded referrals · ${formatMoney(p.ambassadorEarnings ?? 0)}`, `Ambassadeur · ${p.ambassadorCode} · ${p.referralCount ?? 0} parrainages récompensés · ${formatMoney(p.ambassadorEarnings ?? 0)}`)}</p>
                  : tab === 'verified' && <button type="button" onClick={() => appoint(p)} className={`${soft} mt-4`}>{tx('Make ambassador', 'Nommer ambassadeur')}</button>)}
              </article>
            );
          })}
        </div>
        <More list={list} />
      </Body>
    </AdminShell>
  );
}
