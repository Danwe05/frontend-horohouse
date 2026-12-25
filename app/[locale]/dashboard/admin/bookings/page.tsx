'use client';

// Every booking on HoroHouse, newest first. Team members with finance access see the list; only
// an admin can open one (the server says the same).
import Link from 'next/link';
import { useState } from 'react';
import { AdminShell, Tabs, useTeamAccess } from '@/components/admin/AdminShell';
import { Body, More, Tag, card, usePages, useTx, type Tone } from '@/components/admin/kit';
import { Face } from '@/components/dashboard/home/parts';
import { useCurrency } from '@/hooks/useCurrency';
import { apiClient } from '@/lib/api';
import { stayRange } from '@/lib/trips';
import { cn } from '@/lib/utils';

type S = 'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected' | 'no_show';
const TONE: Partial<Record<S, Tone>> = { pending: 'wait', confirmed: 'good', no_show: 'bad' };

export default function AdminBookingsPage() {
  const { tx, lang, locale } = useTx();
  const { formatMoney } = useCurrency();
  const { isOwner } = useTeamAccess();
  const [status, setStatus] = useState<S>('all');
  const list = usePages<any>(async (page) => {
    const r: any = await apiClient.getAdminBookings({ page, limit: 30, status: status === 'all' ? undefined : status });
    return { items: r?.bookings ?? [], total: r?.total, pages: r?.totalPages };
  }, status);
  const label: Record<S, string> = {
    all: tx('All', 'Toutes'), pending: tx('Waiting', 'En attente'), confirmed: tx('Confirmed', 'Confirmées'), completed: tx('Finished', 'Terminées'),
    cancelled: tx('Cancelled', 'Annulées'), rejected: tx('Declined', 'Refusées'), no_show: tx('Didn’t show up', 'Absents'),
  };
  const one: Partial<Record<S, string>> = { confirmed: tx('Confirmed', 'Confirmée'), completed: tx('Finished', 'Terminée'), cancelled: tx('Cancelled', 'Annulée'), rejected: tx('Declined', 'Refusée'), no_show: tx('Didn’t show up', 'Absent') };

  return (
    <AdminShell title={tx('Bookings', 'Réservations')} sub={tx('Every stay booked on HoroHouse.', 'Tous les séjours réservés sur HoroHouse.')} area="finance_view">
      <Tabs<S> value={status} onChange={setStatus} items={(Object.keys(label) as S[]).map((key) => ({ key, label: label[key] }))} />
      <Body of={list} none={!list.items?.length} art="suitcase" empty={tx('No booking here', 'Aucune réservation ici')}>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {list.items?.map((b) => {
            const row = (
              <>
                <Face name={b.guestId?.name ?? '?'} photo={b.guestId?.profilePicture} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-[16px] font-semibold">{b.guestId?.name ?? '–'}</span>
                    <Tag tone={TONE[b.status as S]}>{one[b.status as S] ?? label[b.status as S] ?? b.status}</Tag>
                  </span>
                  <span className="mt-0.5 block truncate text-[14px] text-ink-muted">{b.propertyId?.title ?? tx('Deleted listing', 'Annonce supprimée')}</span>
                  <span className="block truncate text-[14px] text-ink-muted">{[stayRange(b.checkIn, b.checkOut, locale), b.hostId?.name && `${tx('host', 'hôte')} ${b.hostId.name}`].filter(Boolean).join(' · ')}</span>
                  {!!b.priceBreakdown?.totalAmount && <span className="mt-1 block text-[15px] font-semibold">{formatMoney(b.priceBreakdown.totalAmount)}</span>}
                </span>
              </>
            );
            const box = cn(card, 'flex min-w-0 items-start gap-4');
            return isOwner ? <Link key={b._id} href={`/${lang}/dashboard/bookings/${b._id}`} className={cn(box, 'transition-colors hover:bg-surface-alt')}>{row}</Link> : <div key={b._id} className={box}>{row}</div>;
          })}
        </div>
        <More list={list} />
      </Body>
    </AdminShell>
  );
}
