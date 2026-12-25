'use client';

// A hotel's room types. New listing: kept in the form until it is sent. Existing one: saved at once.
import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from '@/components/icons';
import { blackBtn, Empty, field, quietBtn, Skeleton } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { blankRoom, cheapest, roomToDraft, type RoomDraft } from '@/lib/listing-form';
import { saveRoom } from '@/lib/listing-save';
import { cn } from '@/lib/utils';
import { Counter, Labeled, Num, Photos, Pick, Tick } from './parts';
import { ROOM } from './texts';

const TEXT = {
  en: { add: 'Add a room type', edit: 'Edit the room type', name: 'Name', namePh: 'Deluxe room with a view', type: 'Category', bed: 'Bed', beds: 'Beds in the room', guests: 'Guests', count: 'Rooms like this one', price: 'Price per night', breakfast: 'Breakfast, per guest', size: 'Size', desc: 'Description', has: 'In the room', photos: 'Photos', ical: 'Calendar link from another site', icalSub: 'Paste the .ics link from Airbnb or Booking.com: nights booked there are closed here.', icalAt: 'Last read on {x}', save: 'Save', optional: 'Optional', del: 'Delete this room type?', delSub: 'Guests can no longer book it.', delYes: 'Delete', rooms: '{n} rooms', room1: '1 room', up: 'up to {n} guests', none: 'No room type yet', failed: 'Your rooms could not be loaded', retry: 'Try again', night: 'per night', change: 'Edit' },
  fr: { add: 'Ajouter un type de chambre', edit: 'Modifier le type de chambre', name: 'Nom', namePh: 'Chambre deluxe avec vue', type: 'Catégorie', bed: 'Lit', beds: 'Lits dans la chambre', guests: 'Voyageurs', count: 'Chambres comme celle-ci', price: 'Prix par nuit', breakfast: 'Petit-déjeuner, par personne', size: 'Surface', desc: 'Description', has: 'Dans la chambre', photos: 'Photos', ical: 'Lien du calendrier d’un autre site', icalSub: 'Collez le lien .ics d’Airbnb ou de Booking.com : les nuits réservées là-bas sont fermées ici.', icalAt: 'Dernière lecture le {x}', save: 'Enregistrer', optional: 'Facultatif', del: 'Supprimer ce type de chambre ?', delSub: 'On ne pourra plus le réserver.', delYes: 'Supprimer', rooms: '{n} chambres', room1: '1 chambre', up: 'jusqu’à {n} voyageurs', none: 'Aucun type de chambre', failed: 'Vos chambres n’ont pas pu être chargées', retry: 'Réessayer', night: 'par nuit', change: 'Modifier' },
};

export function RoomTypes({ rooms, onChange }: { rooms: RoomDraft[]; onChange: (r: RoomDraft[]) => void }) {
  return <RoomList rooms={rooms} onSave={async (r) => onChange(rooms.some((x) => x.key === r.key) ? rooms.map((x) => (x.key === r.key ? r : x)) : [...rooms, r])} onDelete={async (r) => onChange(rooms.filter((x) => x.key !== r.key))} />;
}

export function LiveRoomTypes({ listingId, price, onPrice }: { listingId: string; price: number; onPrice: (n: number) => void }) {
  const { lang } = useAppText();
  const T = TEXT[lang];
  const [rooms, setRooms] = useState<RoomDraft[] | null>(null);
  const [bad, setBad] = useState(false);
  const load = useCallback(async () => {
    setBad(false);
    try {
      const r: any = await apiClient.getRoomsByProperty(listingId);
      const l: RoomDraft[] = (Array.isArray(r) ? r : r?.rooms ?? r?.data ?? []).filter((x: any) => x?.isActive !== false).map(roomToDraft);
      setRooms(l);
      return l;
    } catch { setBad(true); return null; }
  }, [listingId]);
  useEffect(() => { void load(); }, [load]);
  // The listing shows "from" its cheapest room; the server doesn't follow by itself
  const reload = async () => {
    const l = await load(); const low = l ? cheapest(l) : 0;
    if (!low || low === price) return;
    try { await apiClient.updateProperty(listingId, { price: low } as any); onPrice(low); } catch (e) { failed(e); }
  };
  if (bad && !rooms) return <Empty art="wifi" title={T.failed} action={T.retry} onClick={() => void load()} />;
  if (!rooms) return <Skeleton rows={3} height={104} />;
  const save = async (r: RoomDraft) => {
    const old = rooms.find((x) => x.key === r.key);
    let latest = r;
    try {
      latest = await saveRoom(listingId, r, old?.photos ?? [], (x) => { latest = x; });
      if (latest.icalUrl.trim() !== (old?.icalUrl ?? '')) {
        await apiClient.setRoomIcalUrl(latest.id!, latest.icalUrl.trim());
        if (latest.icalUrl.trim()) await apiClient.syncRoomIcal(latest.id!);
      }
    } finally { await reload(); }
    done('Room type saved', 'Type de chambre enregistré');
  };
  return <RoomList live rooms={rooms} onSave={save} onDelete={async (r) => { await apiClient.deleteRoom(r.id!); done('Room type deleted', 'Type de chambre supprimé'); await reload(); }} />;
}

