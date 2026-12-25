'use client';

// Every listing on one map, for the admin: filter by kind and status, find a place, and act on a
// listing without leaving the map, including putting a wrong pin where the home really is.
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { blackBtn, Empty, quietBtn, Toggle } from '@/components/account/ui';
import { useTeamAccess } from '@/components/admin/AdminShell';
import { Act, askForm, AskHost, black, Contact, red, SearchBox, soft, Tag, useLoad, useSlow, useTx, type Tone } from '@/components/admin/kit';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Chips } from '@/components/dashboard/DashPage';
import { MessageButton } from '@/components/dashboard/home/parts';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed } from '@/components/feedback/notify';
import { AlertTriangle, ArrowLeft, List, Maximize2, Minimize2, X } from '@/components/icons';
import { Select } from '@/components/ui/controls';
import { useCurrency } from '@/hooks/useCurrency';
import { isPlaced, loadMapListings, type Kind, type MapListing, type State } from '@/lib/admin-map';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { inCameroon, searchSpots, spotAt } from '@/lib/geocode';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';
import { DOT, KIND_ART } from './look';
import type { Box, Spot, View } from './MapCanvas';

const MapCanvas = dynamic(() => import('./MapCanvas'), { ssr: false, loading: () => <div className="absolute inset-0 flex items-center justify-center bg-surface-hover"><Loader size="large" /></div> });

type Pick = 'all' | Exclude<Kind, 'old'> | 'student';
const STATES: State[] = ['online', 'pending', 'rejected', 'hidden'];
const TONE: Record<State, Tone> = { online: 'good', pending: 'wait', rejected: 'bad', hidden: 'plain' };
const STEP = 40;
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const float = 'rounded-full bg-white shadow-float ring-1 ring-black/5';

