'use client';

// A partner shop: about, delivery zones, its kits and items, and reviews.
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Star } from '@/components/icons';
import { EssShell, Failed, ItemTile, Photo, Spinner, useCity, useEss } from '@/components/essentials/EssUI';
import { essentialsApi, pick, type ShopPage } from '@/lib/essentials';

export default function ShopPageView() {
  const { slug } = useParams<{ slug: string }>();
  const { locale, T, money, base } = useEss();
  const [city, , ready] = useCity();
  const [data, setData] = useState<ShopPage | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    essentialsApi.shop(slug, city).then(setData).catch(() => setFailed(true));
  }, [slug, city]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  if (failed) return <EssShell back={base}><Failed onRetry={load} /></EssShell>;
  if (!data) return <EssShell back={base}><Spinner /></EssShell>;
  const { shop } = data;
  const dateFmt = (d: string) => new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { month: 'long', year: 'numeric' });

  return (
    <EssShell title={shop.name} back={base}>
      <div className="flex items-center gap-4 mb-6">
        <Photo src={shop.logo || shop.photo} alt={shop.name} className="w-16 h-16 rounded-full" />
        <div>
          <p className="text-[14px] text-ink-muted">{shop.city}{shop.address ? ` · ${shop.address}` : ''}</p>
          <p className="text-[14px] flex items-center gap-1">
            {shop.ratingCount ? <><Star className="w-4 h-4 fill-current" />{shop.rating.toFixed(1)} ({shop.ratingCount}) · </> : null}
            {T.delivered(shop.deliveredCount)}{shop.verified ? ` · ${T.verified}` : ''}
          </p>
        </div>
      </div>
      {shop.about && <p className="text-[15px] leading-relaxed mb-4 max-w-3xl whitespace-pre-line">{shop.about}</p>}
      {shop.openingHours && <p className="text-[14px] text-ink-muted mb-2">{T.hours}: {shop.openingHours}</p>}
      {shop.zones.length > 0 && (
        <p className="text-[14px] text-ink-muted mb-8">{T.delivery}: {shop.zones.map((z) => `${z.city} (${money(z.fee)})`).join(' · ')}</p>
      )}

      {data.kits.length > 0 && (
        <section className="mb-10">
          <h2 className="text-[22px] font-bold tracking-[-0.02em] mb-4">{T.kits}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {data.kits.map((k) => (
              <Link key={k._id} href={`${base}/kit/${k._id}`} className="block group">
                <Photo src={k.photo} alt={pick(k.name, locale)} className="w-full aspect-[4/3] rounded-2xl group-hover:opacity-90" />
                <p className="text-[15px] font-semibold mt-2">{pick(k.name, locale)}</p>
                <p className="text-[15px]">{money(k.price)}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      {data.items.length > 0 && (
        <section className="mb-10">
          <h2 className="text-[22px] font-bold tracking-[-0.02em] mb-4">{T.popular}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">{data.items.map((i) => <ItemTile key={i._id} item={i} />)}</div>
        </section>
      )}
      {data.reviews.length > 0 && (
        <section>
          <h2 className="text-[22px] font-bold tracking-[-0.02em] mb-4">{T.reviews}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {data.reviews.map((r, i) => (
              <div key={i}>
                <p className="text-[15px] font-semibold">{r.name}</p>
                <p className="text-[13px] text-ink-muted">{'★'.repeat(Math.round(r.rating))} · {dateFmt(r.at)}</p>
                {r.review && <p className="text-[15px] mt-1">{r.review}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </EssShell>
  );
}
