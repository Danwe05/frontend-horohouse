'use client';

// Essentials home, as in the app: delivery city, the order on its way, starter kits,
// categories and popular items.
import { Select } from '@/components/ui/controls';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Search } from '@/components/icons';
import { toast } from 'sonner';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { useAuth } from '@/contexts/AuthContext';
import { CAT_ART, EssShell, Failed, ItemTile, Photo, Spinner, useCity, useEss } from '@/components/essentials/EssUI';
import { essentialsApi, pick, type Home } from '@/lib/essentials';

export default function EssentialsHome() {
  const { locale, T, money, base } = useEss();
  const router = useRouter();
  const { isAuthenticated } = useAuth() as any;
  const [city, setCity, ready] = useCity();
  const [home, setHome] = useState<Home | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    essentialsApi.home(city).then(setHome).catch(() => setFailed(true));
  }, [city]);
  useEffect(() => { if (ready && isAuthenticated) load(); }, [ready, isAuthenticated, load]);

  const live = home?.cities.find((c) => c.name === home.city)?.live ?? true;
  const notify = async () => {
    if (!isAuthenticated) { toast(T.signIn); return; }
    try { await essentialsApi.interest(city); setAsked(true); toast.success(T.notifyDone); } catch { toast.error(T.failed); }
  };

  return (
    <EssShell title={T.title} cartCount={home?.cartCount}>
      <p className="-mt-4 mb-6 max-w-[560px] text-[16px] leading-6 text-ink-muted">{T.subtitle}</p>
      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <label className="flex items-center gap-2 h-12 px-4 rounded-full border border-line sm:w-64">
          <MapPin className="w-4 h-4 text-ink-muted" />
          <span className="text-[13px] text-ink-muted whitespace-nowrap">{T.deliverTo}</span>
          <Select value={city} onChange={(e) => setCity(e.target.value)} className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 font-semibold focus-visible:ring-0">
            {(home?.cities.length ? home.cities : [{ name: city, live: true }]).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </Select>
        </label>
        <form className="flex-1 relative" onSubmit={(e) => { e.preventDefault(); router.push(`${base}/items?q=${encodeURIComponent(q.trim())}`); }}>
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.search}
            className="w-full h-12 pl-11 pr-4 rounded-full border border-line text-[15px] outline-none focus:border-ink focus:ring-1 focus:ring-ink" />
        </form>
      </div>

      {failed ? <Failed onRetry={load} /> : !home ? <Spinner /> : (
        <>
          {home.activeOrder && (
            <Link href={`${base}/orders/${home.activeOrder._id}`} className="flex items-center justify-between gap-4 rounded-2xl bg-surface-alt p-5 mb-8">
              <div className="flex items-center gap-4">
                <ArtIcon name="box" size={52} />
                <div>
                  <p className="text-[16px] font-semibold">{T.activeOrder}</p>
                  <p className="text-[14px] text-ink-muted">{home.activeOrder.shopName} · {T.part[home.activeOrder.status]}</p>
                </div>
              </div>
              {home.activeOrder.code && <div className="text-right"><p className="text-[13px] text-ink-muted">{T.code}</p><p className="text-[20px] font-bold tracking-widest">{home.activeOrder.code}</p></div>}
            </Link>
          )}

          {!live && (
            <div className="rounded-[24px] border border-line p-5 mb-8 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px]">{T.notLive}</p>
              {!home.wanted && !asked && <button onClick={notify} className="h-10 px-5 rounded-full bg-ink text-white font-semibold text-[14px]">{T.notify}</button>}
            </div>
          )}

          {home.kits.length > 0 && (
            <section className="mb-10">
              <h2 className="text-[22px] font-bold tracking-[-0.02em]">{T.kits}</h2>
              <p className="text-[14px] text-ink-muted mb-4">{T.kitsSub}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {home.kits.map((k) => (
                  <Link key={k._id} href={`${base}/kits/${k._id}`} className="group rounded-[24px] border border-line overflow-hidden hover:shadow-card transition-shadow">
                    <Photo src={k.image} alt={pick(k.name, locale)} className="w-full aspect-[16/10]" />
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[17px] font-semibold">{pick(k.name, locale)}</p>
                        {k.bestValue && <span className="px-2 py-0.5 rounded-full bg-surface-hover text-ink text-[13px] font-semibold">{T.bestValue}</span>}
                      </div>
                      <p className="text-[13px] text-ink-muted line-clamp-2 mt-1">{pick(k.description, locale)}</p>
                      <p className="text-[14px] mt-2">
                        {k.fromPrice != null && <span className="font-semibold">{T.from} {money(k.fromPrice)}</span>}
                        <span className="text-ink-muted"> · {T.items(k.itemCount)} · {T.shops(k.shopCount)}</span>
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {home.categories.length > 0 && (
            <section className="mb-10">
              <h2 className="text-[22px] font-bold tracking-[-0.02em] mb-4">{T.categories}</h2>
              <div className="grid grid-cols-3 gap-3 md:gap-4 lg:grid-cols-6">
                {home.categories.map((c) => (
                  <Link key={c.key} href={`${base}/items?category=${c.key}`} className="flex flex-col items-center gap-2 rounded-[24px] border border-line px-2 py-5 text-center text-[14px] font-semibold transition-shadow hover:shadow-card"><ArtIcon name={CAT_ART[c.key] ?? 'box'} size={60} />
                    {T.cat[c.key] ?? c.key}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {home.popularItems.length > 0 && (
            <section>
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="text-[22px] font-bold tracking-[-0.02em]">{T.popular}</h2>
                <Link href={`${base}/items`} className="text-[14px] font-semibold underline">{T.seeAll}</Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                {home.popularItems.map((i) => <ItemTile key={i._id} item={i} />)}
              </div>
            </section>
          )}
          <Link href={`${base}/partner`} className="mt-12 flex items-center justify-between gap-4 rounded-[24px] border border-line p-5 hover:bg-surface-alt">
            <div>
              <p className="text-[16px] font-semibold">{locale === 'fr' ? 'Vous avez une boutique ?' : 'Own a shop?'}</p>
              <p className="text-[14px] text-ink-muted">{locale === 'fr' ? 'Vendez vos kits et articles aux étudiants de votre ville.' : 'Sell your kits and items to students in your city.'}</p>
            </div>
            <span className="text-[14px] font-semibold underline whitespace-nowrap">{locale === 'fr' ? 'Ma boutique' : 'My shop'}</span>
          </Link>
        </>
      )}
    </EssShell>
  );
}