export default function ListingsMap() {
  const { tx, day, lang, locale } = useTx();
  const { t } = useAppText();
  const { formatMoney } = useCurrency();
  const { isOwner, can } = useTeamAccess();
  const { data, setData, bad, reload } = useLoad(loadMapListings);

  const [kind, setKind] = useState<Pick>('all');
  const [off, setOff] = useState<State[]>([]);
  const [town, setTown] = useState('');
  const [q, setQ] = useState('');
  const words = plain(useSlow(q.trim()));
  const [view, setView] = useState<View>('map');
  const [full, setFull] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [tab, setTab] = useState<'seen' | 'lost'>('seen');
  const [same, setSame] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [panel, setPanel] = useState(false); // phones: the list covers the map only when asked for
  const [shownN, setShownN] = useState(STEP);
  const [go, setGo] = useState<(Spot & { n: number; zoom?: number }) | null>(null);
  const [move, setMove] = useState<{ id: string; spot: Spot } | null>(null);

  const all = useMemo(() => data ?? [], [data]);
  const cap = (s: string) => s.replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase());
  const stateWord: Record<State, string> = { online: tx('Online', 'En ligne'), pending: tx('To review', 'À examiner'), rejected: tx('Refused', 'Refusées'), hidden: tx('Hidden', 'Masquées') };
  const stateOne: Record<State, string> = { ...stateWord, rejected: tx('Refused', 'Refusée'), hidden: tx('Hidden by the owner', 'Masquée par le propriétaire') };
  const kindWord: Record<Kind, string> = { stay: tx('Stay', 'Séjour'), hotel: tx('Hotel', 'Hôtel'), rent: tx('Rental', 'Location'), hall: tx('Event hall', 'Salle de fête'), old: tx('For sale (old)', 'À vendre (ancien)') };
  const price = (l: MapListing) => (l.price ? `${formatMoney(l.price)}${l.per === 'month' ? t('property_types.per_month') : l.per === 'night' ? t('property_types.per_night') : l.per === 'day' ? t('property_types.per_day') : l.per === 'week' ? tx('/week', '/semaine') : ''}` : '–');

  // Each filter counts what the others leave
  const base = useMemo(() => all.filter((l) => (!town || l.city === town) && (!words || plain(`${l.title} ${l.city} ${l.address} ${l.owner?.name ?? ''} ${l.owner?.email ?? ''}`).includes(words))), [all, town, words]);
  const isKind = (l: MapListing, k: Pick) => k === 'all' || (k === 'student' ? l.student : l.kind === k);
  const ofKind = useMemo(() => base.filter((l) => isKind(l, kind)), [base, kind]);
  const found = useMemo(() => ofKind.filter((l) => !off.includes(l.state)), [ofKind, off]);
  const pins = useMemo(() => found.filter(isPlaced), [found]);
  const lost = useMemo(() => found.filter((l) => l.lost), [found]);
  const seen = useMemo(() => (box ? pins.filter((p) => p.lng >= box.w && p.lng <= box.e && p.lat >= box.s && p.lat <= box.n) : pins), [pins, box]);
  const towns = useMemo(() => {
    const n = new Map<string, number>();
    all.forEach((l) => { if (l.city) n.set(l.city, (n.get(l.city) ?? 0) + 1); });
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [all]);
  const count = (k: Pick) => base.filter((l) => !off.includes(l.state) && isKind(l, k)).length;
  const one = picked ? all.find((l) => l.id === picked) ?? null : null;
  const rows = same ? all.filter((l) => same.includes(l.id)) : tab === 'lost' ? lost : seen;
  useEffect(() => { setShownN(STEP); }, [tab, same, kind, town, words, off]);

  const pick = useCallback((id: string | null) => { setPicked(id); if (!id) setSame(null); }, []);
  const open = (l: MapListing) => { setPicked(l.id); if (isPlaced(l)) setGo({ lat: l.lat, lng: l.lng, n: Date.now() }); };
  const change = (id: string, to: Partial<MapListing>) => setData((d) => d && d.map((l) => (l.id === id ? { ...l, ...to } : l)));

  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!full) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]')) setFull(false); };
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = was; window.removeEventListener('keydown', key); };
  }, [full]);

  // ── What the admin can do ──
  const approve = async (l: MapListing) => { await apiClient.approveProperty(l.id); change(l.id, { state: 'online', reason: undefined }); done('Listing approved. The owner was told.', 'Annonce approuvée. Le propriétaire est prévenu.'); };
  const refuse = (l: MapListing) => askForm({
    title: l.state === 'online' ? tx('Take this listing offline', 'Retirer cette annonce du site') : tx('Refuse this listing', 'Refuser cette annonce'),
    body: tx('It isn’t shown to guests. The owner can correct it and send it again.', 'Elle n’est pas montrée aux voyageurs. Le propriétaire peut la corriger et la renvoyer.'), yes: l.state === 'online' ? tx('Take offline', 'Retirer') : tx('Refuse', 'Refuser'), danger: true,
    fields: [{ key: 'reason', label: tx('What must be corrected? (the owner reads this)', 'Que faut-il corriger ? (le propriétaire le lit)'), kind: 'area', required: true, min: 3, max: 500 }],
    run: async (v) => { await apiClient.rejectProperty(l.id, v.reason); change(l.id, { state: 'rejected', reason: v.reason }); done('No longer shown. The owner was told.', 'Annonce retirée. Le propriétaire est prévenu.'); },
  });
  const badge = async (l: MapListing, which: 'featured' | 'verified') => {
    const on = !l[which];
    await apiClient.request({ method: 'PATCH', url: `/properties/${l.id}/${which === 'featured' ? 'feature' : 'verify'}`, data: which === 'featured' ? { isFeatured: on } : { isVerified: on } });
    change(l.id, { [which]: on });
    if (which === 'featured') done(on ? 'Featured' : 'No longer featured', on ? 'Mise en avant' : 'N’est plus mise en avant');
    else done(on ? 'Marked as verified' : 'No longer verified', on ? 'Marquée vérifiée' : 'N’est plus vérifiée');
  };
  const remove = async (l: MapListing) => {
    if (!(await confirmAction({ title: tx('Delete this listing for good?', 'Supprimer définitivement cette annonce ?'), body: tx(`“${l.title}” can’t be brought back. To only take it offline, refuse it instead.`, `« ${l.title} » ne pourra pas être récupérée. Pour seulement la retirer du site, refusez-la.`), yes: tx('Delete', 'Supprimer'), danger: true }))) return;
    await apiClient.deleteProperty(l.id);
    setPicked(null); setData((d) => d && d.filter((x) => x.id !== l.id));
    done('Listing deleted', 'Annonce supprimée');
  };
  const startMove = async (l: MapListing) => {
    // Without a position, begin near the written address
    const near = l.lost ? (await searchSpots([l.address, l.city].filter(Boolean).join(', '), lang).catch(() => [])).find((s) => inCameroon(s.lat, s.lng)) : undefined;
    const at = near ? { lat: near.lat, lng: near.lng } : isPlaced(l) && !l.lost ? { lat: l.lat, lng: l.lng } : box && inCameroon((box.s + box.n) / 2, (box.w + box.e) / 2) ? { lat: (box.s + box.n) / 2, lng: (box.w + box.e) / 2 } : { lat: 3.866, lng: 11.5167 };
    if (view === 'heat') setView('map');
    setPanel(false);
    setMove({ id: l.id, spot: at });
    // An address that wasn't found: from further away, so the admin can find the place
    setGo({ ...at, n: Date.now(), zoom: near || !l.lost ? 16 : 8 });
  };
  const moving = move ? all.find((l) => l.id === move.id) ?? null : null;

  const row = (l: MapListing) => (
    <li key={l.id}>
      <button type="button" onClick={() => open(l)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-surface-alt">
        <Photo of={l} width={160} art={30} className="h-14 w-14 shrink-0 rounded-xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{l.title}</span>
          <span className="block truncate text-[13px] text-ink-muted">{[kindWord[l.kind], cap(l.city)].filter(Boolean).join(' · ')}</span>
          <span className="flex items-center gap-1.5 text-[13px] text-ink-muted"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: DOT[l.state] }} /><span className="truncate">{stateOne[l.state]}</span></span>
        </span>
      </button>
    </li>
  );

  const detail = (l: MapListing) => (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => setPicked(null)} aria-label={tx('Back to the list', 'Revenir à la liste')} className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-hover hover:bg-line"><ArrowLeft className="h-[18px] w-[18px]" /></button>
        <Tag tone={TONE[l.state]}>{stateOne[l.state]}</Tag>
      </div>
      <Photo key={l.id} of={l} width={700} art={72} className="aspect-[16/10] w-full rounded-[20px]" />
      <h3 className="mt-3.5 text-[18px] font-bold leading-6 tracking-[-0.01em]">{l.title}</h3>
      <p className="mt-1 text-[14px] text-ink-muted">{[kindWord[l.kind], l.type && l.type !== 'event_hall' && t(`property_types.${l.type}`)].filter((v, i, a) => v && a.indexOf(v) === i).join(' · ')}</p>
      <p className="text-[14px] text-ink-muted">{[l.address, cap(l.city)].filter(Boolean).join(', ') || '–'}</p>
      <p className="mt-1.5 text-[16px] font-bold">{price(l)}</p>
      {l.lost && <p className="mt-3 flex gap-2.5 rounded-2xl bg-[#FFF4E5] p-3.5 text-[14px] leading-5"><AlertTriangle className="h-5 w-5 shrink-0 text-[#B25E02]" />{isPlaced(l) ? tx('This position is outside Cameroon.', 'Cette position est hors du Cameroun.') : tx('This listing has no position, so nobody finds it on a map.', 'Cette annonce n’a pas de position : personne ne la trouve sur une carte.')}</p>}
      {l.state === 'rejected' && l.reason && <p className="mt-3 rounded-2xl bg-[#FDF0EE] p-3.5 text-[14px] leading-5">{l.reason}</p>}
      <div className="mt-4 flex gap-2">
        {l.state !== 'rejected' && <button type="button" onClick={() => refuse(l)} className={cn(l.state === 'pending' ? red : soft, 'flex-1')}>{l.state === 'pending' ? tx('Refuse', 'Refuser') : tx('Take offline', 'Retirer du site')}</button>}
        {(l.state === 'pending' || l.state === 'rejected') && l.kind !== 'old' && <Act run={() => approve(l)} className={cn(black, 'flex-1')}>{tx('Approve', 'Approuver')}</Act>}
      </div>
      {isOwner && <Act run={() => startMove(l)} className={cn(l.lost ? black : soft, 'mt-2 w-full')}>{l.lost ? tx('Place it on the map', 'La placer sur la carte') : tx('Move the pin', 'Déplacer le repère')}</Act>}
      {isOwner && (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <BadgeRow label={tx('Featured', 'Mise en avant')} on={l.featured} run={() => badge(l, 'featured')} />
          <BadgeRow label={tx('Verified by HoroHouse', 'Vérifiée par HoroHouse')} on={l.verified} run={() => badge(l, 'verified')} />
        </div>
      )}
      <div className="mt-4 border-t border-line pt-4 text-[14px] leading-6">
        <p className="text-ink-muted">{tx('Owner', 'Propriétaire')}</p>
        <Contact of={l.owner} />
        {l.createdAt && <p className="mt-1 text-ink-muted">{tx('Sent on', 'Envoyée le')} {day(l.createdAt)}</p>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {l.owner && <MessageButton to={l.owner.id} listing={l.id} className={soft}>{tx('Write to them', 'Lui écrire')}</MessageButton>}
        {l.owner && can('users') && <Link href={`/${lang}/dashboard/admin/users/${l.owner.id}`} className={soft}>{tx('Their account', 'Son compte')}</Link>}
        {l.state === 'online' && <Link href={`/${lang}/properties/${l.id}`} target="_blank" className={soft}>{tx('Public page', 'Page publique')}</Link>}
        {isOwner && l.kind !== 'old' && <Link href={`/${lang}/dashboard/property/edit/${l.id}`} className={soft}>{tx('Edit', 'Modifier')}</Link>}
        {isPlaced(l) && <a href={`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`} target="_blank" rel="noopener noreferrer" className={soft}>Google Maps</a>}
        {isOwner && <Act run={() => remove(l)} className={red}>{tx('Delete', 'Supprimer')}</Act>}
      </div>
    </div>
  );

  const n = (x: number) => x.toLocaleString(locale);
  const kinds: { key: Pick; label: string }[] = [
    { key: 'all', label: tx('All', 'Toutes') }, { key: 'stay', label: tx('Stays', 'Séjours') }, { key: 'hotel', label: tx('Hotels', 'Hôtels') },
    { key: 'rent', label: tx('Rentals', 'Locations') }, { key: 'hall', label: tx('Event halls', 'Salles de fête') }, { key: 'student', label: tx('Student homes', 'Logements étudiants') },
  ];
  const views: { key: View; label: string; art: ArtName }[] = [{ key: 'map', label: tx('Map', 'Plan'), art: 'trip-map' }, { key: 'satellite', label: 'Satellite', art: 'globe' }, { key: 'heat', label: tx('Density', 'Densité'), art: 'target' }];
  const panelOpen = panel || !!one || !!same;

  return (
    <section ref={root} aria-label={tx('Map of listings', 'Carte des annonces')} className={cn(full ? 'fixed inset-0 z-50 flex flex-col bg-white p-3 sm:p-5' : 'mt-10')}>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <h2 className="mr-auto text-[21px] font-bold tracking-[-0.02em]">{tx('Map of listings', 'Carte des annonces')}</h2>
        <SearchBox value={q} onChange={setQ} placeholder={tx('Title, town or owner', 'Titre, ville, propriétaire')} className="order-last w-full md:order-none md:max-w-[320px]" />
        <Select aria-label={tx('Town', 'Ville')} value={town} onChange={(e) => setTown(e.target.value)} className="h-10 max-w-[190px] cursor-pointer rounded-full border-0 bg-surface-hover px-4 text-[14px] font-semibold text-ink outline-none">
          <option value="">{tx('Every town', 'Toutes les villes')}</option>{towns.map(([c, x]) => <option key={c} value={c}>{`${cap(c)} (${x})`}</option>)}
        </Select>
        <button type="button" onClick={() => setFull((v) => !v)} aria-label={full ? tx('Leave full screen', 'Quitter le plein écran') : tx('Full screen', 'Plein écran')} title={full ? tx('Leave full screen', 'Quitter le plein écran') : tx('Full screen', 'Plein écran')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-hover hover:bg-line">{full ? <Minimize2 className="h-[18px] w-[18px]" /> : <Maximize2 className="h-[18px] w-[18px]" />}</button>
      </div>
      <div className={cn('mb-4', full && '[&>div]:mx-0 [&>div]:px-0')}><Chips<Pick> value={kind} onChange={(k) => { setKind(k); setPicked(null); setSame(null); }} items={kinds.map((x) => ({ ...x, count: data ? count(x.key) : undefined }))} /></div>

      <div className={cn('relative flex overflow-hidden rounded-[28px] border border-line', full ? 'min-h-0 flex-1' : 'h-[min(620px,76svh)]')}>
        <aside className={cn('z-20 flex-col bg-white md:static md:flex md:w-[340px] md:shrink-0 md:rounded-none md:border-r md:border-line md:shadow-none',
          panelOpen && !move ? 'absolute inset-x-2 bottom-2 flex max-h-[72%] overflow-hidden rounded-[24px] shadow-float md:max-h-none' : 'hidden')}>
          {one ? <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">{detail(one)}</div> : (
            <>
              <div className="flex shrink-0 items-center gap-1 border-b border-line p-3">
                {same ? <p className="flex-1 px-2 text-[14px] font-semibold">{tx(`${same.length} at the same place`, `${same.length} au même endroit`)}</p>
                  : ([['seen', tx('In view', 'À l’écran'), seen.length], ['lost', tx('To place', 'À placer'), lost.length]] as const).map(([k, w, x]) => (
                    <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cn('h-9 rounded-full px-3.5 text-[14px] font-semibold', tab === k ? 'bg-surface-hover' : 'text-ink-muted hover:text-ink')}>{w} <span className={cn('font-medium', k === 'lost' && x > 0 && 'text-[#B25E02]')}>{data ? n(x) : '–'}</span></button>
                  ))}
                <button type="button" onClick={() => { setPanel(false); setSame(null); }} aria-label={tx('Close', 'Fermer')} className={cn('ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-surface-hover', !same && 'md:hidden')}><X className="h-4 w-4" /></button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-2 [scrollbar-width:thin]">
                {tab === 'lost' && !same && lost.length > 0 && <p className="px-2 pb-2 pt-1 text-[13px] leading-5 text-ink-muted">{tx('No position, or one outside Cameroon. Open one to put it in the right place.', 'Sans position, ou hors du Cameroun. Ouvrez-en une pour la mettre au bon endroit.')}</p>}
                {!data ? (bad ? null : <div className="flex justify-center py-16"><Loader size="large" /></div>)
                  : rows.length ? <ul>{rows.slice(0, shownN).map(row)}</ul>
                    : <p className="px-3 py-10 text-center text-[14px] leading-5 text-ink-muted">{tab === 'lost' ? tx('Every listing is well placed.', 'Toutes les annonces sont bien placées.') : !found.length ? tx('No listing matches these filters.', 'Aucune annonce ne correspond à ces filtres.') : tx('No listing in this part of the map.', 'Aucune annonce dans cette partie de la carte.')}</p>}
                {rows.length > shownN && <button type="button" onClick={() => setShownN((x) => x + STEP)} className={cn(soft, 'mx-2 my-2')}>{tx('Show more', 'Afficher plus')}</button>}
              </div>
            </>
          )}
        </aside>

        <div className="relative min-w-0 flex-1">
          {bad && !data ? <div className="absolute inset-0 overflow-auto"><Empty art="wifi" title={tx('The listings didn’t load', 'Les annonces n’ont pas chargé')} action={tx('Try again', 'Réessayer')} onClick={reload} /></div> : (
            <MapCanvas pins={pins} frame={data ? `${kind}|${town}|${words}` : ''} picked={picked} onPick={pick} onSame={(ids) => { setSame(ids); setPicked(null); }} onBox={setBox} view={view} full={full} go={go}
              moving={!!move} spot={move?.spot ?? null} onSpot={(spot) => setMove((m) => m && { ...m, spot })} />
          )}
          {!move && (
            <>
              <div role="group" aria-label={tx('Look of the map', 'Aspect de la carte')} className={cn(float, 'absolute left-3 top-3 z-10 flex p-1')}>
                {views.map((v) => <button key={v.key} type="button" aria-pressed={view === v.key} onClick={() => setView(v.key)} className={cn('flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold', view === v.key ? 'bg-surface-hover' : 'text-ink-muted hover:text-ink')}><ArtIcon name={v.art} size={18} className="hidden sm:block" />{v.label}</button>)}
              </div>
              <div role="group" aria-label={tx('Status', 'Statut')} className="absolute bottom-9 left-3 right-3 z-10 flex flex-wrap items-center gap-1.5">
                {STATES.map((s) => {
                  const on = !off.includes(s);
                  return <button key={s} type="button" aria-pressed={on} onClick={() => setOff((l) => (on ? [...l, s] : l.filter((x) => x !== s)))} className={cn(float, 'flex h-9 items-center gap-2 px-3 text-[13px] font-semibold transition-opacity', !on && 'text-ink-muted line-through opacity-70')}><span className="h-2.5 w-2.5 rounded-full" style={{ background: on ? DOT[s] : '#CFCFCF' }} />{stateWord[s]} {data ? n(ofKind.filter((l) => l.state === s).length) : ''}</button>;
                })}
                <button type="button" onClick={() => setPanel(true)} className={cn(float, 'flex h-9 items-center gap-2 bg-ink px-3.5 text-[13px] font-semibold text-white md:hidden')}><List className="h-4 w-4" />{tx('List', 'Liste')}</button>
              </div>
            </>
          )}
          {move && moving && <MoveBar key={move.id} listing={moving} spot={move.spot} onCancel={() => setMove(null)} onSaved={(to) => { change(moving.id, to); setMove(null); // From the "to place" list, back to it for the next one
            if (moving.lost) { setPicked(null); setPanel(true); } }} />}
        </div>
      </div>
      <AskHost />
    </section>
  );
}

