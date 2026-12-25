'use client';

// Room types of a hotel: pick dates, see which are free, choose one (the app's HotelRooms).
import { useState } from 'react';
import { CalendarDays } from '@/components/icons';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { primaryBtn } from '@/components/reserve/StayPickers';
import type { StayRoom } from '@/components/reserve/useStay';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText, type AppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { amenityLines } from '@/lib/listing-details';
import { hasBlockedNight, nightsBetween, rangeText, type StayDates } from '@/lib/stay-booking';
import { cn } from '@/lib/utils';
import { PlainLines, Section } from './parts';

export const roomSpecs = (r: StayRoom, t: AppText) => [
  t('hotel.guests', { count: r.maxGuests || 1 }),
  r.bedCount ? t(['single', 'double', 'queen', 'king', 'bunk', 'sofa_bed'].includes(r.bedType) ? `hotel.bed_${r.bedType}` : 'hotel.bed_generic', { count: r.bedCount }) : '',
].filter(Boolean).join(' · ');

export function RoomCard({ room, property, dates, sold, selected, onChoose, onView }: {
  room: StayRoom; property: any; dates: StayDates; sold: boolean; selected?: boolean; onChoose: () => void; onView?: () => void;
}) {
  const { t } = useAppText();
  const { formatMoney } = useCurrency();
  const price = Number(room.price ?? property.price ?? 0);
  const n = nightsBetween(dates.start, dates.end);
  const photo = room.images?.[0]?.url;
  return (
    <div className={cn('flex flex-col overflow-hidden rounded-[24px] border bg-white', selected ? 'border-ink ring-1 ring-ink' : 'border-line-strong')}>
      <button type="button" onClick={onView ?? onChoose} className="relative aspect-[16/10] w-full overflow-hidden bg-surface-alt" aria-label={room.name}>
        {photo ? <img src={sized(photo, 700)} alt={room.name} loading="lazy" className={cn('h-full w-full object-cover', sold && 'opacity-50 grayscale')} /> : <span className="flex h-full items-center justify-center"><ArtIcon name="bed" size={84} className="text-ink-faint" /></span>}
      </button>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[17px] font-semibold text-ink">{room.name}</p>
        <p className="mt-1 text-[14px] text-ink-muted">{roomSpecs(room, t)}</p>
        {!!room.breakfastPrice && <p className="mt-1 text-[14px] text-ink-muted">{t('hotel.breakfast_option', { price: formatMoney(room.breakfastPrice) })}</p>}
        {onView && <button type="button" onClick={onView} className="mt-2 self-start text-[14px] font-semibold text-ink underline underline-offset-4">{t('hotel.view_room')}</button>}
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p className="text-ink"><span className="text-[18px] font-bold">{formatMoney(n ? price * n : price)}</span><span className="block text-[13px] text-ink-muted">{n ? t('hotel.for_nights', { count: n }) : t('hotel.per_night')}</span></p>
          <button type="button" disabled={sold} onClick={onChoose} className="h-11 rounded-2xl bg-ink px-5 text-[15px] font-semibold text-white transition-colors hover:bg-black disabled:bg-surface-hover disabled:text-ink-muted">{sold ? t('hotel.full_title') : t('hotel.choose_room')}</button>
        </div>
      </div>
    </div>
  );
}

export default function StayRooms({ rooms, property, dates, blockedFor, selectedId, onDates, onChoose }: {
  rooms: StayRoom[]; property: any; dates: StayDates; blockedFor: (id?: string) => Set<string>; selectedId?: string; onDates: () => void; onChoose: (r: StayRoom) => void;
}) {
  const { t, locale } = useAppText();
  const [view, setView] = useState<StayRoom | null>(null);
  const [open, setOpen] = useState(false);
  const chosen = !!dates.start && !!dates.end;
  const sold = (r: StayRoom) => chosen && hasBlockedNight(dates, blockedFor(String(r._id)));
  const free = rooms.filter((r) => !sold(r)).length;
  return (
    <Section id="rooms" title={t('hotel.choose_your_room')}>
      <button type="button" onClick={onDates} className="mb-6 flex w-full items-center gap-4 rounded-[20px] bg-surface-alt px-5 py-4 text-left transition-colors hover:bg-surface-hover">
        <CalendarDays className="h-6 w-6 shrink-0 text-ink" strokeWidth={1.6} />
        <span className="flex-1"><span className="block text-[16px] font-semibold text-ink">{chosen ? rangeText(dates, locale) : t('hotel.pick_dates')}</span><span className="block text-[14px] text-ink-muted">{chosen ? (free ? t('hotel.rooms_free', { count: free }) : t('hotel.full_msg')) : t('hotel.prices_per_night')}</span></span>
        <span className="text-[14px] font-semibold text-ink underline underline-offset-4">{chosen ? t('hotel.other_dates') : t('hotel.open_calendar')}</span>
      </button>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {rooms.map((r) => <RoomCard key={r._id} room={r} property={property} dates={dates} sold={sold(r)} selected={r._id === selectedId} onChoose={() => onChoose(r)} onView={() => { setView(r); setOpen(true); }} />)}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={view?.name ?? ''}
        footer={view && <button type="button" disabled={sold(view)} onClick={() => { setOpen(false); onChoose(view); }} className={primaryBtn}>{sold(view) ? t('hotel.sold_out') : t('hotel.choose_room')}</button>}>
        {view && (
          <>
            {!!view.images?.length && <div className="-mx-6 mb-4 flex snap-x gap-3 overflow-x-auto px-6 pb-1">{view.images.map((i) => <img key={i.url} src={sized(i.url, 900)} alt={i.caption || view.name} loading="lazy" className="h-56 w-[85%] shrink-0 snap-center rounded-2xl bg-surface-alt object-cover" />)}</div>}
            <p className="text-[15px] text-ink-muted">{roomSpecs(view, t)}</p>
            <PlainLines lines={amenityLines({ amenities: view.amenities }, t)} />
          </>
        )}
      </Sheet>
    </Section>
  );
}
