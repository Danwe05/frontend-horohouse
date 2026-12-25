'use client';

// One starter kit: what's in it and the shops that sell it here, cheapest first.
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { EssShell, Failed, Photo, Spinner, useCity, useEss } from '@/components/essentials/EssUI';
import { essentialsApi, pick } from '@/lib/essentials';

type Data = Awaited<ReturnType<typeof essentialsApi.kitOffers>>;

export default function KitOffersPage() {
  const { templateId } = useParams<{ templateId: string }>();
  const { locale, T, money, base } = useEss();
  const [city, , ready] = useCity();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    essentialsApi.kitOffers(templateId, city).then(setData).catch(() => setFailed(true));
  }, [templateId, city]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const offers = [...(data?.offers ?? [])].sort((a, b) => a.price - b.price);
  return (
    <EssShell title={data ? pick(data.template.name, locale) : ''} back={base}>
      {failed ? <Failed onRetry={load} /> : !data ? <Spinner /> : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10">
          <div>
            <p className="text-[15px] text-ink-muted mb-5">{pick(data.template.description, locale)}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {offers.map((o) => (
                <Link key={o._id} href={`${base}/kit/${o._id}`} className="rounded-[24px] border border-line overflow-hidden hover:shadow-card transition-shadow">
                  <Photo src={o.photos[0]} alt={o.shop.name} className="w-full aspect-[16/10]" />
                  <div className="p-4">
                    <p className="text-[18px] font-semibold">{money(o.price)}</p>
                    <p className="text-[14px] font-medium mt-1">{o.shop.name}{o.shop.verified ? ' ✓' : ''}</p>
                    <p className="text-[13px] text-ink-muted">
                      {o.shop.ratingCount ? `★ ${o.shop.rating.toFixed(1)} · ` : ''}
                      {o.shop.delivery ? T.deliveryIn(money(o.shop.delivery.fee), o.shop.delivery.minutes) : T.noDelivery}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
            {!offers.length && <p className="text-ink-muted py-10">{T.notLive}</p>}
          </div>
          <aside className="rounded-[24px] border border-line p-5 h-fit">
            <h2 className="text-[18px] font-semibold mb-3">{T.inside}</h2>
            <ul className="space-y-2">
              {data.template.lines.map((l) => (
                <li key={l.itemTypeKey} className="flex justify-between text-[15px]"><span>{pick(l.name, locale)}</span><span className="text-ink-muted">×{l.qty}</span></li>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </EssShell>
  );
}
