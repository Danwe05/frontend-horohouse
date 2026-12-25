'use client';

// My event hall bookings, and the requests for my halls, like the app.
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { PartyPopper } from '@/components/icons';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/hooks/useCurrency';
import { eventName, hallDate, hallsApi, slotName, type HallBooking, type HallStatus } from '@/lib/halls';
import { photoOf } from '@/lib/wishlists';
import { cn } from '@/lib/utils';
import { sized } from '@/lib/img';

const TEXT = {
  en: {
    mine: 'My event halls', hosting: 'Requests for my halls', guests: (n: number) => `${n} guests`,
    emptyTitle: 'No hall booked yet', emptySub: 'Find a salle de fête and ask for a date: your requests show up here.',
    emptyHostTitle: 'No requests yet', emptyHostSub: 'When guests ask for a date at your halls, you’ll answer them here.',
    status: { requested: 'Waiting', accepted: 'Accepted', declined: 'Declined', cancelled: 'Cancelled', completed: 'Done' } as Record<HallStatus, string>,
    login: 'Log in to see your event hall bookings', failed: 'Couldn’t load your bookings', retry: 'Retry',
  },
  fr: {
    mine: 'Mes salles de fête', hosting: 'Demandes pour mes salles', guests: (n: number) => `${n} invités`,
    emptyTitle: 'Aucune salle réservée', emptySub: 'Trouvez une salle de fête et demandez une date : vos demandes apparaîtront ici.',
    emptyHostTitle: 'Aucune demande', emptyHostSub: 'Quand des clients demandent une date pour vos salles, vous leur répondez ici.',
    status: { requested: 'En attente', accepted: 'Acceptée', declined: 'Refusée', cancelled: 'Annulée', completed: 'Terminée' } as Record<HallStatus, string>,
    login: 'Connectez-vous pour voir vos réservations de salles', failed: 'Impossible de charger vos réservations', retry: 'Réessayer',
  },
};

const STATUS_STYLE: Record<HallStatus, string> = {
  requested: 'bg-[#FFF7ED] text-[#B45309]',
  accepted: 'bg-[#E8F5EC] text-[#0B8A3E]',
  declined: 'bg-surface-alt text-ink-muted',
  cancelled: 'bg-surface-alt text-ink-muted',
  completed: 'bg-[#EEF3FF] text-ink',
};

function HallBookingsList() {
  const { locale } = useParams<{ locale: string }>();
  const T = locale === 'fr' ? TEXT.fr : TEXT.en;
  const { formatMoney } = useCurrency();
  const { isAuthenticated, isLoading } = useAuth() as any;
  const [tab, setTab] = useState<'mine' | 'hosting'>(useSearchParams().get('tab') === 'hosting' ? 'hosting' : 'mine');
  const [items, setItems] = useState<HallBooking[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setItems(null);
    setFailed(false);
    try {
      setItems(tab === 'mine' ? await hallsApi.mine() : await hallsApi.hosting());
    } catch {
      setFailed(true);
    }
  }, [tab]);
  useEffect(() => { if (!isLoading && isAuthenticated) void load(); }, [isLoading, isAuthenticated, load]);

  return (
    <main className="min-h-screen bg-white pt-[90px] pb-20">
      <div className="max-w-[900px] mx-auto px-6">
        <div className="flex gap-2 mb-8" role="tablist">
          {(['mine', 'hosting'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn('h-10 px-5 rounded-full text-[15px] font-semibold', tab === k ? 'bg-ink text-white' : 'border border-line text-ink hover:border-ink')}>
              {k === 'mine' ? T.mine : T.hosting}
            </button>
          ))}
        </div>

        {isLoading ? null : !isAuthenticated ? (
          <p className="text-[18px] font-semibold">{T.login}</p>
        ) : failed ? (
          <div><p className="text-[18px] font-semibold">{T.failed}</p><button onClick={load} className="mt-4 h-11 px-6 rounded-full border border-ink font-semibold">{T.retry}</button></div>
        ) : items === null ? (
          <div className="flex justify-center py-20"><Loader size="large" /></div>
        ) : items.length === 0 ? (
          <div className="max-w-md">
            <PartyPopper className="w-10 h-10 text-ink" />
            <h2 className="text-[22px] font-semibold mt-4">{tab === 'mine' ? T.emptyTitle : T.emptyHostTitle}</h2>
            <p className="text-[16px] text-ink-muted mt-2">{tab === 'mine' ? T.emptySub : T.emptyHostSub}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((b) => {
              const p: any = b.propertyId ?? {};
              const img = photoOf(p);
              return (
                <li key={b._id}>
                  <Link href={`/${locale}/hall-bookings/${b._id}`} className="flex gap-4 py-5 group">
                    {img ? <img src={sized(img, 200)} alt="" className="w-24 h-24 rounded-2xl object-cover" /> : <div className="w-24 h-24 rounded-2xl bg-surface-alt" />}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-[16px] font-semibold text-ink truncate group-hover:underline">{p.title ?? ''}</p>
                        <span className={cn('shrink-0 px-2.5 py-0.5 rounded-full text-[13px] font-semibold', STATUS_STYLE[b.status])}>{T.status[b.status]}</span>
                      </div>
                      <p className="text-[14px] text-ink mt-1 first-letter:uppercase">{hallDate(b.date, locale)} · {slotName(b.slot, locale)}</p>
                      <p className="text-[14px] text-ink-muted">{[b.eventType && eventName(b.eventType, locale), T.guests(b.guests)].filter(Boolean).join(' · ')}</p>
                      <p className="text-[14px] font-medium text-ink mt-1">{formatMoney(b.price?.total ?? 0)}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}

export default function HallBookingsPage() {
  return (
    <React.Suspense fallback={null}>
      <HallBookingsList />
    </React.Suspense>
  );
}
