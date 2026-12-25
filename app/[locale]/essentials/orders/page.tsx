'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { Empty } from '@/components/account/ui';
import { EssShell, Failed, Spinner, useEss } from '@/components/essentials/EssUI';
import { essentialsApi, type OrderSummary } from '@/lib/essentials';
import { dayZone } from '@/lib/utils';

export default function OrdersPage() {
  const { locale, T, money, base } = useEss();
  const { isAuthenticated } = useAuth() as any;
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    essentialsApi.orders().then((o) => setOrders(Array.isArray(o) ? o : [])).catch(() => setFailed(true));
  }, []);
  useEffect(() => { if (isAuthenticated) load(); }, [isAuthenticated, load]);
  const fmt = (d: string) => new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...dayZone(d) });

  return (
    <EssShell title={T.orders} back={base}>
      {failed ? <Failed onRetry={load} /> : !orders ? <Spinner /> : !orders.length ? <Empty art="box" title={T.ordersEmpty} action={T.browse} href={base} /> : (
          <ul className="space-y-3">
            {orders.map((o) => (
              <li key={o._id}>
                <Link href={`${base}/orders/${o._id}`} className="block rounded-[24px] border border-line p-5 hover:bg-surface-alt">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[16px] font-semibold">#{o.number}</p>
                    <p className="text-[16px] font-semibold">{money(o.total)}</p>
                  </div>
                  <p className="text-[14px] text-ink-muted mt-1">{fmt(o.createdAt)} · {T.items(o.itemCount)} · {T.status[o.status] ?? o.status}</p>
                  {o.status === 'paid' && <p className="text-[14px] mt-1">{o.parts.map((p) => `${p.shopName}: ${T.part[p.status]}`).join(' · ')}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
    </EssShell>
  );
}