function RoomList({ rooms, onSave, onDelete, live = false }: { rooms: RoomDraft[]; onSave: (r: RoomDraft) => Promise<void>; onDelete: (r: RoomDraft) => Promise<void>; live?: boolean }) {
  const { lang } = useAppText();
  const T = TEXT[lang]; const W = ROOM[lang];
  const { formatMoney } = useCurrency();
  const [open, setOpen] = useState<RoomDraft | null>(null);
  const del = async (r: RoomDraft) => {
    if (!(await confirmAction({ title: T.del, body: T.delSub, yes: T.delYes, danger: true }))) return;
    try { await onDelete(r); } catch (e) { failed(e); }
  };
  const icon = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-surface-hover';
  return (
    <div>
      {rooms.length > 0 && (
        <ul className="mb-4 divide-y divide-line rounded-[24px] border border-line">
          {rooms.map((r) => (
            <li key={r.key} className="flex items-center gap-4 p-4">
              <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[16px] bg-surface-alt">{r.photos[0] ? <img src={r.photos[0].file ? r.photos[0].url : sized(r.photos[0].url, 200)} alt="" className="h-full w-full object-cover" /> : <ArtIcon name="bed" size={46} className="text-ink-faint" />}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[16px] font-bold">{r.name}</span><span className="block text-[14px] leading-5 text-ink-muted">{r.quantity === 1 ? T.room1 : T.rooms.replace('{n}', String(r.quantity))} · {T.up.replace('{n}', String(r.maxGuests))}</span><span className="block text-[14px] font-semibold">{r.price > 0 ? `${formatMoney(r.price)} ${T.night}` : W.type[r.roomType]}</span></span>
              <button type="button" aria-label={`${T.change} : ${r.name}`} onClick={() => setOpen(r)} className={icon}><Pencil className="h-[18px] w-[18px]" /></button>
              <button type="button" aria-label={`${T.delYes} : ${r.name}`} onClick={() => void del(r)} className={cn(icon, '-ml-3')}><Trash2 className="h-[18px] w-[18px]" /></button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setOpen(blankRoom())} className={quietBtn}><Plus className="h-4 w-4" />{T.add}</button>
      {open && <RoomSheet key={open.key} room={open} live={live} onClose={() => setOpen(null)} onSave={onSave} />}
    </div>
  );
}

function RoomSheet({ room, live, onClose, onSave }: { room: RoomDraft; live: boolean; onClose: () => void; onSave: (r: RoomDraft) => Promise<void> }) {
  const { lang, locale } = useAppText();
  const T = TEXT[lang]; const W = ROOM[lang];
  const [r, setR] = useState(room);
  const [busy, setBusy] = useState(false);
  const set = (x: Partial<RoomDraft>) => setR((o) => ({ ...o, ...x }));
  const save = async () => {
    setBusy(true);
    try { await onSave({ ...r, name: r.name.trim() }); onClose(); } catch (e) { failed(e); if (live) onClose(); } finally { setBusy(false); }
  };
  return (
    <Sheet open wide onClose={() => { if (!busy) onClose(); }} title={room.name ? T.edit : T.add} footer={<button type="button" disabled={busy || !r.name.trim() || r.price <= 0} onClick={() => void save()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-white" />}{T.save}</button>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Labeled label={T.name} className="sm:col-span-2"><input value={r.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder={T.namePh} className={field} /></Labeled>
        <Num label={T.price} unit="FCFA" value={r.price} onChange={(price) => set({ price })} />
        <Num label={T.breakfast} hint={T.optional} unit="FCFA" max={1_000_000} value={r.breakfastPrice} onChange={(breakfastPrice) => set({ breakfastPrice })} />
        <Pick label={T.type} value={r.roomType} onChange={(roomType) => set({ roomType })} options={Object.entries(W.type)} />
        <Pick label={T.bed} value={r.bedType} onChange={(bedType) => set({ bedType })} options={Object.entries(W.bed)} />
      </div>
      <div className="mt-3">
        <Counter label={T.count} value={r.quantity} min={1} max={500} onChange={(quantity) => set({ quantity })} />
        <Counter label={T.guests} value={r.maxGuests} min={1} max={50} onChange={(maxGuests) => set({ maxGuests })} />
        <Counter label={T.beds} value={r.bedCount} min={1} max={10} onChange={(bedCount) => set({ bedCount })} />
      </div>
      <p className="mb-3 mt-5 text-[14px] font-semibold">{T.has}</p>
      <div className="flex flex-wrap gap-2">{Object.entries(W.has).map(([k, w]) => <Tick key={k} on={!!r.amenities[k]} onClick={() => set({ amenities: { ...r.amenities, [k]: !r.amenities[k] } })}>{w}</Tick>)}</div>
      <div className="mt-6 space-y-4">
        <Num label={T.size} hint={T.optional} unit="m²" max={5000} value={r.sizeSqm} onChange={(sizeSqm) => set({ sizeSqm })} />
        <Labeled label={T.desc} hint={T.optional}><textarea rows={3} maxLength={500} value={r.description} onChange={(e) => set({ description: e.target.value })} className={cn(field, 'h-auto py-3.5 leading-6')} /></Labeled>
        <div><p className="mb-2 text-[14px] font-semibold">{T.photos}</p><Photos photos={r.photos} onChange={(photos) => set({ photos })} max={20} /></div>
        {live && <Labeled label={T.ical} hint={T.optional}><input type="url" value={r.icalUrl} onChange={(e) => set({ icalUrl: e.target.value })} placeholder="https://" className={field} /><span className="mt-1.5 block text-[13px] leading-5 text-ink-muted">{T.icalSub}{r.icalAt && ` ${T.icalAt.replace('{x}', new Date(r.icalAt).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}`}</span></Labeled>}
      </div>
    </Sheet>
  );
}
