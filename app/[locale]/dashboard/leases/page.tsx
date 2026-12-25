'use client';

// Leases: the ones you signed as a tenant, and (landlords, agents) the ones you made.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus } from '@/components/icons';
import { blackBtn, Empty, LoginFirst, Skeleton, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { DashPage } from '@/components/dashboard/DashPage';
import { LEASE_COLOR, LEASE_TEXT } from '@/components/leases/words';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { dayOf, leasesApi, xaf, type Lease } from '@/lib/leases';
import { idOf } from '@/lib/viewings';
import { cn } from '@/lib/utils';

type Side = 'landlord' | 'tenant';

export default function LeasesPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = LEASE_TEXT[lang];
  const uid = String(user?.id ?? user?._id ?? '');
  const lets = ['landlord', 'agent', 'admin'].includes(user?.role);
  const [picked, setPicked] = useState<Side | null>(null);
  const [mine, setMine] = useState<Record<Side, Lease[]> | null>(null);
  const [bad, setBad] = useState(false);
  const side: Side = lets ? picked ?? 'landlord' : 'tenant';

  const load = useCallback(async () => {
    setBad(false);
    try {
      const [landlord, tenant] = await Promise.all([lets ? leasesApi.asLandlord() : [], leasesApi.asTenant()]);
      setMine({ landlord, tenant });
    } catch { setBad(true); }
  }, [lets]);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  const rows = mine?.[side];
  return (
    <DashPage title={t('leases.title')} sub={T.sub} actions={lets && side === 'landlord' && rows?.length ? <Link href="/dashboard/leases/new" className={blackBtn}><Plus className="h-4 w-4" />{t('leases.new')}</Link> : undefined}>
      {ready && !user ? <LoginFirst art="clipboard" title={t('leases.title')} sub={T.sub} /> : (
        <>
          {lets && (
            <div className="mb-6 flex gap-7 border-b border-line" role="tablist">
              {(['landlord', 'tenant'] as Side[]).map((k) => <button key={k} type="button" role="tab" aria-selected={side === k} onClick={() => setPicked(k)} className={cn('-mb-px border-b-2 pb-3 text-[16px] font-semibold', side === k ? 'border-ink' : 'border-transparent text-ink-muted hover:text-ink')}>{t(`leases.as_${k}`)}</button>)}
            </div>
          )}
          {bad && !mine ? <Empty art="wifi" title={t('leases.load_failed')} action={t('leases.retry')} onClick={() => void load()} />
            : !rows ? <Skeleton rows={4} height={120} />
              : !rows.length ? (side === 'landlord' ? <Empty art="clipboard" title={t('leases.empty_landlord')} sub={t('leases.empty_landlord_sub')} action={t('leases.new')} href="/dashboard/leases/new" /> : <Empty art="clipboard" title={t('leases.empty_tenant')} sub={t('leases.empty_tenant_sub')} />) : (
                <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {rows.map((l) => {
                    const p = typeof l.propertyId === 'object' ? l.propertyId : null;
                    const img = p?.images?.[0];
                    const photo = typeof img === 'string' ? img : img?.url;
                    const me = l.tenants.find((x) => idOf(x.tenantUserId) === uid);
                    const waiting = side === 'tenant' ? !!me && !me.signedAt && l.status === 'pending_tenant' : !l.landlordSignedAt && l.status === 'draft';
                    return (
                      <li key={l._id}>
                        <Link href={`/dashboard/leases/${l._id}`} className="flex h-full items-center gap-4 rounded-[24px] border border-line p-4 transition-shadow hover:shadow-card">
                          {photo ? <img src={sized(photo, 220)} alt="" className="h-[92px] w-[92px] shrink-0 rounded-[18px] object-cover" /> : <span className="flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-[18px] bg-surface-alt"><ArtIcon name="house" size={52} className="text-ink-faint" /></span>}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[17px] font-bold tracking-[-0.01em]">{p?.title ?? t('leases.listing_fallback')}</span>
                            <span className="block truncate text-[14px] text-ink-muted">{side === 'landlord' ? l.tenants.map((x) => x.tenantName).join(', ') : `${xaf(me?.rentShare ?? l.monthlyRent, locale)} / ${t('leases.month')}`}</span>
                            <span className="block text-[14px] text-ink-muted">{dayOf(l.leaseStart, locale, 'short')} – {dayOf(l.leaseEnd, locale, 'short')}</span>
                            <span className={cn('mt-1.5 block text-[14px] font-semibold', waiting ? 'text-[#B25E02]' : LEASE_COLOR[l.status])}>{waiting ? t('leases.your_signature_needed') : t(`leases.status_${l.status}`)}</span>
                          </span>
                          <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
        </>
      )}
    </DashPage>
  );
}
