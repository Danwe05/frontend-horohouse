'use client';

// Every listing: the ones waiting for a review first. Open one to see it all, then approve it or
// refuse it with a reason the owner reads.
import { Select } from '@/components/ui/controls';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { blackBtn, quietBtn } from '@/components/account/ui';
import { AdminShell, Tabs, useTeamAccess } from '@/components/admin/AdminShell';
import { Act, Body, Contact, Facts, More, SearchBox, Tag, askForm, black, red, soft, usePages, useSlow, useTx, type Tone } from '@/components/admin/kit';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed } from '@/components/feedback/notify';
import { Check } from '@/components/icons';
import { useCurrency } from '@/hooks/useCurrency';
import { apiClient } from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { toCard } from '@/lib/listing-card';
import { cn } from '@/lib/utils';

type S = 'pending' | 'approved' | 'rejected' | 'all';
const TYPES = ['apartment', 'house', 'villa', 'studio', 'room', 'duplex', 'bungalow', 'penthouse', 'guesthouse', 'hotel', 'motel', 'hostel', 'resort', 'vacation_rental', 'serviced_apartment', 'office', 'shop', 'commercial', 'warehouse', 'land', 'event_hall'];
const select = 'h-10 cursor-pointer rounded-full border-0 bg-surface-hover px-4 text-[14px] font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink';