/** Some old photos are gone from the photo server: the kind's icon then takes their place */
function Photo({ of: l, width, art, className }: { of: MapListing; width: number; art: number; className: string }) {
  const [gone, setGone] = useState(false);
  return l.photo && !gone ? <img src={sized(l.photo, width)} alt="" loading="lazy" onError={() => setGone(true)} className={cn('object-cover', className)} />
    : <span className={cn('flex items-center justify-center bg-surface-hover', className)}><ArtIcon name={KIND_ART[l.kind]} size={art} /></span>;
}

function BadgeRow({ label, on, run }: { label: string; on: boolean; run: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const flip = async () => { setBusy(true); try { await run(); } catch (e) { failed(e); } finally { setBusy(false); } };
  return <div className="flex items-center justify-between gap-3 text-[14px] font-semibold"><span>{label}</span><Toggle on={on} disabled={busy} label={label} onChange={() => void flip()} /></div>;
}

/** Placing the pin by hand: says which address it is on before anything is saved */
function MoveBar({ listing, spot, onCancel, onSaved }: { listing: MapListing; spot: Spot; onCancel: () => void; onSaved: (to: Partial<MapListing>) => void }) {
  const { tx, lang } = useTx();
  const [at, setAt] = useState<{ label: string; city: string } | null>(null);
  const [town, setTown] = useState(false);
  const inside = inCameroon(spot.lat, spot.lng);
  const { lat, lng } = useSlow(spot, 400);
  useEffect(() => {
    const stop = new AbortController();
    setAt(null);
    spotAt(lat, lng, lang, stop.signal).then((s) => setAt(s)).catch(() => undefined);
    return () => stop.abort();
  }, [lat, lng, lang]);
  const other = !!at?.city && plain(at.city) !== plain(listing.city);
  const save = async () => {
    const city = other && town ? at!.city : undefined;
    const r: any = await apiClient.updateProperty(listing.id, { latitude: spot.lat, longitude: spot.lng, ...(city && { city }) });
    done('Pin saved', 'Repère enregistré');
    const saved = (r?.data ?? r)?.city;
    onSaved({ lat: spot.lat, lng: spot.lng, lost: false, ...(city && { city: String(saved ?? city).toLowerCase() }) });
  };
  return (
    <div className="absolute inset-x-3 bottom-3 z-20 mx-auto max-w-[460px] rounded-[24px] bg-white p-4 shadow-float ring-1 ring-black/5">
      <p className="truncate text-[15px] font-bold">{listing.title}</p>
      <p className="mt-0.5 text-[14px] leading-5 text-ink-muted">{tx('Drag the black pin, or click the right place on the map.', 'Glissez le repère noir, ou cliquez au bon endroit sur la carte.')}</p>
      <p aria-live="polite" className="mt-2.5 line-clamp-2 min-h-5 text-[14px] font-semibold leading-5">{!inside ? <span className="text-destructive">{tx('Listings must be in Cameroon.', 'Les annonces doivent être au Cameroun.')}</span> : at?.label ?? `${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}`}</p>
      {inside && other && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-surface-alt p-3 text-[14px] leading-5">
          <span>{tx(`Also change the town from “${listing.city || '–'}” to “${at!.city}”`, `Changer aussi la ville : « ${listing.city || '–'} » devient « ${at!.city} »`)}</span>
          <Toggle on={town} onChange={setTown} label={tx('Change the town', 'Changer la ville')} />
        </div>
      )}
      <div className="mt-3.5 flex gap-2.5">
        <button type="button" onClick={onCancel} className={cn(quietBtn, 'flex-1 px-4')}>{tx('Cancel', 'Annuler')}</button>
        <Act run={save} disabled={!inside} className={cn(blackBtn, 'flex-1 px-4')}>{tx('Save', 'Enregistrer')}</Act>
      </div>
    </div>
  );
}