export default function AdminListingsPage() {
  const { tx, day, lang, locale } = useTx();
  const { t } = useAppText();
  const { formatMoney } = useCurrency();
  const { isOwner, can } = useTeamAccess();
  // Notices about a new listing open the page with ?filter=pending
  const asked = useSearchParams()?.get('filter') as S | null;
  const [status, setStatus] = useState<S>(asked && ['pending', 'approved', 'rejected', 'all'].includes(asked) ? asked : 'pending');
  const [type, setType] = useState('');
  const [rent, setRent] = useState('');
  const [q, setQ] = useState('');
  const search = useSlow(q.trim());
  const [open, setOpen] = useState<any>(null);
  const [show, setShow] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const list = usePages<any>(async (page) => {
    const r: any = await apiClient.adminGetAllProperties({
      page, limit: 24, search: search || undefined, approvalStatus: status === 'all' ? undefined : status, propertyType: type || undefined, listingType: rent || undefined,
      // First come, first served
      sortOrder: status === 'pending' ? 'asc' : 'desc',
    });
    return { items: r?.properties ?? [], total: r?.total, pages: r?.totalPages };
  }, `${status}|${type}|${rent}|${search}`);

  const kind = (x?: string) => (x === 'event_hall' ? tx('Event hall', 'Salle de fête') : x ? t(`property_types.${x}`) : '');
  const mode: Record<string, string> = { rent: tx('Monthly rent', 'Location au mois'), short_term: tx('Short stays', 'Courts séjours'), event_hall: tx('Event hall', 'Salle de fête'), sale: tx('For sale (old)', 'À vendre (ancien)') };
  const price = (p: any) => {
    const c = toCard(p);
    if (!c.price) return '–';
    const per = p.listingType === 'rent' || c.pricingUnit === 'monthly' ? t('property_types.per_month') : p.listingType === 'short_term' ? (c.pricingUnit === 'weekly' ? tx('/week', '/semaine') : t('property_types.per_night')) : p.listingType === 'event_hall' ? t('property_types.per_day') : '';
    return `${formatMoney(c.price)}${per}`;
  };
  const words: Record<string, [string, Tone]> = { pending: [tx('To review', 'À examiner'), 'wait'], approved: [tx('Online', 'En ligne'), 'good'], rejected: [tx('Refused', 'Refusée'), 'bad'] };
  const tagOf = (p: any): [string, Tone] => (p.approvalStatus === 'approved' && p.isActive === false ? [tx('Hidden by the owner', 'Masquée par le propriétaire'), 'plain'] : words[p.approvalStatus] ?? [p.approvalStatus, 'plain']);

  const change = (id: string, to: Partial<any>) => {
    // It leaves the list when the list no longer covers it
    list.setItems((l) => (status !== 'all' && to.approvalStatus !== status ? l?.filter((x) => x._id !== id) : l?.map((x) => (x._id === id ? { ...x, ...to } : x))) ?? null);
    setPicked((l) => l.filter((x) => x !== id));
  };
  /** Each on its own, so one that fails doesn't stop the others */
  const each = async (ids: string[], one: (id: string) => Promise<unknown>, after: (id: string) => void) => {
    let ok = 0; let error: unknown;
    for (const id of ids) { try { await one(id); after(id); ok += 1; } catch (e) { error = e; } }
    if (error) failed(ids.length === 1 ? error : undefined, `${ok} of ${ids.length} done. Try the others again.`, `${ok} sur ${ids.length} traitées. Réessayez pour les autres.`);
    return !error;
  };
  const approve = async (ids: string[]) => {
    if (ids.length > 1 && !(await confirmAction({ title: tx(`Approve ${ids.length} listings?`, `Approuver ${ids.length} annonces ?`), body: tx('They go online at once.', 'Elles sont publiées tout de suite.'), yes: tx('Approve', 'Approuver') }))) return;
    if (await each(ids, (id) => apiClient.approveProperty(id), (id) => change(id, { approvalStatus: 'approved', isActive: true, rejectionReason: undefined }))) {
      done(ids.length > 1 ? 'Listings approved. The owners were told.' : 'Listing approved. The owner was told.', ids.length > 1 ? 'Annonces approuvées. Les propriétaires sont prévenus.' : 'Annonce approuvée. Le propriétaire est prévenu.');
      setShow(false);
    }
  };
  const refuse = (ids: string[]) => {
    setShow(false);
    askForm({
      title: ids.length > 1 ? tx(`Refuse ${ids.length} listings`, `Refuser ${ids.length} annonces`) : tx('Refuse this listing', 'Refuser cette annonce'),
      body: tx('It isn’t shown to guests. The owner can correct it and send it again.', 'Elle n’est pas montrée aux voyageurs. Le propriétaire peut la corriger et la renvoyer.'), yes: tx('Refuse', 'Refuser'), danger: true,
      fields: [{ key: 'reason', label: tx('What must be corrected? (the owner reads this)', 'Que faut-il corriger ? (le propriétaire le lit)'), kind: 'area', required: true, min: 3, max: 500 }],
      run: async (v) => { if (await each(ids, (id) => apiClient.rejectProperty(id, v.reason), (id) => change(id, { approvalStatus: 'rejected', isActive: false, rejectionReason: v.reason }))) done('Refused. The owner was told.', 'Refusée. Le propriétaire est prévenu.'); },
    });
  };
  const remove = async (p: any) => {
    if (!(await confirmAction({ title: tx('Delete this listing for good?', 'Supprimer définitivement cette annonce ?'), body: tx(`“${p.title}” can’t be brought back. To only take it offline, refuse it instead.`, `« ${p.title} » ne pourra pas être récupérée. Pour seulement la retirer du site, refusez-la.`), yes: tx('Delete', 'Supprimer'), danger: true }))) return;
    await apiClient.deleteProperty(p._id);
    done('Listing deleted', 'Annonce supprimée');
    list.setItems((l) => l && l.filter((x) => x._id !== p._id));
    setShow(false);
  };
  const p = open;
  const photos = p ? toCard(p).images : [];

  return (
    <AdminShell title={tx('Listings', 'Annonces')} sub={tx('Check new listings before guests see them.', 'Vérifiez les nouvelles annonces avant qu’elles soient visibles.')} area="listings">
      <Tabs<S> value={status} onChange={(s) => { setStatus(s); setPicked([]); }} items={[
        { key: 'pending', label: tx('To review', 'À examiner'), count: status === 'pending' ? list.total : undefined }, { key: 'approved', label: tx('Online', 'En ligne') },
        { key: 'rejected', label: tx('Refused', 'Refusées') }, { key: 'all', label: tx('All', 'Toutes') },
      ]} />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder={tx('Title, town or address', 'Titre, ville ou adresse')} className="md:mr-2 md:max-w-[360px]" />
        <Select aria-label={tx('Kind of rental', 'Type de location')} value={rent} onChange={(e) => setRent(e.target.value)} className={select}>
          <option value="">{tx('Any rental', 'Toute location')}</option>{['rent', 'short_term', 'event_hall'].map((x) => <option key={x} value={x}>{mode[x]}</option>)}
        </Select>
        <Select aria-label={tx('Kind of place', 'Type de logement')} value={type} onChange={(e) => setType(e.target.value)} className={select}>
          <option value="">{tx('Any place', 'Tout logement')}</option>{TYPES.map((x) => <option key={x} value={x}>{kind(x)}</option>)}
        </Select>
        {list.ready && <span className="ml-1 text-[14px] text-ink-muted" aria-live="polite">{list.total.toLocaleString(locale)} {tx(list.total === 1 ? 'listing' : 'listings', list.total > 1 ? 'annonces' : 'annonce')}</span>}
      </div>
      <Body of={list} none={!list.items?.length} art="house" empty={status === 'pending' ? tx('Every listing was reviewed', 'Toutes les annonces ont été examinées') : tx('No listing here', 'Aucune annonce ici')} rows={3} height={200}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">
          {list.items?.map((x) => {
            const c = toCard(x); const [word, tone] = tagOf(x); const on = picked.includes(x._id);
            return (
              <article key={x._id} className="relative min-w-0">
                <button type="button" onClick={() => { setOpen(x); setShow(true); }} className="block w-full text-left">
                  <span className={cn('block aspect-square overflow-hidden rounded-[20px] bg-line', on && 'ring-2 ring-ink ring-offset-2')}>
                    {c.images[0] ? <img src={sized(c.images[0], 600)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center bg-surface-alt"><ArtIcon name="house" size={72} className="text-ink-faint" /></span>}
                  </span>
                  <span className="mt-2.5 block truncate text-[14px] font-bold">{x.title}</span>
                  <span className="block truncate text-[13px] text-ink-muted">{[kind(x.type), x.city].filter(Boolean).join(' · ')}</span>
                  <span className="block truncate text-[13px] text-ink-muted">{x.ownerId?.name ?? '–'}</span>
                  <span className="block truncate text-[13px] font-semibold">{price(x)}</span>
                </button>
                <span className="pointer-events-none absolute left-2.5 top-2.5"><Tag tone={tone}>{word}</Tag></span>
                {status === 'pending' && (
                  <button type="button" role="checkbox" aria-checked={on} aria-label={tx('Select', 'Sélectionner')} onClick={() => setPicked((l) => (on ? l.filter((i) => i !== x._id) : [...l, x._id]))} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center">
                    <span className={cn('flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-soft', on ? 'border-ink bg-ink text-white' : 'border-white bg-black/25')}>{on && <Check className="h-3.5 w-3.5" />}</span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
        <More list={list} />
      </Body>
      {picked.length > 0 && (
        <div className="sticky bottom-5 z-20 mx-auto mt-8 flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-[28px] bg-white p-2.5 shadow-float ring-1 ring-line">
          <button type="button" onClick={() => setPicked([])} className="px-3 text-[14px] font-semibold underline underline-offset-4">{tx(`${picked.length} selected`, `${picked.length} choisie${picked.length > 1 ? 's' : ''}`)}</button>
          <button type="button" onClick={() => refuse(picked)} className={red}>{tx('Refuse', 'Refuser')}</button>
          <Act run={() => approve(picked)} className={black}>{tx('Approve', 'Approuver')}</Act>
        </div>
      )}

      <Sheet wide open={show} onClose={() => setShow(false)} title={p?.title ?? ''} footer={p && (
        <div className="flex gap-3">
          {p.approvalStatus !== 'rejected' && <button type="button" onClick={() => refuse([p._id])} className={cn(quietBtn, 'flex-1 px-4')}>{p.approvalStatus === 'approved' ? tx('Take offline', 'Retirer du site') : tx('Refuse', 'Refuser')}</button>}
          {p.approvalStatus !== 'approved' && <Act run={() => approve([p._id])} className={cn(blackBtn, 'flex-1 px-4')}>{tx('Approve', 'Approuver')}</Act>}
        </div>
      )}>
        {p && (
          <>
            {photos.length > 0 && (
              <div className="-mx-6 flex snap-x gap-2 overflow-x-auto px-6 pb-2 [scrollbar-width:thin]">
                {photos.map((src: string, i: number) => <a key={src + i} href={src} target="_blank" rel="noopener noreferrer" className="shrink-0 snap-start"><img src={sized(src, 800)} alt={tx(`Photo ${i + 1}`, `Photo ${i + 1}`)} loading="lazy" className="h-[220px] w-auto max-w-[80vw] rounded-[20px] bg-line object-cover sm:h-[280px]" /></a>)}
              </div>
            )}
            <p className="mt-4 flex flex-wrap items-center gap-2"><Tag tone={tagOf(p)[1]}>{tagOf(p)[0]}</Tag><span className="text-[17px] font-bold">{price(p)}</span></p>
            {p.approvalStatus === 'rejected' && p.rejectionReason && <p className="mt-3 rounded-2xl bg-[#FDF0EE] p-4 text-[15px] leading-6">{p.rejectionReason}</p>}
            <Facts className="mt-5" items={[
              [tx('Owner', 'Propriétaire'), can('users') && p.ownerId?._id ? <Link key="o" href={`/${lang}/dashboard/admin/users/${p.ownerId._id}`} className="underline underline-offset-2">{p.ownerId.name ?? p.ownerId.email}</Link> : p.ownerId?.name],
              [tx('Contact', 'Contact'), p.ownerId && <Contact key="c" of={{ phoneNumber: p.ownerId.phoneNumber, email: p.ownerId.email }} />],
              [tx('Kind', 'Type'), [kind(p.type), mode[p.listingType]].filter(Boolean).join(' · ')],
              [tx('Place', 'Lieu'), [p.address, p.neighborhood, p.city].filter(Boolean).filter((v, i, l) => l.indexOf(v) === i).join(', ')],
              [tx('Rooms', 'Pièces'), [toCard(p).beds && tx(`${toCard(p).beds} bedrooms`, `${toCard(p).beds} chambres`), toCard(p).baths && tx(`${toCard(p).baths} bathrooms`, `${toCard(p).baths} salles de bain`)].filter(Boolean).join(' · ')],
              [tx('Sent', 'Envoyée le'), day(p.createdAt)],
              [tx('Agent', 'Agent'), p.agentId?.name],
              [tx('Photos', 'Photos'), String(photos.length)],
            ]} />
            {p.description && <p className="mt-5 whitespace-pre-line text-[15px] leading-6">{p.description}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              {p.approvalStatus === 'approved' && <Link href={`/${lang}/properties/${p._id}`} target="_blank" className={soft}>{tx('See the public page', 'Voir la page publique')}</Link>}
              {isOwner && <Act run={() => remove(p)} className={red}>{tx('Delete for good', 'Supprimer définitivement')}</Act>}
            </div>
          </>
        )}
      </Sheet>
    </AdminShell>
  );
}
